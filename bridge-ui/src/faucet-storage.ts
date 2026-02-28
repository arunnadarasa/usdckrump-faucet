/**
 * Per-recipient 24h faucet limit tracking (localStorage).
 * Key: recipient address (lowercase). Value: list of { amount, timestamp }.
 */

const STORAGE_KEY = 'usdck_faucet_mints';
const MS_24H = 24 * 60 * 60 * 1000;

export interface MintRecord {
  amount: number; // USDC.k (human)
  timestamp: number;
}

function load(): Record<string, MintRecord[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Record<string, MintRecord[]>;
    return typeof data === 'object' && data !== null ? data : {};
  } catch {
    return {};
  }
}

function save(data: Record<string, MintRecord[]>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

/** Prune entries older than 24h */
function prune(records: MintRecord[]): MintRecord[] {
  const cutoff = Date.now() - MS_24H;
  return records.filter((r) => r.timestamp >= cutoff);
}

/** Sum of amounts minted to this recipient in the last 24 hours (human USDC.k) */
export function getMintedInLast24h(recipient: string): number {
  const key = recipient.toLowerCase();
  const records = prune(load()[key] ?? []);
  return records.reduce((sum, r) => sum + r.amount, 0);
}

/** Record a mint for 24h limit tracking */
export function recordMint(recipient: string, amountHuman: number) {
  const key = recipient.toLowerCase();
  const data = load();
  const list = prune(data[key] ?? []);
  list.push({ amount: amountHuman, timestamp: Date.now() });
  data[key] = list;
  save(data);
}
