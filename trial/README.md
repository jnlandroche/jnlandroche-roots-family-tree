# Roots private trial

A small invite-only app for the first family. Vercel should use **`trial` as the project root**. The deploy only sees this folder. There is no database and no payment code. Credits are a trial wallet stored in the browser.

The page reuses the look of the Landroche map prototype: gold on navy, Fraunces and Inter, person cards, and a travel map. CSS, JavaScript, and fonts live in this folder.

## Environment

Set these in the Vercel project. Do not commit values. Names are listed in `.env.example`.

| Name | Required | Use |
| --- | --- | --- |
| `GROK_WEBHOOK_URL` | yes, before intake works | Intake and actions are POSTed here. |
| `GROK_WEBHOOK_SIGNING_SECRET` | yes, before intake works | Signs the raw JSON body. If it is missing, the API returns 500 and does not call the webhook. |
| `FAMILY_DATA_KEY` | yes, before a real peek loads | 64 hex characters. Decrypts `data/families/<invite_id>.json.enc`. Never commit this value. |
| `GROK_WEBHOOK_SECRET` | no | When set, the request also sends `Authorization: Bearer <secret>`. Leave it unset when the receiver only checks the signature. |
| `SESSION_SECRET` | set in Vercel | Signs the session cookie. If it is missing, the cookie key is `GROK_WEBHOOK_SIGNING_SECRET`. |

For a local server, copy `.env.example` to `.env` in this folder and export the variables before starting `dev-server.js`. The dev server does not load `.env` by itself.

## Routes

| Route | Who can use it | What it does |
| --- | --- | --- |
| `GET /` | anyone | The shell. A valid `?i=<token>` logs in. A missing or bad token shows "This link is invite-only". |
| `GET /robots.txt` | anyone | Disallows all crawlers. Pages also send `noindex`. |
| `GET` or `POST /api/session` | the invite link | Checks the token and sets an HttpOnly cookie named `trial_session`. `GET` with no token reports the current cookie. |
| `POST /api/intake` | signed-in invite | Forwards the intake form. |
| `POST /api/action` | signed-in invite | Unlocks the whole tree, or forwards a research round, a question, an upload, or a book request. |
| `GET /api/family` | signed-in invite | Returns that invite's family for the cookie only. Before the tree is unlocked, locked cards are teasers. If the file is missing, the status is `researching` and `family` is null. |
| `GET /api/family?example=1` | signed-in invite | Returns the labeled example family. It does not replace that invite's file. |
| `GET /api/media?f=media/<folder>/<file>` | signed-in invite | Serves one photo. The folder is `_example` or that invite's id. |
| `GET /css`, `/js`, `/assets`, `/data/geo.json`, `/favicon.svg` | anyone | Static shell. No family facts. |

`/invites.json` and everything under `/data/families/` are not public files. They answer 404. Family JSON and photos are readable only through the API, and only for the matching cookie.

## Login

`invites.json` stores SHA-256 hex hashes, never the link itself. A token is valid when its hash is on that list. The cookie lasts 30 days. It is HttpOnly, SameSite=Lax, and Secure on HTTPS.

To add an invite:

```bash
node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" 'paste-a-long-random-token'
```

Add one object to `invites.json`:

```json
{ "id": "fam02", "hash": "<sha256 hex from the command>", "label": "Trial family 2" }
```

Rules for `id`: it starts with a letter and then has up to 31 letters, numbers, or hyphens (`fam02`, `ada-family`). Do not start an id with `_`. `_example` is reserved for the fake preview.

Commit `invites.json` and redeploy. Send the link in private:

`https://<host>/?i=<the token you hashed>`

Do not commit the token. Do not put it in this repo.

## Publish results

This repo is public. A real family's JSON names living people, so commit it only as ciphertext.

`FAMILY_DATA_KEY` is a 64-character hex string (32 bytes). It is set in Vercel for production and preview. Do not commit it, print it, or put it in a log.

```bash
FAMILY_DATA_KEY='<64 hex chars>' node trial/scripts/encrypt-family.js path/to/family.json fam02
```

That writes `fam02.json.enc` next to the input (or pass a third argument for the output path). The file is base64 of `12-byte IV || AES-256-GCM ciphertext || 16-byte tag`. The plaintext inside is the gzipped JSON. The additional authenticated data is the invite id as UTF-8, for example `fam02`.

Move the ciphertext to:

`trial/data/families/<invite_id>.json.enc`

Delete the plaintext JSON before you commit. The API reads `<invite_id>.json.enc` for a real invite and does not read a plaintext `<invite_id>.json`. `_example.json` stays plaintext and is the only demo file. If the key is missing or the file does not decrypt, that invite sees research in progress and the server logs a short error with no family data.

Put photos in:

`trial/data/families/media/<invite_id>/<file>.jpg`

In the JSON, `src` is `media/<invite_id>/<file>.jpg`. The page loads that through `/api/media` after the family file decrypts. Before the tree is unlocked, a photo on a locked card, and a photo with `"locked": true`, returns 403. After that invite is entry-unlocked, every photo listed in the family file is served. A file with no photo entry stays 404. Do not put a real family's photos in `assets/`. Files in `assets/` are public. `/data/families/` is not a public path, including `*.json.enc`.

Commit to `main` and push. Vercel redeploys from that commit. Until the encrypted file exists, that invite sees "Your researcher is on it. Your free peek appears here, usually within a day."

`_example.json` is fake and labeled example. The "Look at an example peek" button loads it as a peek. It does not unlock the real invite, spend the real credit ledger, or call the webhook.

Extra keys on the family file are safe. Facts are objects `{ "t", "v", "c", "s", "n" }`. The page shows `v` and a tag from `c` when `c` is `CONFIRMED`, `LIKELY`, `LEAD`, `STORY`, or `SUPERSEDED`. `meta.title` and `meta.subtitle` are the heading when they are set.

## JSON schema

The file matches the prototype model for people, photos, bios, places, and sources, plus the trial fields. Top-level shape:

```json
{
  "status": "peek_ready",
  "completion_pct": 42,
  "est_credits_to_complete": 13,
  "next_best_action": "Optional sentence under the score.",
  "meta": { "title": "Family title", "subtitle": "Short line", "updated": "2026-12-13", "proband_id": "person-id" },
  "lines": [{ "id": "maternal", "label": "Mother's side", "color": "#8a6d8c" }],
  "people": {},
  "places": {},
  "journeys": [],
  "events": [],
  "sources": {},
  "walls": { "open": [], "fell": [] },
  "qa": []
}
```

`status` is one of `intake_received`, `researching`, `peek_ready`, `updated`.

`completion_pct` is a number from 0 to 100. The heirloom book card stays locked under 80 and shows "unlocks at 80%". At 80 or above it shows "$129 proposed, trial: request a proof".

`est_credits_to_complete` may stay in the file. The page ignores it. Credits to finish are `5 ×` the number of open walls, shown beside the percent.

### Person

People are an object keyed by id.

| Field | Meaning |
| --- | --- |
| `id`, `name`, `short`, `relation`, `line`, `gen`, `kind`, `years` | Same idea as the prototype. `line` matches a line id. `years` is a display string such as `1928–2014`. |
| `place` | Id of a place in `places`. The map pin uses that place's latitude and longitude. |
| `locked` | `true` hides the name, photo, dates, and place until the whole tree is unlocked. The peek card shows `teaser.relation`, `teaser.blurb`, and one button: `Unlock your whole tree — $19 (proposed), includes 10 credits`. |
| `is_living` and `living` | `true` for a living person. The signed-in family sees the Living badge and a diamond pin. |
| `teaser` | `{ "relation": "Mother's mother", "blurb": "One sentence that does not name them." }` |
| `bio` | Life story. A locked card's bio, facts, and photos are omitted from `GET /api/family` until that invite is entry-unlocked. |
| `props` | `[ ["Born", "1928, a place"], ["Died", "2014"] ]` |
| `facts` | `{ "t": "birth", "v": "the fact", "c": "CONFIRMED", "s": "S1", "n": "short note" }`. `c` is `CONFIRMED`, `LIKELY`, `LEAD`, or `STORY`. |
| `leads`, `stories`, `fun` | Same fact shape. A `LEAD` inside `facts` is still shown as a lead. |
| `military` | Short service paragraph, when there is one. |
| `photos` | `{ "src": "media/<invite_id>/file.jpg", "caption": "", "s": "S1", "portrait": true, "doc": false, "locked": false }` |
| `photos_locked_count` | Optional leftover count. The page does not sell photos one at a time. |
| `parents`, `siblings`, `children` | Arrays of person ids. |

Before entry, the family sees the peek: blurred locked cards, and no map, timeline, or walls tab. One checkout step unlocks the whole tree. In this trial that step says `Trial: payment skipped` and completes immediately. It does not charge the credit wallet. The flag is stored for that invite (a private Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set, otherwise a local JSON file). A reload or another device with the same invite sees the unlocked tree.

After entry, the page matches the full site: the travel map with places and journeys, every person card with bio, facts, and sources, every listed photo, the timeline, and the open-walls list. Each open wall has `Research this branch — 5 credits`.

An unlocked person (`locked: false`) shows the bio, facts, sources, and unlocked photos during the peek. Photos marked `locked: true` stay out until entry.

### Places, routes, sources, questions

`places` is an object keyed by id: `name`, `lat`, `lon`, `kind` (`town` or `region`), `people` (ids), `events` (ids). The page projects latitude and longitude. You do not need `x` and `y`.

`journeys`: `id`, `line`, `title`, `who` (person ids), `stops` (place ids), `text`. After entry, a route is drawn in the line color. The map itself is hidden during the peek.

`events`: `id`, `person`, `type`, `year`, `when`, `text`, `place`, `c`, `s`, `line`. A place card lists an event only when that person is unlocked.

`sources` is an object keyed by ids such as `S1`: `title`, `type`, optional `url`, optional `citation`. Facts point at a source with `s`.

`walls.open`: `id`, `line`, `title`, `detail`. `walls.fell` is the same shape for walls that have closed.

`qa`: `id`, `question`, `answer` (string or null while waiting), `asked_at`, `answered_at`.

After entry, the map shows every person. Living people use a diamond. People who have died use a circle.

## Credits

Prices on the page are proposed. The tree unlock copy is `$19 (proposed), includes 10 credits`. The book stays `$129 proposed, trial: request a proof` at 80% or above, and `unlocks at 80%` below that.

The wallet still starts at 30 test credits on that phone, under the key `rootsTrial.v1.<invite id>.ledger`. The banner says `Trial: payment skipped`. Those 30 credits are the test balance. They are not reset to the 10 credits named in the proposed price.

Credits are spent only on research. The button is `Research this branch — 5 credits`. The first time someone clicks it before entry, the same checkout runs, the tree unlocks, and then the research webhook fires. Later clicks only send the research round.

| Action | Cost | Webhook `action` | Payload |
| --- | --- | --- | --- |
| Unlock the whole tree | 0 (proposed $19, skipped in trial) | none (`entry_unlock` is saved, not forwarded) | `{}` |
| Research a branch | 5 | `research_round` | `{ "line_id" }` |
| Question | 0 | `question` | `{ "text" }` |
| Upload | 0 | `upload` | `{ "filename", "content_type", "caption", "data_base64" }` |
| Book proof | 0 | `book_request` | `{ "completion_pct", "note" }` |

`unlock_card` and `unlock_photos` are rejected. The browser refuses a research round it cannot afford, and it does not charge twice for the same line id. The spend is saved only after the webhook accepts the POST. The page then says "Requested, your researcher will add it". New finds you publish are already unlocked.

There is no server-side credit balance. The ledger stays on the device. The entry-unlocked flag does not. It is stored for the invite id only, as `{ "entry_unlocked": true, "at": "<ISO time>" }`, with no family facts in that record.

## What the webhook receives

This trial does **not** speak the `intake.submitted` envelope in `docs/AGENT-INTEGRATION.md`. The body is the four-key JSON below, not an `evt_` event, and there is no Stripe call.

Every forward is JSON with exactly these keys:

```json
{
  "invite_id": "fam01",
  "action": "intake",
  "submitted_at": "2026-12-13T18:00:00.000Z",
  "payload": {}
}
```

`invite_id` comes from the cookie. `submitted_at` is set on the server. `Content-Type` is `application/json`.

The signature header is `X-Roots-Signature: t=<unix seconds>,v1=<hex>`. `v1` is HMAC-SHA256 of `GROK_WEBHOOK_SIGNING_SECRET` over the string `t + "." + body`, where `body` is the exact JSON string in the request. Hex is lowercase. `Authorization: Bearer <GROK_WEBHOOK_SECRET>` is added only when that variable is set.

Intake `payload` fields: `name`, `email` (optional), `side` (`maternal`, `paternal`, `either`, `unsure`), `parents` (two objects with `role`, `name`, `birth_year`, `birthplace`, `maiden_name`), `grandparents` (four objects with `role`, `name`, `years`, `place`, `maiden_name`), `great_grandparents`, `heritage`, `stories`, `military_or_immigration`, `want_to_learn`, `consent` (must be true).

Uploads are base64 in that same envelope, one file at a time, at most 4 MB decoded. The page reduces photos before sending. Nothing about the file is stored in the repo.

## Local

From the repo root, with `GROK_WEBHOOK_URL`, `GROK_WEBHOOK_SIGNING_SECRET`, and `SESSION_SECRET` exported:

```bash
node trial/dev-server.js
```

Open `http://127.0.0.1:8787/`. Port comes from `PORT` when set.

```bash
node trial/test/check.js
```

The test checks a bad token, a good token's cookie, `/api/family` without a cookie, a mocked intake forward, and a wallet that refuses an overspend. It uses a temporary invite list and does not change `invites.json`.
