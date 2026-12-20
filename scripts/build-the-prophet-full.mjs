import fs from "node:fs";
import path from "node:path";

const HTML_PATH = path.resolve(".tmp_pg58585.html");
const OUT_PATH = path.resolve("public/assets/books/the_prophet_full.json");

const ROMANS = [
  "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
  "XXI", "XXII", "XXIII", "XXIV", "XXV", "XXVI", "XXVII", "XXVIII",
];

const PLATES = {
  cover: {
    url: "./books/the-prophet-1923/img/cover.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "1923 COVER",
    title: "Kahlil Gibran · 1923 First-Edition Cover",
    alt: "Original 1923 Alfred A. Knopf black linen cover stamped in antique gold with Kahlil Gibran's emblem of rising figures cradled in a hand.",
    attribution: "Kahlil Gibran, 1923 · Public domain · Alfred A. Knopf / Project Gutenberg #58585",
    blendMode: "normal",
  },
  portrait: {
    url: "./books/the-prophet-1923/img/0007.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Kahlil_Gibran_-_The_Prophet_01.png",
    label: "FRONTISPIECE",
    title: "Kahlil Gibran · 1923 Frontispiece Portrait",
    alt: "Original 1923 graphite frontispiece portrait drawing by Kahlil Gibran.",
    attribution: "Kahlil Gibran, 1923 · Public domain · Project Gutenberg #58585",
    blendMode: "normal",
  },
  borzoi: {
    url: "./books/the-prophet-1923/img/0008.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "1923 COLOPHON",
    title: "Alfred A. Knopf · 1923 Borzoi Emblem",
    alt: "Original 1923 woodcut publisher colophon of a borzoi beneath birds and forest foliage.",
    attribution: "Alfred A. Knopf 1923 Edition · Public domain · Project Gutenberg #58585",
    blendMode: "normal",
  },
  hamsa: {
    url: "./books/the-prophet-1923/img/0134.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Kahlil_Gibran_-_The_Prophet_12.png",
    label: "1923 PLATE",
    title: "Kahlil Gibran · 1923 · The Winged Hand",
    alt: "Original 1923 charcoal drawing by Kahlil Gibran depicting a serene winged hand with an eye encircled by floating souls.",
    attribution: "Kahlil Gibran, 1923 · Public domain · Project Gutenberg #58585",
    blendMode: "normal",
  },
  ship: {
    url: "./books/the-prophet-1923/img/ship-orphalese.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE I",
    title: "Fine-Press Folio · The Ship of Orphalese",
    alt: "Fine-press ink and watercolour plate of a wooden sailing ship gliding toward the sunlit harbor of Orphalese.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  cedar: {
    url: "./books/the-prophet-1923/img/cedar-temple.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE II",
    title: "Fine-Press Folio · Pillars & Cedars",
    alt: "Fine-press ink and watercolour plate of Lebanese cedars beside two carved stone temple pillars standing apart.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  bow: {
    url: "./books/the-prophet-1923/img/golden-bow.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE III",
    title: "Fine-Press Folio · The Cedarwood Bow",
    alt: "Fine-press ink and watercolour plate of a cedarwood bow resting beside blossoming almond branches before an arched sunlit window.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  potter: {
    url: "./books/the-prophet-1923/img/potter-loom.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE IV",
    title: "Fine-Press Folio · Amphora, Spindle & Scales",
    alt: "Fine-press ink and watercolour still life of an artisan table holding a clay amphora, olive branches, wooden spindle, brass scales, and oil lamp.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  hearth: {
    url: "./books/the-prophet-1923/img/olive-hearth.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE V",
    title: "Fine-Press Folio · Terrace Beneath the Olive",
    alt: "Fine-press ink and watercolour plate of a Mediterranean stone terrace set with rustic bread, figs, grapes, and ceramic cups beneath an olive tree.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  courtyard: {
    url: "./books/the-prophet-1923/img/lantern-courtyard.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE VI",
    title: "Fine-Press Folio · Lantern & Courtyard",
    alt: "Fine-press ink and watercolour plate of a moonlit Mediterranean stone courtyard with marble fountain, jasmine vines, and glowing brass lantern.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  desert: {
    url: "./books/the-prophet-1923/img/desert-dawn.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE VII",
    title: "Fine-Press Folio · The Winding Road at Dawn",
    alt: "Fine-press ink and watercolour plate of a winding path curving over golden desert hills beneath a lone cypress and rising sun.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  lotus: {
    url: "./books/the-prophet-1923/img/lotus-star.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE VIII",
    title: "Fine-Press Folio · Lotus & Morning Star",
    alt: "Fine-press ink and watercolour plate of a luminous lotus opening over calm twilight water beneath a golden morning star and swallows.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  peaks: {
    url: "./books/the-prophet-1923/img/starlit-peaks.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "PLATE IX",
    title: "Fine-Press Folio · Starlit Peaks of Lebanon",
    alt: "Fine-press ink and watercolour plate of quiet snow-dusted mountain peaks beneath constellations and a distant sanctuary light.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
  farewell: {
    url: "./books/the-prophet-1923/img/farewell-sunset.jpg",
    sourceUrl: "https://www.gutenberg.org/ebooks/58585",
    label: "FINALE",
    title: "Fine-Press Folio · Sailing Into the Mist",
    alt: "Fine-press ink and watercolour plate of a lone wooden ship departing across golden sunset water as doves rise from the stone quay.",
    attribution: "Echoes in Ink Folio Edition · Paired with 1923 Public-Domain Text",
    blendMode: "normal",
  },
};

const CHAPTER_SPECS = [
  { title: "THE COMING OF THE SHIP", match: /^Almustafa, the chosen and the beloved/, plate: "ship" },
  { title: "ON LOVE", match: /^Then said Almitra, Speak to us of Love/, plate: "portrait" },
  { title: "ON MARRIAGE", match: /^Then Almitra spoke again and said, And what of Marriage/, plate: "cedar" },
  { title: "ON CHILDREN", match: /^And a woman who held a babe against her bosom said, Speak to us of Children/, plate: "bow" },
  { title: "ON GIVING", match: /^Then said a rich man, Speak to us of Giving/, plate: "hearth" },
  { title: "ON EATING AND DRINKING", match: /^Then an old man, a keeper of an inn, said, Speak to us of Eating and Drinking/, plate: "potter" },
  { title: "ON WORK", match: /^Then a ploughman said, Speak to us of Work/, plate: "desert" },
  { title: "ON JOY AND SORROW", match: /^Then a woman said, Speak to us of Joy and Sorrow/, plate: "courtyard" },
  { title: "ON HOUSES", match: /^Then a mason came forth and said, Speak to us of Houses/, plate: "cedar" },
  { title: "ON CLOTHES", match: /^And the weaver said, Speak to us of Clothes/, plate: "potter" },
  { title: "ON BUYING AND SELLING", match: /^And a merchant said, Speak to us of Buying and Selling/, plate: "hearth" },
  { title: "ON CRIME AND PUNISHMENT", match: /^Then one of the judges of the city stood forth and said, Speak to us of Crime and Punishment/, plate: "peaks" },
  { title: "ON LAWS", match: /^Then a lawyer said, But what of our Laws/, plate: "borzoi" },
  { title: "ON FREEDOM", match: /^And an orator said, Speak to us of Freedom/, plate: "desert" },
  { title: "ON REASON AND PASSION", match: /^And the priestess spoke again and said: Speak to us of Reason and Passion/, plate: "lotus" },
  { title: "ON PAIN", match: /^And a woman spoke, saying, Tell us of Pain/, plate: "courtyard" },
  { title: "ON SELF-KNOWLEDGE", match: /^And a man said, Speak to us of Self-Knowledge/, plate: "portrait" },
  { title: "ON TEACHING", match: /^Then said a teacher, Speak to us of Teaching/, plate: "bow" },
  { title: "ON FRIENDSHIP", match: /^And a youth said, Speak to us of Friendship/, plate: "hearth" },
  { title: "ON TALKING", match: /^And then a scholar said, Speak of Talking/, plate: "potter" },
  { title: "ON TIME", match: /^And an astronomer said, Master, what of Time/, plate: "peaks" },
  { title: "ON GOOD AND EVIL", match: /^And one of the elders of the city said, Speak to us of Good and Evil/, plate: "borzoi" },
  { title: "ON PRAYER", match: /^Then a priestess said, Speak to us of Prayer/, plate: "courtyard" },
  { title: "ON PLEASURE", match: /^Then a hermit, who visited the city once a year, came forth and said, Speak to us of Pleasure/, plate: "desert" },
  { title: "ON BEAUTY", match: /^And a poet said, Speak to us of Beauty/, plate: "lotus" },
  { title: "ON RELIGION", match: /^And an old priest said, Speak to us of Religion/, plate: "cedar" },
  { title: "ON DEATH", match: /^Then Almitra spoke, saying, We would ask now of Death/, plate: "hamsa" },
  { title: "THE FAREWELL", match: /^And now it was evening\./, plate: "farewell" },
];

function decodeEntities(str) {
  return str
    .replace(/&rsquo;/g, "’")
    .replace(/&lsquo;/g, "‘")
    .replace(/&rdquo;/g, "”")
    .replace(/&ldquo;/g, "“")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanTypography(text) {
  return text
    .replace(/^A\s+lmustafa\b/, "Almustafa")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s*—\s*/g, "—")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function countWords(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function splitLongParagraph(p, maxWords = 130) {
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

function paginateParagraphs(paragraphs, targetWords = 110, maxWords = 140, maxParas = 4) {
  const expanded = paragraphs.flatMap((p) => splitLongParagraph(p, 125));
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

const html = fs.readFileSync(HTML_PATH, "utf8");
const rawParas = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
  .map((m) => cleanTypography(decodeEntities(m[1])))
  .filter((t) => t.length > 0);

// Locate all 28 chapter start indices sequentially
const startIndices = [];
let cursor = 0;
for (let i = 0; i < CHAPTER_SPECS.length; i++) {
  const spec = CHAPTER_SPECS[i];
  const found = rawParas.findIndex((p, idx) => idx >= cursor && spec.match.test(p));
  if (found === -1) {
    throw new Error(`Could not locate chapter ${i + 1}: ${spec.title}`);
  }
  startIndices.push(found);
  cursor = found + 1;
}

const chapters = [];
let totalPages = 0;
let totalWords = 0;

for (let i = 0; i < CHAPTER_SPECS.length; i++) {
  const spec = CHAPTER_SPECS[i];
  const from = startIndices[i];
  const to = i + 1 < startIndices.length ? startIndices[i + 1] : rawParas.length;
  const slice = rawParas
    .slice(from, to)
    .filter((p) => !/^\[?Illustration|^Project Gutenberg|\*\*\* END/i.test(p));

  const roman = ROMANS[i];
  const chapterTitle =
    i === 0
      ? `CHAPTER ${roman} · ${spec.title}`
      : i === 27
      ? `CHAPTER ${roman} · ${spec.title}`
      : `CHAPTER ${roman} · ${spec.title}`;

  const pages = paginateParagraphs(slice, 105, 138, 4);
  pages[0].isChapterStart = i !== 0;

  const wordCount = slice.reduce((acc, p) => acc + countWords(p), 0);
  const plateObj = PLATES[spec.plate];

  chapters.push({
    chapterNumber: i + 1,
    roman,
    chapterTitle,
    wordCount,
    illustration: {
      ...plateObj,
      label: i === 27 ? "FINALE" : `CH. ${roman}`,
      isChapterSpecific: true,
    },
    pages,
  });

  totalPages += pages.length;
  totalWords += wordCount;
}

const output = {
  bookId: "06_the_prophet",
  title: "The Prophet",
  author: "Kahlil Gibran",
  year: "1923",
  gutenbergId: 58585,
  sourceNote:
    "Complete unabridged 1923 Alfred A. Knopf English edition via Project Gutenberg #58585 (public domain). Includes Kahlil Gibran’s original 1923 cover, frontispiece portrait, Knopf colophon, and Winged Hand plate paired with cohesive fine-press ink-and-watercolour folios.",
  narratorVoiceName: "Kore",
  dialogueVoices: ["Orus", "Aoede"],
  music: {
    url: "./books/the-prophet-1923/audio/meditation-impromptu.mp3",
    mood: "serene contemplative piano meditation, luminous and lyric-free",
    loop: true,
    duckVolume: 0.18,
    attribution:
      "Meditation Impromptu 01 — Kevin MacLeod (incompetech.com) · CC BY 3.0 · Wikimedia Commons",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Meditation_Impromptu_01_(ISRC_USUAN1100163).mp3",
    license: "CC BY 3.0",
    sha256: "ac1332a12fe020cbeee206c7f33a82e29109d5ce63636e3302454e3bdfc36187",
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
console.log(`Ch I opening: ${chapters[0].pages[0].paragraphs[0].slice(0, 90)}`);
console.log(`Ch XXVIII closing: ${chapters[27].pages.at(-1).paragraphs.at(-1)}`);
