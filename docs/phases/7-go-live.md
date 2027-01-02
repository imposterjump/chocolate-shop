# Phase 7: Go-live

**Goal:** the real shop, online, with real payments, and somebody notices when something breaks.
**Read first:** [ARCHITECTURE](../ARCHITECTURE.md) 8, 11, 16 to 19, [PRD 8](../PRD.md#8-what-we-need-from-the-client), [REQUIREMENTS, law](../REQUIREMENTS.md#5-non-functional-requirements).
**Who does what:** accounts, contracts, payments and passwords belong to the client. The agent prepares, explains, and types only what is not secret. **Every step that costs money, creates an account, accepts terms or publishes something needs the client's yes at that moment.**

**Contents:** [What depends on the look](#what-depends-on-the-look) · [Tasks](#tasks) · [Edge cases](#edge-cases) · [Security](#security) · [Ready for many](#ready-for-many) · [Gate 7](#gate-7) · [Traps](#traps)

---

## What depends on the look

The look will change after this phase ([HANDOFF](../HANDOFF.md#the-look-will-change)). Server, sign-in, email, payment, backup and monitoring do not depend on it: build them completely. In P7-05 the loops of the home page and the icon wait for the new look, and so does the photo guide: **ask before the owner pays a photographer**, a new look may want other photos. **P7-07 and P7-08 need the client's answer first**, whether the shop opens with the look of today (question 10 in [HANDOFF](../HANDOFF.md#open-questions-for-the-client)).

---

## Tasks

### P7-01 · Server, domain, HTTPS, test address

1. **Recommendation to the client:** one server with 4 processor cores and 8 GB of memory near the UAE, Ubuntu LTS. Two addresses: the shop, and a test address with a password in front, `APP_ENV=staging`, its own database.
2. **`compose.prod.yaml` stands alone**, it is not put on top of `compose.yaml`: Compose adds up the open ports of both files, so app and database would be reachable past Caddy. It holds `db`, `migrate` and `app`: **no `ports` at all**, `image: shop-app:${RELEASE}` and `shop-tools:${RELEASE}`, `${DB_PASSWORD:?}` without a fallback (only letters and digits, it becomes part of an address), `stop_grace_period: 30s` for `app` and `db`, the health check of the database with `-h 127.0.0.1` (both as in `compose.yaml`), mail settings from `.env`, no Mailpit, a volume for photos, limits for memory (`app` at least 1.5 GB: two uploads at once take 0.8, ARCHITECTURE 10.1), logs that rotate (`max-size: 10m`, `max-file: 5`), `restart: unless-stopped`. **`backup` and `restore` belong in there too**, as in `compose.yaml`, but with the volume for photos and `DATABASE_URL` from `.env`; `scripts/` and `backups/` lie beside the file. The databases of the shop and of the test address get **two different names**, because `restore` asks for the name before it overwrites one.
   **The database can be changed later with one setting** (the client's wish): here `DATABASE_URL` comes from `.env`, not from the file as in `compose.yaml`. `db` gets a profile of its own, switched on by `COMPOSE_PROFILES` in `.env`, and `app`, `migrate`, `backup` and `restore` wait for it with `required: false`. With a managed database the profile is left out. It needs PostgreSQL 18 and has to accept `options` when one connects (`server/db.ts`), some poolers in between do not. Try both.
3. **Shop and test address** are the same file started twice, from two folders with their own `.env`: `COMPOSE_PROJECT_NAME` (`shop-live`, `shop-test`), `RELEASE`, their own passwords and secrets. So each has its own database and photos. Both apps join one network `web`, under the names `shop-live` and `shop-test`.
4. **Caddy** is a third small file, `compose.caddy.yaml`, ports 80 and 443, network `web`, automatic certificates. `Caddyfile`: compression, HSTS, body limit 13 MB, `X-Forwarded-For` set by Caddy (never passed on from outside), `Host` and `X-Forwarded-Proto` passed on (next-intl builds the links to the other language from them, look at the header `Link` of a page), `www` leads to the main address, and `lb_try_duration 40s`: while the app is changed for a new one, Caddy waits instead of answering 502. **The password in front** of the test address, and of the shop until opening day, leaves out `/api/payments/webhook` (it is protected by its signature, and the gateway knows no password) and `/api/health`.
   **If the server gets an IPv6 address as well:** the Docker network needs IPv6 too, otherwise Caddy may see one inner address for all of these visitors, and they share one limit. And `addressOfVisitor` then has to count the first 64 bits as one visitor, everybody at home has more addresses than a limit could count. Try it from two places.
   New secrets per environment, made **on the server**, readable only for the user that runs Docker. Nothing copied from this PC.
5. Server: only ports 22, 80, 443. Sign-in with keys, no passwords, automatic security updates, not as root.
6. **Release:** build both images (`app`, `tools`) once, tagged with the commit. The test address starts them first, then the shop starts **the same images** by changing `RELEASE` in its `.env`. **So that forms opened before an update still work after it**, give two values to the build: `NEXT_DEPLOYMENT_ID` = the commit, as a build argument, and a fixed `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` as a build secret (`RUN --mount=type=secret,id=actions_key,env=NEXT_SERVER_ACTIONS_ENCRYPTION_KEY npm run build`). Next.js reads both while building, not while running. **In this order:** `docker compose run --rm migrate && docker compose up -d --no-deps app`. A plain `up -d` takes the old app away first and only then runs `migrate`: if that fails, there is no shop at all (tried on 2026-12-30). Migrations must work with the old version of the app too: add first, remove in a later release.
7. **Going back** is tried once: the previous image starts again with one command. Write the command into HANDOFF. Keep the images of the last three releases and remove older ones, each release has about 2.5 GB. **The images never go to a public registry:** the key for the actions can be read inside.

**Commit:** `P7-01 production setup`

### P7-02 · Google and Apple for real

The client adds the real redirect addresses at Google and publishes the consent screen. Apple needs the paid membership, a Service ID with the domain, a key. The sender address must be registered at Apple, otherwise emails to hidden addresses are lost. The secret for Apple is made when the app starts and lasts 180 days: **the app has to be started again at least twice a year**, write that into the guide. Test on a real iPhone and Android: first sign-in, second sign-in, cancelled, email hidden, guest order moves in.

### P7-03 · Real email

An SMTP service the client chooses. SPF, DKIM and DMARC in the domain settings. Send each email to Gmail, Outlook and iCloud: does it arrive in the inbox, in both languages? Replies go to the shop's address.

### P7-04 · Real payment gateway

**Read:** [ARCHITECTURE 11](../ARCHITECTURE.md#11-payments), [7.8](../ARCHITECTURE.md#78-a-payment-arrives).

1. **Ask the provider before the client signs:** hosted page in Arabic and English? AED? Signed webhook? Can a payment page be closed before it is used? Refunds by programme? Apple Pay? Fees, and when is the money on the account?
2. One file `server/payments/<name>.ts` with the four functions of the interface, one more value for `PAYMENT_PROVIDER` in `env.ts`. **Nothing else changes.** If something else has to change, the interface was wrong: correct it for both.
3. Webhook: read the raw body, check the signature with `timingSafeEqual`, compare amount and currency, answer 200 also for what is known already, 400 for a wrong signature.
4. "Mark as given back" calls `refund`. The status changes only when the provider confirms.
5. Tests with the provider's test mode: paid, declined, paid twice, late, page closed, webhook before the customer is back, webhook never (the timer asks the provider for orders that wait).
6. One real payment of the smallest amount and its refund, **by the client with their own card**.
7. **Before cards are switched on: who holds boxes without paying?** An order that waits for its payment holds its boxes for 30 minutes and nobody is told. One order takes 50 at most (`BR-13`), but with changing numbers and emails one after the other is possible (found by the security review, P6-03). So count unpaid card orders per mobile and email as well (`BR-25` counts only cash), and tell the team when one of them holds the last box of a chocolate.

**Never** enter, store or log a card number, also not for a test.
**Commit:** `P7-04 payment gateway (FR-PAY-07)`

### P7-05 · Name, items, photos, legal texts

Name and logo in the settings and the wordmark. The icon: replace `app/icon.svg`, then `node scripts/icons.mjs`. Real chocolates with prices, allergens, shelf life, photos that show all 15 pieces ([photo guide](../DESIGN.md#photo-guide-for-the-owner)). **The real branches, names and addresses in both languages. The invented ones never reach the real shop.** **Phone, WhatsApp and email:** the samples have +971 4 000 0000 and `hello@example.com`, on the client's word until the real ones are there. They stand in the menu, in the footer, on every order and in every email, so nothing opens before the owner has typed the real ones into the settings, and somebody answers them. The hours ahead and the times of the day once more with the client. Texts of About us. **Legal texts, refund rules for food, allergen texts, invoice layout, tax number and trade licence come from the client's adviser**, and "Draft" disappears only then. Sample items, clients and orders are not copied: production starts with an empty database, `owner:ensure`, no seed.
Afterwards all loops of the home page once more: real photos change how a page feels.

### P7-06 · Nightly backup and a watchful eye

1. `backup` every night, 14 copies, one of them leaves the server, encrypted. A restore from that copy into the test address.
2. Somebody is told when `/api/health` does not answer for two minutes, the disk is 80% full, a backup is missing, or errors pile up. The simplest service the client likes. It sees no personal data.
3. After restarting the server everything comes back by itself.

**Commit:** `P7-06 backup and monitoring (NFR-REL-03, 04)`

### P7-07 · Rehearsal

One day before opening, on the production address with the password still in front (without it for the webhook, P7-01): ten orders by real people on their own phones, cash and card, one cancelled, one refunded, one delivered to a real address, one picked up at the branch. The clock of `NFR-UX-06` once more. Reviewer and `/security-review` have no open finding. `npm run test:load` against the test address, never against production with customers.

### P7-08 · Opening day, gate 7

Password away, `robots.ts` opens, sitemap announced. Stay beside it for the first ten orders. The next morning: figures, log, backup. `HANDOFF.md` becomes a guide for running the shop.

---

## Edge cases

| Situation | Expected | Proof |
|---|---|---|
| Certificate cannot be renewed | Caddy tries again for weeks, monitoring tells | Read the log |
| Update while people are ordering | The old app answers what is open (up to 30 seconds), Caddy holds everybody else until the new one is there, forms keep working (P7-01, steps 4 and 6) | Try it on the test address |
| Migration fails | The old app keeps running, because `migrate` runs alone first (P7-01, step 6). Nothing half done: a migration of several statements stands between `BEGIN;` and `COMMIT;` | Try it with a broken migration on the test address |
| The gateway is down | Card is offered and fails politely, cash works, "Finish paying" later | Test mode |
| Webhook of an order that does not exist | 200, logged without personal data | Test |

## Security

Everything of Phase 6 once more on the real address: headers, ports from outside, no `/style`, no demonstration sign-in, no demonstration card, no Mailpit, database not reachable, `APP_ENV=production`.

## Ready for many

Step 1 of [ARCHITECTURE 16](../ARCHITECTURE.md#16-scaling). Write into HANDOFF at which numbers step 2 and 3 begin, and that a larger server is changed in minutes while two copies need shared photo storage first.

## Gate 7

The client opens the shop for everybody. Not the agent.

## Traps

- Never test with real customers' data, never copy production data to this PC.
- A changed `BETTER_AUTH_SECRET` signs everybody out.
- `APP_URL` must be the public address, otherwise links in emails and sign-in break.
- Docker writes past the firewall of Ubuntu. Database and app must have no `ports` in production at all.
