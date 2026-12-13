import assert from "node:assert/strict";
import test from "node:test";
import {
  calculate,
  defaults,
  freshRaid,
  rateExpired,
  status,
} from "../src/model";
import { deleteRaid, saveRaid, state } from "../src/store";

process.env.BOSS_LOOT_DB = ":memory:";
const raid = {
  ...freshRaid(),
  boss: "선택받은 세렌",
  level: "하드",
  seller: "판매자",
  members: ["판매자", "같은월드", "다른월드"].map((name, i) => ({
    name,
    other: i === 2,
    paid: false,
  })),
  drops: [
    { name: "데이브레이크 펜던트", result: "", price: 1_000_000_000 },
    { name: "미트라의 코어 젬스톤", result: "", price: null },
  ],
};

test("부분 판매 정산과 판매자 부담", () => {
  const settings = { ...defaults, rate: 2200 };
  const amounts = calculate(raid, settings);
  assert.equal(amounts.net, 970_000_000);
  assert.equal(amounts.share, 323_333_333);
  assert.equal(amounts.listing, 293_939_393);
  assert.equal(amounts.points, 647);
  assert.equal(calculate(raid, { ...settings, sellerPays: true }).points, 712);
  assert.equal(calculate(raid, defaults).points, 0);
  const small = { ...raid, drops: [{ ...raid.drops[0], price: 100 }] };
  assert.equal(calculate(small, settings).points, 10);
});

test("가격이 있는 보상만 분배하고 판매자 외 전원 체크 시 완료", () => {
  const members = raid.members.map((m) => ({
    ...m,
    paid: m.name !== raid.seller,
  }));
  assert.equal(status(raid), "분배 중");
  assert.equal(status({ ...raid, members }), "완료");
  assert.equal(status({ ...raid, members, drops: [raid.drops[1]] }), "판매 전");
});

test("오전 10시 이전에 비율을 입력해도 다음 날 10시부터 안내", () => {
  const at = "2026-12-31T09:00:00+09:00";
  assert.equal(rateExpired(at, Date.parse("2027-01-01T00:59:59Z")), false);
  assert.equal(rateExpired(at, Date.parse("2027-01-01T01:00:00Z")), true);
});

test("등록 재시도와 오래된 버전의 변경 차단", () => {
  const saved = saveRaid(raid);
  assert.deepEqual(saveRaid(raid), saved);
  assert.equal(state().raids.length, 1);
  const next = saveRaid(saved);
  assert.throws(() => saveRaid(saved), { code: 409 });
  assert.throws(() => deleteRaid(saved.id, saved.version), { code: 409 });
  deleteRaid(next.id, next.version);
  assert.equal(state().raids.length, 0);
});
