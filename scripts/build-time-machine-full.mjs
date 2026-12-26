import fs from "node:fs";
import path from "node:path";

const RAW_PATH = process.argv[2] || ".tmp_pg35.txt";
const OUT_PATH = path.resolve("public/assets/books/time_machine_full.json");

const CHAPTER_DEFS = [
  { key: "I.", roman: "I", title: "CHAPTER I · INTRODUCTION", plate: "wells" },
  { key: "II.", roman: "II", title: "CHAPTER II · THE MACHINE", plate: "holt" },
  { key: "III.", roman: "III", title: "CHAPTER III · THE TIME TRAVELLER RETURNS", plate: "heinemannTitle" },
  { key: "IV.", roman: "IV", title: "CHAPTER IV · TIME TRAVELLING", plate: "heinemannCover" },
  { key: "V.", roman: "V", title: "CHAPTER V · IN THE GOLDEN AGE", plate: "whiteSphinx" },
  { key: "VI.", roman: "VI", title: "CHAPTER VI · THE SUNSET OF MANKIND", plate: "heinemannCover" },
  { key: "VII.", roman: "VII", title: "CHAPTER VII · A SUDDEN SHOCK", plate: "whiteSphinx" },
  { key: "VIII.", roman: "VIII", title: "CHAPTER VIII · EXPLANATION", plate: "heinemannTitle" },
  { key: "IX.", roman: "IX", title: "CHAPTER IX · THE MORLOCKS", plate: "morlockRuins" },
  { key: "X.", roman: "X", title: "CHAPTER X · WHEN NIGHT CAME", plate: "escapeThroughTime" },
  { key: "XI.", roman: "XI", title: "CHAPTER XI · THE PALACE OF GREEN PORCELAIN", plate: "holt" },
  { key: "XII.", roman: "XII", title: "CHAPTER XII · IN THE DARKNESS", plate: "underworldWell" },
  { key: "XIII.", roman: "XIII", title: "CHAPTER XIII · THE TRAP OF THE WHITE SPHINX", plate: "whiteSphinx" },
  { key: "XIV.", roman: "XIV", title: "CHAPTER XIV · THE FURTHER VISION", plate: "escapeThroughTime" },
  { key: "XV.", roman: "XV", title: "CHAPTER XV · THE TIME TRAVELLER’S RETURN", plate: "morlockRuins" },
  { key: "XVI.", roman: "XVI", title: "CHAPTER XVI · AFTER THE STORY", plate: "wells" },
  { key: "Epilogue", roman: "XVII", title: "EPILOGUE", plate: "heinemannCover" },
];

const PLATES = {
  wells: {
    url: "./books/time-machine-1895/img/wells-portrait.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:H.G._Wells_by_Mayall_%26_Newman_Ltd.jpg",
    title: "Mayall & Newman · H. G. Wells (1890s)",
    alt: "Signed 1890s sepia portrait photograph of H. G. Wells by Mayall & Newman Ltd.",
    attribution: "Mayall & Newman Ltd, c. 1895 · Public domain · Wikimedia Commons",
    blendMode: "normal",
    isChapterSpecific: true,
  },
  heinemannCover: {
    url: "./books/time-machine-1895/img/heinemann-1895-cover.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:The_Time_Machine_(Heinemann_text)_-_front_cover.jpg",
    title: "Heinemann · 1895 First Edition Cover",
    alt: "Original 1895 William Heinemann cloth cover of The Time Machine embossed with the Winged Sphinx.",
    attribution: "William Heinemann, London, 1895 · Public domain · Wikimedia Commons",
    blendMode: "normal",
    isChapterSpecific: true,
  },
  heinemannTitle: {
    url: "./books/time-machine-1895/img/heinemann-1895-title.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:The_Time_Machine_(H._G._Wells,_William_Heinemann,_1895)_title_page.jpg",
    title: "Heinemann · 1895 UK Title Page",
    alt: "Original 1895 UK first-edition title page of The Time Machine: An Invention, by H. G. Wells.",
    attribution: "William Heinemann, London, 1895 · Public domain · Wikimedia Commons",
    blendMode: "normal",
    isChapterSpecific: true,
  },
  holt: {
    url: "./books/time-machine-1895/img/holt-1895-title.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Time_Machine_title_page.jpg",
    title: "Henry Holt · 1895 US Title Page",
    alt: "Original 1895 Henry Holt & Co. US first-edition title page of The Time Machine.",
    attribution: "Henry Holt & Co., New York, 1895 · Public domain · Wikimedia Commons",
    blendMode: "normal",
    isChapterSpecific: true,
  },
  whiteSphinx: {
    url: "./books/time-machine-1895/img/white-sphinx-1895.png",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:White_Sphinx.png",
    title: "Heinemann · 1895 · The White Sphinx",
    alt: "1895 William Heinemann woodcut engraving of the Winged White Sphinx from The Time Machine.",
    attribution: "William Heinemann, 1895 · Public domain · Wikimedia Commons",
    blendMode: "multiply",
    isChapterSpecific: true,
  },
  morlockRuins: {
    // Dec 26: replaced a 1950 illustration that is not public domain in India with our own drawing.
    url: "./books/time-machine-1895/img/morlock-in-the-ruins.svg",
    title: "Echoes in Ink · A Morlock in the Ruins",
    alt: "Pen-and-ink style drawing: two pale eyes in a dark arch among broken columns under the moon.",
    attribution: "Original drawing for Echoes in Ink, 2026 · © PP Creations - Paras Pranav",
    blendMode: "multiply",
    isChapterSpecific: true,
  },
  underworldWell: {
    // Dec 26: replaced a 1950 illustration that is not public domain in India with our own drawing.
    url: "./books/time-machine-1895/img/well-of-the-underworld.svg",
    title: "Echoes in Ink · The Well of the Underworld",
    alt: "Pen-and-ink style drawing: a round well tower in a valley at dusk with small robed Eloi on the grass.",
    attribution: "Original drawing for Echoes in Ink, 2026 · © PP Creations - Paras Pranav",
    blendMode: "multiply",
    isChapterSpecific: true,
  },
  escapeThroughTime: {
    // Dec 26: replaced a 1950 illustration that is not public domain in India with our own drawing.
    url: "./books/time-machine-1895/img/escape-through-time.svg",
    title: "Echoes in Ink · Escape Through Time",
    alt: "Pen-and-ink style drawing: the Time Machine on its plinth inside spinning rings of years.",
    attribution: "Original drawing for Echoes in Ink, 2026 · © PP Creations - Paras Pranav",
    blendMode: "multiply",
    isChapterSpecific: true,
  },
};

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

const raw = fs.readFileSync(RAW_PATH, "utf8");
const startIdx = raw.indexOf("*** START OF THE PROJECT GUTENBERG EBOOK THE TIME MACHINE ***");
const endIdx = raw.indexOf("*** END OF THE PROJECT GUTENBERG EBOOK THE TIME MACHINE ***");
if (startIdx === -1 || endIdx === -1) {
  throw new Error("Could not locate Project Gutenberg #35 START/END markers.");
}

// Skip TOC so we match body chapter headings cleanly
const body = raw.slice(startIdx, endIdx).replace(/\r\n/g, "\n");
const ch1Marker = body.indexOf("\n I.\n");
const novelStart = ch1Marker !== -1 ? ch1Marker : body.indexOf("\nI.\n");
if (novelStart === -1) {
  throw new Error("Could not locate body Chapter I heading in pg35.");
}
const novel = body.slice(novelStart);

// Match chapter heading blocks: "<roman>.\n<subtitle>" or "Epilogue"
const headings = [];
let searchFrom = 0;
for (const def of CHAPTER_DEFS) {
  const re =
    def.key === "Epilogue"
      ? /\n\s*Epilogue\s*\n/
      : new RegExp(`\\n\\s*${def.key.replace(".", "\\.")}\\s*\\n[^\\n]+\\n`);
  const slice = novel.slice(searchFrom);
  const m = slice.match(re);
  if (!m || m.index === undefined) {
    throw new Error(`Could not locate heading for ${def.title}`);
  }
  const absIdx = searchFrom + m.index;
  headings.push({
    def,
    index: absIdx,
    endIndex: absIdx + m[0].length,
  });
  searchFrom = absIdx + m[0].length;
}

const chapters = [];
let totalWords = 0;
let totalPages = 0;
let studioOpeningWords = 0;

for (let i = 0; i < headings.length; i++) {
  const h = headings[i];
  const nextStart = i + 1 < headings.length ? headings[i + 1].index : novel.length;
  let sliceText = novel.slice(h.endIndex, nextStart);

  if (i === 0) {
    const anchor = sliceText.match(/Thickness,\s*and—Duration\./i);
    if (!anchor || anchor.index === undefined) {
      throw new Error("Could not locate exact seamless end anchor of Folio IV.3.");
    }
    studioOpeningWords = countWords(sliceText.slice(0, anchor.index + anchor[0].length));
    sliceText = sliceText.slice(anchor.index + anchor[0].length);
  }

  const cleanedParas = sliceText.split(/\n{2,}/).map(cleanParagraph).filter(Boolean);
  if (cleanedParas.length === 0) {
    throw new Error(`${h.def.title} produced zero paragraphs!`);
  }
  const pages = paginateParagraphs(cleanedParas, i === 0);
  const chapterWords = cleanedParas.reduce((sum, p) => sum + countWords(p), 0);
  totalWords += chapterWords;
  totalPages += pages.length;

  const plateMeta = PLATES[h.def.plate];
  chapters.push({
    chapterNumber: i + 1,
    roman: h.def.roman,
    chapterTitle: h.def.title,
    wordCount: chapterWords,
    illustration: {
      ...plateMeta,
      label: h.def.key === "Epilogue" ? "EPILOGUE" : `CH. ${h.def.roman}`,
    },
    pages,
  });
}

const payload = {
  bookId: "04_the_time_machine",
  title: "The Time Machine",
  author: "H. G. Wells",
  year: "1895",
  gutenbergId: 35,
  sourceNote: "Complete unabridged 1895 public-domain edition (Chapters I–XVI & Epilogue, Project Gutenberg #35) with Heinemann 1895, Henry Holt 1895 and Mayall & Newman public-domain plates and original Echoes in Ink drawings.",
  narratorVoiceName: "Fenrir",
  dialogueVoices: ["Orus", "Iapetus", "Charon"],
  music: {
    url: "./books/time-machine-1895/audio/dreamer.mp3",
    mood: "contemplative Victorian sci-fi piano ambience, atmospheric and lyric-free",
    loop: true,
    duckVolume: 0.18,
    attribution: "Dreamer — Kevin MacLeod (incompetech.com) · CC BY 3.0 · Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Dreamer_(ISRC_USUAN1600043).mp3",
    license: "CC BY 3.0",
    sha256: "615e65c9ca131c11f8e12970644ed74ef822ec4f643b1d9d0085a223600bcdfb",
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
console.log(`Epilogue final para: ${chapters.at(-1).pages.at(-1).paragraphs.at(-1).slice(-140)}`);
