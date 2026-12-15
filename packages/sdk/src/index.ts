// Tagih SDK: USDC invoices on Stellar, matched by memo. Watch-only: no secret keys.
// Implements docs/PROTOCOL.md v0.1.

export type Network = "testnet" | "mainnet";

export const NETWORKS = {
  testnet: {
    horizon: "https://horizon-testnet.stellar.org",
    usdcIssuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  },
  mainnet: {
    horizon: "https://horizon.stellar.org",
    usdcIssuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
  },
} as const;

export interface Invoice {
  id: string;
  network: Network;
  destination: string;
  assetCode: string;
  assetIssuer: string;
  amount: string;
  memo: string;
  expiresAt: string;
}

export type MatchStatus = "paid" | "overpaid" | "underpaid" | "late";

export interface Match {
  status: MatchStatus;
  txHash: string;
  received: string;
  ledgerTime: string;
}

const B32 = "abcdefghijklmnopqrstuvwxyz234567";

export function newMemo(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return "tg-" + Array.from(rand(10), (b) => B32[b & 31]).join("");
}

/** Decimal string → stroops (bigint). Rejects more than 7 decimals and negatives. */
export function toStroops(amount: string): bigint {
  const m = /^(\d+)(?:\.(\d{1,7}))?$/.exec(amount.trim());
  if (!m) throw new Error(`invalid amount: ${amount}`);
  return BigInt(m[1]) * 10_000_000n + BigInt((m[2] ?? "").padEnd(7, "0"));
}

export function fromStroops(s: bigint): string {
  const whole = s / 10_000_000n;
  const frac = (s % 10_000_000n).toString().padStart(7, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}

export function createInvoice(opts: {
  id: string;
  destination: string;
  amount: string;
  network?: Network;
  ttlMinutes?: number;
  now?: Date;
  memo?: string;
}): Invoice {
  const network = opts.network ?? "testnet";
  if (!/^G[A-Z2-7]{55}$/.test(opts.destination)) throw new Error("destination must be a G… account");
  if (toStroops(opts.amount) <= 0n) throw new Error("amount must be positive");
  const now = opts.now ?? new Date();
  return {
    id: opts.id,
    network,
    destination: opts.destination,
    assetCode: "USDC",
    assetIssuer: NETWORKS[network].usdcIssuer,
    amount: fromStroops(toStroops(opts.amount)),
    memo: opts.memo ?? newMemo(),
    expiresAt: new Date(now.getTime() + (opts.ttlMinutes ?? 60) * 60_000).toISOString(),
  };
}

/** SEP-7 pay URI for wallets and QR codes. */
export function payUri(inv: Invoice): string {
  const q = new URLSearchParams({
    destination: inv.destination,
    amount: inv.amount,
    asset_code: inv.assetCode,
    asset_issuer: inv.assetIssuer,
    memo: inv.memo,
    memo_type: "MEMO_TEXT",
  });
  return `web+stellar:pay?${q.toString()}`;
}

/** Shape of a Horizon payment record with `join=transactions`. */
export interface HorizonPayment {
  type: string;
  to?: string;
  amount?: string;
  asset_code?: string;
  asset_issuer?: string;
  transaction_hash: string;
  transaction_successful: boolean;
  created_at: string;
  transaction?: { memo_type?: string; memo?: string };
}

const PAYMENT_TYPES = new Set(["payment", "path_payment_strict_receive", "path_payment_strict_send"]);

/** Pure matcher: decides an invoice's status from Horizon payment records. */
export function matchPayments(inv: Invoice, records: HorizonPayment[]): Match | null {
  let total = 0n;
  let last: HorizonPayment | null = null;
  const seen = new Set<string>();
  for (const r of records) {
    if (!PAYMENT_TYPES.has(r.type) || !r.transaction_successful) continue;
    if (r.to !== inv.destination || r.asset_code !== inv.assetCode || r.asset_issuer !== inv.assetIssuer) continue;
    if (r.transaction?.memo_type !== "text" || r.transaction.memo !== inv.memo) continue;
    const key = `${r.transaction_hash}:${r.amount}:${r.created_at}`;
    if (seen.has(key)) continue; // idempotent on redelivery
    seen.add(key);
    total += toStroops(r.amount ?? "0");
    last = r;
  }
  if (!last) return null;
  const want = toStroops(inv.amount);
  let status: MatchStatus = total === want ? "paid" : total > want ? "overpaid" : "underpaid";
  if (new Date(last.created_at) > new Date(inv.expiresAt)) status = "late";
  return { status, txHash: last.transaction_hash, received: fromStroops(total), ledgerTime: last.created_at };
}

/** Fetches recent payments to the merchant account and matches the invoice. */
export async function checkInvoice(inv: Invoice, opts: { limit?: number; fetchImpl?: typeof fetch } = {}): Promise<Match | null> {
  const f = opts.fetchImpl ?? fetch;
  const url = `${NETWORKS[inv.network].horizon}/accounts/${inv.destination}/payments?order=desc&limit=${opts.limit ?? 200}&join=transactions`;
  const res = await f(url);
  if (!res.ok) throw new Error(`horizon ${res.status}`);
  const body = (await res.json()) as { _embedded: { records: HorizonPayment[] } };
  return matchPayments(inv, body._embedded.records);
}
