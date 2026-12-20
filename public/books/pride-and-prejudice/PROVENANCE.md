# Pride and Prejudice media and integrity record

## Text edition

- Edition/source: Standard Ebooks, Jane Austen, pinned source commit `91ffbebc833e7e4d06730afbb81a6024dc92e7cc`.
- Source URL: https://github.com/standardebooks/jane-austen_pride-and-prejudice/tree/91ffbebc833e7e4d06730afbb81a6024dc92e7cc
- License note from the source: text believed public domain in the United States; Standard Ebooks contributor material dedicated under CC0 1.0. Territorial copyright status should be checked by distributors.
- Canonical text SHA-256: `af4fc5b5f7455550e41cecf4518adc5c069ae50ec1268232e46fd6c5aed932fa`
- Ingested structure: 61 chapters, 487 pages, 2,043 paragraphs. Page targets are 300 words, with paragraph and chapter boundaries preserved. Paragraphs and aggregate canonical text have SHA-256 checks.

## Illustrations

The 1894 Hugh Thomson illustrated edition collection is in Wikimedia Commons category [Pride and Prejudice (Hugh Thomson)](https://commons.wikimedia.org/wiki/Category:Pride_and_Prejudice_(Hugh_Thomson)). Art is served from Commons and every one of the 487 page records has an image URL, alt text, a Commons source-page URL, and attribution. The collection describes the scanned plates as 1894 illustrations by Hugh Thomson; the Commons file licensing statements identify them as public domain (including the US public-domain notices; check local law for redistribution).

Exact chapter-numbered plates are used for chapters 7, 9, 27, 33, 35–36, 42–44, 51, 54, 57, and 59. For chapters without a chapter-specific plate in the retrieved set, one of the sequential Thomson plates (PP01–PP22) is assigned deterministically and reused across pages in that chapter. This supplies page-level illustrated assets, but those reused plates are thematic to the novel rather than scene-by-scene depictions of every page. `scripts/attach-pnp-media.py` is the reproducible assignment record.

## Background audio

- Track: “Pillow Waltz,” DURU-AI, 234.19 seconds; an instrumental waltz/music-box/harp track suited to Regency ambience.
- License: CC0 1.0, as recorded in the source repository catalog; attribution is not required but is retained in the manifest.
- Original catalog/source record: https://github.com/uncle-sheepsky/duru-ai-cc0-bgm/blob/21f08fd3e3e63454e6993666ae48a45ab7db60cc/README.md#tracks
- CC0 mirror asset source: https://github.com/Gedion-hub/briefroute-free-audio/blob/main/music/duru/duru-zoneout-04-pillow-waltz.mp3
- Local asset: `audio/pillow-waltz.mp3`
- SHA-256: `da85efd6ec992a341afc751895017c51273587744831361cad65157ba48d9ac8`
- Playback loops; music has independent mute/volume and is ducked to 18% of the selected music level during narration.

## Verification

Run `python scripts/ingest-book.py ...` to regenerate the text data, then `python scripts/attach-pnp-media.py` to reapply media assignments. `python test/book_ingest.test.py` validates the full book paragraph ledger, global text hash, media coverage, and local audio hash. The attachment step changes only illustration/media metadata, not the canonical text.
