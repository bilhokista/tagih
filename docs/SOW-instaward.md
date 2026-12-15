# Instawards SOW Proposal — Tagih (draft v1)

Draft 2026-12-15. Not submitted. Fields marked **[isi]** are filled in before submission.

## 1. Project & Team Information

| | |
|---|---|
| **Project Name** | Tagih |
| **One line** | Open-source USDC checkout for shops on Stellar: an SDK, a WooCommerce plugin and a written invoice protocol, with settlement to rupiah through Indonesian anchors. |
| **Team** | Dian Bilhokista: engineering (TypeScript, PHP, Stellar SEPs). The only role funded by this award. Inneke Mitha K: product (merchant onboarding, acceptance testing). Not funded by this award. |
| **Representative** | Dian Bilhokista |
| **Primary Contact** | Dian Bilhokista (GitHub @bilhokista) |
| **Ambassador Chapter** | Stellar Ambassador Chapter Indonesia |
| **Ambassador Chapter Lead** | Kenny Rivaldi |
| **Repository** | github.com/bilhokista/tagih |
| **Network** | Stellar testnet for the whole sprint. Nothing in this SOW touches mainnet. |
| **Date Submitted** | **[isi]** |
| **Suggested Sprint Start Date** | **[isi, setelah referral]** |

## 2. What already runs (built before this sprint, not billed)

- `docs/PROTOCOL.md`: the Tagih invoice protocol v0.1 (invoice fields, SEP-7 pay URI, memo matching, stroop-exact amount rules, idempotency).
- `@tagih/sdk` v0.1: invoice creation, SEP-7 pay URI, a pure payment matcher (paid / overpaid / underpaid / late), and a watch-only Horizon check. 11 unit tests passing.
- An end-to-end testnet run (`npm run e2e:testnet`, log in `evidence/2026-12-14-e2e-testnet.md`): a buyer buys Circle testnet USDC on the DEX and pays four invoices to a merchant account. Tagih reports them as **paid**, **underpaid**, **overpaid**, and ignores a payment of a fake "USDC" from another issuer. Every transaction is linked on StellarExpert, e.g. the paid order: https://stellar.expert/explorer/testnet/tx/b9fa880df18736fae0278f91034b3790708400616d013bc68ec750068bd0b71e

None of this is billed. The sprint below is new work only.

## 3. Problem Statement & Objective

**Problem.** An Indonesian shop that sells abroad (coffee roasters, crafts, fashion) loses margin and days to card fees, PayPal holds and cross-border wire costs. Stellar already has the pieces to do better: USDC, SEP-7 payment links, and now rupiah anchors funded through this chapter (lolipay, KailoPay). What is missing is the last metre: a shop running WooCommerce cannot accept USDC today without writing its own payment matching, and it has no standard way to cash the USDC out to rupiah through an anchor.

**Objective.** At the end of 30 days, any WooCommerce shop can install Tagih, accept a USDC payment on Stellar testnet against a real order, see the order complete automatically, and withdraw the proceeds through a SEP-24 rupiah anchor from its own wallet. Tagih never holds a key or the money.

**Who it is for.** Indonesian merchants selling to buyers abroad. Bank Indonesia does not recognise crypto-assets as a means of payment inside Indonesia, so Tagih is built for export sales: the buyer abroad pays USDC, the Indonesian merchant receives rupiah through a licensed anchor. Domestic checkout is out of scope.

## 4. Scope of Work (30-Day Deliverables)

### 4.1 In-Scope Deliverables

| Deliverable | Description | Why this matters |
|---|---|---|
| **1. Checkout SDK (`@tagih/sdk` 1.0, npm)** | Invoices, SEP-7 pay URIs, payment matching by memo in stroops (including path payments and top-ups), a Horizon streaming watcher, signed and idempotent webhooks to the shop, and a SEP-10 + SEP-24 settlement client that opens an anchor's withdraw flow for the merchant's own wallet (Freighter via Stellar Wallets Kit). Test coverage ≥ 80%. | One reusable layer any Stellar shop, POS or invoice tool can use, instead of each one rewriting payment matching. |
| **2. WooCommerce plugin (`tagih-checkout`)** | Payment gateway for WooCommerce: checkout page with QR + wallet button, order status driven by the protocol (pending → paid / underpaid / overpaid / late), merchant settings with watch-only address, manual refund helper. Implements `docs/PROTOCOL.md` in PHP so it needs no extra server. | WooCommerce is the most common self-hosted shop software among Indonesian SMEs that sell online beyond marketplaces. |
| **3. Anchor adapter + conformance** | One settlement interface over SEP-24/SEP-6 anchors, discovered from `stellar.toml`. Verified against the Stellar test anchor and `stellar-anchor-tests`, and integrated with at least one Indonesian rupiah anchor on testnet. | Sends real merchant flow to the rupiah anchors this chapter already funds, and lets more anchors plug in later. |
| **4. Merchant pilot + evidence** | One real Indonesian merchant (a Bogor coffee roaster) runs the plugin on a staging copy of its shop: at least 10 testnet orders across paid, underpaid, overpaid and late cases, and one settlement through an anchor. Published docs site, demo video, trust and threat model, final report. | Proof a reviewer can check on StellarExpert and watch end to end. |

**Out of scope.** Mainnet and real money. Domestic (in-Indonesia) crypto payments. Holding funds or keys. Writing an anchor. Shopify and other platforms (Phase 2). Hosting, domains, marketing, merchant incentives, legal opinions. Any role other than engineering.

### 4.2 Deliverable-Aligned Budget Request

Requested: **USD 5,000**, paid in XLM to a Stellar address. Engineering time only, USD 40 per hour.

| Deliverable | Engineering work | Hours | USD |
|---|---|---:|---:|
| 1. Checkout SDK | Watcher, path-payment matching, webhooks, SEP-10/24 client, tests, npm release | 40 | 1,600 |
| 2. WooCommerce plugin | Gateway, checkout UI, order state machine, PHP protocol port, tests | 35 | 1,400 |
| 3. Anchor adapter + conformance | `stellar.toml` discovery, SEP-24/6 adapter, anchor tests, rupiah anchor integration | 25 | 1,000 |
| 4. Merchant pilot + evidence | Pilot setup, 10+ testnet orders, docs site, threat model, video, final report | 25 | 1,000 |
| **Total** | | **125** | **5,000** |

## 5. 30-Day Execution Plan & Timeline

| Week | Planned Work | Expected Output |
|---|---|---|
| 1 | SDK watcher, path payments, webhooks; protocol v1.0 | `@tagih/sdk` 0.5 on npm; tx hashes from scripted testnet payments |
| 2 | WooCommerce gateway + order state machine | Plugin installable; first order paid on testnet |
| 3 | SEP-10/24 settlement client + anchor adapter; anchor tests | Settlement through the Stellar test anchor; rupiah anchor integration |
| 4 | Merchant pilot, docs site, threat model, video, final report | 10+ pilot orders with tx hashes; SDK 1.0 and plugin 1.0 released |

## 6. Trust, Threat and Key-Management Model

- **Keys.** Tagih is watch-only. The plugin and SDK store the merchant's public address only. Settlement is signed in the merchant's own wallet. Tagih runs no signing service.
- **Funds.** Buyers pay straight to the merchant's account. Tagih never receives, pools or forwards money, and charges nothing on testnet.
- **Matching.** An order completes only on a successful transaction that credits the right account, asset issuer and memo, compared in integer stroops. Fake-asset payments (same code, other issuer) are ignored. Redelivered transactions are idempotent.
- **Webhooks.** Signed with HMAC per shop, with timestamp and replay window.
- **Anchors.** The anchor holds the KYC and the fiat leg under its own licence. Tagih only opens its flow and records status.
- **Known limits.** A memo can be mistyped by a buyer paying manually; such payments land as unmatched and are shown to the merchant for manual matching. Horizon availability is a dependency; the watcher resumes from a stored paging token.

## 7. Evidence of Completion

| Deliverable | Evidence |
|---|---|
| 1 | npm package 1.0, coverage report, scripted testnet payments with tx hashes |
| 2 | Plugin zip + source, video of order from checkout to completed |
| 3 | `stellar-anchor-tests` result, settlement transaction IDs from the anchor |
| 4 | `evidence/` folder: pilot order log with every tx hash, docs site URL, threat model, demo video, final report |

## 8. Prior art and how Tagih differs

- **Rupiah anchors (lolipay, KailoPay; Indonesia chapter Instawards).** They convert USDC ⇄ IDR. Tagih is the merchant-side checkout that brings them order flow; it does not compete with them.
- **PHP Anchor SDK (SCF-funded).** Server SDK for building anchors; Tagih is a client of anchors and a shop gateway.
- **x402 / agent payment kits.** Pay-per-request for APIs; Tagih is order checkout for shops.
- **Syklo (SCF #19, WooCommerce plugin).** Built for Latin America: customers pay in local currencies peer-to-peer and the business receives USDC. Tagih is the reverse corridor and settlement leg: buyers abroad pay USDC, Indonesian merchants settle to rupiah through SEP-24 anchors, with a written protocol other plugins can implement.
- **Paywit, Copperx (hosted stablecoin checkout).** Hosted services with their own accounts. Tagih is self-hosted and watch-only: no Tagih account, no Tagih server, nothing in custody.
- **None of the above settles to rupiah.** We found no merchant checkout yet feeding the Indonesian anchors that do (lolipay, KailoPay); we will confirm with both teams before the sprint.

## 9. Next-Step Alignment

| Phase | Goal |
|---|---|
| 1 — this SOW | SDK, WooCommerce plugin, anchor adapter, merchant pilot. Testnet. |
| 2 | Shopify app; more rupiah anchors; capped mainnet with pilot merchants after review. |
| 3 | SCF Build: multi-platform checkout, merchant dashboard, more corridors. |

**Business model.** Free and open source. Optional hosted dashboard for merchants who do not self-host, after mainnet.

## 10. AI use disclosure

I use AI coding tools for implementation. I define the protocol, the acceptance criteria and the tests, run every deliverable on testnet myself, and can explain the design and its risks.

## 11. Constraints Acknowledgement

☑ Completed within 30 days · ☑ Execution, not exploration · ☑ No more than two follow-ons · ☑ Capped at USD 5,000 · ☑ Total ≤ USD 15,000 · ☑ Payout to a Stellar address in XLM
