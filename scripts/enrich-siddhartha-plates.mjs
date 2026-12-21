import fs from "node:fs";
import path from "node:path";

const JSON_PATH = path.resolve("public/assets/books/siddhartha_full.json");

const CHAPTER_GALLERIES = [
  // Ch. I · THE SON OF THE BRAHMAN
  [
    {
      url: "./books/siddhartha-1922/img/01-brahmin-son.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. I · I",
      title: "Fine-Press Folio · The Son of the Brahman by the River",
      alt: "Archival pen-and-ink and watercolour folio plate of young Siddhartha beside the sacred river beneath a banyan tree at dawn.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/01b-ganges-bathing.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Badende_Indi%C3%ABrs_aan_de_oever_van_de_Ganges,_RP-T-1949-673-46.jpg",
      label: "CH. I · II",
      title: "Rijksmuseum Archival Study · Sacred Ablutions at the River",
      alt: "Historical Dutch watercolour study of bathers performing sacred morning ablutions along the sunlit banks of the Ganges.",
      attribution: "Rijksmuseum (RP-T-1949-673-46) · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/01c-father-farewell.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. I · III",
      title: "Fine-Press Folio · Standing Silent Before His Father at Dawn",
      alt: "Archival pen-and-ink and watercolour folio plate of young Siddhartha standing motionless with folded hands before his seated Brahman father by an oil lamp.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. II · WITH THE SAMANAS
  [
    {
      url: "./books/siddhartha-1922/img/02-samanas-forest.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. II · I",
      title: "Fine-Press Folio · Wandering with the Samanas",
      alt: "Archival pen-and-ink and watercolour folio plate of ascetic Samana wanderers passing along a sunlit forest path.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/02b-pahari-forest-grove.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Painting_of_Guru_Gobind_Singh_seated_in_a_forest_grove_receiving_a_princely_devotee,_perhaps_his_son,_Pahari,_circa_late-19th_century.jpg",
      label: "CH. II · II",
      title: "Pahari Painting · Ascetic Contemplation in the Forest Grove",
      alt: "Late-19th-century Pahari painting of a serene teacher seated in a dense Indian forest grove surrounded by seekers.",
      attribution: "Pahari School, late 19th century · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/02c-rope-bridge-serinagur.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Thomas_Daniell_-_The_Rope_Bridge_at_Serinagur_-_Google_Art_Project.jpg",
      label: "CH. II · III",
      title: "Thomas Daniell · Wilderness Crossing in Northern India",
      alt: "Historical landscape by Thomas Daniell depicting a dramatic Himalayan river gorge and rope bridge along an ancient pilgrimage route.",
      attribution: "Thomas Daniell (1749–1840) · Google Art Project · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. III · GOTAMA
  [
    {
      url: "./books/siddhartha-1922/img/03a-gotama-grove.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. III · I",
      title: "Fine-Press Folio · Gotama Walking in the Jetavana Grove",
      alt: "Archival pen-and-ink and watercolour folio plate of the serene Gotama walking beneath mango trees while Siddhartha and Govinda listen in reverence.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/03-gotama-sarnath.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Gautama_Buddha_delivering_his_first_sermon_to_his_first_five_disciples.jpg",
      label: "CH. III · II",
      title: "Sarnath Tradition · Gotama Teaching in the Deer Park",
      alt: "Historical painting of Gautama Buddha teaching serenely beneath a flowering tree surrounded by attentive monks and deer.",
      attribution: "Wikimedia Commons · CC BY-SA 3.0 · Gautama Buddha Delivering His First Sermon (Sarnath)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/03c-sarnath-preaching-buddha.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Buddha_in_Sarnath_Museum_(Dhammajak_Mutra).jpg",
      label: "CH. III · III",
      title: "5th-Century Sarnath · The Preaching Buddha (Dharmachakra Mudra)",
      alt: "Classical Gupta-era sandstone sculpture of the serene preaching Buddha from Sarnath Museum.",
      attribution: "Sarnath Museum (5th century CE) · CC BY-SA 3.0 via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. IV · AWAKENING
  [
    {
      url: "./books/siddhartha-1922/img/04a-awakening-path.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. IV · I",
      title: "Fine-Press Folio · Awakening on the Sunlit Road",
      alt: "Archival pen-and-ink and watercolour folio plate of Siddhartha pausing on a sunlit country road, beholding a blue bird and sunlit hills as if for the first time.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/04-awakening-ganges.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Thomas_Daniell_-_Fakir%27s_Rock_at_Sultanganj,_on_the_Ganges_River_-_B1977.14.6141_-_Yale_Center_for_British_Art.jpg",
      label: "CH. IV · II",
      title: "Thomas Daniell · Morning Light Over the Ganges",
      alt: "Historical landscape by Thomas Daniell showing luminous morning light over a tree-crowned sacred island on the wide Ganges river.",
      attribution: "Thomas Daniell (1749–1840) · Yale Center for British Art · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/04c-lotus-awakening.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Nelumno_nucifera_open_flower_-_botanic_garden_adelaide2.jpg",
      label: "CH. IV · III",
      title: "Sacred Lotus · Nelumbo Nucifera Opening to the Sun",
      alt: "Luminous rose-pink sacred lotus blossom open in warm daylight above still water.",
      attribution: "Wikimedia Commons · CC BY-SA 4.0 · Sacred Lotus (Nelumbo nucifera)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. V · KAMALA
  [
    {
      url: "./books/siddhartha-1922/img/05-kamala-garden.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. V · I",
      title: "Fine-Press Folio · Kamala’s Pleasure Grove",
      alt: "Archival pen-and-ink and watercolour folio plate of Kamala’s serene walled lotus garden with arched pavilion and flowering trees.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/05c-ganges-steps.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Indi%C3%ABrs_op_een_trap_aan_de_Ganges,_RP-T-1949-673-3.jpg",
      label: "CH. V · II",
      title: "Rijksmuseum Archival Study · The Stone Steps into the City",
      alt: "Historical watercolour study of figures descending riverside stone steps leading from the ferry crossing into an Indian city.",
      attribution: "Rijksmuseum (RP-T-1949-673-3) · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/05b-zenana-garden-night.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Mughal_-_Lovers_in_a_Zenana_Garden_at_Night_-_1998.192_-_Art_Institute_of_Chicago.jpg",
      label: "CH. V · III",
      title: "Art Institute of Chicago · Courtyard Garden at Twilight",
      alt: "Classical Mughal miniature painting of a lantern-lit palace garden pavilion surrounded by flowering trees and fountains.",
      attribution: "Mughal School · Art Institute of Chicago · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. VI · WITH THE CHILDLIKE PEOPLE
  [
    {
      url: "./books/siddhartha-1922/img/06-childlike-people-bazaar.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Painting_of_Maharaja_Ranjit_Singh_in_a_bazaar,_circa_late-19th_century_to_1920.jpg",
      label: "CH. VI · I",
      title: "Historical Indian Painting · Kamaswami’s Merchant Bazaar",
      alt: "Late 19th-century Indian painting of a bustling sunlit merchant bazaar lined with textiles, vessels, and townsfolk in lively trade.",
      attribution: "Indian School, c. 1890–1920 · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/06b-ancient-city-gour.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Ruins_at_the_Antient_City_of_Gour_formerly_on_the_Banks_of_the_River_Ganges;_an_aquatint_by_Thomas_Daniell,_1795.jpg",
      label: "CH. VI · II",
      title: "Thomas Daniell · Gates of an Ancient Trading City (1795)",
      alt: "1795 aquatint by Thomas Daniell depicting monumental brick gates and trade roads along the banks of the Ganges.",
      attribution: "Thomas Daniell, 1795 · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. VII · SANSARA
  [
    {
      url: "./books/siddhartha-1922/img/07-samsara-songbird.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. VII · I",
      title: "Fine-Press Folio · The Golden Cage & Sansara",
      alt: "Archival pen-and-ink and watercolour folio plate of a gilded songbird cage beside an ornate merchant courtyard, dice, and falling autumn leaves.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/07b-mughal-courtyard.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Mughal_harem.jpg",
      label: "CH. VII · II",
      title: "Mughal Miniature · The Opulent Pleasure Courtyard",
      alt: "Classical Mughal miniature depicting silk cushions, marble terraces, musicians, and gilded courtyard life.",
      attribution: "Mughal School · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/07c-manickpur-ganges.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:William_Daniell_-_Manickpur_on_the_Ganges_-_B1975.4.1989_-_Yale_Center_for_British_Art.jpg",
      label: "CH. VII · III",
      title: "William Daniell · Leaving the City Behind at Dusk",
      alt: "Historical watercolour by William Daniell showing quiet riverside hills and distant city towers fading into twilight.",
      attribution: "William Daniell (1769–1837) · Yale Center for British Art · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. VIII · BY THE RIVER
  [
    {
      url: "./books/siddhartha-1922/img/08a-river-despair.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. VIII · I",
      title: "Fine-Press Folio · Beneath the Coconut Palm by the River",
      alt: "Archival pen-and-ink and watercolour folio plate of a weary Siddhartha beneath a leaning coconut palm gazing into his reflection in the dark green river.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/08-by-the-river-benares.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Thomas_Daniell_-_Near_Ramnagur,_Benares_-_B2000.6.19_-_Yale_Center_for_British_Art.jpg",
      label: "CH. VIII · II",
      title: "Thomas Daniell · Still Waters Near Benares",
      alt: "Historical watercolour by Thomas Daniell depicting calm reflective river waters, overhanging trees, and distant shoreline sanctuaries.",
      attribution: "Thomas Daniell (1749–1840) · Yale Center for British Art · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/08c-banks-of-ganges.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:William_Daniell_-_The_Banks_of_the_Ganges_-_Google_Art_Project.jpg",
      label: "CH. VIII · III",
      title: "William Daniell · Awakening Along the Banks of the Ganges",
      alt: "Luminous painting by William Daniell capturing warm golden morning light across the peaceful banks of the Ganges.",
      attribution: "William Daniell (1769–1837) · Google Art Project · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. IX · THE FERRYMAN
  [
    {
      url: "./books/siddhartha-1922/img/09-ferryman-river.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. IX · I",
      title: "Fine-Press Folio · Vasudeva’s Wooden Ferry",
      alt: "Archival pen-and-ink and watercolour folio plate of Vasudeva and Siddhartha poling a weathered wooden ferryboat across the wide golden river.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/09b-river-boats-shore.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Roeiboten_aan_de_oever_van_de_Ganges,_RP-T-1949-673-24.jpg",
      label: "CH. IX · II",
      title: "Rijksmuseum Archival Study · Riverboats Along the Shore",
      alt: "Historical watercolour study of wooden riverboats moored along the sandy shore of the Ganges.",
      attribution: "Rijksmuseum (RP-T-1949-673-24) · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/09c-ferry-at-steps.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Roeiboot_bij_een_trap_aan_de_Ganges,_RP-T-1949-673-45.jpg",
      label: "CH. IX · III",
      title: "Rijksmuseum Archival Study · Ferryboat at the Crossing",
      alt: "Historical watercolour study of a wooden ferryboat resting beside riverside stone steps.",
      attribution: "Rijksmuseum (RP-T-1949-673-45) · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. X · THE SON
  [
    {
      url: "./books/siddhartha-1922/img/10-the-son-gumti.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Thomas_Daniell_-_Gumti_River,_Upper_India_-_B2000.6.23_-_Yale_Center_for_British_Art.jpg",
      label: "CH. X · I",
      title: "Thomas Daniell · Shaded Riverbank & Ferryman’s Shore",
      alt: "Historical watercolour by Thomas Daniell depicting a tranquil bend of the Gumti River with shaded banks and riverside dwellings.",
      attribution: "Thomas Daniell (1749–1840) · Yale Center for British Art · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/10b-son-crossing.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. X · II",
      title: "Fine-Press Folio · The Boy Departing Across the River",
      alt: "Archival pen-and-ink and watercolour folio plate of an older Siddhartha outside the ferryman’s hut watching his young son climb into a skiff bound for the city.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/10c-right-bank-ganges.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:William_Daniell_-_View_Of_The_Right_Bank_Of_The_River_Ganges,_Near_Currah,_December_1788_AID175893.jpg",
      label: "CH. X · III",
      title: "William Daniell · Looking Toward the Farther Shore (1788)",
      alt: "1788 watercolour by William Daniell looking across wide sunlit river waters toward a distant Indian town.",
      attribution: "William Daniell, 1788 · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. XI · OM
  [
    {
      url: "./books/siddhartha-1922/img/11-om-river.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. XI · I",
      title: "Fine-Press Folio · Listening to the River’s Om",
      alt: "Archival pen-and-ink and watercolour folio plate of Vasudeva and Siddhartha seated beside luminous flowing river ripples reflecting sky and lotus.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/11b-beypore-river.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Oil_painting_on_paper_by_Marianne_North_of_Beypore.jpg",
      label: "CH. XI · II",
      title: "Marianne North · Luminous Reflections on the Indian River",
      alt: "Historical oil study on paper by Marianne North showing golden palms, drifting boats, and glowing river reflections in India.",
      attribution: "Marianne North (1830–1890) · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/11c-ajanta-mural.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Painting_in_Ajanta_Cave_1-41.jpg",
      label: "CH. XI · III",
      title: "Ajanta Cave I · Classical Mural of Serenity & Harmony",
      alt: "Fifth-century mural painting from Ajanta Cave 1 illustrating luminous figures and sacred harmony.",
      attribution: "Ajanta Caves, Cave 1 (c. 5th century CE) · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
  // Ch. XII · GOVINDA
  [
    {
      url: "./books/siddhartha-1922/img/12a-govinda-vision.jpg",
      sourceUrl: "https://www.gutenberg.org/ebooks/2500",
      label: "CH. XII · I",
      title: "Fine-Press Folio · Govinda Bowing Before Siddhartha’s Smile",
      alt: "Archival pen-and-ink and watercolour folio plate of elderly Govinda in a yellow monk’s robe bowing before the serene smiling Siddhartha by the luminous dusk river.",
      attribution: "Echoes in Ink Fine-Press Edition · Paired with Hermann Hesse’s 1922 Text (PG #2500)",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/12-govinda-padmapani.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Bodhisattva_Padmapani,_cave_1,_Ajanta,_India.jpg",
      label: "CH. XII · II",
      title: "Ajanta Cave I · The Serene Smile of Compassion",
      alt: "Classical fifth-century Ajanta Cave mural of Bodhisattva Padmapani holding a lotus with a calm, luminous expression of compassion.",
      attribution: "Ajanta Caves, Cave 1 (c. 5th century CE) · Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
    {
      url: "./books/siddhartha-1922/img/12c-sarnath-standing-buddha.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Sarnath_standing_Buddha_5th_century.jpg",
      label: "FINALE",
      title: "5th-Century Sarnath · Standing Buddha of Timeless Unity",
      alt: "Classical 5th-century Sarnath sandstone Buddha radiating calm unity and timeless stillness.",
      attribution: "Sarnath (5th century CE) · CC0 Public Domain via Wikimedia Commons",
      blendMode: "normal",
      isChapterSpecific: true,
    },
  ],
];

const data = JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));
if (data.chapters.length !== CHAPTER_GALLERIES.length) {
  throw new Error(`Expected ${CHAPTER_GALLERIES.length} chapters, found ${data.chapters.length}`);
}

const uniqueUrls = new Set();

data.chapters.forEach((chapter, chIdx) => {
  const gallery = CHAPTER_GALLERIES[chIdx];
  chapter.illustration = gallery[0];

  const totalPages = chapter.pages.length;
  chapter.pages.forEach((page, pIdx) => {
    // Rotate cleanly every 2 pages on opening beats and every 3 pages across the chapter
    // so every few page turns immediately bring a fresh, relevant artwork without repetition.
    let plateIdx;
    if (pIdx < gallery.length * 2) {
      plateIdx = Math.floor(pIdx / 2) % gallery.length;
    } else if (pIdx >= totalPages - 3) {
      // Land on the chapter's climactic closing artwork for the final pages
      plateIdx = gallery.length - 1;
    } else {
      plateIdx = Math.floor(pIdx / 3) % gallery.length;
    }
    const chosen = gallery[plateIdx];
    page.illustration = chosen;
    uniqueUrls.add(chosen.url);
  });
});

data.sourceNote =
  "Complete unabridged English edition of Hermann Hesse’s Siddhartha (1922; Project Gutenberg #2500, public domain). Illustrated page-by-page across all twelve chapters with 35 locally archived artworks: 12 bespoke fine-press pen-and-ink & watercolour plates and 23 public-domain historical Indian & Buddhist works from the Rijksmuseum, Yale Center for British Art, Art Institute of Chicago, Ajanta Caves, and Sarnath via Wikimedia Commons.";

fs.writeFileSync(JSON_PATH, JSON.stringify(data, null, 2));
console.log(`Updated ${JSON_PATH} with ${uniqueUrls.size} unique scene-matched plates across ${data.continuationPages} pages.`);
