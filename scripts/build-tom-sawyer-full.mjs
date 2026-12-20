import fs from "node:fs";
import path from "node:path";

const RAW_PATH = process.argv[2] || ".tmp_pg74.txt";
const COMMONS_PATH = path.resolve(".tmp_tom_sawyer_commons.json");
const OUT_PATH = path.resolve("public/assets/books/tom_sawyer_full.json");

const ROMAN_NUMERALS = [
  "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
  "XXI", "XXII", "XXIII", "XXIV", "XXV", "XXVI", "XXVII", "XXVIII", "XXIX", "XXX",
  "XXXI", "XXXII", "XXXIII", "XXXIV", "XXXV",
];

const CHAPTER_SUBTITLES = [
  "Y-O-U-U TOM—AUNT POLLY DECIDES UPON HER DUTY",
  "THE GLORIOUS WHITEWASHER",
  "BUSY AT WAR AND LOVE",
  "SHOWING OFF IN SUNDAY-SCHOOL",
  "THE PINCHBUG AND HIS PREY",
  "TOM MEETS BECKY",
  "TICK-RUNNING AND A HEARTBREAK",
  "A PIRATE BOLD TO BE",
  "TRAGEDY IN THE GRAVEYARD",
  "DIRE PROPHECY OF THE HOWLING DOG",
  "CONSCIENCE RACKS TOM",
  "THE CAT AND THE PAIN-KILLER",
  "THE PIRATE CREW SET SAIL",
  "HAPPY CAMP OF THE FREEBOOTERS",
  "TOM’S STEALTHY VISIT HOME",
  "FIRST PIPES—“I’VE LOST MY KNIFE”",
  "PIRATES AT THEIR OWN FUNERAL",
  "TOM REVEALS HIS DREAM SECRET",
  "THE CRUELTY OF “I DIDN’T THINK”",
  "TOM TAKES BECKY’S PUNISHMENT",
  "ELOQUENCE—THE MASTER’S GILDED DOME",
  "HUCK FINN QUOTES SCRIPTURE",
  "THE SALVATION OF MUFF POTTER",
  "SPLENDID DAYS AND FEARSOME NIGHTS",
  "SEEKING THE BURIED TREASURE",
  "REAL ROBBERS SEIZE THE BOX OF GOLD",
  "TREMBLING ON THE TRAIL",
  "IN THE LAIR OF INJUN JOE",
  "HUCK SAVES THE WIDOW",
  "TOM AND BECKY IN THE CAVE",
  "FOUND AND LOST AGAIN",
  "“TURN OUT! THEY’RE FOUND!”",
  "THE FATE OF INJUN JOE",
  "FLOODS OF GOLD",
  "RESPECTABLE HUCK JOINS THE GANG",
];

function cleanParagraph(rawPara) {
  let p = rawPara.replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
  if (!p) return "";
  p = p.replace(/_([^_]+)_/g, "$1");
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
  if (!sentences || sentences.length <= 1) {
    const clauses = para.match(/[^;:]+[;:]+(?:[”’"'\)]*)\s*/g);
    if (!clauses || clauses.length <= 1) return [para];
    const cChunks = [];
    let cBuf = "";
    let cWords = 0;
    for (const rawC of clauses) {
      const c = rawC.trim();
      if (!c) continue;
      const cw = countWords(c);
      if (cWords > 0 && cWords + cw > maxWords) {
        cChunks.push(cBuf.trim());
        cBuf = c;
        cWords = cw;
      } else {
        cBuf = cBuf ? `${cBuf} ${c}` : c;
        cWords += cw;
      }
    }
    const cTail = para.slice(clauses.join("").length).trim();
    if (cTail) {
      if (cWords + countWords(cTail) > maxWords && cBuf) {
        cChunks.push(cBuf.trim());
        cChunks.push(cTail);
      } else {
        cChunks.push(cBuf ? `${cBuf} ${cTail}` : cTail);
      }
    } else if (cBuf) {
      cChunks.push(cBuf.trim());
    }
    return cChunks.filter(Boolean);
  }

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
  const tail = para.slice(sentences.join("").length).trim();
  if (tail) {
    if (bufWords + countWords(tail) > maxWords && buf) {
      chunks.push(buf.trim());
      chunks.push(tail);
    } else {
      chunks.push(buf ? `${buf} ${tail}` : tail);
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

// Select 36 unique, crisp, well-proportioned 1876 True Williams engravings in exact book order
const commons = JSON.parse(fs.readFileSync(COMMONS_PATH, "utf8"));
const getPg = (t) => {
  const m = t.match(/pg(\d+)/i);
  return m ? Number(m[1]) : 9999;
};
const goodPlates = commons.c1876
  .filter(
    (x) =>
      /pg\d+/i.test(x.title) &&
      x.width >= 750 &&
      x.height >= 600 &&
      x.width / x.height < 2.1 &&
      x.height / x.width < 1.8
  )
  .sort((a, b) => getPg(a.title) - getPg(b.title));

if (goodPlates.length < 36) {
  throw new Error(`Expected >= 36 good 1876 plates, got ${goodPlates.length}`);
}

const pickedPlates = [];
for (let i = 0; i < 36; i++) {
  const idx = Math.round((i * (goodPlates.length - 1)) / 35);
  pickedPlates.push(goodPlates[idx]);
}

// Confirm strict uniqueness
const uniqCheck = new Set(pickedPlates.map((p) => p.url));
if (uniqCheck.size !== 36) {
  throw new Error(`Picked plates not unique: ${uniqCheck.size} / 36`);
}

const raw = fs.readFileSync(RAW_PATH, "utf8");
const startIdx = raw.indexOf("*** START OF THE PROJECT GUTENBERG EBOOK THE ADVENTURES OF TOM SAWYER, COMPLETE ***");
const endIdx = raw.indexOf("*** END OF THE PROJECT GUTENBERG EBOOK THE ADVENTURES OF TOM SAWYER, COMPLETE ***");
if (startIdx === -1 || endIdx === -1) {
  throw new Error("Could not locate Project Gutenberg #74 START/END markers.");
}

const body = raw.slice(startIdx, endIdx).replace(/\r\n/g, "\n");
const headingRegex = /^\s*(CHAPTER\s+[IVXLC]+|CONCLUSION)\s*$/gm;
const headings = [];
let m;
while ((m = headingRegex.exec(body)) !== null) {
  headings.push({ label: m[1], index: m.index, endIndex: m.index + m[0].length });
}

if (headings.length !== 36) {
  throw new Error(`Expected 36 headings (35 chapters + CONCLUSION), found ${headings.length}`);
}

const chapters = [];
let totalWords = 0;
let totalPages = 0;
let studioOpeningWords = 0;

for (let i = 0; i < 36; i++) {
  const h = headings[i];
  const isConclusion = h.label === "CONCLUSION";
  const nextStart = i + 1 < headings.length ? headings[i + 1].index : body.length;
  let sliceText = body.slice(h.endIndex, nextStart);

  if (i === 0) {
    const anchor = sliceText.match(/broke\s+into\s+a\s+gentle\s*\n?\s*laugh\./i);
    if (!anchor || anchor.index === undefined) {
      throw new Error("Could not locate exact seamless end anchor of Folio V.3.");
    }
    studioOpeningWords = countWords(sliceText.slice(0, anchor.index + anchor[0].length));
    sliceText = sliceText.slice(anchor.index + anchor[0].length);
  }

  const cleanedParas = sliceText.split(/\n{2,}/).map(cleanParagraph).filter(Boolean);
  if (cleanedParas.length === 0) {
    throw new Error(`${h.label} produced zero paragraphs!`);
  }

  const pages = paginateParagraphs(cleanedParas, i === 0);
  const chapterWords = cleanedParas.reduce((sum, p) => sum + countWords(p), 0);
  totalWords += chapterWords;
  totalPages += pages.length;

  const roman = isConclusion ? "XXXVI" : ROMAN_NUMERALS[i];
  const title = isConclusion
    ? "CONCLUSION"
    : `CHAPTER ${roman} · ${CHAPTER_SUBTITLES[i]}`;
  const plate = pickedPlates[i];
  const pgNum = getPg(plate.title);
  const wikiFile = encodeURIComponent(plate.title.replace(/ /g, "_")).replace(/%3A/g, ":");

  chapters.push({
    chapterNumber: i + 1,
    roman,
    chapterTitle: title,
    wordCount: chapterWords,
    illustration: {
      url: plate.url,
      sourceUrl: `https://commons.wikimedia.org/wiki/${wikiFile}`,
      label: isConclusion ? "FINALE" : `CH. ${roman}`,
      title: isConclusion
        ? `True Williams · 1876 · Plate p. ${pgNum}`
        : `True Williams · 1876 · Ch. ${roman}`,
      alt: `Original 1876 True Williams pen-and-ink illustration from The Adventures of Tom Sawyer (page ${pgNum}), paired with ${title}.`,
      attribution: "True Williams (1839–1897), 1876 · Public domain · Wikimedia Commons",
      blendMode: "multiply",
      isChapterSpecific: true,
    },
    pages,
  });
}

const payload = {
  bookId: "05_tom_sawyer",
  title: "The Adventures of Tom Sawyer",
  author: "Mark Twain",
  year: "1876",
  gutenbergId: 74,
  sourceNote: "Complete unabridged 1876 public-domain edition (Chapters I–XXXV & Conclusion, Project Gutenberg #74) with 36 original True Williams 1876 first-edition engravings from Wikimedia Commons.",
  narratorVoiceName: "Charon",
  dialogueVoices: ["Puck", "Aoede"],
  music: {
    url: "./books/tom-sawyer-1876/audio/porch-swing-days.mp3",
    mood: "warm nostalgic Mississippi acoustic guitar Americana, soft and lyric-free",
    loop: true,
    duckVolume: 0.18,
    attribution: "Porch Swing Days (slower) — Kevin MacLeod (incompetech.com) · CC BY 3.0 · Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Porch_Swing_Days_-_slower_(ISRC_USUAN1100715).mp3",
    license: "CC BY 3.0",
    sha256: "f1d2c17ccbbee215561d5930343d8211f0bc34d2d8eee7125214cd2b028963ba",
  },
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
console.log(`Continuation pages: ${totalPages} (+ 3 studio opening folios = ${totalPages + 3} total folios)`);
console.log(`Total novel words: ${totalWords + studioOpeningWords} (${studioOpeningWords} studio opening + ${totalWords} continuation)`);
console.log(`Ch I first continuation para: ${chapters[0].pages[0].paragraphs[0].slice(0, 120)}...`);
console.log(`Conclusion final para: ${chapters.at(-1).pages.at(-1).paragraphs.at(-1).slice(-140)}`);
