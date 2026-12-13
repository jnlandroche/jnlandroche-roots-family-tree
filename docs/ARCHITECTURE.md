# Architecture

Proposed MVP stack for the product app. The app is not built. This document is the recommendation the next coding agent should follow unless Jeff changes it.

One option: **Vercel + Supabase + Stripe.**

Jeff already deploys on Vercel and already uses Supabase. Stripe is the test-mode checkout the MVP acceptance checks require. Do not introduce a second database, a second host, or a second card processor in v1.

The static trial site in `prototype/landroche-map/` stays a static site. It is the visual reference and the record of the Landroche trial. It is not the app, and it is not the sales page.

## What runs where

| Piece | Role |
| --- | --- |
| Vercel | Hosts the future Next.js app: sales page, intake, signed-in tree, map, and cards. Server routes verify Stripe, sign webhooks to Product Lead, and expose the agent ingest API. |
| Supabase Postgres | Source of truth for accounts, trees, people, media metadata, sources, credits, referrals, orders, and books. |
| Supabase Auth | Email login for customers. Invited family are accounts with a membership row. |
| Supabase Storage | Two buckets. Public objects are deceased, confirmed media only. Living-person and unconfirmed uploads stay in a private bucket. |
| Stripe | Test-mode Checkout for the entry tier and credit packs. Phase 2 adds the book. Prices are **proposed** in `docs/SPEC.md`. Store Stripe Price IDs in env, not as locked numbers in code. |
| Product Lead | Jeff's always-on Grok Bot. Not a Vercel function. Contract in `docs/AGENT-INTEGRATION.md`. |
| Roots | Researcher bot. Talks to Product Lead, not to Supabase. |

The browser holds the Supabase anon key only. Row Level Security is what keeps living-person fields out of logged-out and public responses. The service role key stays on the server. Product Lead never receives it. Product Lead writes through the ingest API, and the server uses the service role after it has checked the agent token.

```
browser
  │  anon key + user JWT, RLS enforced
  ▼
Next.js on Vercel  ── Stripe webhooks (Stripe signs these)
  │
  │  HMAC webhook (PRODUCT_LEAD_WEBHOOK_SECRET)
  ▼
Product Lead bot
  │  HMAC job (ROOTS_RESEARCH_WEBHOOK_SECRET)
  ▼
Roots
  │  findings back to Product Lead only
  ▼
Product Lead
  │  Bearer + HMAC (AGENT_INGEST_TOKEN, AGENT_INGEST_SECRET)
  ▼
Next.js ingest routes ── service role ──► Postgres
```

## App shape when it is built

Not in this seed. When it is built, prefer:

- Next.js App Router on Vercel, TypeScript.
- Server-side reads for any payload that could include a living person, so a public JSON file cannot leak one.
- The sales page can be static only if every person on it is deceased and the build fails when a living flag is present.
- No customer tree published as a static JSON file. The trial prototype is the exception, and it stays the exception.

Suggested placement, later: a `web/` app at the repo root, leaving `prototype/` untouched. Do not point the product domain at `prototype/landroche-map/`.

## Data model

Postgres via Supabase. UUID primary keys. `created_at` and `updated_at` on every table. Enable RLS on every table in the next section, including the supporting ones. Default is no access.

Names below are the tables to create. Types are the proposal. Adjust names only if a migration already exists. None does.

### accounts

One row per customer, tied to Supabase Auth.

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `auth_user_id` | uuid, unique, references `auth.users` |
| `email` | text, unique. The free-peek cap is one peek per email. |
| `display_name` | text |
| `created_at`, `updated_at` | timestamptz |

### trees

One family tree. Credits pool here, not on the person.

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `owner_account_id` | uuid, references `accounts`. The owner is the only role that can edit facts. |
| `title` | text |
| `status` | text: `peek`, `entry`, `building`, `done` |
| `generation_depth` | int. The generation the user chose, used by coverage. |
| `completion_percent` | numeric. 100 means finished. App computes it. |
| `completion_parts` | jsonb: `coverage`, `confidence`, `richness`, each 0–100 |
| `estimated_credits_to_completion` | int. **Proposed** formula in the spec. 0 at 100%. |
| `next_best_action` | text, shown beside the score |
| `peek_email` | text. Unique across trees so a second peek for the same email is refused. |
| `created_at`, `updated_at` | timestamptz |

### persons

`is_living` is required. The ingest API rejects a person when `is_living` is missing. Do not default it to false. A missing flag must not turn a living relative into a public card.

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `tree_id` | uuid, references `trees` |
| `external_key` | text. Stable id from Roots, unique per tree. |
| `is_living` | boolean, not null |
| `display_name` | text. Real name. Never selected for non-members when `is_living`. |
| `given_name`, `surname` | text, same rule |
| `birth_date`, `death_date` | date, null when unknown. Same rule. |
| `birth_year`, `death_year` | int, null when unknown. Same rule. |
| `birth_place`, `death_place` | text. Same rule. No precise place for a living person on a public response. |
| `bio` | text. Public peek shows the first two sentences for deceased people only. |
| `relation_label` | text. For a locked deceased card this can be public ("great-grandmother, mother's side"). |
| `placeholder_label` | text. Required when `is_living`. Example shape: "Living sibling of \[deceased name\]", or "Living relative" when a tighter label would identify them. |
| `linked_deceased_person_id` | uuid, nullable. The deceased relative named in the placeholder. |
| `father_id`, `mother_id` | uuid, nullable, self references |
| `generation` | int |
| `line_label` | text |
| `locked` | boolean. Locked cards are the credit gate. |
| `photos_unlocked` | boolean. Remaining photos cost **1 credit (proposed)** when false and more than one photo exists. |
| `on_sales_page` | boolean, default false. Check constraint: `on_sales_page` implies `is_living = false`. |
| `created_at`, `updated_at` | timestamptz |

Facts live in `person_facts` (supporting table). A Lead is stored and always returned with its label. The UI must not render a Lead as fact.

### media

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `tree_id` | uuid |
| `person_id` | uuid, nullable until the user confirms a suggestion |
| `storage_bucket` | text: `media-public` or `media-family` |
| `storage_path` | text |
| `caption` | text |
| `source_id` | uuid, nullable |
| `is_portrait` | boolean |
| `is_document` | boolean |
| `review_status` | text: `pending`, `confirmed`, `rejected`. Pending changes nothing else on the tree. |
| `suggested_person_id` | uuid, nullable. Suggestion only. |
| `created_at` | timestamptz |

Rule: if the person `is_living`, the object is in `media-family` and there is no public URL. Deceased confirmed images may be copied to `media-public`. Uploads start in `media-family` as `pending`.

### sources

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `tree_id` | uuid |
| `title` | text |
| `url` | text, nullable. Link-out for Ancestry, Find a Grave, Fold3, newspapers. |
| `citation` | text |
| `source_quality` | text. Primary records outrank other people's trees. |
| `created_at` | timestamptz |

### credit_wallets

One wallet per tree so invited family can pool credits. The spec's "per account" balance is this shared wallet for MVP. A second personal wallet is out of scope until Jeff asks.

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `tree_id` | uuid, unique |
| `balance` | int, not null, check `balance >= 0` |
| `updated_at` | timestamptz |

### credit_ledger

Append-only. The balance is the sum of `delta`, and `credit_wallets.balance` is the cached sum. Update both in one transaction.

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `wallet_id` | uuid |
| `delta` | int, not zero |
| `balance_after` | int |
| `reason` | text. Examples: `entry_grant`, `pack_purchase`, `unlock_card`, `unlock_photos`, `research_round`, `research_refund`, `referral_signup`, `referral_purchase`. Uploads are free and do not get a row. |
| `beneficiary_account_id` | uuid, nullable. Set on referral rows so each person's grant is visible on the shared wallet. |
| `idempotency_key` | text, unique |
| `actor` | text: `app`, `stripe`, `product_lead` |
| `ref_type`, `ref_id` | text, nullable |
| `created_at` | timestamptz |

Buying the entry tier twice does not insert a second `entry_grant`. The idempotency key for that grant is `entry:<tree_id>`.

A spend that would make `balance` negative is refused. The response includes the shortfall (`cost - balance`). No ledger row is written.

### referrals

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `tree_id` | uuid. The inviter's tree. The invitee joins this tree. |
| `inviter_account_id` | uuid |
| `code` | text, unique |
| `invitee_account_id` | uuid, nullable until sign-up |
| `invitee_email` | text, nullable |
| `status` | text: `sent`, `signed_up`, `purchased` |
| `signup_reward_granted` | boolean, default false |
| `purchase_reward_granted` | boolean, default false |
| `created_at` | timestamptz |

One wallet per tree, shared by the members. The acceptance check says both parties gain **5 credits (proposed)** once. With a pooled wallet that is two ledger rows on the same wallet, each `delta = 5`, each with its own `beneficiary_account_id` and idempotency key: `referral_signup_invitee:<referral_id>` and `referral_signup_inviter:<referral_id>`. The balance increases by 10. The history shows both grants. A self-invite (same account or same email as the inviter) writes nothing. A reused code writes nothing.

When Phase 2 gives the invitee a second tree, the invitee grant is written on that tree's wallet instead of a second row on the inviter's wallet. Do not invent a third bonus.

Purchase grant: **10 credits (proposed)** to the inviter once, key `referral_purchase:<referral_id>`, `beneficiary_account_id` set to the inviter.

### orders

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `account_id` | uuid |
| `tree_id` | uuid |
| `sku` | text: `entry`, `credits_10`, `credits_30`, `credits_75`, later `book`, `book_extra` |
| `amount_cents` | int. **Proposed** amounts: entry 1900, packs 900 / 2400 / 4900, book 12900, extra copy 8900. |
| `currency` | text, `usd` |
| `credits_granted` | int. Entry **10 (proposed)**. Packs 10, 30, 75. Book 0. |
| `status` | text: `pending`, `paid`, `failed`, `cancelled` |
| `stripe_checkout_session_id` | text, unique |
| `stripe_payment_intent_id` | text, nullable |
| `idempotency_key` | text, unique |
| `created_at` | timestamptz |

Failed or cancelled leaves the wallet unchanged. Credits are granted only when status moves to `paid`, inside the same transaction as the ledger insert.

### books

Phase 2. Create the table in the first migration so the model is complete. Do not build ordering yet.

| Column | Notes |
| --- | --- |
| `id` | uuid, primary key |
| `tree_id` | uuid |
| `order_id` | uuid, nullable, references `orders` |
| `status` | text: `locked`, `available`, `proof`, `ordered` |
| `include_living` | boolean, default false. True only when a signed-in member explicitly chooses it. Public or shared copies ignore this and use placeholders. |
| `proof_storage_path` | text, nullable |
| `vendor`, `vendor_order_id` | text, nullable |
| `copy_count` | int, default 1 |
| `created_at`, `updated_at` | timestamptz |

Available when `completion_percent` is at least 80, or the family marks the tree done. The proof and the print order use the tree as it stands then, including when completion is under 100. 100 remains the finished research score only. It is not the book gate.

### Supporting tables

These are not in the original table list. They are required for the acceptance checks and the agent contract.

**tree_members.** Who may see living people.

| Column | Notes |
| --- | --- |
| `id` | uuid |
| `tree_id` | uuid |
| `account_id` | uuid |
| `role` | text: `owner`, `contributor`, `viewer`. Invited family use `contributor` or `viewer`. Only `owner` updates facts. |
| `referral_id` | uuid, nullable |
| `removed_at` | timestamptz, nullable. Non-null means the public view from then on. |

Unique `(tree_id, account_id)`.

**person_facts.**

| Column | Notes |
| --- | --- |
| `id` | uuid |
| `person_id` | uuid |
| `tree_id` | uuid |
| `kind` | text, such as `birth`, `death`, `marriage` |
| `value` | text |
| `confidence` | text: `confirmed`, `likely`, `lead` |
| `note` | text |
| `review_status` | text: `pending`, `confirmed`. AI placements stay `pending` until the user confirms. |
| `created_at` | timestamptz |

**person_fact_sources.** `(fact_id, source_id)` primary key. Every non-pending fact needs at least one source before it is shown.

**intakes.** The form submission. One per tree for the free peek.

Parents and grandparents as jsonb: name, birth year, birth place, `is_living`, and `consent_to_share` for each living person. Plus one `family_story` and optional media ids. The whole payload is private. No public URL returns it.

**messages** and **questions.** Customer thread and the 3 to 5 questions per round. See `docs/AGENT-INTEGRATION.md`.

**agent_requests.** Idempotency store for ingest: `idempotency_key` unique, `body_sha256`, response status, response body, `created_at`.

**webhook_deliveries.** Outbound events to Product Lead: event id unique, type, attempt count, last status.

## Row Level Security

Logged-out or public requests never return living-person fields. That means name, photo, birth date, death date, birth year, death year, and place. The same ban covers a signed-in user who is not a current member of that tree, and a member whose `removed_at` is set.

Postgres RLS hides rows, not columns. A policy of "members can select `persons`" is safe only because non-members have **no** `SELECT` on `persons`, `person_facts`, `media`, `intakes`, `messages`, or `questions`. Do not add an anon policy that returns living rows with some columns. PostgREST would still serve the other columns if a row is visible.

### Helper

```sql
create function public.is_tree_member(p_tree uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.tree_members m
    join public.accounts a on a.id = m.account_id
    where m.tree_id = p_tree
      and a.auth_user_id = auth.uid()
      and m.removed_at is null
  );
$$;
```

Revoke execute from `anon` if the function is only used inside policies. Do not let the client call helpers that leak membership of other trees beyond a boolean they already learn by being denied.

### Direct table access

| Table | anon | authenticated non-member | current member |
| --- | --- | --- | --- |
| `accounts` | none | own row only | own row only |
| `trees` | none | none | select rows they belong to |
| `tree_members` | none | none | select membership of their trees |
| `persons`, `person_facts`, `person_fact_sources` | none | none | select all rows in their trees, including `is_living = true` with full columns |
| `media` | none on the table | none | select metadata in their trees. Storage policy below gates bytes. |
| `sources` | none | none | select sources for their trees |
| `credit_wallets`, `credit_ledger` | none | none | select the wallet of their trees |
| `referrals` | none, except a single lookup by `code` through a definer function that returns only `tree title` and inviter display name, no living-person fields | same | select referrals for their trees |
| `orders` | none | own orders | own orders |
| `books` | none | none | select books for their trees. `include_living` preview bytes follow the book rule. |
| `intakes`, `messages`, `questions` | none | none | select for their trees |

`anon` and `authenticated` do not get table grants on `persons`. Grants plus RLS both have to deny. The service role bypasses RLS, so server routes that use it must apply the same stripping before they write a response. Do not log living-person fields in client-visible logs.

Owner-only updates: `UPDATE` and `DELETE` on `persons` and `person_facts` require `role = 'owner'` and `removed_at is null`. Contributors insert `media` and `messages`. They do not edit facts.

### Public projection

Customer trees that are shared by link still have a logged-out view. That view is a `SECURITY DEFINER` function, not a table grant. The return type has no place to put a living person's name, dates, place, or photo path.

```sql
create function public.public_person_cards(p_tree uuid)
returns table (
  id uuid,
  tree_id uuid,
  is_living boolean,
  placeholder_label text,
  display_name text,
  birth_year int,
  death_year int,
  relation_label text,
  bio_excerpt text,
  photo_path text,
  photo_count int,
  locked boolean,
  credit_cost int
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.tree_id,
    p.is_living,
    case when p.is_living then p.placeholder_label else null end,
    case when p.is_living then null else p.display_name end,
    case when p.is_living then null else p.birth_year end,
    case when p.is_living then null else p.death_year end,
    case when p.is_living then null else p.relation_label end,
    case when p.is_living or p.locked then null else left(p.bio, 280) end,
    case when p.is_living or p.locked then null else (
      select storage_path from public.media m
      where m.person_id = p.id
        and m.review_status = 'confirmed'
        and m.storage_bucket = 'media-public'
      order by m.is_portrait desc
      limit 1
    ) end,
    case when p.is_living then 0 else (
      select count(*)::int from public.media m
      where m.person_id = p.id and m.review_status = 'confirmed'
    ) end,
    p.locked,
    case when p.locked then 2 else 0 end
  from public.persons p
  where p.tree_id = p_tree;
$$;
```

Grant `EXECUTE` on `public_person_cards(uuid)` to `anon` and `authenticated`. The function returns living rows as placeholders only. It returns no birth place, death place, full bio, or private storage path. Locked cards return no bio and no photo path. The `left(bio, 280)` expression is only a sketch of a short public excerpt. The free peek still shows the first two sentences, which the app should cut on sentence boundaries before it calls this shape.

Map pins for the public function are a second function, `public_map_pins(p_tree uuid)`. Living people contribute either no pin or a region-level pin with no name. Deceased pins can carry place labels. Do not add coordinates of a living person's home.

`placeholder_label` is computed when the person is saved. If the label plus other public facts would identify them, store `Living relative` instead. The public function does not invent a sharper label.

Sales page rows are `persons` with `on_sales_page = true`, which the check constraint forces to `is_living = false`. A view `sales_cards` selects only those rows and only deceased display columns. Grant `SELECT` on `sales_cards` to `anon`. The view should be `security_invoker = false` only if the underlying tables are not directly granted. Prefer a definer function `sales_page_cards()` with the same column list so a future policy change cannot widen it.

### Storage

| Bucket | Public | Who can read |
| --- | --- | --- |
| `media-public` | yes | Anyone with the URL. Writers must refuse the upload when the person `is_living` or `review_status` is not `confirmed`. |
| `media-family` | no | Signed URL issued only after `is_tree_member(tree_id)` is true. Removed members get no new URL. |

The logged-out API test downloads every URL in the public JSON. A living person's file name or storage path must not appear. Search the body for the name, the photo file name, dates, and place.

### Test that has to exist

One test signs out, calls every route and RPC that feeds the tree, the map, the cards, and the sales page, and asserts zero matches for a fixture living person's name, photo file, birth date, death date, and place. A second test uses a signed-in user with no membership. A third sets `removed_at` and repeats. A fourth signs in as a member and expects the full card, the Living badge data, and the distinct pin fields.

Service-role tests do not count. They bypass RLS.

## Payments

Stripe Checkout, test mode, until Jeff locks prices.

| SKU | Amount (proposed) | Credits (proposed) | Idempotency |
| --- | --- | --- | --- |
| `entry` | $19 | 10, plus the peek unlock | `entry:<tree_id>` for the grant |
| `credits_10` | $9 | 10 | Stripe event id |
| `credits_30` | $24 | 30 | Stripe event id |
| `credits_75` | $49 | 75 | Stripe event id |

The app grants credits when Stripe says `paid`. Product Lead is notified after that, and does not grant those credits itself. Details are in `docs/AGENT-INTEGRATION.md`.

## Completion math

The app recomputes. It does not trust a bare percent from the bot.

Weights (**proposed**): coverage 40%, confidence 35%, richness 25%.

- Coverage: filled slots out to `trees.generation_depth`. A proven dead end counts as filled.
- Confidence: mean of Confirmed 1.0, Likely 0.6, Lead 0.2, over facts that are not `pending`.
- Richness: share of people with a confirmed photo, a bio, and at least two sources.

Estimated credits (**proposed**): `2 * locked cards + 1 * people with extra photos still locked + 5 * open walls or unfinished lines`. At 100%, store 0.

## What this seed does not include

No Next.js app, no Supabase migration, no Stripe products, and no bot deployment. `.env.example` lists the variable names so the next agent does not invent new ones or commit values.
