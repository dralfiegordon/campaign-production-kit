# Campaign Production Kit

![ Campaign Production Kit — Dr Alfie Gordon](assets/promo/cover.jpg)

**A campaign brief becomes a coordinated plan—and a canvas people can actually review.**

A reusable agent skill with an offline visual workspace. Bring together your audiences, messages, calendar, email journeys, creative assets and launch checks in one place.


**See the workflow in practice:** [How I use it for a Black Friday campaign](examples/black-friday-workflow.md)—a one-page walkthrough of planning the campaign, making assets, and asking ChatGPT to keep the same HTML canvas up to date as the work develops.

## What makes it useful

The plan and the work stay connected. Every asset has an audience, purpose, owner, proposed date, version and review state. Open a card to inspect the copy, evidence, triggers, exclusions and missing inputs. See how messages form a journey and whether the destination fulfils the campaign promise.

The canvas uses a quiet white workspace, collapsible sidebar, dotted board, numbered sections and clear preview cards. Pan and zoom for an overview, switch to list view for reading, or open a card for detail. Search and review-status filters help a team find what needs attention.

## Works beyond promotional campaigns

Use it for product launches, events, education, services, B2B campaigns, fundraising or lifecycle initiatives. A discount is optional. Supply your own audiences, channels, dates, timezone, copy and brand. The example is an entirely fictional workspace-product launch; no client assets or account connections are included.

## Use with Codex

Place this repository folder at `.agents/skills/campaign-production-kit/` in your project, with `SKILL.md` directly inside it. To get started, ask:

> Use $campaign-production-kit and walk me through getting started.

The first-use welcome explains the outputs and offers three routes: **show me the demo**, **build my campaign**, or **continue an existing plan**. For a new campaign, it asks about your objective and audience, timing and channels, and existing materials, then fills any important gaps as you work. You can skip the introduction or supply a complete brief immediately. Returning work does not repeat the welcome.

This conversation starts when you use the skill, not automatically when you download or install the repository. See the [welcome and onboarding flow](references/onboarding.md).

If you already have a brief, ask:

> Use $campaign-production-kit to turn this brief and these assets into a campaign plan and review canvas. Keep confirmed facts separate from proposals, show missing inputs, and use my brand settings.

Or:

> Use $campaign-production-kit to plan an educational webinar for an existing customer audience. There is no discount. Include the invitation journey, registration page, content calendar and launch blockers.

The agent workflow is in [SKILL.md](SKILL.md). It can prepare copy and organise supplied assets; final channel production still needs the appropriate source files, tools and review.

## Try the example

![Fictional campaign canvas](examples/canvas-preview.png)

Python 3.9+; no framework, API key or account is required. The builder uses the Python standard library and a system timezone database. If your system lacks timezone data, install `tzdata`.

```sh
python3 scripts/build_canvas.py --campaign examples/campaign.json --out exports/demo-v01
```

Open `exports/demo-v01/index.html` in a modern browser. If your environment requires a local server:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory exports/demo-v01
```

Then open `http://127.0.0.1:8000`. Stop the server when finished. This does not publish a website.

The example includes three audiences, 12 deliverables, two message journeys and six launch checks. Its geometric thumbnails are labelled concepts. They are original demonstration layouts, not real product photography or completed campaign exports.

## Adapt it

Copy `examples/campaign.json` into a private campaign folder. Change the brief, audience rules and channel plan. Add local preview images if available, then build into a new output folder. The [data contract](references/campaign-data.md) describes all fields and limits. The [planning guide](references/planning.md) explains the decisions behind them; the [design guide](references/canvas-design.md) describes the visual system.

Share the complete output folder or ZIP for review. JSON and CSV export buttons are included. Changes are made in the source JSON and rebuilt; there is no hidden database or autosave.

## Privacy and boundaries

No account configuration, tokens, customer records or commercial campaign data are bundled. The canvas makes no network requests for analytics, APIs or remote media. It opens external links only when clicked. Keep private campaigns outside the public repository and use normal authorised connector flows for any separate account task.

The builder rejects escaping image paths, unsafe link schemes and common credential-bearing query parameters. It copies only the images explicitly referenced. These controls do not replace reviewing your inputs: exported JSON contains all supplied campaign fields, and images retain their source metadata. Never include secrets or identifiable customer lists.

Approval labels are recorded decisions, not automatic permission to send. The kit does not schedule, publish ads, email customers or certify legal/platform compliance.

## Validation

```sh
python3 -m unittest discover -s tests -v
```

Tests cover complete builds, data round-trips, CSV formula handling, missing references, invalid dates, approval metadata, safe links, path traversal, symlinks and protection of existing outputs. See [TESTING.md](TESTING.md) for the recorded checks and remaining limitations.

## Creator

Created by **Dr Alfie Gordon**. If you find the kit useful, [connect with Alfie on LinkedIn](https://www.linkedin.com/in/alfiegordon/). Connecting is optional; the kit has no sign-up or usage reporting to its creator.

## Licence

Original code, instructions and fictional examples are provided under [MIT](LICENSE). User-supplied imagery, brands, fonts and source materials retain their own rights. The campaign canvas uses system fonts and no third-party JavaScript libraries. The promotional SVG embeds Geist under the [SIL Open Font License](assets/promo/OFL.txt).
