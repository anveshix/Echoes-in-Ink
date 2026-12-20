import fs from "node:fs";
import path from "node:path";

const RAW_PATH = process.argv[2] || ".tmp_pg2852.txt";
const OUT_PATH = path.resolve("public/assets/books/hound_of_the_baskervilles_full.json");

const ROMAN_NUMERALS = [
  "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV",
];

const CHAPTER_SUBTITLES = [
  "MR. SHERLOCK HOLMES",
  "THE CURSE OF THE BASKERVILLES",
  "THE PROBLEM",
  "SIR HENRY BASKERVILLE",
  "THREE BROKEN THREADS",
  "BASKERVILLE HALL",
  "THE STAPLETONS OF MERRIPIT HOUSE",
  "FIRST REPORT OF DR. WATSON",
  "THE LIGHT UPON THE MOOR",
  "EXTRACT FROM THE DIARY OF DR. WATSON",
  "THE MAN ON THE TOR",
  "DEATH ON THE MOOR",
  "FIXING THE NETS",
  "THE HOUND OF THE BASKERVILLES",
  "A RETROSPECTION",
];

function stripBracketBlocks(text) {
  let out = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "[") {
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
    if (depth === 0) out += ch;
  }
  return out;
}

function cleanParagraph(rawPara) {
  let p = stripBracketBlocks(rawPara);
  p = p.replace(/\n+/g, " ");
  p = p.replace(/\s+/g, " ").trim();
  if (!p) return "";
  if (/^(THE END\.?|FINIS\.?|[\*\-\.\s_]+)$/i.test(p)) return "";
  // Drop leftover italics underscores cleanly
  p = p.replace(/_([^_]+)_/g, "$1");
  // Convert ASCII double/triple dashes to typographic em-dashes
  p = p.replace(/\s*---?\s*/g, "—");
  p = p.replace(/\s+([,.;:!?])/g, "$1");
  p = p.replace(/“\s+/g, "“").replace(/\s+”/g, "”");
  return p.trim();
}

function countWords(text) {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

function splitLongParagraph(para, maxWords = 150) {
  if (countWords(para) <= maxWords) return [para];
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
const startIdx = raw.indexOf("*** START OF THE PROJECT GUTENBERG EBOOK THE HOUND OF THE BASKERVILLES ***");
const endIdx = raw.indexOf("*** END OF THE PROJECT GUTENBERG EBOOK THE HOUND OF THE BASKERVILLES ***");
if (startIdx === -1 || endIdx === -1) {
  throw new Error("Could not find Project Gutenberg START/END markers.");
}

const body = raw.slice(startIdx, endIdx).replace(/\r\n/g, "\n");
const ch1Start = body.indexOf("Chapter 1.");
if (ch1Start === -1) {
  throw new Error("Could not locate 'Chapter 1.' heading.");
}

let novel = body.slice(ch1Start);
const finalMatch = novel.match(/stop\s+at\s+Marcini’s\s+for\s+a\s+little\s+dinner\s+on\s+the\s+way\?”/i);
if (!finalMatch || finalMatch.index === undefined) {
  throw new Error("Could not locate closing sentence of Chapter XV.");
}
novel = novel.slice(0, finalMatch.index + finalMatch[0].length);

// Locate body chapter headings: "Chapter N.\n<Subtitle>"
const headingRegex = /^\s*Chapter\s+(\d+)\.\s*\n[^\n]+(?:\n\[[^\]]+\])?/gm;
const headings = [];
let m;
while ((m = headingRegex.exec(novel)) !== null) {
  headings.push({
    num: Number(m[1]),
    index: m.index,
    endIndex: m.index + m[0].length,
  });
}

if (headings.length !== 15) {
  throw new Error(`Expected 15 chapter headings, found ${headings.length}: ${headings.map((h) => h.num).join(",")}`);
}

const chapters = [];
let totalWords = 0;
let totalPages = 0;

for (let i = 0; i < 15; i++) {
  const h = headings[i];
  if (h.num !== i + 1) {
    throw new Error(`Heading mismatch at index ${i}: expected ${i + 1}, got ${h.num}`);
  }
  const nextStart = i + 1 < headings.length ? headings[i + 1].index : novel.length;
  let sliceText = novel.slice(h.endIndex, nextStart);

  if (i === 0) {
    // Seamlessly continue immediately after studio-narrated Folio II.3
    const anchorMatch = sliceText.match(/Perfectly\s+sound!”\s*said\s+Holmes\./i);
    if (!anchorMatch || anchorMatch.index === undefined) {
      throw new Error("Could not find exact end anchor of Folio II.3 in Chapter 1.");
    }
    sliceText = sliceText.slice(anchorMatch.index + anchorMatch[0].length);
  }

  sliceText = stripBracketBlocks(sliceText);
  // Strip any bracketed editorial note like "[Second Report of Dr. Watson]" at very start of Ch 9
  sliceText = sliceText.replace(/^\s*\[[^\]]+\]\s*/, "");
  // Strip standalone chapter date/section rule if plain asterisks or spaces
  const rawParas = sliceText.split(/\n{2,}/);
  const cleanedParas = rawParas.map(cleanParagraph).filter(Boolean);

  if (cleanedParas.length === 0) {
    throw new Error(`Chapter ${i + 1} has zero paragraphs!`);
  }

  const pages = paginateParagraphs(cleanedParas, i === 0);
  const chapterWords = cleanedParas.reduce((sum, p) => sum + countWords(p), 0);
  totalWords += chapterWords;
  totalPages += pages.length;

  const roman = ROMAN_NUMERALS[i];
  chapters.push({
    chapterNumber: i + 1,
    roman,
    chapterTitle: `CHAPTER ${roman} · ${CHAPTER_SUBTITLES[i]}`,
    wordCount: chapterWords,
    pages,
  });
}

// Measure studio opening words (Chapter I up to end of Folio II.3)
const ch1Slice = novel.slice(headings[0].endIndex, headings[1].index);
const openMatch = ch1Slice.match(/Perfectly\s+sound!”\s*said\s+Holmes\./i);
const studioOpeningWords = openMatch && openMatch.index !== undefined
  ? countWords(stripBracketBlocks(ch1Slice.slice(0, openMatch.index + openMatch[0].length)))
  : 0;

const payload = {
  bookId: "02_hound_of_the_baskervilles",
  title: "The Hound of the Baskervilles",
  author: "Arthur Conan Doyle",
  year: "1902",
  gutenbergId: 2852,
  sourceNote: "Complete unabridged public-domain text (Chapters I–XV, Project Gutenberg #2852).",
  narratorVoiceName: "Fenrir",
  dialogueVoices: ["Orus", "Fenrir"],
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
console.log(`Ch X title & start: ${chapters[9].chapterTitle} | ${chapters[9].pages[0].paragraphs[0].slice(0, 100)}`);
console.log(`Ch XV final para: ${chapters[14].pages.at(-1).paragraphs.at(-1)}`);
