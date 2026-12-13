# Agent integration

Jeff's Grok Bot **Product Lead** is the always-on agent for a customer after they submit the intake form or finish checkout. **Roots** is the researcher. Roots does not talk to the customer and does not write the database. Product Lead asks the follow-up questions, queues research rounds to Roots, and writes results back to the app.

The app is the source of truth for people, cards, photos, sources, the completion score, and credits. The bots are not.

No secret belongs in the repo. Names and only names are in `.env.example`.

## Actors

| Actor | Holds | Must not hold |
| --- | --- | --- |
| Customer browser | Supabase user JWT | Agent tokens, webhook secrets, service role key |
| App server (Vercel) | `PRODUCT_LEAD_WEBHOOK_SECRET`, `AGENT_INGEST_TOKEN`, `AGENT_INGEST_SECRET`, `ROOTS_RESEARCH_WEBHOOK_SECRET` is not required on the app, Stripe secrets, Supabase service role | — |
| Product Lead | Webhook secret to verify app calls, `AGENT_INGEST_TOKEN`, `AGENT_INGEST_SECRET`, `ROOTS_RESEARCH_WEBHOOK_SECRET`, `ROOTS_RESEARCH_WEBHOOK_URL` | Supabase service role, Stripe secret, user passwords |
| Roots | `ROOTS_RESEARCH_WEBHOOK_SECRET` | `AGENT_INGEST_TOKEN`, service role, Stripe |

Purchase grants (entry tier, credit packs) are written by the app when Stripe marks the order paid. Product Lead is told afterward. It must not grant those credits again. It may spend credits for a research round, and it may refund that spend if Roots fails, through the ledger endpoint. Both writes are idempotent.

## When a webhook fires

| App event | Webhook `type` | What Product Lead does |
| --- | --- | --- |
| Intake saved | `intake.submitted` | Start follow-up Q&A. Queue the free-peek research round with Roots after the minimum intake is present. |
| Stripe order reaches `paid` | `checkout.completed` | Continue the tree. Do not add credits. The wallet already changed. |
| Customer sends a chat message | `customer.message` | Reply through the messages endpoint. |
| Customer answers a numbered question | `customer.answer` | Use the answer as a lead. Do not mark it Confirmed. Write a pending fact or hand it to Roots. |

Free-peek intake counts. The customer does not need to have paid.

The app sends the webhook only after its own database transaction commits. If Product Lead is down, the app retries. The customer's confirmation screen does not wait on the bot.

## Signing: app to Product Lead

`POST` the JSON body to `PRODUCT_LEAD_WEBHOOK_URL`.

Headers:

| Header | Value |
| --- | --- |
| `Content-Type` | `application/json` |
| `X-Roots-Timestamp` | Unix seconds |
| `X-Roots-Signature` | `v1=` plus hex HMAC-SHA256 |
| `X-Roots-Webhook-Version` | `2026-12-13` |
| `X-Roots-Event-Id` | Same as body `id` |

String to sign, UTF-8: `timestamp + "." + raw body bytes`. Key: `PRODUCT_LEAD_WEBHOOK_SECRET`.

Product Lead rejects the request when:

- the signature does not match (constant-time compare)
- the timestamp is more than 300 seconds from now
- the version is not `2026-12-13`
- `X-Roots-Event-Id` disagrees with body `id`

During rotation, try `PRODUCT_LEAD_WEBHOOK_SECRET` and then `PRODUCT_LEAD_WEBHOOK_SECRET_PREVIOUS`.

Retries: the app retries on timeout, network error, and HTTP 429 or 5xx. Five attempts, exponential backoff (about 10s, 30s, 2m, 5m, 15m). HTTP 4xx other than 409 is not retried. Store each attempt on `webhook_deliveries`.

Idempotency: body `id` is the event id. A duplicate `id` returns **200** with `{ "status": "duplicate" }` and does not start a second research job, a second question round, or a second credit effect. The first delivery's side effects stand.

## Webhook body

Top-level object, every type:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://roots.invalid/schemas/product-lead-webhook.json",
  "type": "object",
  "additionalProperties": false,
  "required": ["id", "type", "created_at", "customer_id", "tree_id", "idempotency_key", "data"],
  "properties": {
    "id": { "type": "string", "minLength": 8, "maxLength": 80, "pattern": "^evt_" },
    "type": {
      "enum": ["intake.submitted", "checkout.completed", "customer.message", "customer.answer"]
    },
    "created_at": { "type": "string", "format": "date-time" },
    "customer_id": { "type": "string", "format": "uuid" },
    "account_id": { "type": "string", "format": "uuid" },
    "tree_id": { "type": "string", "format": "uuid" },
    "idempotency_key": { "type": "string", "minLength": 8, "maxLength": 200 },
    "data": { "type": "object" }
  }
}
```

`idempotency_key` equals `id` for webhooks. It is repeated so the bot can use one dedupe column.

### `data` for `intake.submitted`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://roots.invalid/schemas/intake-data.json",
  "type": "object",
  "additionalProperties": false,
  "required": ["email", "parents", "grandparents", "consent"],
  "properties": {
    "email": { "type": "string", "format": "email" },
    "parents": { "type": "array", "maxItems": 4, "items": { "$ref": "#/$defs/relative" } },
    "grandparents": { "type": "array", "maxItems": 8, "items": { "$ref": "#/$defs/relative" } },
    "family_story": { "type": "string", "maxLength": 8000 },
    "photo_ids": {
      "type": "array",
      "maxItems": 12,
      "items": { "type": "string", "format": "uuid" }
    },
    "consent": {
      "type": "object",
      "additionalProperties": false,
      "required": ["sample_private", "living_persons_confirmed"],
      "properties": {
        "sample_private": { "const": true },
        "living_persons_confirmed": { "type": "boolean" }
      }
    }
  },
  "$defs": {
    "relative": {
      "type": "object",
      "additionalProperties": false,
      "required": ["role", "is_living", "consent_to_share"],
      "properties": {
        "role": { "enum": ["mother", "father", "maternal_grandmother", "maternal_grandfather", "paternal_grandmother", "paternal_grandfather"] },
        "name": { "type": "string", "maxLength": 200 },
        "birth_year": { "type": ["integer", "null"], "minimum": 1800, "maximum": 2100 },
        "birth_place": { "type": ["string", "null"], "maxLength": 300 },
        "is_living": { "type": "boolean" },
        "consent_to_share": { "type": "boolean" }
      }
    }
  }
}
```

If `is_living` is true, `consent_to_share` must be true or the app rejects the intake before the webhook. The webhook body still carries the flag so Product Lead can badge those people as living and keep them off any public write.

Photos are ids of objects already stored by the app. The webhook does not contain image bytes.

### `data` for `checkout.completed`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["order_id", "stripe_event_id", "sku", "amount_cents", "currency", "credits_granted", "status"],
  "properties": {
    "order_id": { "type": "string", "format": "uuid" },
    "stripe_event_id": { "type": "string", "minLength": 4 },
    "sku": { "enum": ["entry", "credits_10", "credits_30", "credits_75", "book", "book_extra"] },
    "amount_cents": { "type": "integer", "minimum": 0 },
    "currency": { "const": "usd" },
    "credits_granted": { "type": "integer", "minimum": 0 },
    "status": { "const": "paid" }
  }
}
```

The app sends this only for `paid`. Failed and cancelled payments send nothing and change nothing.

### `data` for `customer.message` and `customer.answer`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["message_id", "thread_id", "body"],
  "properties": {
    "message_id": { "type": "string", "format": "uuid" },
    "thread_id": { "type": "string", "format": "uuid" },
    "question_id": { "type": ["string", "null"], "format": "uuid" },
    "in_reply_to": { "type": ["string", "null"], "format": "uuid" },
    "body": { "type": "string", "minLength": 1, "maxLength": 8000 }
  }
}
```

`customer.answer` requires `question_id`. `customer.message` sends `question_id: null`.

## Customer messages and Q&A

The thread lives in the app. Product Lead does not open its own chat with the customer's inbox. Email, if used, is a notification that a reply is waiting. The text of record is the `messages` row.

### Customer to Product Lead

1. The signed-in member posts to `POST /api/trees/{tree_id}/messages` with their user JWT.
2. The app checks membership, inserts the row (`author = customer`, `delivery = queued`), and commits.
3. The app sends `customer.message` or, when the body is tied to a `question_id`, `customer.answer`.
4. On HTTP 2xx, delivery becomes `accepted`. Duplicate event ids are 2xx and stay accepted.

The customer can answer in the thread or on a question card. Both paths set `question_id` when they are answers, and both use this webhook. There is not a second channel.

### Product Lead to the customer

1. Product Lead calls `POST /api/agent/v1/trees/{tree_id}/messages` (schema below).
2. The app inserts `author = product_lead`.
3. The signed-in client sees the row through Supabase Realtime on `messages`, or by `GET /api/trees/{tree_id}/messages`.
4. Non-members and logged-out callers do not receive the thread. Questions can name a living person only inside this member-only channel.

Questions are first-class so an answer can be matched.

1. Product Lead calls `POST /api/agent/v1/trees/{tree_id}/questions` with 3 to 5 questions and a stable id for each.
2. The app shows them in the review thread.
3. The customer's reply comes back as `customer.answer`.
4. Product Lead must not write that reply as a Confirmed fact. It may insert a `person_fact` with `review_status = pending` and `confidence = lead`, or include the answer in the next Roots job. The user confirms before it changes the tree. This is the same rule as photo suggestions.

A research round does not finish silently. It ends by posting those 3 to 5 questions.

## Research queue: Product Lead to Roots

Not an app endpoint. Product Lead `POST`s to `ROOTS_RESEARCH_WEBHOOK_URL`, HMAC-signed the same way, with `ROOTS_RESEARCH_WEBHOOK_SECRET`.

Job body:

```json
{
  "id": "job_01JEXAMPLE",
  "tree_id": "00000000-0000-4000-8000-000000000001",
  "customer_id": "00000000-0000-4000-8000-000000000002",
  "round_kind": "free_peek",
  "scope": { "line": "mother", "person_ids": [] },
  "known": { "parents": [], "grandparents": [], "answers": [] },
  "budget_credits": 0,
  "idempotency_key": "job_01JEXAMPLE"
}
```

`round_kind` is `free_peek` or `research_round`. A `research_round` is allowed only after the app has accepted a **5 credit (proposed)** spend for that `job` id. Free peek jobs send `budget_credits: 0` and do not spend. One free peek per email is enforced by the app before this job is created. Product Lead still treats a second `intake.submitted` for an email the app rejected as a non-event: the app will not send it.

Roots replies to Product Lead with findings (people, facts, source citations, photo URLs it is allowed to use, open questions). That reply is bot-to-bot. Roots then stops. Product Lead is the only caller of the ingest API.

If Roots fails after a 5-credit spend, Product Lead posts a refund ledger entry with a new idempotency key `research_refund:<job_id>` and `delta` of `+5`. It does not reuse the spend key.

## Ingest API: Product Lead to the app

Base path: `/api/agent/v1`

Auth, both required:

| Header | Rule |
| --- | --- |
| `Authorization` | `Bearer` plus `AGENT_INGEST_TOKEN` |
| `X-Roots-Timestamp` | Unix seconds, within 300 seconds |
| `X-Roots-Signature` | `v1=` hex HMAC-SHA256 of `timestamp + "." + raw body`, key `AGENT_INGEST_SECRET` |
| `Idempotency-Key` | Required on every write. 8 to 200 characters. |
| `Content-Type` | `application/json` |

A user JWT on these routes is **401**. A valid bearer without a valid HMAC is **401**. The ingest token on a customer route is **401**.

The server compares the token in constant time, then the signature, then the timestamp. It does not parse the JSON until the signature matches the raw bytes.

### Idempotency

`agent_requests` stores the key, the SHA-256 of the raw body, the status code, and the response body.

| Case | Result |
| --- | --- |
| New key | Run the write. Store the response. |
| Same key, same body hash | Return the stored response. Do not write again. |
| Same key, different body hash | **409** `idempotency_conflict`. Do not write. |
| Ledger `idempotency_key` already in `credit_ledger` | Return the original ledger row even if the agent_requests row was lost. Credits move once. |

Store keys for at least 30 days.

### Error shape

```json
{
  "error": {
    "code": "insufficient_credits",
    "message": "This unlock costs 2 credits. The wallet has 1.",
    "shortfall": 1
  }
}
```

| HTTP | `code` | When |
| --- | --- | --- |
| 401 | `unauthorized` | Bad or missing token or signature |
| 409 | `idempotency_conflict` | Same key, different body |
| 409 | `already_applied` | Used only if a duplicate key races the ledger unique constraint. Body is the original result. |
| 402 | `insufficient_credits` | Spend would go negative. `shortfall` is set. No row written. |
| 422 | `validation` | Schema failure, missing `is_living`, living person marked `on_sales_page`, Lead submitted as confirmed |
| 404 | `not_found` | Unknown tree |

### People

`PUT /api/agent/v1/trees/{tree_id}/people`

Upsert by `external_key` inside the tree. Omitted people are left in place. This is not a replace-all.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["people"],
  "properties": {
    "people": {
      "type": "array",
      "minItems": 1,
      "maxItems": 100,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["external_key", "is_living"],
        "properties": {
          "external_key": { "type": "string", "minLength": 1, "maxLength": 80 },
          "is_living": { "type": "boolean" },
          "display_name": { "type": ["string", "null"], "maxLength": 200 },
          "given_name": { "type": ["string", "null"] },
          "surname": { "type": ["string", "null"] },
          "birth_year": { "type": ["integer", "null"] },
          "death_year": { "type": ["integer", "null"] },
          "birth_date": { "type": ["string", "null"], "format": "date" },
          "death_date": { "type": ["string", "null"], "format": "date" },
          "birth_place": { "type": ["string", "null"], "maxLength": 300 },
          "death_place": { "type": ["string", "null"], "maxLength": 300 },
          "relation_label": { "type": ["string", "null"], "maxLength": 200 },
          "placeholder_label": { "type": ["string", "null"], "maxLength": 200 },
          "linked_deceased_external_key": { "type": ["string", "null"] },
          "father_external_key": { "type": ["string", "null"] },
          "mother_external_key": { "type": ["string", "null"] },
          "generation": { "type": ["integer", "null"], "minimum": 0, "maximum": 20 },
          "line_label": { "type": ["string", "null"] },
          "locked": { "type": "boolean" },
          "on_sales_page": { "type": "boolean" }
        }
      }
    }
  }
}
```

Server rules:

- `is_living: true` requires `placeholder_label`. If the label would identify the person together with public facts, the server rewrites it to `Living relative`.
- `on_sales_page: true` with `is_living: true` is **422**.
- `is_living: true` forces any media for that person into `media-family`.
- Deceased people shown to the public need a death year or another stored deceased confirmation. Do not infer "dead" from a missing flag.

Response: `{ "upserted": [ { "external_key": "p_test_1", "id": "<uuid>" } ] }`

### Cards

`PUT /api/agent/v1/trees/{tree_id}/cards`

Bios, facts, and confidence for people already upserted. "Card" means what the person card shows, not a separate visual object.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["cards"],
  "properties": {
    "cards": {
      "type": "array",
      "minItems": 1,
      "maxItems": 100,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["external_key", "facts"],
        "properties": {
          "external_key": { "type": "string" },
          "bio": { "type": ["string", "null"], "maxLength": 20000 },
          "facts": {
            "type": "array",
            "items": {
              "type": "object",
              "additionalProperties": false,
              "required": ["external_key", "kind", "value", "confidence", "source_external_keys"],
              "properties": {
                "external_key": { "type": "string" },
                "kind": { "type": "string" },
                "value": { "type": "string", "maxLength": 4000 },
                "confidence": { "enum": ["confirmed", "likely", "lead"] },
                "note": { "type": ["string", "null"] },
                "source_external_keys": {
                  "type": "array",
                  "minItems": 1,
                  "items": { "type": "string" }
                }
              }
            }
          }
        }
      }
    }
  }
}
```

A fact with `confidence: confirmed` or `likely` and an empty `source_external_keys` is **422**. The schema already requires one source. AI text that did not come from the family or a source is not a fact. No invented people: every card `external_key` must already exist from the people endpoint or this request is **422**.

Facts written here are `review_status = confirmed` only when a source is attached and confidence is not being used to sneak a Lead through. Leads are stored as leads. The UI contract is in the spec: a Lead always shows its label.

Family answers that are not yet sourced are not sent to this endpoint as confirmed. Use the questions flow and a later revision.

### Photos

Bytes go to Storage first. Metadata goes to this endpoint.

`POST /api/agent/v1/trees/{tree_id}/media/upload-url`

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["filename", "content_type", "person_external_key"],
  "properties": {
    "filename": { "type": "string", "maxLength": 200 },
    "content_type": { "enum": ["image/jpeg", "image/png", "image/webp"] },
    "person_external_key": { "type": "string" },
    "is_document": { "type": "boolean" }
  }
}
```

Response: `{ "media_id": "<uuid>", "upload_url": "<signed put>", "expires_in": 600 }`.

The server picks the bucket. Living person: `media-family`. Deceased: `media-family` until the media record is confirmed, then the server may copy to `media-public`. Product Lead does not choose a public bucket for a living person. A client-supplied bucket is ignored.

`PUT /api/agent/v1/trees/{tree_id}/media`

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["media"],
  "properties": {
    "media": {
      "type": "array",
      "minItems": 1,
      "maxItems": 50,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "person_external_key", "caption"],
        "properties": {
          "id": { "type": "string", "format": "uuid" },
          "person_external_key": { "type": "string" },
          "caption": { "type": "string", "maxLength": 1000 },
          "source_external_key": { "type": ["string", "null"] },
          "is_portrait": { "type": "boolean" },
          "review_status": { "enum": ["pending", "confirmed"] }
        }
      }
    }
  }
}
```

Images the family uploads stay `pending` until the user confirms. Product Lead may set `confirmed` only for a source it can cite (a public-domain or licensed scan it fetched under the rules in `docs/SPEC.md`). AI-made images are rejected: there is no `generated: true` field, and a caption that the server cannot tie to a source stays `pending`.

### Sources

`PUT /api/agent/v1/trees/{tree_id}/sources`

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["sources"],
  "properties": {
    "sources": {
      "type": "array",
      "minItems": 1,
      "maxItems": 200,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["external_key", "title"],
        "properties": {
          "external_key": { "type": "string" },
          "title": { "type": "string", "maxLength": 500 },
          "url": { "type": ["string", "null"], "maxLength": 2000 },
          "citation": { "type": ["string", "null"], "maxLength": 4000 },
          "source_quality": {
            "enum": ["primary", "derivative", "index", "family_tree", "family_memory", "unknown"]
          }
        }
      }
    }
  }
}
```

Link out for Ancestry, Find a Grave, Fold3, and newspaper sites that bar bots. `url` may point at the human page. Do not attach a bulk download.

### Completion

`POST /api/agent/v1/trees/{tree_id}/completion:recompute`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "next_best_action": { "type": "string", "maxLength": 300 }
  }
}
```

The server recomputes coverage, confidence, richness, the overall percent, and estimated credits from the rows it has, using the **proposed** weights and formula in `docs/SPEC.md`. It ignores any percent in the body. If the caller sends `completion_percent`, the server returns **422**. That field is not in the schema and `additionalProperties` is false.

Response:

```json
{
  "completion_percent": 41.0,
  "parts": { "coverage": 55.0, "confidence": 40.0, "richness": 20.0 },
  "estimated_credits_to_completion": 60,
  "estimate_label": "estimate",
  "next_best_action": "Add 2 grandparent photos to raise richness."
}
```

At 100%, `estimated_credits_to_completion` is 0.

### Credits

`POST /api/agent/v1/trees/{tree_id}/credits`

Product Lead uses this for research spends and refunds. Not for entry grants or pack purchases.

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["delta", "reason"],
  "properties": {
    "delta": { "type": "integer" },
    "reason": {
      "enum": ["research_round", "research_refund", "unlock_card", "unlock_photos"]
    },
    "ref_type": { "type": "string" },
    "ref_id": { "type": "string" }
  }
}
```

The `Idempotency-Key` header is the ledger key. Recommended keys: `research:<job_id>`, `research_refund:<job_id>`, `unlock_card:<person_id>`, `unlock_photos:<person_id>`.

`unlock_card` must be `delta: -2`. `unlock_photos` must be `delta: -1`. `research_round` must be `delta: -5`. `research_refund` must be `delta: 5`. Other amounts are **422**. Amounts are **proposed** and will change only when the spec changes.

Success:

```json
{
  "ledger_id": "<uuid>",
  "delta": -2,
  "balance_after": 8,
  "reason": "unlock_card"
}
```

Insufficient credits: **402** with `shortfall`. The card stays locked.

### Questions

`POST /api/agent/v1/trees/{tree_id}/questions`

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["round_id", "questions"],
  "properties": {
    "round_id": { "type": "string", "minLength": 1 },
    "questions": {
      "type": "array",
      "minItems": 3,
      "maxItems": 5,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["external_key", "prompt"],
        "properties": {
          "external_key": { "type": "string" },
          "prompt": { "type": "string", "minLength": 1, "maxLength": 500 },
          "person_external_key": { "type": ["string", "null"] }
        }
      }
    }
  }
}
```

Response: `{ "questions": [ { "external_key": "q1", "id": "<uuid>" } ] }`

### Messages

`POST /api/agent/v1/trees/{tree_id}/messages`

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["body"],
  "properties": {
    "body": { "type": "string", "minLength": 1, "maxLength": 8000 },
    "in_reply_to": { "type": ["string", "null"], "format": "uuid" },
    "question_external_key": { "type": ["string", "null"] }
  }
}
```

The `Idempotency-Key` is the agent message id. A retry returns the same `message_id`.

Response: `{ "message_id": "<uuid>", "thread_id": "<uuid>" }`

The app then shows that row to current members of the tree. That is the return path. Product Lead does not get a customer email address in the ingest response. The intake webhook already had the email for the peek cap. Do not copy it into logs on the bot beyond what the follow-up needs, and do not put it on a public card.

## Order of a free peek

1. App saves intake and sends `intake.submitted`.
2. Product Lead asks anything the intake left blank, through `questions` or `messages`.
3. Product Lead queues a `free_peek` job to Roots. No credit spend.
4. Roots returns findings to Product Lead.
5. Product Lead writes `sources`, then `people` (living flags set), then `cards`, then `media`.
6. Product Lead calls `completion:recompute`.
7. Product Lead posts 3 to 5 questions.
8. The app renders abbreviated bios (first two sentences), 1 of X photos, locked cards with the **proposed** credit cost, and a map whose later routes are greyed. Living people are placeholders for anyone who is not an invited member.

A second intake for the same email never reaches step 1. The app refuses it.

## Order of a research round

1. Product Lead calls `credits` with `research_round` and key `research:<job_id>`.
2. On 402, it tells the customer they are short, and it does not call Roots.
3. On 200, it queues Roots.
4. On Roots success, it writes sources, people, cards, media, recomputes completion, and posts questions.
5. On Roots failure, it refunds with `research_refund:<job_id>`.

## What Product Lead must not do

- Commit or echo secrets, tokens, or the service role key.
- Invent a person, a photo, or a date.
- Show or store a Lead as Confirmed.
- Set `on_sales_page` on a living person.
- Put a living person's name, photo, dates, or place in any payload the app marks public. Member threads are allowed to name them.
- Grant entry or pack credits. The app does that from Stripe, once.
- Call Roots with a paid round before the 5-credit ledger write succeeds.
- Scrape Ancestry, Find a Grave, Fold3, or other sources the spec says to link out.

## Fixture ids

Examples in this document use nil-like UUIDs and `evt_` / `job_` prefixes. They are not real customers. Do not paste people from `prototype/landroche-map/data/` into webhook examples or into the sales page.
