# MindVill Digital Platform

A platform for African creators to sell their digital products and services and **get paid fast**, with **real people answering support**.

Built by one full-stack developer: **Next.js** (client) + **Node.js** (server).

---

## 1. Why we win

The leading platforms have two weak spots:

| Their weakness | Our answer |
|---|---|
| Payouts take 24 hours or more | **Instant payouts** for eligible sales, and **same-day** for everything else |
| Support is slow and sometimes doesn't answer | **WhatsApp-first support** with a published response time |

**Our pitch:** *"Sell today. Get paid today. Talk to a human today."*

---

## 2. How fast payouts work

The speed has to be real, and it can't put the platform at risk.

### What controls payout speed
- **Card payments** usually settle to us on T+1 (the next business day). We can't make card money arrive faster than the payment provider pays it out.
- **Bank-transfer payments** made into **virtual accounts** can be available almost immediately.
- So the payment method decides how fast a payout can be.

### Payout tiers

| Tier | Who | Payment method | Payout speed |
|---|---|---|---|
| **Instant** | Verified sellers (KYC done, clean history) | Bank transfer / virtual account | Within minutes of the sale |
| **Same-day** | Verified sellers | Card | Same day or next morning, as soon as funds settle |
| **Standard** | New or unverified sellers | Any | T+1, with a short hold on the first sales |

### How we make it work
1. **Push buyers to bank transfer** at checkout: show it first and label it *"Fastest for the seller"*. Nigerian buyers already like paying by transfer.
2. **Use virtual accounts** from a licensed provider (e.g. Paystack, Flutterwave, Kora or Fincra; confirm settlement terms with each). Each order gets its own account number.
3. **Pay sellers automatically** through the provider's Transfers API as soon as a payment is confirmed.
4. **Make payouts visible.** Sellers get a live payout tracker (*Paid → Processing → Sent → Arrived*) plus a WhatsApp/SMS alert: *"₦15,000 sent to your GTBank account."*
5. **Later (Phase 3): Payout Advance.** We pay trusted sellers card earnings before the funds settle, from our own float, for a small fee. **This counts as credit, so get legal advice first.**

### Guardrails (speed without fraud)
- Instant payouts only for **KYC-verified** sellers (BVN or NIN, plus a bank account name match).
- New sellers: **hold the first 3–5 sales** or the first ₦50k, and set daily payout limits.
- Flag stores whose sales spike suddenly, or that get many refund requests.
- Keep a **reserve** (e.g. 5–10%) for sellers with a high chargeback risk.
- **Compliance:** use licensed partners and don't hold seller funds ourselves until we have legal advice (CBN rules).

---

## 3. How support works

| Channel | Response target |
|---|---|
| WhatsApp Business (main channel) | Under 15 min during business hours (8am–10pm WAT) |
| In-app chat | Under 1 hour |
| Email | Under 12 hours |

- **Self-service first:** sellers can see order and payout status themselves, which removes about 60% of tickets.
- **Automated replies** to common questions: "Where's my payout?", "Buyer didn't get the file", "Resend download link".
- **Buyers can recover purchases themselves:** they enter their email and get their download links re-sent at once.
- **Public status page** that shows payment and payout incidents openly.
- **Tools:** WhatsApp Business API (via Termii or 360dialog), Crisp or Chatwoot for in-app chat.

---

## 4. MVP features
- Seller sign-up, KYC, and store setup
- Products: upload, pricing, discount codes
- Storefront and product pages (mobile-first, lightweight)
- Checkout: bank transfer, card, USSD; guest checkout
- Instant delivery: signed download links, buyer library, email + WhatsApp receipt
- Seller dashboard: sales, customers, **live payout tracker**
- Admin panel: seller review, fraud flags, refunds, disputes

---

## 5. Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router), Tailwind |
| Backend | Node.js (Fastify or Express), Zod |
| Database | PostgreSQL + Prisma or Drizzle |
| Queue | Redis + BullMQ (webhooks, payouts, emails) |
| Storage | Cloudflare R2 (no download/egress fees) |
| Payments | Paystack (main), Flutterwave (backup and mobile money) |
| KYC | Paystack BVN resolve / Dojah / Smile ID |
| Messaging | Resend (email), Termii (SMS / WhatsApp) |
| Hosting | Vercel: two projects, `client` and `server` |
| Monitoring | Sentry, uptime checks |

### Engineering rules
- Store money as **integers in kobo**, always with a currency code.
- Record every money event in an **append-only ledger** (`ledger_entries`). Never edit balances in place.
- Webhooks: **verify the signature, store the event ID, process each event once**, in a queue.
- A **reconciliation job** checks every few minutes for payments whose webhook was missed.
- Payouts must be **idempotent**, so one sale is never paid out twice.

---

## 6. Timeline

| Weeks | Milestone |
|---|---|
| 1 | Foundations: database schema, auth, CI/CD, staging |
| 2–3 | Seller onboarding, KYC, products, file uploads |
| 4–5 | Storefront, checkout, payments, webhooks |
| 6 | Delivery, buyer library, receipts |
| 7–8 | Ledger, **automated payouts + tracker**, seller dashboard |
| 9 | Admin panel, fraud rules, WhatsApp support setup |
| 10 | Testing, security review, legal pages |
| 11–12 | Closed beta with 15–30 creators |
| **13** | **Public launch** (expect March–April 2027 with a 25–30% buffer) |

**Months 4–6:** affiliates, subscriptions, courses with video, multi-currency (GHS, KES, ZAR, USD), custom domains.
**Months 7–12:** Payout Advance, email marketing, events, public API, mobile app.

---

## 7. Launch marketing (Nigeria first)
- **Message:** *"Get paid in minutes, not days."* Back it with screenshots of real payout alerts.
- **Switch campaign:** move your store over in 10 minutes, with **0% fees for your first month**.
- **Creator partners:** onboard 20–30 Nigerian creators on Twitter/X, Instagram and TikTok who already sell digital products.
- **Proof:** publish our average payout time and support response time openly, updated every week.

---

## 8. Key risks
1. Fraud from fast payouts → KYC, holds, limits, reserves
2. Payment provider downtime → backup provider (Flutterwave)
3. Regulation → licensed partners, no fund custody, legal review
4. Solo developer burnout → protect scope and ship the MVP first

---

## 9. Open decisions
- [ ] Platform name and domain
- [ ] Commission model (percentage vs flat fee)
- [ ] Virtual account provider (compare settlement speed and fees)
- [ ] ORM: Prisma or Drizzle
- [ ] Monorepo (Turborepo) or separate repos
