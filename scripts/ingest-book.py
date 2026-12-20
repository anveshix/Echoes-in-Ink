#!/usr/bin/env python3
"""Deterministically ingest Standard Ebooks source ZIP or Gutenberg plaintext into canonical chapter/page JSON."""
import argparse, hashlib, html, json, re, shutil, tempfile, urllib.request, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "StoryTallerBookIngest/1.0 (public-domain text)"})
    with urllib.request.urlopen(req, timeout=90) as r: return r.read()


def clean_html(data):
    root = ET.fromstring(data)
    out=[]
    for el in root.iter():
        tag=el.tag.split('}')[-1].lower()
        if tag in ('p','h1','h2','h3','blockquote'):
            text=' '.join(''.join(el.itertext()).split())
            if text: out.append((tag, html.unescape(text)))
    return out


def chapter_groups(source, tmp):
    payload=fetch(source)
    if source.lower().endswith('.zip') or payload.startswith(b'PK\x03\x04'):
        archive=tmp/'source.zip'; archive.write_bytes(payload)
        z=zipfile.ZipFile(archive); names=z.namelist()
        files=sorted((n for n in names if re.search(r'/text/(chapter[^/]*|chapter-[0-9]+)\.xhtml$', n, re.I)), key=lambda n:int(re.search(r'(\d+)',Path(n).stem).group(1)) if re.search(r'(\d+)',Path(n).stem) else 0)
        if not files: raise ValueError('No chapter XHTML files found in ZIP')
        groups=[]
        for i,n in enumerate(files,1):
            items=clean_html(z.read(n)); title=next((t for tag,t in items if tag in ('h1','h2','h3')),f'Chapter {i}')
            paras=[t for tag,t in items if tag=='p']
            groups.append((title,paras))
        return groups
    raw=fetch(source).decode('utf-8-sig',errors='replace')
    raw=re.sub(r'(?is)^.*?\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*?\*\*\*','',raw)
    raw=re.sub(r'(?is)\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*$','',raw)
    groups=[]; title='Chapter 1'; paras=[]
    for line in raw.splitlines():
        line=' '.join(line.split())
        if not line: continue
        if re.match(r'^(chapter|volume|book)\s+[ivxlcdm0-9]+\b',line,re.I):
            if paras: groups.append((title,paras))
            title=line; paras=[]
        else: paras.append(line)
    if paras: groups.append((title,paras))
    if not groups: raise ValueError('No text extracted')
    return groups


def paginate(paragraphs, target, chapter_index):
    pages=[]; bucket=[]; count=0
    for pidx,text in enumerate(paragraphs):
        words=len(text.split())
        if bucket and count+words>target:
            pages.append(bucket); bucket=[]; count=0
        bucket.append({'id':f'c{chapter_index:03d}-p{pidx+1:05d}','text':text,'sha256':hashlib.sha256(text.encode()).hexdigest()}); count+=words
    if bucket: pages.append(bucket)
    return pages


def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--source',required=True,help='Standard Ebooks source ZIP URL, Gutenberg plain text URL, or gutendex:<book-id>'); ap.add_argument('--slug',required=True); ap.add_argument('--title',required=True); ap.add_argument('--author',required=True); ap.add_argument('--year',type=int); ap.add_argument('--kind',choices=['standard-ebooks','gutenberg','local'],default='standard-ebooks'); ap.add_argument('--target-words',type=int,default=300); ap.add_argument('--output',default='public/books'); a=ap.parse_args()
    if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*',a.slug): ap.error('slug must be lowercase kebab-case')
    source=a.source
    if source.startswith('gutendex:'):
        book_id=source.split(':',1)[1]
        if not book_id.isdigit(): ap.error('gutendex source must be gutendex:<numeric-id>')
        metadata=json.loads(fetch(f'https://gutendex.com/books/{book_id}/'))
        formats=metadata.get('formats',{})
        source=next((u for k,u in formats.items() if k.startswith('text/plain') and not k.endswith('zip')),None) or next((u for k,u in formats.items() if k.startswith('text/plain')),None)
        if not source: ap.error('Gutendex record has no downloadable plain-text format')
        a.kind='gutenberg'
    with tempfile.TemporaryDirectory() as td: groups=chapter_groups(source,Path(td))
    dest=Path(a.output)/a.slug; dest.mkdir(parents=True,exist_ok=True); chapters=[]; all_text=[]; total_pages=total_paras=0
    for ci,(title,paras) in enumerate(groups,1):
        if not paras: continue
        pages=paginate(paras,a.target_words,ci); pages_data=[]
        for pi,pp in enumerate(pages,1):
            pages_data.append({'id':f'{a.slug}-c{ci:03d}-p{pi:03d}','pageNumber':pi,'paragraphs':pp,'illustration':{'url':None,'fallback':'decorative-placeholder','attribution':None}})
        rel=f'chapters/{ci:03d}.json'; out=dest/rel; out.parent.mkdir(exist_ok=True)
        out.write_text(json.dumps({'id':f'chapter-{ci:03d}','title':title,'pages':pages_data},ensure_ascii=False,indent=2)+'\n')
        chapters.append({'id':f'chapter-{ci:03d}','title':title,'file':rel,'pageCount':len(pages_data),'paragraphCount':len(paras)})
        total_pages+=len(pages_data); total_paras+=len(paras); all_text.extend(paras)
    canonical='\n\n'.join(all_text)
    manifest={'schemaVersion':1,'slug':a.slug,'title':a.title,'author':a.author,'year':a.year,'source':{'kind':a.kind,'url':a.source,'license':'Source text believed public domain in the United States; contributor material dedicated under CC0 1.0; verify local status before redistribution','textSha256':hashlib.sha256(canonical.encode()).hexdigest()},'pagination':{'targetWords':a.target_words,'boundary':'paragraph','pageCount':total_pages,'paragraphCount':total_paras},'theme':{'displayFont':'Cormorant Garamond, Georgia, serif','fontFamily':'EB Garamond, Georgia, serif','fontSize':'1.125rem','lineHeight':1.75,'paper':'#f6f2ea','text':'#28231e','accent':'#6b4b36'},'narration':{'chapterAudioPattern':'audio/chapter-{chapter}.mp3','fallback':'web-speech'},'music':{'mood':'gentle Regency chamber, unobtrusive and lyric-free','loop':True,'duckVolume':0.18,'attribution':None},'chapters':chapters}
    (dest/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(f'Wrote {dest}: {len(chapters)} chapters, {total_pages} pages, {total_paras} paragraphs; sha256={manifest["source"]["textSha256"]}')

if __name__=='__main__': main()
