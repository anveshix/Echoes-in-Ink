import fs from "node:fs";
import path from "node:path";

const TXT_PATH = path.resolve(".tmp_pg2500.txt");
const OUT_PATH = path.resolve("public/assets/books/siddhartha_full.json");

const ROMANS = [
  "I", "II", "III", "IV", "V", "VI",
  "VII", "VIII", "IX", "X", "XI", "XII",
];

const CHAPTER_SPECS = [
  {
    key: "THE SON OF THE BRAHMAN",
    part: "Part One",
    title: "THE SON OF THE BRAHMAN",
    plate: {
      url: "./books/siddhartha-1922/img/01-brahmin-son.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. I",
      title: "Fine-Press Folio · The Son of the Brahman by the River",
      alt: "Archival pen-and-ink and watercolour folio plate of young Siddhartha and his friend Govinda beside the sacred river beneath a spreading banyan tree at dawn.",
      attribution:
        "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Public-Domain Text (PG #2500)",
      blendMode: "normal",
    },
  },
  {
    key: "WITH THE SAMANAS",
    part: "Part One",
    title: "WITH THE SAMANAS",
    plate: {
      url: "./books/siddhartha-1922/img/02-samanas-forest.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. II",
      title: "Fine-Press Folio · Wandering with the Samanas",
      alt: "Archival pen-and-ink and watercolour folio plate of ascetic Samana wanderers passing along a sunlit Indian forest path with earthen alms bowls.",
      attribution:
        "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Public-Domain Text (PG #2500)",
      blendMode: "normal",
    },
  },
  {
    key: "GOTAMA",
    part: "Part One",
    title: "GOTAMA",
    plate: {
      url: "./books/siddhartha-1922/img/03-gotama-sarnath.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Gautama_Buddha_delivering_his_first_sermon_to_his_first_five_disciples.jpg",
      label: "CH. III",
      title: "Archival Plate · Gotama Teaching in the Grove",
      alt: "Historical painting of Gautama Buddha teaching serenely beneath a flowering tree surrounded by attentive monks and deer in a peaceful grove.",
      attribution:
        "Wikimedia Commons · CC BY-SA 3.0 · Gautama Buddha Delivering His First Sermon (Sarnath)",
      blendMode: "normal",
    },
  },
  {
    key: "AWAKENING",
    part: "Part One",
    title: "AWAKENING",
    plate: {
      url: "./books/siddhartha-1922/img/04-awakening-ganges.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Thomas_Daniell_-_Fakir%27s_Rock_at_Sultanganj,_on_the_Ganges_River_-_B1977.14.6141_-_Yale_Center_for_British_Art.jpg",
      label: "CH. IV",
      title: "Thomas Daniell · Sacred Island on the Ganges",
      alt: "Historical oil landscape by Thomas Daniell showing morning light over a tree-crowned sacred island on the wide Ganges river.",
      attribution:
        "Thomas Daniell (1749–1840) · Yale Center for British Art · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
    },
  },
  {
    key: "KAMALA",
    part: "Part Two",
    title: "KAMALA",
    plate: {
      url: "./books/siddhartha-1922/img/05-kamala-garden.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. V",
      title: "Fine-Press Folio · Kamala’s Pleasure Grove",
      alt: "Archival pen-and-ink and watercolour folio plate of Kamala’s serene walled lotus garden with arched pavilion, flowering trees, and stone steps.",
      attribution:
        "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Public-Domain Text (PG #2500)",
      blendMode: "normal",
    },
  },
  {
    key: "WITH THE CHILDLIKE PEOPLE",
    part: "Part Two",
    title: "WITH THE CHILDLIKE PEOPLE",
    plate: {
      url: "./books/siddhartha-1922/img/06-childlike-people-bazaar.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Painting_of_Maharaja_Ranjit_Singh_in_a_bazaar,_circa_late-19th_century_to_1920.jpg",
      label: "CH. VI",
      title: "Historical Indian Painting · The Merchant’s Bazaar",
      alt: "Late 19th-century Indian painting of a bustling sunlit merchant bazaar lined with textiles, spice vessels, and townsfolk in lively trade.",
      attribution:
        "Indian School, c. 1890–1920 · Public Domain via Wikimedia Commons",
      blendMode: "normal",
    },
  },
  {
    key: "SANSARA",
    part: "Part Two",
    title: "SANSARA",
    plate: {
      url: "./books/siddhartha-1922/img/07-samsara-songbird.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. VII",
      title: "Fine-Press Folio · The Golden Cage & Sansara",
      alt: "Archival pen-and-ink and watercolour folio plate of a gilded birdcage beside an ornate merchant courtyard, dice, and falling autumn mango leaves.",
      attribution:
        "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Public-Domain Text (PG #2500)",
      blendMode: "normal",
    },
  },
  {
    key: "BY THE RIVER",
    part: "Part Two",
    title: "BY THE RIVER",
    plate: {
      url: "./books/siddhartha-1922/img/08-by-the-river-benares.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Thomas_Daniell_-_Near_Ramnagur,_Benares_-_B2000.6.19_-_Yale_Center_for_British_Art.jpg",
      label: "CH. VIII",
      title: "Thomas Daniell · Still Waters Near Benares",
      alt: "Historical watercolour by Thomas Daniell depicting calm reflective river waters, overhanging trees, and distant shoreline sanctuaries in India.",
      attribution:
        "Thomas Daniell (1749–1840) · Yale Center for British Art · Public Domain via Wikimedia Commons",
      blendMode: "normal",
    },
  },
  {
    key: "THE FERRYMAN",
    part: "Part Two",
    title: "THE FERRYMAN",
    plate: {
      url: "./books/siddhartha-1922/img/09-ferryman-river.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. IX",
      title: "Fine-Press Folio · Vasudeva’s Wooden Ferry",
      alt: "Archival pen-and-ink and watercolour folio plate of Vasudeva and Siddhartha poling a weathered wooden ferryboat across a wide golden Indian river.",
      attribution:
        "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Public-Domain Text (PG #2500)",
      blendMode: "normal",
    },
  },
  {
    key: "THE SON",
    part: "Part Two",
    title: "THE SON",
    plate: {
      url: "./books/siddhartha-1922/img/10-the-son-gumti.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Thomas_Daniell_-_Gumti_River,_Upper_India_-_B2000.6.23_-_Yale_Center_for_British_Art.jpg",
      label: "CH. X",
      title: "Thomas Daniell · Riverbank in Upper India",
      alt: "Historical watercolour by Thomas Daniell depicting a tranquil bend of the Gumti River in Upper India with shaded banks and small riverside dwellings.",
      attribution:
        "Thomas Daniell (1749–1840) · Yale Center for British Art · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
    },
  },
  {
    key: "OM",
    part: "Part Two",
    title: "OM",
    plate: {
      url: "./books/siddhartha-1922/img/11-om-river.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. XI",
      title: "Fine-Press Folio · Listening to the River’s Om",
      alt: "Archival pen-and-ink and watercolour folio plate of two elders seated serenely beside luminous flowing river ripples reflecting sky, lotus, and timeless stillness.",
      attribution:
        "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Public-Domain Text (PG #2500)",
      blendMode: "normal",
    },
  },
  {
    key: "GOVINDA",
    part: "Part Two",
    title: "GOVINDA",
    plate: {
      url: "./books/siddhartha-1922/img/12-govinda-padmapani.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Bodhisattva_Padmapani,_cave_1,_Ajanta,_India.jpg",
      label: "FINALE",
      title: "Ajanta Cave I · The Serene Smile of Compassion",
      alt: "Classical fifth-century Ajanta Cave mural of Bodhisattva Padmapani holding a lotus with a calm, luminous expression of compassion and unity.",
      attribution:
        "Ajanta Caves, Cave 1 (c. 5th century CE) · Public Domain via Wikimedia Commons",
      blendMode: "normal",
    },
  },
];

function cleanParagraph(raw) {
  return raw
    .replace(/\r?\n/g, " ")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/\s+--\s+/g, "—")
    .replace(/--/g, "—")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function countWords(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function splitLongParagraph(p, maxWords = 132) {
  if (countWords(p) <= maxWords) return [p];
  const sentences = p.match(/[^.!?]+[.!?]+["”’)]*|\S+$/g) || [p];
  const chunks = [];
  let current = "";
  for (const s of sentences) {
    const piece = s.trim();
    if (!piece) continue;
    if (!current) {
      current = piece;
    } else if (countWords(current + " " + piece) <= maxWords) {
      current = `${current} ${piece}`;
    } else {
      chunks.push(current);
      current = piece;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function paginateParagraphs(paragraphs, targetWords = 108, maxWords = 140, maxParas = 4) {
  const expanded = paragraphs.flatMap((p) => splitLongParagraph(p, 130));
  const pages = [];
  let bucket = [];
  let bucketWords = 0;

  for (const p of expanded) {
    const wc = countWords(p);
    if (
      bucket.length > 0 &&
      (bucketWords + wc > maxWords || bucket.length >= maxParas || bucketWords >= targetWords)
    ) {
      pages.push({ isChapterStart: pages.length === 0, paragraphs: bucket });
      bucket = [p];
      bucketWords = wc;
    } else {
      bucket.push(p);
      bucketWords += wc;
    }
  }
  if (bucket.length > 0) {
    pages.push({ isChapterStart: pages.length === 0, paragraphs: bucket });
  }
  return pages;
}

const rawText = fs.readFileSync(TXT_PATH, "utf8");
const allLines = rawText.split(/\r?\n/);

const bodyStartIdx = allLines.findIndex(
  (l, idx) => idx > 55 && l.trim() === "THE SON OF THE BRAHMAN"
);
const bodyEndIdx = allLines.findIndex((l) =>
  l.includes("*** END OF THE PROJECT GUTENBERG EBOOK SIDDHARTHA ***")
);

if (bodyStartIdx === -1 || bodyEndIdx === -1) {
  throw new Error(`Could not locate Siddhartha text boundaries: start=${bodyStartIdx}, end=${bodyEndIdx}`);
}

const bodyLines = allLines.slice(bodyStartIdx, bodyEndIdx);

// Find each chapter heading line sequentially inside bodyLines
const headingIndices = [];
let scanFrom = 0;
for (let i = 0; i < CHAPTER_SPECS.length; i++) {
  const spec = CHAPTER_SPECS[i];
  const found = bodyLines.findIndex(
    (line, idx) => idx >= scanFrom && line.trim() === spec.key
  );
  if (found === -1) {
    throw new Error(`Could not locate chapter ${i + 1}: ${spec.key}`);
  }
  headingIndices.push(found);
  scanFrom = found + 1;
}

const chapters = [];
let totalPages = 0;
let totalWords = 0;

for (let i = 0; i < CHAPTER_SPECS.length; i++) {
  const spec = CHAPTER_SPECS[i];
  const from = headingIndices[i] + 1;
  const to = i + 1 < headingIndices.length ? headingIndices[i + 1] : bodyLines.length;
  const rawBlock = bodyLines.slice(from, to).join("\n");

  const paragraphs = rawBlock
    .split(/\n\s*\n+/)
    .map(cleanParagraph)
    .filter(
      (p) =>
        p.length > 0 &&
        p !== "FIRST PART" &&
        p !== "SECOND PART" &&
        !/^Dedicated to Romain Rolland/i.test(p) &&
        !/^Project Gutenberg|\*\*\* END/i.test(p)
    );

  if (paragraphs.length === 0) {
    throw new Error(`Chapter ${i + 1} (${spec.title}) parsed 0 paragraphs`);
  }

  const roman = ROMANS[i];
  const chapterTitle = `CHAPTER ${roman} · ${spec.title}`;
  const pages = paginateParagraphs(paragraphs, 108, 140, 4);
  pages[0].isChapterStart = true;

  const wordCount = paragraphs.reduce((acc, p) => acc + countWords(p), 0);

  chapters.push({
    chapterNumber: i + 1,
    roman,
    chapterTitle,
    wordCount,
    illustration: {
      ...spec.plate,
      isChapterSpecific: true,
    },
    pages,
  });

  totalPages += pages.length;
  totalWords += wordCount;
}

const output = {
  bookId: "07_siddhartha",
  title: "Siddhartha",
  author: "Hermann Hesse",
  year: "1922",
  gutenbergId: 2500,
  sourceNote:
    "Complete unabridged English edition of Hermann Hesse’s Siddhartha (1922; Project Gutenberg #2500, public domain). Illustrated across all twelve chapters with six bespoke fine-press pen-and-ink & watercolour plates and six historical Indian & Buddhist artworks from the Yale Center for British Art and Wikimedia Commons.",
  narratorVoiceName: "Kore",
  dialogueVoices: ["Orus", "Aoede"],
  music: {
    url: "./books/siddhartha-1922/audio/meditation-impromptu-02.mp3",
    mood: "serene meditative river piano & harmonic contemplation, calm and lyric-free",
    loop: true,
    duckVolume: 0.18,
    attribution:
      "Meditation Impromptu 02 — Kevin MacLeod (incompetech.com) · CC BY 3.0 · Wikimedia Commons",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Meditation_Impromptu_02_(ISRC_USUAN1100162).mp3",
    license: "CC BY 3.0",
    sha256: "4e7ead76cfdda0979ff7d771fbbc3dbb312ca80ce25b78f3cdcaef07fcc7c2da",
  },
  totalChapters: chapters.length,
  continuationPages: totalPages,
  continuationWords: totalWords,
  chapters,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2));

const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
console.log(`Saved ${OUT_PATH} (${kb} KB)`);
console.log(`Chapters: ${chapters.length}`);
console.log(`Total pages: ${totalPages}`);
console.log(`Total words: ${totalWords}`);
console.log(`Ch I opening: ${chapters[0].pages[0].paragraphs[0].slice(0, 110)}`);
console.log(`Ch XII closing: ${chapters[11].pages.at(-1).paragraphs.at(-1).slice(-120)}`);
