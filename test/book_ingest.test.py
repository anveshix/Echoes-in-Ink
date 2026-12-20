import hashlib, json, pathlib, unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
BOOK = ROOT / 'public/books/pride-and-prejudice'

class PrideAndPrejudiceIngestTest(unittest.TestCase):
    def test_full_edition_has_61_chapters_and_exact_paragraph_ledger(self):
        manifest = json.loads((BOOK / 'manifest.json').read_text())
        self.assertEqual(manifest['schemaVersion'], 1)
        self.assertEqual(len(manifest['chapters']), 61)
        paragraphs = []
        page_count = 0
        for chapter in manifest['chapters']:
            data = json.loads((BOOK / chapter['file']).read_text())
            self.assertEqual(data['id'], chapter['id'])
            self.assertTrue(data['pages'])
            page_count += len(data['pages'])
            for i, page in enumerate(data['pages'], 1):
                self.assertEqual(page['pageNumber'], i)
                for para in page['paragraphs']:
                    self.assertEqual(hashlib.sha256(para['text'].encode()).hexdigest(), para['sha256'])
                    paragraphs.append(para['text'])
        self.assertEqual(page_count, manifest['pagination']['pageCount'])
        self.assertEqual(len(paragraphs), manifest['pagination']['paragraphCount'])
        self.assertEqual(len(paragraphs), len(set(p['id'] for c in manifest['chapters'] for pg in json.loads((BOOK / c['file']).read_text())['pages'] for p in pg['paragraphs'])))
        joined = '\n\n'.join(paragraphs)
        self.assertEqual(hashlib.sha256(joined.encode()).hexdigest(), manifest['source']['textSha256'])
        self.assertIn('truth universally acknowledged', paragraphs[0])
        self.assertEqual(manifest['chapters'][0]['title'], 'I')
        self.assertEqual(manifest['chapters'][-1]['title'], 'LXI')
        self.assertTrue(manifest['music']['url'].startswith('/books/'))
        self.assertEqual(manifest['music']['license'], 'CC0-1.0')
        self.assertEqual(hashlib.sha256((BOOK / 'audio/pillow-waltz.mp3').read_bytes()).hexdigest(), manifest['music']['sha256'])
        self.assertEqual(page_count, 487)
        self.assertEqual(sum(len(p.split()) for p in paragraphs), 121497)
        self.assertEqual(sum(1 for c in manifest['chapters'] for pg in json.loads((BOOK / c['file']).read_text())['pages'] if pg['illustration'].get('url') and pg['illustration'].get('sourceUrl')), page_count)

if __name__ == '__main__': unittest.main()
