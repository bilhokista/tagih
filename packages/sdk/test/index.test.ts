import { test } from "node:test";
import assert from "node:assert/strict";
import { createInvoice, matchPayments, payUri, toStroops, fromStroops, type HorizonPayment } from "../src/index.ts";

const DEST = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const now = new Date("2027-01-05T10:00:00Z");
const inv = createInvoice({ id: "order-1", destination: DEST, amount: "12.50", now, memo: "tg-abcdefghij" });

const pay = (over: Partial<HorizonPayment> = {}): HorizonPayment => ({
  type: "payment",
  to: DEST,
  amount: "12.5000000",
  asset_code: "USDC",
  asset_issuer: inv.assetIssuer,
  transaction_hash: "h1",
  transaction_successful: true,
  created_at: "2027-01-05T10:10:00Z",
  transaction: { memo_type: "text", memo: "tg-abcdefghij" },
  ...over,
});

test("stroop conversion is exact", () => {
  assert.equal(toStroops("12.5"), 125_000_000n);
  assert.equal(fromStroops(125_000_000n), "12.5");
  assert.throws(() => toStroops("1.12345678"));
  assert.throws(() => toStroops("-1"));
});

test("exact payment is paid", () => assert.equal(matchPayments(inv, [pay()])?.status, "paid"));
test("wrong memo is ignored", () => assert.equal(matchPayments(inv, [pay({ transaction: { memo_type: "text", memo: "x" } })]), null));
test("wrong issuer is ignored", () => assert.equal(matchPayments(inv, [pay({ asset_issuer: "GFAKE" })]), null));
test("failed tx is ignored", () => assert.equal(matchPayments(inv, [pay({ transaction_successful: false })]), null));
test("underpaid then topped up", () => {
  const r = matchPayments(inv, [pay({ amount: "10" }), pay({ amount: "2.5", transaction_hash: "h2" })]);
  assert.equal(r?.status, "paid");
  assert.equal(r?.received, "12.5");
});
test("redelivery is idempotent", () => assert.equal(matchPayments(inv, [pay(), pay()])?.status, "paid"));
test("overpaid", () => assert.equal(matchPayments(inv, [pay({ amount: "13" })])?.status, "overpaid"));
test("late", () => assert.equal(matchPayments(inv, [pay({ created_at: "2027-01-05T12:00:00Z" })])?.status, "late"));
test("SEP-7 uri", () => assert.match(payUri(inv), /^web\+stellar:pay\?destination=G.*memo=tg-abcdefghij&memo_type=MEMO_TEXT$/));
test("rejects non-G destination", () => assert.throws(() => createInvoice({ id: "x", destination: "CABC", amount: "1" })));
