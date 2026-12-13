# Family tree product spec

Converted from the Family Tree Product Plan (updated 12 December 2026). This is the product description for the next coding agent. It is not an implementation.

All prices, credit amounts, rewards, weights, and formulas below are **proposed** until Jeff Landroche locks them. Nothing here is a market measurement. Phase 0 exists to replace estimates with measured cost and with what five families actually say.

The Landroche map and the Hylton map are trial runs. They stay as they are. Living-relative rules in this spec apply to **new customer accounts** and the **product sales page**.

Not legal advice. A lawyer reviews licensing before launch.

Visual reference for cards and the travel map: the static copy in `prototype/landroche-map/`, taken from [https://landroche-family-map.vercel.app/](https://landroche-family-map.vercel.app/).

## Product concept

Free peek at a few person cards and a partial travel map, a cheap entry tier that unlocks more, credit packs that finish the tree, family referrals that bring in new sign-ups, and a printed heirloom book as the final sale.

The person cards and the map are the product's face. The old single full-tree price is dropped. The spend is spread out: cheap entry, pay as you go, book last.

A free peek has to wow or nothing converts: at least three people with a real photo, one sourced story, and one surprise fact. Each research round ends with 3 to 5 questions only the family can answer (names, nicknames, places, who is in a photo). One peek per email, two rings maximum, so research cost stays bounded.

## Where Roots stands today

Read from the live Landroche site and its data on 12 December 2026. The copied `data/model.json` matches this snapshot: Numbers completion **33.8%** overall, quality **74%**. That is the real score for the Landroche tree. The 69% figure further down is a hypothetical illustration, not the live score.

| | |
| --- | --- |
| Deceased people | 101, across 11 generations |
| Sources cited on facts | 269 |
| People with photos | 36 of 101, 98 photos in all |
| People with a bio | 61 of 101 |

The file's own stats block also reports 62 ancestors and 273 in a sources counter. Use the Numbers tab (33.8% / 74%) and the 101 deceased count as the product snapshot. Do not "correct" the trial site.

| Capability | State |
| --- | --- |
| Tree, timeline, places map, people cards, brick walls, numbers tab. Six phone-friendly views, plus story mode and a year slider. | Built |
| Confidence labels and sources. Every fact tagged Confirmed, Likely, or Lead (262, 157, 24 in the plan's earlier read; the file stats say 266, 159, 27). Open walls and solved walls are tracked. | Built |
| A second tree, the Hylton family map, so the site works as a template. | Built. Not included in this repo. |
| Numbers tab shows generations found versus possible. A start toward one completion score. The live file also stores one overall percent (33.8). | Partial |
| Intake form, accounts, payments. Static pages from JSON. No login, no database, no checkout. | Missing |
| Photo and document upload, and AI sorting. Roots finds photos itself. Users cannot add theirs. | Missing |
| Question rounds, sharing, invites, book export. | Missing |
| Living people on the trial sites. | Unchanged on purpose |

## Roadmap

Three phases. Gates are proposed, not locked. Code for the app goes to a cloud agent from this spec. Roots stays the researcher. Product Lead tracks the trial and writes specs.

| Phase | Goal | What gets done | Exit gate (proposed) | Who |
| --- | --- | --- | --- | --- |
| 0. Hand-run trial, about 5 families | Learn what wows, what it costs, and whether the cheap entry and credit packs sell | Intake by a simple form. Roots builds a free peek per family: abbreviated cards, 1 of X photos, a few locked cards, partial map. Then show the entry tier and one or two credit unlocks. Jeff reviews each one before it goes out. Ask about the entry price, pack prices, and the book at the end, and ask who in the family they would recommend. | At least 3 of 5 say they would buy the entry tier, and measured research cost per peek and per credit is known | Jeff picks families; Roots researches; Product Lead tracks |
| 1. MVP app | A stranger can go from intake to a cheap entry purchase, then buy credits to finish the tree, without Jeff | Sales page, intake form, free peek with locked and teaser cards, entry purchase, credit wallet and spend, completion percent with estimated credits to completion, referral invite and sign-up, user uploads, privacy defaults | Every acceptance check in the MVP section passes; 1 end-to-end run on a test family from peek to a credit spend to a referral sign-up | Cloud agent builds; Product Lead writes specs and checks |
| 2. Book and sharing loop | The heirloom book is the final sale, offered at 80% or when the family says the tree is done, and each customer brings the next one | Print-ready heirloom book and proof preview, printed from the tree as it stands, print-on-demand order, referral rewards paid out, sibling-to-spouse linked trees | A trial family orders a proof book from a tree at or above 80%, or from a tree the family has marked done below 80%; one invite turns into a second tree | Cloud agent builds; print vendor pricing checked by Product Lead |
| Privacy: living relatives, coded not hidden (cross-cutting, starts in Phase 1) | Living siblings and others stay visible on the tree and map, marked as living, without exposing them to the public. Scope: new customer accounts and the sales page | Living badge on cards, distinct map pin and legend. Invited, signed-in family see full details. Public, logged-out, and sales-page viewers see an anonymized placeholder. | Both viewer checks and the logged-out API test pass for a new customer account and the sales page | Product Lead specs; cloud agent builds |

Phase 0 comes first on purpose. It costs almost nothing and produces the only real numbers (cost per tree, conversion). Everything marked unknown stays unknown until then.

### Phase 0 trial tracker

No names on this page. Jeff picks the families. Each row is a code. Status as of 12 December 2026, 10:40 PM ET: none started.

| Family | Who (relationship to Jeff) | Intake | Delivered | What they said | Would buy entry / credits / book? (price tested) |
| --- | --- | --- | --- | --- | --- |
| F1 | Not picked | Not started | Not started | n/a | n/a |
| F2 | Not picked | Not started | Not started | n/a | n/a |
| F3 | Not picked | Not started | Not started | n/a | n/a |
| F4 | Not picked | Not started | Not started | n/a | n/a |
| F5 | Not picked | Not started | Not started | n/a | n/a |

Per family:

- **Intake.** Their parents and grandparents with birth years and places, one family story, 3 photos if they have them, and consent that the sample is private to them.
- **Delivered.** A private peek: 1 to 2 rings of person cards with abbreviated bios, 1 of X photos, a few locked cards, a partial travel map, and a list of questions only the family can answer. Then one entry-tier unlock so they see the difference.
- **Ask at the end.** What was the best part, what was wrong or missing, and would you buy: the entry tier at **$19 (proposed)**, a credit pack, and the printed book at **$129 (proposed)**. Also ask which family member they would recommend it to. Record the answer as given.
- **Log.** Hours of Roots time and model cost per peek, so the cost estimates below get replaced with measured numbers.

## The funnel

1. **Intake form.** Parents, grandparents, whatever they know. Free.
2. **Free peek.** 1 to 2 rings as person cards: abbreviated bios, 1 of X photos, locked cards, partial travel map. The hook.
3. **Cheap entry tier.** Small one-time price unlocks full cards for the first rings and adds starter credits. **$19 (proposed).**
4. **Credit packs.** Unlock more cards, photos, and research rounds. Estimated credits to completion sits beside the score. Invite family for bonus credits.
5. **The book, from the tree as it stands.** The printed heirloom book is offered when the score reaches 80%, or when the family says the tree is done. It is printed from wherever the tree stands. 100% still means the research score is finished. The book does not wait for 100%.

## Pricing: the credit ladder (proposed)

Replaces the **$149 (proposed, dropped)** full-tree plan, at Jeff's direction on 12 December 2026. The **$299 (proposed, dropped)** Family Plan is dropped too. Every price, credit amount, and reward below is **proposed** until Jeff locks it. No conversion or market numbers are assumed.

Recommendation, all **proposed**: free peek, then a **$19 (proposed)** entry tier, then credit packs to finish the tree, then the **$129 (proposed)** printed book as the final sale.

| Rung | Price (proposed) | What the customer gets |
| --- | --- | --- |
| 1. Free peek | **$0 (proposed)**, one per email | Intake, then 1 to 2 rings as person cards. Each card shows an abbreviated bio (first 2 sentences) and 1 of X photos, with X shown. Further relatives appear as locked cards. The travel map shows only the first ring's places. Later routes are greyed. |
| 2. Entry tier | **$19 (proposed)**, once | Full bios, all photos and sources for the people in the free peek, the full travel map for those rings, and **10 starter credits (proposed)**. |
| 3. Credit packs | **10 credits $9 (proposed)**; **30 credits $24 (proposed)**; **75 credits $49 (proposed)** | Spend credits to unlock more. Bigger packs cost less per credit: **$0.90, $0.80, and $0.65 (proposed)**. |
| 4. Referral rewards | **$0 (proposed)** to the customer | Invitee signs up: both get **5 bonus credits (proposed)**. Inviter gets **10 more credits (proposed)** when the invitee buys the entry tier or a pack. Family members can pool credits in one shared wallet for the tree. |
| 5. Heirloom book (final sale) | **$129 (proposed)** first copy; **$89 (proposed)** extra copies | Offered when the tree reaches 80%, or when the family says it is done. Printed on demand, hardcover, from the tree as it stands at order time. |

### Credit unit (proposed)

1 credit = one unlock.

| Unlock | Cost (proposed) |
| --- | --- |
| One locked person card (full bio, all photos, sources) | **2 credits (proposed)** |
| Remaining photos on a card | **1 credit (proposed)** |
| One research round on one family line, ending with 3 to 5 questions for the family | **5 credits (proposed)** |
| Family photo and document uploads, and their review inbox | **$0 (proposed)**. Families are rewarded for adding what they know. |

The entry tier is set at about a tenth of the old **$149 (proposed, dropped)** so the first purchase is an easy yes. The per-credit price uses the AI research cost estimate further down (about $0.57 per person, an estimate, not measured). Real cost per credit gets measured in Phase 0 before any price is locked.

### Estimated credits to completion (proposed)

Shown beside the completion percent. Example wording: "41% complete, about 60 credits to finish."

Formula (**proposed**):

```
estimated credits =
    2 × locked person cards
  + 1 × people whose extra photos are still locked
  + 5 × open brick walls or unfinished research lines
```

It is an estimate and is labeled as one. It updates after every unlock and upload. At 100% it reads **0 credits**.

### Locked and teaser state

A locked card shows the relationship (for example great-grandmother, mother's side), a blurred placeholder, and the credit cost to unlock. It never shows a living person's details.

### What changed from the previous plan

The old plan sold one **$149 (proposed, dropped)** full tree with 5 rounds. The new ladder spreads the spend. The 5 research rounds become credit-paid research rounds on a line.

### Price references

Only from pages fetched on 12 December 2026. These are other companies' listed prices, not this product's prices.

| Source | Price listed | Link |
| --- | --- | --- |
| StoryWorth | Basic $69 (one black-and-white book), Color $99 (one full-color book), Unlimited $199 (two full-color books). Extra color book credits $79 on Color, $69 on Unlimited. | [help.storyworth.com book pricing](https://help.storyworth.com/en_US/book-pricing) |
| Blurb | 8×10 inch imagewrap hardcover photo book US $41, plus US $0.33 per additional page | [blurb.com/pricing](https://www.blurb.com/pricing) |
| Lulu | Hardcover photo book, US Letter landscape or 8.5 inch square, starting at 14.76 USD | [lulu.com photo books](https://www.lulu.com/create/photo-books) |

Ancestry and MyHeritage prices are left out: their pricing pages did not load when fetched, so no figure is shown. Book cost check: at **$129 (proposed)** the first copy sits above Blurb's $41 base for an 8×10 hardcover, before extra pages, shipping, and fees. That comparison is not a margin figure.

## AI research cost per tree (estimate)

Reasoned from published API prices. Not measured. Replace with Phase 0 logs before locking prices.

| Piece | Estimate |
| --- | --- |
| Model prices used | Claude Sonnet 5.5: $2 input, $10 output, $0.10 cached input per million tokens. Haiku 5.5: $0.10 input, $0.50 output. Opus 5.5: $4 input, $20 output. Source: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing). |
| One research step | Assume 6,000 new input tokens, 34,000 cached input tokens, and 1,000 output tokens. About $0.025. |
| One person | 20 steps ($0.51), a bio write of 12,000 in and 3,000 out ($0.05), and Haiku reading 5 scans ($0.01). About $0.57. |
| Full tree | 62 people (the Landroche ancestor count used in this estimate) plus 5 question rounds at $0.30 each. About $37. Conservative case doubles it for retries and dead ends: $73. |
| Left out | Web search and fetch fees, OCR, hosting, image storage, payment fees. |

## Completion score

One percent. 100% means finished. Weights are **proposed**.

| Part | Weight (proposed) | How it is computed |
| --- | --- | --- |
| Coverage | 40% | Slots filled, out to the generation the user chose. A proven dead end counts as filled. |
| Confidence | 35% | Average per fact: Confirmed 1.0, Likely 0.6, Lead 0.2. |
| Richness | 25% | Share of people with a photo, a bio, and 2 or more sources. |

Illustration only, using an earlier slice of Landroche data, not the live 33.8% score: coverage 55% (34 of 62 slots through 3× great-grandparents), confidence 81%, richness 76%. That works out to about 69%.

```
overall = 0.40 × coverage + 0.35 × confidence + 0.25 × richness
```

Show the score with the next best action, such as "Add 2 grandparent photos to reach 74%."

Jeff decided the book gate on 13 December 2026. The heirloom book is offered when a tree reaches 80% complete, or when the family says it is done. It is printed from wherever the tree stands, including a tree under 100%. 100% remains the finished research score, and estimated credits read 0 there. The book does not require it.

## What the family adds

Sorted by AI. Suggest, never auto-assign. Nothing silently changes the tree.

| Input | Behavior |
| --- | --- |
| Photo uploads | AI suggests who is pictured (from captions, dates, faces already tagged) and the user confirms. |
| Document scans | Letters, certificates, obituaries, family bibles. OCR, pull out names, dates, places, then attach to the right person with the scan as the source. |
| Voice and typed memories | Short story prompts per person. |
| Review inbox | Every AI placement shows as pending until the user taps confirm. |

Uploads cost **0 credits (proposed)**.

## Viral loop

1. Person A finishes the free peek. Prompt: invite a sibling to fill in what they know.
2. Sibling joins free, sees A's shared branch, adds their own memories and photos.
3. Sibling's spouse starts their own side. A new tree is linked to the first, so the kids connect both sides. Phase 2.
4. Cousins and parents get invited. Each new person fills gaps and sees the score rise.

Referral mechanics to test, all **proposed**: when the invitee signs up, both get **5 bonus credits (proposed)**. The inviter gets **10 more credits (proposed)** when the invitee buys the entry tier or a pack. Family members can pool credits in a shared wallet for the tree.

Linked trees: shared ancestors merge only after both owners approve.

Roles: owner, contributor, viewer. Only the owner can edit facts.

## End product: the heirloom book

Phase 2. Offered when the tree reaches 80%, or when the family says it is done. The proof and the printed copy use the tree as it stands at order time. They do not wait for 100%.

Family tree spread, one card per person, photos with captions, sources, a story chapter per line. Hardcover, printed on demand. Extra copies for siblings, parents, and grandchildren (**$89 proposed** each, after the **$129 proposed** first copy).

Add-ons, later than the book itself: a wall poster of the tree, a digital card set to text to relatives, a children's storybook edition.

A book ordered by a signed-in family member may include living people only if they choose. Any public or shared copy uses placeholders. See living relatives.

## Sales page

The UI is the differentiator. The person cards with bios, and the map of where ancestors traveled, come first. Visual reference: [https://landroche-family-map.vercel.app/](https://landroche-family-map.vercel.app/) and `prototype/landroche-map/`. Use them for look and layout. Take only deceased-person content from them.

**Privacy rule for the sales page.** Only deceased people may appear. No living people, and no child. The page uses deceased ancestors' cards and the places map only. The live site's own screenshots show living relatives, including in the tree view and the people list, so they cannot be reused as-is. Any image taken from it must be cropped or rebuilt to show deceased people only. The Landroche and Hylton sites are trial runs and stay as they are.

Sections, in order:

1. **Hero.** One deceased ancestor's card beside the travel map. Left: a full person card with photo, name, years, relationship, bio, accomplishments, and source count, like a deceased grandfather on the live site. Right: the places map with migration routes (the live Places view: Down from Quebec, Across the Atlantic, From Canada to Ashland). Headline idea: "Meet the people behind your name, and see where they came from."
2. **The cards.** A row of three deceased-ancestor cards showing photo, bio excerpt, and the 1 of X photos idea, with one locked card beside them showing its credit cost.
3. **Where they traveled.** The map with routes drawn between places, and one route story card per migration.
4. **Try it free.** Call to action: start the free peek. Intake is short: parents and grandparents.
5. **How it grows.** Free peek, **$19 (proposed)** entry tier, credit packs with estimated credits to completion, invite family for bonus credits, the printed book at the end. All prices **proposed**.
6. **The book.** The printed heirloom book is the finish line, not the first ask. It is offered at 80%, or when the family says the tree is done, and it is printed from the tree as it stands.

Acceptance checks:

- The first screen shows a person card and the travel map before any price.
- A scan of the page text, images, and image metadata finds no living person's name.
- Every person shown has a death year or is otherwise confirmed deceased.
- The page loads on a phone with the card and map stacked.
- No living person's name, photo, dates, or location appears anywhere on the page.

## MVP features and acceptance checks (Phase 1)

Targets and prices are **proposed**. A check passes only if it can be shown.

| Feature | What it does | Acceptance check |
| --- | --- | --- |
| 1. Sales page | Leads with deceased-ancestor person cards and the travel map, then the free peek call to action. See the Sales page section. | The first screen shows a person card and the travel map before any price. No living person's name, photo, dates, or location appears anywhere on it. |
| 2. Intake form | Collects parents, grandparents, birth years and places, one family story, and optional photos. Asks the user to confirm they may share information about each living person. | Submit a test family. A record exists and a confirmation shows. No living person's details appear on any public URL. |
| 3. Free peek with locked and teaser cards | 1 to 2 rings of person cards: abbreviated bio (first 2 sentences), 1 of X photos with X shown, locked cards for further relatives, partial travel map. One peek per email. | A test family sees abbreviated bios, the 1 of X photo count, at least one locked card with its credit cost, and a map with later routes greyed. Every fact is tagged Confirmed, Likely, or Lead with a source. A second peek on the same email is refused. |
| 4. Entry purchase | Test-mode checkout for the **$19 (proposed)** entry tier. Unlocks full bios, all photos and sources for the peek's people, the full map for those rings, and adds **10 starter credits (proposed)**. | Before purchase the peek stays limited. After a successful test payment the full cards and map appear and the wallet shows 10 credits. A failed or cancelled payment changes nothing. Buying twice does not add credits twice. |
| 5. Credit wallet and spend | Wallet balance per account (pooled per tree; see architecture), pack purchase, and spending on unlocks: locked card **2 credits (proposed)**, remaining photos **1 credit (proposed)**, research round on one line **5 credits (proposed)**. | Buying the 30-credit pack adds exactly 30. Unlocking a locked card subtracts exactly 2 and reveals the full card. A spend that exceeds the balance is refused with the shortfall shown. Every credit change appears in a history with date, amount, and reason. Uploads cost nothing. |
| 6. Completion percent and estimated credits to completion | One percent, 100% means finished, with the estimated credits to completion beside it and a next best action. Uses the completion weights and the credit formula, both **proposed**. | On a fixed test tree the percent matches the formula. The estimate equals 2 × locked cards + 1 × people with photos still locked + 5 × open walls or unfinished lines. It drops after an unlock, and reads 0 credits at 100%. |
| 7. Referral invite and sign-up | An owner sends an invite link to a sibling or other relative. The invitee signs up and joins that tree as an invited family member. Rewards: **5 bonus credits (proposed)** to each on sign-up, **10 more (proposed)** to the inviter when the invitee buys. | The invitee signs up through the link and lands in the inviter's tree with the invited-family role. Both wallets gain 5 credits once. When the invitee completes a test purchase the inviter gains 10 once. A self-invite or a reused invite does not pay twice. |
| 8. Uploads | Photos and documents attach to a person. AI suggests who and what. The user confirms in a review inbox. | Upload one photo and one scan. Both show as pending, and nothing changes in the tree until the user confirms. |
| 9. Living relatives, coded | Living people stay on the tree and map with a Living badge and a distinct pin, shown in full only to signed-in invited family. Everyone else sees an anonymized placeholder. | See the acceptance checks in the Living relatives section. |
| 10. Truthfulness | Never show a Lead as fact. No AI-made images or invented people. | A Lead fact always shows its label. Review 20 random facts against their sources: all trace to a cited source. |

### Phase 2 checks (not MVP)

A Book option appears when the tree reaches 80%, or when the family says it is done. Below 80%, and before the family says done, the option stays hidden. The buyer sees a proof preview built from the tree as it stands, including when completion is under 100%. The order is placed with the print vendor in test mode from that same snapshot. The price shown is **$129 (proposed)** for the first copy and **$89 (proposed)** for extra copies. The book contains no living person's details unless the ordering family member is signed in and chooses to include them.

Also in Phase 2: sibling-to-spouse linked trees. A spouse starts their own side. Shared ancestors merge only after both owners approve.

## Living relatives: coded, not hidden (proposed)

Jeff wants living siblings and others visible, so it is obvious on the map and tree who is living without opening a bio. Applies to new customer accounts and the product sales page. The Landroche and Hylton trial sites stay as they are, including the copy in `prototype/landroche-map/`.

### Visual coding

Each living person's card carries a Living badge. On the tree and the map a living person gets a distinct pin, a different shape as well as a different color, so it works for color-blind viewers. A legend on the tree and map views explains the badge and pin. Deceased people keep the current look.

### Who sees what

| Viewer | What they see |
| --- | --- |
| Signed-in, invited family of that tree | The living person's full name and details, with the Living badge. |
| Public, logged-out, and sales-page viewers | An anonymized placeholder card in the same position, such as "Living sibling of [deceased person]", with the Living badge. No name, photo, dates, or location. No pin, or at most a region-level one. The placeholder uses the deceased relative's name only, and that relative's details. |
| Signed-in user who is not a member of that tree | Same as logged out. |
| Removed member | Placeholders from the moment the invite is removed. |

**Placeholder wording rule.** The relationship label must not narrow the person down when combined with other public facts. If a label would, fall back to "Living relative".

**Printed book.** Same rule. A book ordered by a signed-in family member may include living people only if they choose. Any public or shared copy uses placeholders.

### Acceptance checks

| Check | How it is tested | Passes when |
| --- | --- | --- |
| Family view | Sign in as an invited family member of the test tree and open the tree, map, and a living person's card. | Full name and details show, the Living badge is on the card, the distinct pin is on the map, and the legend explains both. |
| Public view | Open the same tree, map, and cards while logged out, and open the sales page. | Each living person appears as a placeholder like "Living sibling of [deceased person]". No name, photo, dates, or location is visible, and there is no precise pin. |
| Logged-out API test | Request every API endpoint and data file that feeds the tree, map, cards, and sales page while logged out. Search the raw responses for each living person's name, photo file, birth or death dates, and place. | Zero matches. The response contains only the placeholder fields. |
| Not invited | Sign in as a user who is not a member of that tree and repeat the public view and API checks. | Same result as logged out. |
| Removed member | Remove a family member's invite, then reload. | They see placeholders from then on. |

Row-level security for this rule is specified in `docs/ARCHITECTURE.md`. Logged-out or public requests never return living-person fields.

## Competitor lessons

Read from each company's own pages on 12 December 2026. Prices below are theirs, quoted only where a page showed them. They are not this product's prices.

| Product | What they do | Price as read |
| --- | --- | --- |
| [MyHeritage GAIA](https://www.businesswire.com/news/home/20261103411143/en/MyHeritage-Introduces-GAIA-a-Groundbreaking-AI-Agent-for-Genealogical-Research) | Planner agent searches MyHeritage records and the web, separates documented evidence from unverified clues, and shows the evidence before anything is saved. No changes without the user's approval. Input is not used to train AI. [How usage works](https://www.myheritage.com/help/en/articles/18245745-how-does-gaia-usage-work). | Free allowance for active subscribers; more via OmniAI and OmniAI+ plans. Those prices were not shown on pages that loaded. |
| [Ancestrax](https://ancestrax.com/) | Builds a 20 to 45 step research plan, streams each step live, branches when it finds something new, and rates each finding by source quality: primary records outrank family trees. Chat with the findings. Exports PDF, spreadsheet, JSON. | 50 free credits; $19 per month for 500 credits; $79 per month for 2,000 credits plus API and team. Plan names not shown. |
| [DeepExa](https://deepexa.tech/) | Reads records end to end and writes a book-length cited report with an event table, the original scans attached, and a confidence score on every link. API with a webhook when done. Also pitches background dossiers on living people. | None published. Free API credits, no card. |
| [AncestorIQ](https://ancestoriq.com/pricing) | Chat first. Deep research with a source on every fact. It only suggests, and you approve. Conflicting sources side by side. Family videos and a WhatsApp group. | Free tier; Plus $24.99 per month; Pro $99.99 per month; credit packs from $5 for 20. |
| [Provara](https://provaragenealogy.com/) | Plans the dig and names the records to pull. Drafts archive request letters. Family invites with side-by-side review. GEDCOM in and out. Unproven leads are badged, never shown as fact. [Archive list](https://provaragenealogy.com/sources). | Tree building free. AI runs on research tokens (bundle or monthly). Amounts not published on pages that loaded. |

| Verdict | Method | Why for us |
| --- | --- | --- |
| Copy | Approval before a fact lands (GAIA, AncestorIQ) | Trust. Fits Confirmed, Likely, Lead. |
| Copy | Confidence by source quality (Ancestrax) | Primary records outrank other people's trees. |
| Copy | Live research feed and adaptive plan | Shows the work. Justifies the price. |
| Copy | Conflicting sources side by side | Honest on disputed facts. |
| Copy | Archive request drafts (Provara) | Gets records that are not online, such as Quebec baptisms. |
| Copy | GEDCOM in and out, family invites | No lock-in. Feeds the sharing loop. |
| Copy | Earn free research by building the tree (AncestorIQ) | Matches the free-sample hook. |
| Copy | Credit packs for extras | Add-on revenue that caps AI cost. |
| Skip | Living-person dossiers (DeepExa) | Privacy and legal risk. |
| Skip | Monthly subscription as the core price | Cost is front-loaded and a tree is finite. |
| Skip | Source-count claims like 4,800+ | Self-reported. Sell finished results. |
| Later | Family videos, WhatsApp bot | After the book. |
| Our edge | A finished heirloom, not a report | The live map: person cards, photos, sources, stories. The plan's edge line cited 62 ancestors, 85 photos, and 256 sources. The later Numbers snapshot is 101 deceased people, 98 photos, and 269 sources. Use the later snapshot. |
| Our edge | The family's own photos and memories inside the research | Competitors lean on records. We add the family. |

## Licensed data and APIs

What we can legally build on. Terms were read from each source's own pages on 12 December 2026 unless a row says the page did not load or the figure is from a search summary. Nothing was applied for, signed, or paid.

**Bottom line.** Free government and library sources are safe to build on now. FamilySearch is the one big partner door, and it needs a registered business. Ancestry, Find a Grave, Fold3, and most newspaper sites bar bots, so we link out. Not legal advice.

### Free and open: build on these

| Source | Has | Access and cost | Commercial use | Priority |
| --- | --- | --- | --- | --- |
| [Chronicling America (Library of Congress)](https://www.loc.gov/apis/json-and-yaml/working-within-limits) | US newspapers to 1963, with OCR text | Free JSON API, no key. 20 requests per minute; blocked 1 hour if exceeded. | Public domain pages per Provara's licence table; confirm with LoC | High |
| [National Archives (NARA) Catalog API](https://www.archives.gov/research/catalog/help/api) | Passenger lists, military, naturalization, census images | Free key on request. 10,000 queries per month; 150,000 on request. | Federal records, public domain per Provara's table. No bulk scraping. | High |
| [Internet Archive](https://archive.org/developers/bots.html) | Town reports, yearbooks, directories, county histories | Free API. Send an identifying User-Agent and respect rate limits. | Per item. Not meant as a bulk backend for businesses. | High |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) | Free-licensed photos, maps, scans | Free MediaWiki API | Yes, per-file licence. Credit CC BY and BY-SA. | Medium |
| Library of Congress photos | Portraits and place photos | Free loc.gov API, no key | Per item; use only "no known restrictions" | Medium |
| [WikiTree](https://www.wikitree.com/wiki/Help:App_Policies) | Volunteer-built tree profiles | Free read-only API. App ID needed. 200 per minute, 4,000 per hour. Thumbnails only (75 px) on outside sites. | Policy page does not spell it out; ask WikiTree Apps group | Medium, as hints |
| BAnQ (Quebec) | Parish registers to 1925; open data catalog | No register API. Catalog via Données Québec API. Registers on BAnQ Numérique. | Link out only | Medium (Jeff's line) |
| [Library and Archives Canada](https://recherche-collection-search.bac-lac.gc.ca/eng/data-export/index) | Census and collections | No public API found. CSV exports and JSON or XML result lists. | Terms not checked | Low |
| DPLA | Photos, letters, yearbooks from 4,000+ US institutions | Free key by email | Per holding institution | Low |
| [Europeana](https://pro.europeana.eu/page/apis) | 6M+ photos, 2M+ newspapers in Europe | Free key with free account | Per item | Low |

### Partner or paid licence: apply

| Source | Has | Access and cost | Commercial use | Priority |
| --- | --- | --- | --- | --- |
| [FamilySearch API](https://developers.familysearch.org/main/docs/getting-started) | Billions of records, shared tree | Free for approved solutions. Needs a registered business or nonprofit, a compatibility review, and 3 signed agreements. No fee found on pages read. See [compatibility review](https://developers.familysearch.org/main/docs/compatibility-review-process) and the [solutions agreement PDF](https://gedcom.io/SolutionsAgreementandTermsNov2020.pdf). | End users: personal non-commercial use only. No copying or resale without written consent. | Medium: tree read and write only. The API has no historical-record search. |
| [Généalogie Québec (Drouin)](https://www.genealogiequebec.com/en/terms-of-service) | Quebec registers, notarial records | Consumer plan CAD $19.95 per month or $160 per year, from a search summary of the [subscription page](https://www.genealogiequebec.com/fr/abonnement). The page itself did not show prices. No API found. | Bots, bulk downloads, and feeding a commercial research business are barred. Needs written consent. | Medium: ask for a licence |
| Newspapers.com | Large US newspaper archive | No public API. [Business inquiry form](https://www.newspapers.com/contact/?subject=BusinessInquiry). [Content-partner page](https://www.newspapers.com/go/content/) is for publishers and libraries. Both timed out when fetched. | Unknown. Ask. | Medium: send inquiry |
| NewspaperArchive, GenealogyBank | Newspaper archives | NewspaperArchive says it sells API and data-mining deals through sales (search summary). GenealogyBank needs written permission. | Scraping barred | Low |
| [Geni API](https://www.geni.com/platform/developer/help/terms?version=0) | World family tree | Free API; you may distribute an app to end users | May not sell or sublicense Geni data. Broader terms need written approval for commercial use. | Low |
| [PRDH-IGD (Quebec)](https://www.prdh-igd.com/fr/conditions-d-utilisation) | Historical demography | Free to approved non-profit researchers | Commercial use, resale, bulk, and bots barred | Skip unless licensed |
| [SSA Death Master File (NTIS)](https://ntis.gov/ladmf/pay.xhtml) | US deaths | $2,930 per year certification plus $247 attestation every 3 years | Needs a fraud-prevention or legally required purpose. Genealogy does not fit. | Skip |

### No licensable access: link out only

| Source | Finding | What we do |
| --- | --- | --- |
| Ancestry | No public API. Private partner deals only (RootsMagic and Family Tree Maker reported). Inquiry form exists. | Link out; optional partner inquiry |
| Find a Grave | No public API. Terms bar bots and scraping. Summary via [The Legal Genealogist, 2014](https://www.legalgenealogist.com/2014/08/20/find-a-grave-terms-2014-style/). | Link out; user pastes links |
| [BillionGraves](https://api.billiongraves.com/terms-of-use) | Terms bar commercial use without written consent; API by proposal. | Skip for now |
| Fold3 | No public API. Terms bar bots. | Link out |
| MyHeritage | Family Graph API is retired. GAIA is in-house. | Skip |
| [FreeBMD](https://www.freebmd.org.uk/terms.html) and FreeCEN | Personal research only. Commercial use needs ONS authorisation. No API. | Skip |
| US Census Bureau API | Aggregate statistics, not named-person records. | Skip |

### Licensing check (three paid doors)

| Source | What the public terms say | Cost | Status and next step |
| --- | --- | --- | --- |
| FamilySearch API | Production key requires a Compatibility Review. Only a legal, registered business or non-profit is eligible. You sign a Compatible Product Affiliate Agreement, a Security Assessment, and a Production App Key Request and Use Agreement. The page says the API provides no searchability of historical records. Likely to be rejected: read-only solutions with no value to FamilySearch, personal projects, prototypes, or proofs of concept. Likely to be approved: solutions that contribute new people, sources, and memories, or bring in tens of thousands of new users. | No fee stated on the pages read. Unknown. | Blocked until the Florida LLC exists and an MVP is live. Even then, approval is not a given for a read-only tree product. Do not count on it for v0. Users add FamilySearch links by hand. |
| Généalogie Québec (Institut Drouin) | Licence is for personal or professional (certified genealogist) research. Barred without written consent: downloading all or large parts of the database, resale, using it to feed a large-scale commercial genealogical research enterprise, and any bot or software that copies content automatically. Entering information by hand into genealogy software is allowed. | Consumer subscription CAD $19.95 per month or $160 per year, per a search summary. The page itself did not show prices. Licence or API fee: unknown. | No API found. Roots must not automate it. Option: customers use their own subscription, or Jeff asks the Institut for a written licence (draft only, needs Jeff's OK to send). |
| Newspapers.com | No public API or data-licence programme found. Business inquiry form and content-partner page exist; both timed out when fetched, so their terms were not read. | Unknown | Needs a business inquiry. Draft only, needs Jeff's OK. Until then, link out to clippings. |

For v0, the free sources (Chronicling America, NARA, Internet Archive, Wikimedia Commons, LoC photos) plus customer uploads carry the product. All three paid sources are link-out only at launch.

Recommended starter stack for records, in this order:

1. **FamilySearch.** Prepare, do not file yet. The application needs the registered business and a working product. Link out for now. Nothing has been applied for.
2. **Chronicling America.** Free newspaper obituaries and local news to 1963.
3. **NARA Catalog API.** Military, passenger, and census records. Free key.
4. **Internet Archive.** Town reports and yearbooks, which is how Roots already finds many facts.
5. **Wikimedia Commons and LoC photos.** Licence-aware images for people cards and the book.

In parallel, later, and only with Jeff's OK to send: written licence inquiries to Généalogie Québec (Institut Drouin) for the French-Canadian line and to Newspapers.com. Customer uploads stay the biggest source.

Ancestry and MyHeritage price roundups that were fetched but not used for figures, because the companies' own pricing pages did not load: [lilachbullock.com ancestry price summary](https://www.lilachbullock.com/ancestry-price/), [topconsumerreviews.com MyHeritage review](https://www.topconsumerreviews.com/best-genealogy-services/reviews/my-heritage.php). [Is FamilySearch free?](https://articles.familysearch.org/hc/en-us/articles/41173396377115-Is-FamilySearch-free-to-use) was also in the plan's source list.

## Risks

| Risk | Why it matters | Level |
| --- | --- | --- |
| Record access and licensing | Ancestry, Find a Grave, Fold3, and most newspaper sites bar bots. Government and library sources are free. See Licensed data and APIs. | High |
| Made-up ancestors | Keep Confirmed, Likely, and Lead. A source on every fact. Never show a Lead as fact. | High |
| Privacy of living people | Living relatives are shown in a coded way, not hidden. Invited family see full details. The public sees anonymized placeholders. New customer accounts and the sales page only. Trial sites stay as they are. | High |
| Image rights | Obituary and yearbook photos may be copyrighted. Use user uploads and public-domain sources in the book. Get permission for the rest. | Medium |
| AI cost per tree | Cap free peeks, set a research budget per round, and cache sources already found. | Medium |

## Open decisions for Jeff

1. Pick the 5 Phase 0 families (recommended: relatives and close friends who will give honest answers). This unblocks everything else.
2. Approve the **proposed** credit ladder: free peek, **$19** entry tier with **10** starter credits, packs of 10 credits **$9**, 30 credits **$24**, 75 credits **$49**, referral rewards of **5** and **10** credits, book **$129** first copy and **$89** extra.
3. Approve the credit unit: 1 credit = one unlock, locked card **2** credits, remaining photos **1** credit, research round on one line **5** credits.
4. OK the coded living-relatives design for new customer accounts and the sales page.
5. Which registered business entity applies to FamilySearch and signs data licences? FamilySearch needs one.
6. Who builds the product app, and does Roots stay the researcher behind it? This spec assumes a cloud agent builds and Roots stays the researcher, with Product Lead as the always-on customer agent (`docs/AGENT-INTEGRATION.md`).
