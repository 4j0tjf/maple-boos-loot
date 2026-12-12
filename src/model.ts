import data from "../public/rewards.json";
export const catalog = data as {
  bosses: Record<string, Record<string, string[]>>;
  boxes: Record<string, string[]>;
  icons: Record<string, string>;
};
export type Member = { name: string; other: boolean; paid: boolean };
export type Drop = { name: string; result: string; price: number | null };
export type Raid = {
  id: string;
  date: string;
  boss: string;
  level: string;
  seller: string;
  members: Member[];
  drops: Drop[];
  version: number;
};
export type Settings = {
  fee: number;
  rate: number;
  sellerPays: boolean;
  updated: string;
  version: number;
};
export const defaults: Settings = {
  fee: 3,
  rate: 0,
  sellerPays: false,
  updated: "",
  version: 0,
};
export function cleanDate(date: string) {
  return (
    typeof date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  );
}
export function validRaid(r: Raid) {
  const options =
    Object.hasOwn(catalog.bosses, r.boss) && catalog.bosses[r.boss][r.level];
  if (
    !Array.isArray(options) ||
    !cleanDate(r.date) ||
    !Array.isArray(r.members) ||
    !Array.isArray(r.drops)
  )
    return false;
  if (
    r.members.length < 1 ||
    r.members.length > 6 ||
    !r.drops.length ||
    r.drops.length > 100
  )
    return false;
  const names = r.members.map((m) => m?.name);
  if (
    !names.includes(r.seller) ||
    !names.every(
      (n) =>
        typeof n === "string" &&
        n === n.trim() &&
        n.length > 0 &&
        n.length <= 24,
    ) ||
    new Set(names.map((n) => n.toLowerCase())).size !== names.length
  )
    return false;
  return (
    r.members.every(
      (m) =>
        typeof m.other === "boolean" &&
        typeof m.paid === "boolean" &&
        (m.name !== r.seller || !m.other),
    ) &&
    r.drops.every(
      (d) =>
        d &&
        options.includes(d.name) &&
        (d.result === "" || catalog.boxes[d.name]?.includes(d.result)) &&
        (d.price === null ||
          (Number.isSafeInteger(d.price) &&
            d.price > 0 &&
            d.price <= 9999999999999)),
    )
  );
}
export function status(r: Raid) {
  if (!r.drops.some((d) => d.price !== null)) return "판매 전";
  if (r.members.every((m) => m.name === r.seller || m.paid)) return "완료";
  return "분배 중";
}
export function calculate(r: Raid, s: Settings) {
  const net = r.drops.reduce(
    (sum, d) => sum + Math.floor(((d.price ?? 0) * (100 - s.fee)) / 100),
    0,
  );
  const share = Math.floor(net / r.members.length);
  const listing = s.sellerPays ? share : Number((BigInt(share) * 10n) / 11n);
  const points =
    listing && s.rate
      ? Math.max(
          10,
          Number((BigInt(listing) * BigInt(s.rate) + 999999999n) / 1000000000n),
        )
      : 0;
  const total = r.drops.reduce((sum, d) => sum + (d.price ?? 0), 0);
  return {
    total,
    fee: total - net,
    net,
    share,
    listing,
    points,
    duty: Math.floor(listing / 10),
  };
}
export function koreaDate(time = Date.now()) {
  return new Date(time + 9 * 3600000).toISOString().slice(0, 10);
}
export function rateExpired(updated: string, now = Date.now()) {
  if (!updated) return false;
  const day = koreaDate(Date.parse(updated) + 86400000);
  return now >= Date.parse(day + "T10:00:00+09:00");
}
export function freshRaid(): Raid {
  const boss = Object.keys(catalog.bosses)[0];
  return {
    id: crypto.randomUUID(),
    date: koreaDate(),
    boss,
    level: Object.keys(catalog.bosses[boss])[0],
    seller: "",
    members: [],
    drops: [],
    version: 0,
  };
}
