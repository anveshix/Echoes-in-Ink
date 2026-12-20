import fs from "node:fs";
import path from "node:path";

const RAW_PATH = process.argv[2] || ".tmp_pg1342.txt";
const OUT_PATH = path.resolve("public/assets/books/pride_and_prejudice_full.json");

const ROMAN_NUMERALS = [
  "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
  "XXI", "XXII", "XXIII", "XXIV", "XXV", "XXVI", "XXVII", "XXVIII", "XXIX", "XXX",
  "XXXI", "XXXII", "XXXIII", "XXXIV", "XXXV", "XXXVI", "XXXVII", "XXXVIII", "XXXIX", "XL",
  "XLI", "XLII", "XLIII", "XLIV", "XLV", "XLVI", "XLVII", "XLVIII", "XLIX", "L",
  "LI", "LII", "LIII", "LIV", "LV", "LVI", "LVII", "LVIII", "LIX", "LX",
  "LXI",
];

// Exact ending sentence of the studio-narrated opening Folio I.3 in src/data/presets.ts
const STUDIO_OPENING_END_ANCHOR = "thinking of his marrying one of them.”";

function stripBracketBlocks(text) {
  let out = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "[") {
      // Only strip Gutenberg illustration / transcriber / footnote markers
      const ahead = text.slice(i, i + 20);
      if (/^\[(Illustration|Footnote|Transcriber|Sidenote|Pg\s)/i.test(ahead) || depth > 0) {
        depth++;
        continue;
      }
    }
    if (ch === "]" && depth > 0) {
      depth--;
      continue;
    }
    if (depth === 0) {
      out += ch;
    }
  }
  return out;
}

function cleanParagraph(rawPara) {
  let p = stripBracketBlocks(rawPara);
  p = p.replace(/\n+/g, " ");
  p = p.replace(/\s+/g, " ").trim();
  if (!p) return "";
  // Drop leftover Gutenberg printers' marks / end markers / ornamental lines
  if (/^(THE END\.?|FINIS\.?|CHISWICK PRESS|PRINTED BY|[\*\-\.\s_]+)$/i.test(p)) {
    return "";
  }
  // Remove underscores used for italics in plain-text eBooks
  p = p.replace(/_([^_]+)_/g, "$1");
  // Convert ASCII double/triple dashes to typographic em-dashes
  p = p.replace(/\s*---?\s*/g, "—");
  // Clean accidental spaces before punctuation
  p = p.replace(/\s+([,.;:!?])/g, "$1");
  // Normalize lone leading/trailing spaces inside quotes
  p = p.replace(/“\s+/g, "“").replace(/\s+”/g, "”");
  return p.trim();
}

function countWords(text) {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

function splitLongParagraph(para, maxWords = 150) {
  if (countWords(para) <= maxWords) return [para];
  // Split at sentence endings keeping quotes attached
  const sentences = para.match(/[^.!?]+[.!?]+(?:[”’"'\)]*)\s*/g);
  if (!sentences || sentences.length <= 1) return [para];

  const chunks = [];
  let buf = "";
  let bufWords = 0;

  for (const rawSent of sentences) {
    const sent = rawSent.trim();
    if (!sent) continue;
    const sw = countWords(sent);
    if (bufWords > 0 && bufWords + sw > maxWords) {
      chunks.push(buf.trim());
      buf = sent;
      bufWords = sw;
    } else {
      buf = buf ? `${buf} ${sent}` : sent;
      bufWords += sw;
    }
  }
  // Capture any trailing fragment that didn't end in .!?
  const joinedLen = sentences.join("").length;
  const tail = para.slice(joinedLen).trim();
  if (tail) {
    if (bufWords + countWords(tail) > maxWords && buf) {
      chunks.push(buf.trim());
      chunks.push(tail);
    } else {
      buf = buf ? `${buf} ${tail}` : tail;
      chunks.push(buf.trim());
    }
  } else if (buf) {
    chunks.push(buf.trim());
  }

  return chunks.filter(Boolean);
}

function paginateParagraphs(paragraphs, isFirstChapterContinuation, targetWords = 148, maxParas = 5) {
  const expanded = [];
  for (const raw of paragraphs) {
    expanded.push(...splitLongParagraph(raw, 150));
  }

  const pages = [];
  let current = [];
  let words = 0;

  for (const p of expanded) {
    const pw = countWords(p);
    if (current.length > 0 && (words + pw > targetWords || current.length >= maxParas)) {
      pages.push({
        isChapterStart: !isFirstChapterContinuation && pages.length === 0,
        paragraphs: current,
      });
      current = [p];
      words = pw;
    } else {
      current.push(p);
      words += pw;
    }
  }

  if (current.length > 0) {
    pages.push({
      isChapterStart: !isFirstChapterContinuation && pages.length === 0,
      paragraphs: current,
    });
  }

  return pages;
}

const raw = fs.readFileSync(RAW_PATH, "utf8");
const startIdx = raw.indexOf("*** START OF THE PROJECT GUTENBERG EBOOK PRIDE AND PREJUDICE ***");
const endIdx = raw.indexOf("*** END OF THE PROJECT GUTENBERG EBOOK PRIDE AND PREJUDICE ***");
if (startIdx === -1 || endIdx === -1) {
  throw new Error("Could not find Project Gutenberg START/END markers.");
}

let body = raw.slice(startIdx, endIdx).replace(/\r\n/g, "\n");
const ch1Start = body.indexOf("It is a truth universally acknowledged");
if (ch1Start === -1) {
  throw new Error("Could not locate opening sentence of Chapter I.");
}

let novel = body.slice(ch1Start);
// Trim publisher colophon / end notice right after the final sentence (tolerant to line breaks)
const finalMatch = novel.match(/means\s+of\s+uniting\s+them\./i);
if (!finalMatch || finalMatch.index === undefined) {
  throw new Error("Could not locate closing sentence of Chapter LXI.");
}
novel = novel.slice(0, finalMatch.index + finalMatch[0].length);

// Find CHAPTER II .. CHAPTER LXI headings (some Gutenberg chapters use mixed case e.g. "Chapter XLVI.")
const headingRegex = /^\s*CHAPTER\s+([IVXLC]+)\.?[ \t]*$/gim;
const headings = [];
let match;
while ((match = headingRegex.exec(novel)) !== null) {
  headings.push({ roman: match[1], index: match.index, endIndex: match.index + match[0].length });
}

if (headings.length !== 60) {
  throw new Error(`Expected 60 headings (II..LXI), found ${headings.length}`);
}

const chapters = [];
let totalWords = 0;
let totalPages = 0;

for (let i = 0; i < 61; i++) {
  const expectedRoman = ROMAN_NUMERALS[i];
  const chapterNumber = i + 1;

  let sliceText;
  if (i === 0) {
    sliceText = novel.slice(0, headings[0].index);
    // Slice Chapter I continuation immediately after studio-narrated Folio I.3
    const anchorMatch = sliceText.match(/thinking\s+of\s+his\s+marrying\s+one\s+of\s+them\.”/i);
    if (!anchorMatch || anchorMatch.index === undefined) {
      throw new Error("Could not find exact end anchor of Folio I.3 in Chapter I.");
    }
    sliceText = sliceText.slice(anchorMatch.index + anchorMatch[0].length);
  } else {
    const h = headings[i - 1];
    if (h.roman !== expectedRoman) {
      throw new Error(`Chapter mismatch at #${chapterNumber}: expected ${expectedRoman}, got ${h.roman}`);
    }
    const nextStart = i < headings.length ? headings[i].index : novel.length;
    sliceText = novel.slice(h.endIndex, nextStart);
  }

  // Strip [Illustration: ...] blocks before splitting into blank-line paragraphs
  sliceText = stripBracketBlocks(sliceText);
  const rawParas = sliceText.split(/\n{2,}/);
  const cleanedParas = rawParas.map(cleanParagraph).filter(Boolean);

  if (cleanedParas.length === 0) {
    throw new Error(`Chapter ${expectedRoman} has zero paragraphs!`);
  }

  const pages = paginateParagraphs(cleanedParas, i === 0);
  const chapterWords = cleanedParas.reduce((sum, p) => sum + countWords(p), 0);
  totalWords += chapterWords;
  totalPages += pages.length;

  chapters.push({
    chapterNumber,
    roman: expectedRoman,
    chapterTitle: `CHAPTER ${expectedRoman}`,
    wordCount: chapterWords,
    pages,
  });
}

// Compute studio opening words too for sanity reporting
const openingAnchorMatch = novel.match(/thinking\s+of\s+his\s+marrying\s+one\s+of\s+them\.”/i);
const studioOpeningSlice = openingAnchorMatch && openingAnchorMatch.index !== undefined
  ? novel.slice(0, openingAnchorMatch.index + openingAnchorMatch[0].length)
  : "";
const studioOpeningWords = countWords(stripBracketBlocks(studioOpeningSlice));

const payload = {
  bookId: "01_pride_and_prejudice",
  title: "Pride and Prejudice",
  author: "Jane Austen",
  year: "1813",
  gutenbergId: 1342,
  sourceNote: "Complete unabridged public-domain text (Chapters I–LXI, Project Gutenberg #1342).",
  totalChapters: chapters.length,
  continuationPages: totalPages,
  continuationWords: totalWords,
  chapters,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(payload), "utf8");

const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
console.log(`Saved ${OUT_PATH} (${sizeKb} KB)`);
console.log(`Chapters: ${chapters.length}`);
console.log(`Continuation pages: ${totalPages} (+ 3 studio opening folios = ${totalPages + 3} total pages)`);
console.log(`Total novel words: ${totalWords + studioOpeningWords} (${studioOpeningWords} studio opening + ${totalWords} continuation)`);
console.log(`Ch I first continuation para: ${chapters[0].pages[0].paragraphs[0]}`);
console.log(`Ch XXXIV start para: ${chapters[33].pages[0].paragraphs[0].slice(0, 120)}`);
console.log(`Ch LXI final para: ${chapters[60].pages.at(-1).paragraphs.at(-1)}`);
