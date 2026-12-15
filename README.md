# Tagih

Open-source USDC checkout for shops on Stellar, with settlement to rupiah through
Indonesian anchors. Watch-only: Tagih never holds a key or the money. Testnet only.

| Path | What |
|---|---|
| `docs/PROTOCOL.md` | Invoice protocol v0.1 shared by every implementation |
| `packages/sdk` | `@tagih/sdk`: invoices, SEP-7 pay URIs, payment matching (`npm test`, Node ≥ 22.6) |
| `plugins/woocommerce/tagih-checkout` | WooCommerce gateway (Instaward deliverable 2) |
| `docs/SOW-instaward.md` | Instaward SOW draft |
| `evidence/` | Testnet tx hashes, test reports, demo videos |

License: Apache-2.0.

## Evidence

- [2026-12-14 testnet E2E](evidence/2026-12-14-e2e-testnet.md): paid, underpaid, overpaid, fake-issuer USDC ignored.

Run it yourself: `npm install && npm run e2e:testnet`.
