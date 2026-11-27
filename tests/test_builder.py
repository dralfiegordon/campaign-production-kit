import copy
import csv
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from build_canvas import build, validate, calendar_csv


class BuilderTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.data = json.loads((ROOT / 'examples/campaign.json').read_text())

    def source(self):
        p = self.root / 'campaign.json'
        p.write_text(json.dumps(self.data))
        return p

    def test_build_and_round_trip(self):
        out = self.root / 'v01'
        result = build(self.source(), out)
        self.assertEqual(result['assets'], 12)
        exported = json.loads((out / 'campaign.json').read_text())
        self.assertEqual(exported, self.data)
        validate(exported, out)
        rows = list(csv.DictReader(io.StringIO((out / 'calendar.csv').read_text(encoding='utf-8-sig'))))
        self.assertEqual(len(rows), 12)
        self.assertTrue(all(r['Timezone'] == 'Europe/London' for r in rows))

    def test_unsafe_links_fail_before_output(self):
        for url in ['javascript:alert(1)', 'https://user:password@example.com/', 'https://example.com/?access_token=private']:
            self.data['assets'][0]['url'] = url
            with self.assertRaises(ValueError):
                build(self.source(), self.root / 'out')
            self.assertFalse((self.root / 'out').exists())

    def test_image_escape_and_symlink_rejected(self):
        outside = self.root / 'outside.png'
        outside.write_bytes(b'example')
        child = self.root / 'campaign'
        child.mkdir()
        self.data['assets'][0]['image'] = '../outside.png'
        with self.assertRaisesRegex(ValueError, 'escapes'):
            validate(self.data, child)
        (child / 'link.png').symlink_to(outside)
        self.data['assets'][0]['image'] = 'link.png'
        with self.assertRaisesRegex(ValueError, 'escapes'):
            validate(self.data, child)

    def test_only_referenced_media_copied(self):
        (self.root / 'preview.png').write_bytes(b'example image bytes')
        (self.root / 'credentials.json').write_text('private local data')
        self.data['assets'][0]['image'] = 'preview.png'
        out = self.root / 'out'
        build(self.source(), out)
        self.assertEqual(len(list((out / 'media').iterdir())), 1)
        self.assertFalse((out / 'credentials.json').exists())
        validate(json.loads((out / 'campaign.json').read_text()), out)

    def test_dates_references_and_approval(self):
        variants = [
            lambda d: d['assets'][0].update(date='2027-02-30'),
            lambda d: d['assets'][0].update(date='2028-01-01'),
            lambda d: d['assets'][0].update(audience='missing'),
            lambda d: d['assets'][0].update(status='approved'),
            lambda d: d['journeys'][0].update(steps=['email-new-3', 'email-new-1']),
            lambda d: d['assets'][1].update(id=d['assets'][0]['id']),
        ]
        for change in variants:
            d = copy.deepcopy(self.data)
            change(d)
            with self.assertRaises(ValueError):
                validate(d, self.root)

    def test_data_is_not_html_and_csv_is_safe(self):
        self.data['assets'][0]['title'] = '<script>alert(1)</script>'
        self.data['assets'][0]['body'] = '</script><img src=x onerror=alert(1)>'
        self.data['assets'][0]['owner'] = '=HYPERLINK("https://example.com")'
        out = self.root / 'out'
        build(self.source(), out)
        js = (out / 'campaign-data.js').read_text()
        self.assertNotIn('<script>', js)
        self.assertNotIn('</script>', js)
        rows = list(csv.DictReader(io.StringIO(calendar_csv(self.data))))
        self.assertTrue(next(r for r in rows if r['Date'] == '2027-03-08')['Owner'].startswith("'="))

    def test_existing_output_untouched(self):
        out = self.root / 'out'
        out.mkdir()
        (out / 'keep.txt').write_text('keep')
        with self.assertRaisesRegex(ValueError, 'exists'):
            build(self.source(), out)
        self.assertEqual((out / 'keep.txt').read_text(), 'keep')


if __name__ == '__main__':
    unittest.main()
