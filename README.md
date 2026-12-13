# Roots family tree

Starting repo for a consumer family-tree product. A person gets a free peek at a few ancestor cards and a partial travel map, can buy a cheap entry tier, then spends credits to finish the tree. The printed heirloom book is the last sale. Every price in the spec is **proposed** until Jeff Landroche locks it.

The first private trial lives in `trial/`. It is invite-only, has no database, and takes no payment. Read `trial/README.md` for the Vercel root, the family JSON file, and how a result is published. The Landroche map under `prototype/` stays the reference UI.

Jeff will share this repo with Claude. Read the docs below before writing product code.

## Run the prototype locally

The map is a static site. There is no install and no build. `fetch()` loads the JSON, so open it through a local web server. Opening `index.html` as a file will leave the tree blank.

```bash
cd prototype/landroche-map
python3 -m http.server 8080
```

Then open [http://localhost:8080/](http://localhost:8080/).

| URL | What it is |
| --- | --- |
| `/` or `index.html` | The map. Hash routes switch views: `#/tree`, `#/timeline`, `#/places`, `#/people`, `#/walls`, `#/numbers`. |
| `list.html` | Redirects to `index.html#/people`. |
| `walls.html` | Redirects to `index.html#/walls`. |

Story mode and the year slider are buttons on the page. The running page loads `data/model.json` and `data/geo.json`. `data/tree.json` is the other data file from the live site; the page does not fetch it.

The copy was taken from [https://landroche-family-map.vercel.app/](https://landroche-family-map.vercel.app/) on 13 December 2026. It includes that site's `noindex` meta tags and a `robots.txt` that disallows all crawlers. Keep this folder as the trial reference. Do not publish it as the product sales page. It contains living relatives, and the sales page is not allowed to.

Card photos used by the UI are files under `prototype/landroche-map/assets/`. Some source citations in the JSON point at Find a Grave and Wikimedia Commons. Those stay as links. They were not downloaded.

## Repo map

```
.
├── README.md
├── .gitignore
├── .env.example
├── docs/
│   ├── SPEC.md                 product plan, prices, MVP checks, privacy, licensing
│   ├── ARCHITECTURE.md         recommended stack and data model
│   └── AGENT-INTEGRATION.md    Product Lead webhook and results API
├── prototype/
│   └── landroche-map/          static Landroche reference site, no build
└── trial/                      private invite trial (Vercel root directory)
```

## Start here (coding agent)

1. Read `docs/SPEC.md`. It is the product. Prices, credit amounts, and rewards are proposed. Do not treat them as locked, and do not invent new ones.
2. Read `docs/ARCHITECTURE.md` before adding a framework, database, or payment code. The recommended stack is Vercel, Supabase, and Stripe, because Jeff already uses Vercel and Supabase.
3. Read `docs/AGENT-INTEGRATION.md` before anything that talks to a bot. After intake or checkout, the app notifies Jeff's Grok Bot **Product Lead**. That bot runs follow-up questions, queues research to the **Roots** bot, and writes results back through the ingest API.
4. Use `prototype/landroche-map/` for look and layout: the person card, the photos, and the places map. For a sales page, take only deceased people from it. The Landroche trial site stays as copied. Living-relative rules apply to new customer accounts and the sales page, not as a rewrite of this prototype.
5. The Phase 0 app is `trial/`. Follow `trial/README.md`. Do not add Stripe, Supabase, or a public sales page in that folder. Later product work still follows `docs/ARCHITECTURE.md`.
6. Never commit secrets or API keys. Copy `.env.example` to `.env` and fill it locally. `.gitignore` already excludes `.env`. The trial has its own `trial/.env.example`.

## What the prototype contains

Counted from the copied files, not from memory:

- `data/model.json` is dated 2026-12-12. The Numbers block records **33.8%** research complete and a **74%** quality score.
- 118 people, 17 with `living: true` (101 not living).
- 98 person photos, all with `src` under `assets/`. 68 unique image files in that folder, plus three fonts.
- 269 source records. Stats inside the file also report 11 generations and 62 ancestors.

The product spec uses this site as the visual reference and as the picture of what Roots can already produce. Accounts, intake, credits, and checkout do not exist here. The site is one JSON file on a static host.
