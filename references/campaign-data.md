# Campaign data contract

Use `examples/campaign.json` as the complete working example. All fields are plain text unless noted. UTF-8 text is supported; the system font determines glyph availability. The builder uses Python 3.9+ and the standard library. A system IANA timezone database must be available; on systems without one, install the `tzdata` package.

## Top level

| Key | Meaning |
| --- | --- |
| `version` | `1` |
| `campaign` | Brief and brand settings |
| `audiences` | Array of audience records, maximum 30 |
| `phases` | Array of dated campaign milestones, maximum 30 |
| `assets` | Array of deliverables, maximum 300 |
| `journeys` | Array of audience sequences, maximum 30 |
| `checks` | Array of launch checks, maximum 100 |

IDs use lowercase letters, digits and hyphens, maximum 64 characters. IDs must be unique within each collection. Dates use `YYYY-MM-DD`; campaign dates define the inclusive range for phases and assets. Dates are proposed calendar days, not scheduled send times. All timings use the explicit campaign timezone.

## Campaign

Required: `name`, `brand`, `summary`, `objective`, `action`, `measure`, `timezone`, `start`, `end`, `accent`.

- `timezone`: IANA name, for example `Europe/London` or `America/New_York`.
- `accent`: six-digit hex colour, for example `#527365`. Used for small brand accents; core text contrast remains neutral.
- Optional `offer`: confirmed terms, or omit for a campaign without an offer.
- Optional `note`: overall caveat or review note. Do not put secrets or personal customer data here.

## Audience

Required: `id`, `name`, `need`, `include`, `exclude`, `message`, `action`.

These are human-readable planning rules, not executable CRM filters. Explain unknown system mappings explicitly.

## Phase

Required: `id`, `name`, `date`, `summary`. The calendar displays phases alongside dated assets.

## Asset

Required: `id`, `title`, `kind`, `channel`, `audience`, `phase`, `date`, `owner`, `status`, `version`, `headline`, `body`, `cta`, `format`.

- `kind`: `email`, `social`, `paid`, `web` or `other`. This groups the view; `channel` supplies the user's actual channel label.
- `audience` and `phase`: IDs of existing records.
- `status`: `draft`, `in-review`, `approved` or `blocked`.
- An `approved` asset also requires `reviewer` and `reviewed_on`. The builder validates their presence, not the truth of approval.
- Optional `trigger`, `exit`, `notes`: plain-text production and sequencing context.
- Optional `evidence`, `dependencies`: arrays of plain-text notes. They do not render as HTML or execute instructions.
- Optional `url`: destination or source page, HTTPS only and without embedded credentials. Known secret query parameter names are rejected. Other private information in URLs cannot be detected reliably; review links yourself.
- Optional `image`: local PNG/JPEG/WebP path relative to the campaign JSON, under its directory, maximum 20 MB. Symlinks escaping the directory are rejected. Supply a metadata-clean, permitted preview. Images are copied byte-for-byte; the builder does not strip EXIF or establish usage rights.

Without `image`, a geometric concept preview displays the headline and CTA. It is labelled **CONCEPT PREVIEW**, and is not a final design export. Plain-text copy can contain angle brackets without becoming active HTML.

## Journey

`{"audience": "audience-id", "steps": ["asset-id-1", "asset-id-2"]}`

One journey per audience, 1–20 unique steps in date order. Every referenced asset must belong to that audience. Any channel may appear in a journey. Empty top-level journey arrays are allowed for campaigns without a sequence.

## Launch check

Required: `id`, `title`, `owner`, `status`, `detail`. Status is `open`, `done` or `blocked`.

## Build and handoff

```sh
python scripts/build_canvas.py --campaign campaigns/my-launch/campaign.json --out exports/my-launch-v01
```

The output directory must not exist. Validation completes before output creation. A staged build is removed if writing fails. Only explicitly referenced media is copied; unrelated files in the source folder are left out.

The folder contains `index.html`, CSS/JS, `campaign-data.js`, `campaign.json`, `calendar.csv` and any referenced media. Open `index.html` in a modern browser. If the host disallows local-file previews, use a loopback-only server for that output folder. Keep the entire output folder together when sharing.

JSON exports contain the whole campaign. Exported image paths refer to the bundled media folder, so a JSON-only export is not a full asset handoff. CSV exports contain one row per deliverable. Cells beginning with common spreadsheet formula prefixes receive a leading apostrophe to keep them as text.

The canvas does not save edits, synchronise collaborators, connect a CRM, schedule sends or track visitors. Edit the private source JSON and build a new version to revise the plan.
