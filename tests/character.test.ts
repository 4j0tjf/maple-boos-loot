import assert from "node:assert/strict";
import test from "node:test";
import { freshRaid, kor, validRaid, withServers } from "../src/model";
import { lookupCharacter } from "../src/nexon";

process.env.BOSS_LOOT_DB = ":memory:";
// 실제 넥슨 이미지 주소처럼 1,000자가 넘는 길이로 시험한다.
const image =
  "https://open.api.nexon.com/static/maplestory/character/look/" +
  "ABCDEF".repeat(175);

test("억·만 단위 표시", () => {
  assert.equal(kor(1_000_000_000), "10억");
  assert.equal(kor(1_234_567_890), "12억 3,456만 7,890");
  assert.equal(kor(50_000), "5만");
  assert.equal(kor(0), "");
});

test("판매자와 월드가 다르면 다른 서버, 모르면 직접 고른 값", () => {
  const r = withServers({
    seller: "판매자",
    members: [
      { name: "판매자", other: true, paid: false, world: "스카니아" },
      { name: "같은월드", other: true, paid: false, world: "스카니아" },
      { name: "다른월드", other: false, paid: false, world: "루나" },
      { name: "정보없음", other: true, paid: false },
    ],
  });
  assert.deepEqual(
    r.members.map((m) => m.other),
    [false, false, true, true],
  );
  const unknownSeller = withServers({
    seller: "a",
    members: [
      { name: "a", other: false, paid: false },
      { name: "b", other: true, paid: false, world: "스카니아" },
    ],
  });
  assert.equal(unknownSeller.members[1].other, true);
});

test("캐릭터 정보는 넥슨 이미지 주소와 정상 레벨만 저장", () => {
  const base = {
    ...freshRaid(),
    boss: "선택받은 세렌",
    level: "하드",
    seller: "a",
    drops: [{ name: "데이브레이크 펜던트", result: "", price: null }],
  };
  const raid = (info: object) => ({
    ...base,
    members: [{ name: "a", other: false, paid: false, ...info }],
  });
  assert.equal(validRaid(raid({})), true);
  assert.equal(
    validRaid(raid({ level: 287, world: "스카니아", image })),
    true,
  );
  assert.equal(validRaid(raid({ image: "https://example.com/a.png" })), false);
  assert.equal(validRaid(raid({ level: 0 })), false);
  assert.equal(validRaid(raid({ world: "" })), false);
});

test("넥슨 API로 캐릭터 조회, 없는 이름은 404, 키가 없으면 503", async () => {
  const real = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (url: string | URL) => {
    const u = String(url);
    calls.push(u);
    if (u.includes("/id?character_name=" + encodeURIComponent("없는이름")))
      return Response.json(
        { error: { name: "OPENAPI00004", message: "x" } },
        { status: 400 },
      );
    if (u.includes("/id?")) return Response.json({ ocid: "o1" });
    return Response.json({
      character_name: "초코우유",
      character_level: 287,
      world_name: "스카니아",
      character_image: image,
    });
  }) as typeof fetch;
  try {
    delete process.env.NEXON_API_KEY;
    delete process.env.BOSS_LOOT_NEXON_API_KEY;
    await assert.rejects(lookupCharacter("초코우유"), { code: 503 });
    process.env.BOSS_LOOT_NEXON_API_KEY = "test_key_for_unit_tests";
    assert.deepEqual(await lookupCharacter(" 초코우유 "), {
      name: "초코우유",
      level: 287,
      world: "스카니아",
      image,
    });
    const before = calls.length;
    await lookupCharacter("초코우유");
    assert.equal(calls.length, before, "10분 동안은 다시 부르지 않음");
    await assert.rejects(lookupCharacter("없는이름"), { code: 404 });
    await assert.rejects(lookupCharacter(""), { code: 400 });
  } finally {
    globalThis.fetch = real;
    delete process.env.BOSS_LOOT_NEXON_API_KEY;
  }
});
