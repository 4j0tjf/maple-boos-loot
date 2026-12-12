import assert from "node:assert/strict";
import test from "node:test";
import { account, login, viewer } from "../src/store";

process.env.BOSS_LOOT_DB = ":memory:";

test("짧은 비밀번호로 계정 생성과 재설정 후 로그인", async () => {
  await assert.rejects(account("create", "admin", ""), { code: 400 });
  await account("create", "admin", "short");
  const session = await login("admin", "short", "local");
  assert.equal(viewer(session), "admin");

  await assert.rejects(account("reset", "admin", ""), { code: 400 });
  await assert.rejects(account("reset", "admin", "a".repeat(129)), { code: 400 });
  await account("reset", "admin", "가");
  assert.ok(!viewer(session));
  assert.equal(viewer(await login("admin", "가", "local")), "admin");
});
