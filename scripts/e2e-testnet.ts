// End-to-end on Stellar testnet: a buyer pays a Tagih invoice in USDC, the SDK matches it.
// Ephemeral keys from friendbot; no secrets are written to disk. Output: evidence/<date>-e2e.md
import { Asset, BASE_FEE, Horizon, Keypair, Memo, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { writeFileSync } from "node:fs";
import { createInvoice, checkInvoice, payUri, NETWORKS, type Invoice } from "../packages/sdk/src/index.ts";

const server = new Horizon.Server(NETWORKS.testnet.horizon);
const USDC = new Asset("USDC", NETWORKS.testnet.usdcIssuer);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fund(kp: Keypair) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`);
  if (!r.ok) throw new Error(`friendbot ${r.status}`);
}

async function submit(kp: Keypair, ops: any[], memo?: string) {
  const acct = await server.loadAccount(kp.publicKey());
  const b = new TransactionBuilder(acct, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET });
  ops.forEach((o) => b.addOperation(o));
  if (memo) b.addMemo(Memo.text(memo));
  const tx = b.setTimeout(60).build();
  tx.sign(kp);
  const res = await server.submitTransaction(tx);
  return res.hash as string;
}

async function waitMatch(inv: Invoice) {
  for (let i = 0; i < 10; i++) {
    const m = await checkInvoice(inv, { limit: 50 });
    if (m) return m;
    await sleep(2000);
  }
  return null;
}

const merchant = Keypair.random();
const buyer = Keypair.random();
await Promise.all([fund(merchant), fund(buyer)]);
const log: string[] = [];
const tx = (h: string) => `https://stellar.expert/explorer/testnet/tx/${h}`;

log.push(`- merchant: \`${merchant.publicKey()}\``, `- buyer: \`${buyer.publicKey()}\``);
log.push(`- merchant trustline: ${tx(await submit(merchant, [Operation.changeTrust({ asset: USDC })]))}`);
log.push(`- buyer trustline: ${tx(await submit(buyer, [Operation.changeTrust({ asset: USDC })]))}`);

// Buyer acquires 30 USDC on the testnet DEX (XLM -> USDC).
const paths = await server.strictReceivePaths([Asset.native()], USDC, "30").call();
if (!paths.records.length) throw new Error("no XLM->USDC path on testnet DEX");
const sendMax = (Number(paths.records[0].source_amount) * 1.05).toFixed(7);
log.push(`- buyer buys 30 USDC on DEX (≤ ${sendMax} XLM): ${tx(await submit(buyer, [Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax, destination: buyer.publicKey(), destAsset: USDC, destAmount: "30", path: [] })]))}`);

const cases: Array<[string, string, string]> = [
  ["order-1001", "12.5", "12.5"], // paid
  ["order-1002", "5", "4"], // underpaid
  ["order-1003", "3", "3.25"], // overpaid
];
const rows: string[] = ["| Order | Invoice | Sent | Tagih status | Tx |", "|---|---:|---:|---|---|"];
for (const [id, amount, sent] of cases) {
  const inv = createInvoice({ id, destination: merchant.publicKey(), amount });
  const h = await submit(buyer, [Operation.payment({ destination: merchant.publicKey(), asset: USDC, amount: sent })], inv.memo);
  const m = await waitMatch(inv);
  rows.push(`| ${id} | ${amount} | ${sent} | **${m?.status ?? "not found"}** | [${h.slice(0, 8)}…](${tx(h)}) |`);
  if (id === "order-1001") log.push(`- SEP-7 URI for order-1001: \`${payUri(inv)}\``);
}

// A payment of a fake "USDC" from another issuer must not match.
const fakeIssuer = Keypair.random();
await fund(fakeIssuer);
const FAKE = new Asset("USDC", fakeIssuer.publicKey());
await submit(merchant, [Operation.changeTrust({ asset: FAKE })]);
const fakeInv = createInvoice({ id: "order-1004", destination: merchant.publicKey(), amount: "1" });
const fh = await submit(fakeIssuer, [Operation.payment({ destination: merchant.publicKey(), asset: FAKE, amount: "1" })], fakeInv.memo);
await sleep(4000);
const fm = await checkInvoice(fakeInv, { limit: 50 });
rows.push(`| order-1004 (fake USDC issuer) | 1 | 1 | **${fm?.status ?? "ignored ✓"}** | [${fh.slice(0, 8)}…](${tx(fh)}) |`);

const date = new Date().toISOString().slice(0, 10);
const md = `# E2E testnet run — ${date}\n\nScript: \`npm run e2e:testnet\`. Ephemeral friendbot accounts; Circle testnet USDC.\n\n${log.join("\n")}\n\n${rows.join("\n")}\n`;
writeFileSync(`evidence/${date}-e2e-testnet.md`, md);
console.log(md);
