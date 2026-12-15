# Tagih invoice protocol (draft v0.1)

One small, written contract between a shop and the Stellar network, so that the
TypeScript SDK, the WooCommerce plugin and any future plugin agree byte for byte.

## Invoice

| Field | Type | Rule |
|---|---|---|
| `id` | string | Shop order reference, opaque to Tagih |
| `destination` | `G…` address | The merchant's own Stellar account. Tagih never holds its secret key |
| `asset` | `code:issuer` | `USDC:<Circle issuer for the network>` |
| `amount` | decimal string | At most 7 decimal places (stroop precision) |
| `memo` | text memo | `tg-` + 10 base32 characters, unique per invoice, ≤ 28 bytes |
| `expiresAt` | ISO 8601 | After this, a payment is reported as `late` and never auto-completes the order |

## Paying

The checkout page shows a SEP-7 `web+stellar:pay` URI (as a QR code and a
wallet button) built from the invoice: `destination`, `amount`, `asset_code`,
`asset_issuer`, `memo`, `memo_type=MEMO_TEXT`.

## Matching a payment

A payment satisfies an invoice when **all** of these hold:

1. It is a `payment` or `path_payment_strict_receive` / `path_payment_strict_send`
   operation that credits `destination` in `asset`.
2. Its transaction succeeded and carries `memo` exactly (text memo).
3. The credited amount, compared in stroops (integers, no floats), is
   - equal to `amount` → `paid`
   - greater → `overpaid` (order completes, the difference is shown to the merchant)
   - smaller → `underpaid` (order stays on hold)

Repeated delivery of the same transaction hash is a no-op (idempotent).

## Settlement to rupiah

Settlement is separate from checkout and always signed by the merchant's own
wallet: the merchant withdraws USDC to IDR through a SEP-24 (interactive) or
SEP-6 anchor, authenticated with SEP-10. Tagih only discovers the anchor
(`stellar.toml`), opens the flow and records the anchor's transaction status.
