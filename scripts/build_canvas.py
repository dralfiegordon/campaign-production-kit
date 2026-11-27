#!/usr/bin/env python3
"""Build an offline campaign review canvas. Python 3.9+, standard library only."""
import argparse
import copy
import csv
import datetime as dt
import hashlib
import io
import json
from pathlib import Path
import re
import shutil
import tempfile
from urllib.parse import urlsplit, parse_qsl
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

STATUSES = {'draft', 'in-review', 'approved', 'blocked'}
KINDS = {'email', 'social', 'paid', 'web', 'other'}
MAX_INPUT_BYTES = 2_000_000


def need(ok, message):
    if not ok:
        raise ValueError(message)


def text(value, label, optional=False, limit=10000):
    need(isinstance(value, str) and len(value) <= limit and (optional or value.strip()),
         f'{label}: expected {"optional " if optional else ""}text (max {limit} characters).')


def identifier(value, label):
    need(isinstance(value, str) and re.fullmatch(r'[a-z0-9][a-z0-9-]{0,63}', value),
         f'{label}: use a lowercase ID with letters, numbers and hyphens.')


def date(value, label):
    need(isinstance(value, str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', value), f'{label}: use YYYY-MM-DD.')
    try:
        return dt.date.fromisoformat(value)
    except ValueError:
        raise ValueError(f'{label}: invalid calendar date.') from None


def records(value, label, maximum=300):
    need(isinstance(value, list) and len(value) <= maximum, f'{label}: expected a list of at most {maximum}.')
    ids = set()
    for item in value:
        need(isinstance(item, dict), f'{label}: each record must be an object.')
        identifier(item.get('id'), label + '.id')
        need(item['id'] not in ids, f'{label}: duplicate ID {item["id"]}.')
        ids.add(item['id'])
    return ids


def strings(value, label):
    need(isinstance(value, list) and len(value) <= 40, f'{label}: expected a list of up to 40 text values.')
    for item in value:
        text(item, label, limit=3000)


def safe_url(value):
    text(value, 'url', limit=4000)
    need(not re.search(r'[\s\x00-\x1f\x7f]', value), 'URL contains whitespace or control characters.')
    u = urlsplit(value)
    need(u.scheme == 'https' and u.hostname and not u.username and not u.password,
         'Links must be HTTPS, without embedded credentials.')
    # This is a useful guard, not a general-purpose secret detector.
    secret_names = {'token', 'access_token', 'refresh_token', 'api_key', 'apikey', 'key',
                    'password', 'secret', 'signature', 'x-amz-signature', 'x-goog-signature'}
    need(not any(k.lower() in secret_names for k, _ in parse_qsl(u.query)),
         'Do not put credential-bearing or signed URLs in the campaign.')


def media_path(root, value):
    text(value, 'image', limit=500)
    p = Path(value)
    need(not p.is_absolute(), 'Image paths must be relative to the campaign JSON.')
    resolved = (root / p).resolve()
    need(resolved.is_relative_to(root.resolve()), 'Image path escapes the campaign directory.')
    need(resolved.is_file() and resolved.suffix.lower() in {'.png', '.jpg', '.jpeg', '.webp'},
         'Image must be an existing local PNG, JPEG or WebP.')
    need(resolved.stat().st_size <= 20_000_000, 'Image exceeds 20 MB; provide a review-size preview.')
    return resolved


def validate(data, root):
    need(isinstance(data, dict) and data.get('version') == 1, 'Expected campaign version 1.')
    c = data.get('campaign')
    need(isinstance(c, dict), 'campaign must be an object.')
    for k in ['name', 'brand', 'summary', 'objective', 'action', 'measure', 'timezone']:
        text(c.get(k), 'campaign.' + k)
    for k in ['offer', 'note']:
        if k in c:
            text(c[k], 'campaign.' + k, optional=True)
    try:
        ZoneInfo(c['timezone'])
    except (ZoneInfoNotFoundError, ValueError):
        raise ValueError('Unknown timezone. Use an IANA name such as Europe/London.') from None
    start, end = date(c.get('start'), 'campaign.start'), date(c.get('end'), 'campaign.end')
    need(start <= end, 'Campaign end precedes start.')
    need(re.fullmatch(r'#[0-9a-fA-F]{6}', c.get('accent', '')), 'accent must be a six-digit hex colour.')
    audience_ids = records(data.get('audiences'), 'audiences', 30)
    phase_ids = records(data.get('phases'), 'phases', 30)
    asset_ids = records(data.get('assets'), 'assets')
    records(data.get('checks'), 'checks', 100)
    for a in data['audiences']:
        for k in ['name', 'need', 'include', 'exclude', 'message', 'action']:
            text(a.get(k), 'audience.' + k)
    for p in data['phases']:
        for k in ['name', 'summary']:
            text(p.get(k), 'phase.' + k)
        need(start <= date(p.get('date'), 'phase.date') <= end, 'Phase date outside campaign dates.')
    for a in data['assets']:
        for k in ['title', 'channel', 'owner', 'version', 'headline', 'body', 'cta', 'format']:
            text(a.get(k), 'asset.' + k)
        for k in ['trigger', 'exit', 'notes']:
            text(a.get(k, ''), 'asset.' + k, optional=True)
        need(a.get('kind') in KINDS, 'Invalid asset kind.')
        need(a.get('status') in STATUSES, 'Invalid asset status.')
        need(a.get('audience') in audience_ids, 'Unknown asset audience.')
        need(a.get('phase') in phase_ids, 'Unknown asset phase.')
        need(start <= date(a.get('date'), 'asset.date') <= end, 'Asset date outside campaign dates.')
        strings(a.get('evidence', []), 'evidence')
        strings(a.get('dependencies', []), 'dependencies')
        if a['status'] == 'approved':
            text(a.get('reviewer'), 'approved asset reviewer')
            date(a.get('reviewed_on'), 'approved asset reviewed_on')
        if a.get('url'):
            safe_url(a['url'])
        if a.get('image'):
            media_path(root, a['image'])
    journeys = data.get('journeys')
    need(isinstance(journeys, list) and len(journeys) <= 30, 'journeys must be a list, maximum 30.')
    seen = set()
    assets = {a['id']: a for a in data['assets']}
    for j in journeys:
        need(isinstance(j, dict) and j.get('audience') in audience_ids, 'Unknown journey audience.')
        need(j['audience'] not in seen, 'One journey per audience; combine its steps.')
        seen.add(j['audience'])
        steps = j.get('steps')
        need(isinstance(steps, list) and 0 < len(steps) <= 20, 'Journey needs 1–20 steps.')
        need(all(isinstance(s, str) for s in steps) and len(steps) == len(set(steps)), 'Duplicate or invalid journey step.')
        for sid in steps:
            need(sid in asset_ids and assets[sid]['audience'] == j['audience'], 'Journey step has unknown ID or mismatched audience.')
        dates = [assets[s]['date'] for s in steps]
        need(dates == sorted(dates), 'Journey steps must be in date order.')
    for check in data['checks']:
        for k in ['title', 'owner', 'detail']:
            text(check.get(k), 'check.' + k)
        need(check.get('status') in {'open', 'done', 'blocked'}, 'Invalid check status.')
    return data


def spreadsheet_cell(value):
    value = str(value)
    return "'" + value if value.lstrip().startswith(('=', '+', '-', '@')) or value.startswith(('\t', '\r', '\n')) else value


def calendar_csv(data):
    buf = io.StringIO(newline='')
    out = csv.writer(buf)
    out.writerow(['Date', 'Timezone', 'Title', 'Channel', 'Audience', 'Phase', 'Owner', 'Status', 'Version', 'CTA', 'Destination'])
    audiences = {a['id']: a['name'] for a in data['audiences']}
    phases = {p['id']: p['name'] for p in data['phases']}
    for a in sorted(data['assets'], key=lambda a: (a['date'], a['id'])):
        out.writerow([spreadsheet_cell(v) for v in [a['date'], data['campaign']['timezone'], a['title'], a['channel'],
                    audiences[a['audience']], phases[a['phase']], a['owner'], a['status'], a['version'], a['cta'], a.get('url', '')]])
    return buf.getvalue()


def build(campaign_path, output):
    campaign_path, output = Path(campaign_path), Path(output)
    need(campaign_path.stat().st_size <= MAX_INPUT_BYTES, 'Campaign file exceeds 2 MB.')
    data = validate(json.loads(campaign_path.read_text(encoding='utf-8')), campaign_path.parent)
    need(not output.exists(), 'Output already exists; use a new version directory.')
    output.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix='.campaign-build-', dir=output.parent))
    try:
        rendered = copy.deepcopy(data)
        bundle = Path(__file__).resolve().parents[1] / 'assets' / 'canvas'
        for name in ['index.html', 'style.css', 'app.js']:
            shutil.copyfile(bundle / name, stage / name)
        for a in rendered['assets']:
            if a.get('image'):
                src = media_path(campaign_path.parent, a['image'])
                content = src.read_bytes()
                name = hashlib.sha256(content).hexdigest() + src.suffix.lower()
                (stage / 'media').mkdir(exist_ok=True)
                (stage / 'media' / name).write_bytes(content)
                a['image'] = 'media/' + name
        # Escape HTML metacharacters even though data is in a separate JS resource.
        encoded = json.dumps(rendered, ensure_ascii=True, indent=2)
        encoded = encoded.replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
        (stage / 'campaign-data.js').write_text('window.CAMPAIGN_DATA = ' + encoded + ';\n', encoding='utf-8')
        (stage / 'campaign.json').write_text(json.dumps(rendered, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        (stage / 'calendar.csv').write_text(calendar_csv(rendered), encoding='utf-8-sig')
        need(not output.exists(), 'Output appeared during build; refusing to replace it.')
        stage.rename(output)
    except BaseException:
        shutil.rmtree(stage, ignore_errors=True)
        raise
    return {'assets': len(data['assets']), 'audiences': len(data['audiences']), 'output': str(output)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--campaign', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    try:
        print(json.dumps(build(args.campaign, args.out), indent=2))
    except (ValueError, OSError, KeyError, TypeError) as exc:
        parser.exit(2, f'Cannot build campaign: {exc}\n')
