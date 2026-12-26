// Whole-app licence audit (Dec 26, stage 3): one list of every outside source, shown on the
// Credits (श्रेय) screen. NOTICE repeats it for the repository. Keep both in step.
export type AppCredit = {
  what: string; // the work
  who: string; // its author or owner
  licence: string; // its licence or status
  use: string; // where the app uses it
  url?: string;
};

export const APP_CREDITS: AppCredit[] = [
  { what: "audio-storybooks starter app", who: "Google AI Studio (Google LLC)", licence: "Apache License 2.0", use: "Starting code of the reader; changed by PP Developers", url: "https://www.apache.org/licenses/LICENSE-2.0" },
  { what: "\"Swarm\" HTML-in-Canvas artifact", who: "author not named on claude.ai", licence: "idea credited; no licence stated", use: "Idea behind the Flock cover, through Paras Pranav's own Fly Your Imagination in Flock skill" },
  { what: "\"My Bookshelf\" artifact", who: "author not named on claude.ai", licence: "idea credited; no licence stated", use: "Idea behind the home bookshelf layout" },
  { what: "\"Stir\" artifact", who: "author not named on claude.ai", licence: "idea credited; no licence stated", use: "Idea behind the earlier stir-the-page cover; its top-bar style names remain" },
  { what: "Gutendex catalogue API", who: "Gareth Johnson and contributors", licence: "MIT (API used, no code copied)", use: "Add book → Catalogue search", url: "https://gutendex.com/" },
  { what: "Book texts", who: "Project Gutenberg and Wikisource volunteers", licence: "Public domain", use: "Every book's text; Project Gutenberg's name and licence removed as its licence allows", url: "https://www.gutenberg.org/" },
  { what: "Illustrations", who: "John Tenniel, Hugh Thomson, Sidney Paget, True Williams, William Heinemann (1895)", licence: "Public domain", use: "Alice, Pride and Prejudice, Hound, Tom Sawyer, The Time Machine", url: "https://commons.wikimedia.org/" },
  { what: "Paintings and prints of India", who: "Thomas Daniell, William Daniell, Marianne North, Rijksmuseum, Yale Center for British Art, Art Institute of Chicago, Ajanta and Sarnath", licence: "Public domain or CC0", use: "Siddhartha", url: "https://commons.wikimedia.org/" },
  { what: "Gautama Buddha delivering his first sermon (photo)", who: "Aliva Sahoo", licence: "CC BY-SA 3.0", use: "Siddhartha, chapter 3", url: "https://creativecommons.org/licenses/by-sa/3.0/" },
  { what: "Buddha in Sarnath Museum (photo)", who: "พระมหาเทวประภาส วชิรญาณเมธี", licence: "CC BY-SA 3.0", use: "Siddhartha, chapter 3", url: "https://creativecommons.org/licenses/by-sa/3.0/" },
  { what: "Sacred lotus (photo)", who: "Peripitus", licence: "CC BY-SA 4.0", use: "Siddhartha, chapter 4", url: "https://creativecommons.org/licenses/by-sa/4.0/" },
  { what: "Fairytale Waltz, Dreamer, Porch Swing Days, Meditation Impromptu 01 and 02", who: "Kevin MacLeod (incompetech.com)", licence: "CC BY 3.0", use: "Background music", url: "https://creativecommons.org/licenses/by/3.0/" },
  { what: "Alice's Adventures in Wonderland (LibriVox, version 3)", who: "read by Peter Yearsley", licence: "Public domain (LibriVox)", use: "Alice narration: the Listen (सुनें) button plays each page's part", url: "https://librivox.org/900" },
  { what: "Pillow Waltz", who: "DURU-AI", licence: "CC0 1.0", use: "Background music for Pride and Prejudice", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
  { what: "React, React DOM, Scheduler and Tailwind CSS", who: "Meta Platforms, Inc. and affiliates; Tailwind Labs", licence: "MIT", use: "The app's interface code and styles (see THIRD_PARTY_LICENSES.md)", url: "https://github.com/facebook/react" },
  { what: "Fonts", who: "Google Fonts designers", licence: "SIL Open Font License 1.1", use: "Headings and reading text", url: "https://fonts.google.com/" },
  { what: "Three Time Machine drawings", who: "PP Creations - Paras Pranav", licence: "© PP Creations - Paras Pranav", use: "The Time Machine, chapters 9, 10, 12, 14 and 15" },
  { what: "Siddhartha illustrations marked \"made for Echoes in Ink\"", who: "Echoes in Ink", licence: "made for this app, not from the 1922 book", use: "Siddhartha" },
];
