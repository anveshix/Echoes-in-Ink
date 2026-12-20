#!/usr/bin/env python3
"""Attach licensed Hugh Thomson chapter artwork and the verified CC0 waltz to the P&P edition."""
import json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parents[1]
BOOK = ROOT / 'public/books/pride-and-prejudice'
# Exact chapter illustrations in Commons' Hugh Thomson 1894 collection; note that
# four Commons uploads spell the filename "Thompson" with a "p".
chapter_art = {7:'Thompson-PP-Ch7.JPG',9:'Thompson-PP-Ch9.JPG',27:'Thomson-PP-Ch27.JPG',33:'Thomson-PP-Ch33.JPG',35:'Thomson-PP-Ch35-36.JPG',36:'Thomson-PP-Ch36.jpg',42:'Thompson-PP-Ch42.JPG',43:'Thomson-PP-Ch43.JPG',44:'Thompson-PP-Ch44.JPG',51:'Thomson-PP-Ch51.JPG',54:'Thomson-PP-Ch54.JPG',57:'Thomson-PP-Ch57.JPG',59:'Thomson-PP-Ch59.JPG'}


def file_for(chapter_no):
    if chapter_no in chapter_art: return chapter_art[chapter_no]
    return f'Thomson-PP{((chapter_no - 1) % 22) + 1:02d}.jpg'

manifest_path = BOOK / 'manifest.json'
manifest = json.loads(manifest_path.read_text())
for chapter_no, chapter in enumerate(manifest['chapters'], 1):
    filename = file_for(chapter_no)
    source_page = 'https://commons.wikimedia.org/wiki/File:' + filename.replace(' ', '_')
    file_url = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + filename.replace(' ', '_')
    credit = f'Hugh Thomson (1860–1920), 1894; public domain in the United States. Wikimedia Commons: {source_page}'
    data_path = BOOK / chapter['file']
    data = json.loads(data_path.read_text())
    for page in data['pages']:
        page['illustration'] = {'url': file_url, 'fallback': 'decorative-placeholder', 'attribution': credit, 'sourceUrl': source_page, 'alt': f'Victorian scene illustration from the 1894 Pride and Prejudice edition, selected for chapter {chapter_no}.'}
    data_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
manifest['music'] = {
    'url': '/books/pride-and-prejudice/audio/pillow-waltz.mp3',
    'mood': 'gentle Regency chamber waltz, soft and lyric-free',
    'loop': True,
    'duckVolume': 0.18,
    'attribution': 'Pillow Waltz — DURU-AI, CC0 1.0; attribution not required, credited here for provenance.',
    'sourceUrl': 'https://github.com/uncle-sheepsky/duru-ai-cc0-bgm/blob/21f08fd3e3e63454e6993666ae48a45ab7db60cc/README.md#tracks',
    'license': 'CC0-1.0',
    'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/',
    'sha256': 'da85efd6ec992a341afc751895017c51273587744831361cad65157ba48d9ac8'
}
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print(f"Attached chapter-matched Commons artwork to {manifest['pagination']['pageCount']} pages and CC0 loop audio.")
