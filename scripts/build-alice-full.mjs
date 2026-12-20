import fs from "node:fs";
import path from "node:path";

const BOOK_DIR = path.resolve("public/books/alice-1866");
const RESOLVED_IMAGES_PATH = path.resolve(".tmp_alice_commons_images.json");
const OUT_PATH = path.resolve("public/assets/books/alice_in_wonderland_full.json");

const ROMAN_NUMERALS = [
  "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII",
];

const CHAPTER_TITLES = [
  "CHAPTER I · DOWN THE RABBIT-HOLE",
  "CHAPTER II · THE POOL OF TEARS",
  "CHAPTER III · A CAUCUS-RACE AND A LONG TALE",
  "CHAPTER IV · THE RABBIT SENDS IN A LITTLE BILL",
  "CHAPTER V · ADVICE FROM A CATERPILLAR",
  "CHAPTER VI · PIG AND PEPPER",
  "CHAPTER VII · A MAD TEA-PARTY",
  "CHAPTER VIII · THE QUEEN’S CROQUET-GROUND",
  "CHAPTER IX · THE MOCK TURTLE’S STORY",
  "CHAPTER X · THE LOBSTER QUADRILLE",
  "CHAPTER XI · WHO STOLE THE TARTS?",
  "CHAPTER XII · ALICE’S EVIDENCE",
];

const PLATE_DESCRIPTIONS = {
  "img/p0021-1.jpg": "The White Rabbit",
  "img/p0028-1.png": "Behind the Curtain",
  "img/p0030-1.png": "Drink Me",
  "img/p0035-1.png": "Curiouser and Curiouser",
  "img/p0038-1.png": "The White Rabbit Drops His Fan",
  "img/p0043-1.png": "The Pool of Tears",
  "img/p0046-1.png": "Swimming to Shore",
  "img/p0049-1.png": "The Dodo’s Caucus-Race",
  "img/p0055-1.png": "The Dodo Presents the Thimble",
  "img/p0065-1.png": "Alice in the Rabbit’s House",
  "img/p0068-1.png": "Pat and the Rabbit",
  "img/p0071-1.png": "Bill Up the Chimney",
  "img/p0075-1.png": "The Enormous Puppy",
  "img/p0079-1.jpg": "Advice from a Caterpillar",
  "img/p0083-1.png": "Father William Balancing an Eel",
  "img/p0084-1.jpg": "Father William’s Back-Somersault",
  "img/p0085-1.jpg": "Father William & the Goose",
  "img/p0086-1.jpg": "Father William’s Argument",
  "img/p0097-1.png": "Fish-Footman & Frog-Footman",
  "img/p0101-1.png": "The Duchess’s Kitchen",
  "img/p0108-1.png": "Alice & the Pig-Baby",
  "img/p0111-1.png": "The Cheshire Cat in the Tree",
  "img/p0113-1.png": "The Grinning Cheshire Cat",
  "img/p0117-1.png": "A Mad Tea-Party",
  "img/p0123-1.png": "The Hatter’s Tea-Cup",
  "img/p0130-1.png": "The Dormouse in the Teapot",
  "img/p0133-1.png": "Painting the Roses Red",
  "img/p0137-1.png": "Off With Her Head",
  "img/p0141-1.png": "Playing Croquet with a Flamingo",
  "img/p0148-1.png": "The Cheshire Cat’s Head",
  "img/p0152-1.png": "Alice & the Duchess",
  "img/p0158-1.png": "The Gryphon",
  "img/p0161-1.png": "The Mock Turtle’s Story",
  "img/p0170-1.png": "The Lobster Quadrille",
  "img/p0177-1.png": "Tis the Voice of the Lobster",
  "img/p0186-1.png": "The King & Queen on Their Throne",
  "img/p0190-1.png": "The Hatter’s Evidence",
  "img/p0193-1.png": "The Knave of Hearts",
  "img/p0197-1.png": "Alice Grows in Court",
  "img/p0206-1.png": "The Pack of Cards Rises",
  "img/p0208-1.png": "Waking on the Bank",
};

function smartQuotes(text) {
  let s = text;
  // Fix known 1866 scan artifact: "time'?" -> "time?"
  s = s.replace(/\btime'\?/g, "time?");
  // Convert double quotes carefully: opening after whitespace/start/(/[/—
  s = s.replace(/(^|[\s(\[—–])"/g, "$1“");
  s = s.replace(/"/g, "”");
  // Convert single quotes/apostrophes safely
  s = s.replace(/(^|[\s(\[—–“])'/g, "$1‘");
  s = s.replace(/'/g, "’");
  // Normalize spacing around em-dashes and punctuation
  s = s.replace(/\s*--\s*/g, "—");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function countWords(text) {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

function splitLongParagraph(para, maxWords = 150) {
  if (countWords(para) <= maxWords) return [para];
  const sentences = para.match(/[^.!?]+[.!?]+(?:[”’"'\)]*)\s*/g);
  if (!sentences || sentences.length <= 1) {
    // Fallback for long Victorian single sentences: split cleanly at semicolons/colons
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

/**
 * Stitch paragraphs across printed 1866 page breaks so sentences aren't torn in half,
 * while tracking the cumulative word offset of every John Tenniel illustration.
 */
function extractChapterParagraphsAndPlates(chJson, isChapterOne, lookupPlate) {
  const paragraphs = [];
  const plateAnchors = []; // { wordOffset, illustration }
  let cumulativeWords = 0;
  let pendingTail = "";

  for (const pg of chJson.pages) {
    if (Array.isArray(pg.images) && pg.images.length > 0) {
      for (const im of pg.images) {
        const resolved = lookupPlate(im.src);
        if (resolved) {
          plateAnchors.push({
            wordOffset: cumulativeWords,
            illustration: resolved,
          });
        }
      }
    }

    const rawBlocks = (pg.text || "")
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}/)
      .map((b) => b.replace(/\n+/g, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean);

    for (let idx = 0; idx < rawBlocks.length; idx++) {
      let block = rawBlocks[idx];

      // Drop chapter title blocks like "CHAPTER I." / "Down the rabbit-hole."
      if (/^CHAPTER\s+[IVXLC]+\.?$/i.test(block)) continue;
      if (
        paragraphs.length === 0 &&
        !pendingTail &&
        block.length < 48 &&
        idx <= 1 &&
        /^[A-Z][^.!?]+[.!?]?$/.test(block) &&
        !/["“]/.test(block)
      ) {
        continue;
      }

      // Collapse decorative Victorian asterisk breaks ("**** *** ****")
      if (/^[\*\s]+$/.test(block)) {
        if (pendingTail) {
          paragraphs.push(pendingTail);
          cumulativeWords += countWords(pendingTail);
          pendingTail = "";
        }
        continue;
      }

      // Strip standalone END marker & R. Clay printer colophon at end of Chapter XII
      if (/^(THE END\.?|R\.\s*CLAY,\s*SON,\s*AND\s*TAYLOR.*|PRINTERS,?\s*BREAD\s*STREET\s*HILL\.?)$/i.test(block)) {
        continue;
      }
      block = block
        .replace(/\s*THE END\.?\s*(?:R\.\s*CLAY,\s*SON,\s*AND\s*TAYLOR,\s*PRINTERS,\s*BREAD\s*STREET\s*HILL\.?)?\s*$/i, "")
        .trim();
      if (!block) continue;

      if (pendingTail) {
        // Join hyphenated word split or continuing sentence across printed page break
        if (pendingTail.endsWith("-") && /^[a-z]/.test(block)) {
          pendingTail = `${pendingTail.slice(0, -1)}${block}`;
        } else {
          pendingTail = `${pendingTail} ${block}`;
        }
        // Check if this stitched block ends cleanly or continues to next page
        if (idx === rawBlocks.length - 1 && !/[.!?…]["”’')\]]*$/.test(pendingTail) && !/:—?$/.test(pendingTail)) {
          continue;
        }
        paragraphs.push(pendingTail);
        cumulativeWords += countWords(pendingTail);
        pendingTail = "";
        continue;
      }

      if (idx === rawBlocks.length - 1 && !/[.!?…]["”’')\]]*$/.test(block) && !/:—?$/.test(block)) {
        pendingTail = block;
      } else {
        paragraphs.push(block);
        cumulativeWords += countWords(block);
      }
    }
  }

  if (pendingTail) {
    paragraphs.push(pendingTail);
  }

  // Normalize typography & remove decorative inline star bursts
  const cleaned = paragraphs
    .map((p) => smartQuotes(p))
    .filter((p) => p && !/^[\*\s]+$/.test(p));

  if (isChapterOne) {
    // Seamlessly continue right after studio-narrated Folio III.3
    const startIdx = cleaned.findIndex((p) => /^Either the well was very deep/i.test(p));
    if (startIdx === -1) {
      throw new Error("Could not locate seamless continuation start ('Either the well was very deep') in Chapter I.");
    }
    // Count words skipped (studio opening Folios III.1–III.3) so plate offsets stay aligned
    const skippedWords = cleaned.slice(0, startIdx).reduce((sum, p) => sum + countWords(p), 0);
    const shiftedAnchors = plateAnchors.map((a) => ({
      ...a,
      wordOffset: Math.max(0, a.wordOffset - skippedWords),
    }));
    return {
      paragraphs: cleaned.slice(startIdx),
      plateAnchors: shiftedAnchors,
      skippedWords,
    };
  }

  return {
    paragraphs: cleaned,
    plateAnchors,
    skippedWords: 0,
  };
}

function paginateWithPlates(paragraphs, plateAnchors, isFirstChapterContinuation, targetWords = 148, maxParas = 5) {
  const expanded = [];
  for (const raw of paragraphs) {
    expanded.push(...splitLongParagraph(raw, 150));
  }

  const pickIllustrationForWord = (wordPos) => {
    if (!plateAnchors.length) return undefined;
    let best = plateAnchors[0].illustration;
    for (const anchor of plateAnchors) {
      if (anchor.wordOffset <= wordPos) {
        best = anchor.illustration;
      } else {
        break;
      }
    }
    return best;
  };

  const pages = [];
  let current = [];
  let currentWords = 0;
  let runningWord = 0;
  let pageStartWord = 0;

  for (const p of expanded) {
    const pw = countWords(p);
    if (current.length > 0 && (currentWords + pw > targetWords || current.length >= maxParas)) {
      pages.push({
        isChapterStart: !isFirstChapterContinuation && pages.length === 0,
        illustration: pickIllustrationForWord(pageStartWord + Math.floor(currentWords * 0.4)),
        paragraphs: current,
      });
      pageStartWord = runningWord;
      current = [p];
      currentWords = pw;
    } else {
      current.push(p);
      currentWords += pw;
    }
    runningWord += pw;
  }

  if (current.length > 0) {
    pages.push({
      isChapterStart: !isFirstChapterContinuation && pages.length === 0,
      illustration: pickIllustrationForWord(pageStartWord + Math.floor(currentWords * 0.4)),
      paragraphs: current,
    });
  }

  return pages;
}

const credits = JSON.parse(fs.readFileSync(path.join(BOOK_DIR, "credits.json"), "utf8"));
const resolvedMap = JSON.parse(fs.readFileSync(RESOLVED_IMAGES_PATH, "utf8"));

const creditByPath = new Map();
for (const f of credits.files) {
  creditByPath.set(f.path, f);
}

const makePlateLookup = (roman) => (imgRelPath) => {
  const credit = creditByPath.get(imgRelPath);
  if (!credit) return null;
  const m = credit.source.match(/\/wiki\/(.+)$/);
  if (!m) return null;
  const fileKey = decodeURIComponent(m[1]).replace(/_/g, " ");
  const resolved =
    resolvedMap[fileKey] ||
    resolvedMap[decodeURIComponent(m[1])];
  if (!resolved?.url) return null;

  const cleanUrl = resolved.url.split("?")[0];
  const desc = PLATE_DESCRIPTIONS[imgRelPath] || `Plate for Ch. ${roman}`;
  return {
    url: cleanUrl,
    sourceUrl: credit.source,
    label: `CH. ${roman}`,
    title: `John Tenniel · 1866 · ${desc}`,
    alt: `Original 1866 John Tenniel wood-engraved illustration: ${desc} (Alice's Adventures in Wonderland, Chapter ${roman}).`,
    attribution: "Sir John Tenniel (1820–1914), 1866 · Public domain · Wikimedia Commons",
    isChapterSpecific: true,
  };
};

const chapters = [];
let totalWords = 0;
let totalPages = 0;
let totalStudioWords = 0;

for (let i = 0; i < 12; i++) {
  const roman = ROMAN_NUMERALS[i];
  const chapterFile = path.join(BOOK_DIR, "chapters", `${String(i + 2).padStart(2, "0")}.json`);
  const chJson = JSON.parse(fs.readFileSync(chapterFile, "utf8"));

  const { paragraphs, plateAnchors, skippedWords } = extractChapterParagraphsAndPlates(
    chJson,
    i === 0,
    makePlateLookup(roman)
  );
  totalStudioWords += skippedWords;

  if (paragraphs.length === 0) {
    throw new Error(`Chapter ${i + 1} produced zero paragraphs!`);
  }
  if (plateAnchors.length === 0) {
    throw new Error(`Chapter ${i + 1} has zero John Tenniel plates!`);
  }

  const pages = paginateWithPlates(paragraphs, plateAnchors, i === 0);
  const chapterWords = paragraphs.reduce((sum, p) => sum + countWords(p), 0);
  totalWords += chapterWords;
  totalPages += pages.length;

  chapters.push({
    chapterNumber: i + 1,
    roman,
    chapterTitle: CHAPTER_TITLES[i],
    wordCount: chapterWords,
    illustration: plateAnchors[0].illustration,
    pages,
  });
}

const payload = {
  bookId: "03_alice_in_wonderland",
  title: "Alice’s Adventures in Wonderland",
  author: "Lewis Carroll",
  year: "1865",
  gutenbergId: 11,
  sourceNote: "Complete unabridged 1866 Macmillan edition (Chapters I–XII, Wikisource scan) with 41 original Sir John Tenniel wood-engravings from Wikimedia Commons.",
  narratorVoiceName: "Kore",
  dialogueVoices: ["Leda", "Puck"],
  music: {
    url: "./books/alice-1866/audio/fairytale-waltz.mp3",
    mood: "whimsical Victorian storybook waltz, soft and lyric-free",
    loop: true,
    duckVolume: 0.18,
    attribution: "Fairytale Waltz — Kevin MacLeod (incompetech.com) · CC BY 3.0 · Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Fairytale_Waltz_(ISRC_USUAN1100232).mp3",
    license: "CC BY 3.0",
    sha256: "d92096ef844e9e25d1d3d796f2f4c6b21d2e684af15c9d959699b17d3c96e834",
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
console.log(`Total novel words: ${totalWords + totalStudioWords} (${totalStudioWords} studio opening + ${totalWords} continuation)`);
console.log(`Ch I first continuation para: ${chapters[0].pages[0].paragraphs[0].slice(0, 120)}...`);
console.log(`Ch I plates across pages: ${[...new Set(chapters[0].pages.map(p => p.illustration?.title))].join(" | ")}`);
console.log(`Ch XII final para: ${chapters[11].pages.at(-1).paragraphs.at(-1).slice(-140)}`);
