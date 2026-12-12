import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  createHash,
  scrypt as derive,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { defaults, validRaid, type Raid, type Settings } from "./model";
const scrypt = promisify(derive);
const digest = (v: string) => createHash("sha256").update(v).digest("hex");
let db: DatabaseSync | undefined;
function database() {
  if (db) return db;
  const file =
    process.env.BOSS_LOOT_DB ||
    path.join(process.cwd(), "data", "boss-loot.sqlite");
  mkdirSync(path.dirname(file), { recursive: true });
  const connection = new DatabaseSync(file);
  connection.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS raids(id TEXT PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS accounts(name TEXT PRIMARY KEY,salt TEXT NOT NULL,hash TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT NOT NULL REFERENCES accounts(name) ON DELETE CASCADE,expires INTEGER NOT NULL);`);
  connection
    .prepare("INSERT OR IGNORE INTO settings VALUES(1,0,?)")
    .run(JSON.stringify(defaults));
  db = connection;
  return db;
}
export class Problem extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
  }
}
const conflict = () =>
  new Problem(
    409,
    "다른 관리자가 변경했습니다. 최신 내용을 확인하고 다시 저장해 주세요.",
  );
export function state() {
  const conn = database();
  const raids = conn
    .prepare("SELECT data FROM raids")
    .all()
    .map((row) => JSON.parse(String(row.data)) as Raid);
  const settings: Settings = JSON.parse(
    String(conn.prepare("SELECT data FROM settings WHERE id=1").get()!.data),
  );
  // Older databases contain the example rate until the first administrator save.
  if (!settings.updated) settings.rate = 0;
  return {
    raids: raids.reverse().sort((a, b) => b.date.localeCompare(a.date)),
    settings,
  };
}
export function saveRaid(input: Raid) {
  if (!input || !validRaid(input))
    throw new Problem(
      400,
      "날짜, 파티원, 보스 보상 및 판매가를 확인해 주세요.",
    );
  const conn = database();
  if (
    !Number.isInteger(input.version) ||
    input.version < 0 ||
    typeof input.id !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(input.id)
  )
    throw new Problem(400, "기록 식별자가 올바르지 않습니다.");
  const r = { ...input, version: input.version + 1 };
  if (input.version === 0) {
    const data = JSON.stringify(r);
    const created = conn
      .prepare("INSERT INTO raids VALUES(?,?,?) ON CONFLICT(id) DO NOTHING")
      .run(r.id, r.version, data);
    if (
      !created.changes &&
      conn.prepare("SELECT data FROM raids WHERE id=?").get(r.id)?.data !== data
    )
      throw conflict();
  } else if (
    !conn
      .prepare("UPDATE raids SET version=?,data=? WHERE id=? AND version=?")
      .run(r.version, JSON.stringify(r), r.id, input.version).changes
  )
    throw conflict();
  return r;
}
export function deleteRaid(id: string, version: number) {
  if (
    !database()
      .prepare("DELETE FROM raids WHERE id=? AND version=?")
      .run(id, version).changes
  )
    throw conflict();
}
export function saveSettings(s: Settings) {
  if (
    !s ||
    !Number.isSafeInteger(s.version) ||
    s.version < 0 ||
    ![3, 5].includes(s.fee) ||
    !Number.isInteger(s.rate) ||
    s.rate < 1 ||
    s.rate > 1000000 ||
    typeof s.sellerPays !== "boolean"
  )
    throw new Problem(400, "수수료와 메포 비율을 확인해 주세요.");
  const next = {
    fee: s.fee,
    rate: s.rate,
    sellerPays: s.sellerPays,
    version: s.version + 1,
    updated: new Date().toISOString(),
  };
  if (
    !database()
      .prepare("UPDATE settings SET version=?,data=? WHERE id=1 AND version=?")
      .run(next.version, JSON.stringify(next), s.version).changes
  )
    throw conflict();
}
export function accounts() {
  return database()
    .prepare("SELECT name FROM accounts ORDER BY name")
    .all()
    .map((x) => x.name);
}
export async function account(action: string, name: string, password: string) {
  if (typeof name !== "string" || !/^[-\w가-힣]{2,32}$/u.test(name))
    throw new Problem(
      400,
      "아이디는 한글, 영문, 숫자, 밑줄, 하이픈 2~32자입니다.",
    );
  const conn = database();
  if (action === "remove") {
    conn.prepare("DELETE FROM accounts WHERE name=?").run(name);
    return;
  }
  if (
    !["create", "reset"].includes(action) ||
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > 128
  )
    throw new Problem(400, "비밀번호를 1~128자로 입력하세요.");
  const salt = randomBytes(16).toString("hex"),
    hash = ((await scrypt(password, salt, 64)) as Buffer).toString("hex");
  conn.exec("BEGIN IMMEDIATE");
  try {
    const exists = conn
      .prepare("SELECT 1 FROM accounts WHERE name=?")
      .get(name);
    if (action === "create" && exists)
      throw new Problem(409, "이미 사용 중인 아이디입니다.");
    if (action === "reset" && !exists)
      throw new Problem(404, "계정을 찾을 수 없습니다.");
    conn
      .prepare("INSERT OR REPLACE INTO accounts VALUES(?,?,?)")
      .run(name, salt, hash);
    conn.prepare("DELETE FROM sessions WHERE name=?").run(name);
    conn.exec("COMMIT");
  } catch (e) {
    conn.exec("ROLLBACK");
    throw e;
  }
}
export function viewer(token: string) {
  return token
    ? database()
        .prepare("SELECT name FROM sessions WHERE token=? AND expires>?")
        .get(digest(token), Date.now())?.name
    : null;
}
export function logout(token: string) {
  database().prepare("DELETE FROM sessions WHERE token=?").run(digest(token));
}
const attempts = new Map<string, { count: number; start: number }>();
export async function login(name: string, password: string, address: string) {
  if (
    typeof name !== "string" ||
    name.length > 32 ||
    typeof password !== "string" ||
    password.length > 128
  )
    throw new Problem(400, "입력 내용을 확인하세요.");
  const now = Date.now();
  for (const [key, v] of attempts)
    if (now - v.start >= 600000) attempts.delete(key);
  const recent = attempts.get(address) ?? { count: 0, start: now };
  if (recent.count >= 10) throw new Problem(429, "잠시 후 다시 로그인하세요.");
  recent.count++;
  attempts.set(address, recent);
  const conn = database(),
    row = conn.prepare("SELECT salt,hash FROM accounts WHERE name=?").get(name);
  const hash = (await scrypt(
    password,
    String(row?.salt ?? "unregistered-user"),
    64,
  )) as Buffer;
  if (!row || !timingSafeEqual(hash, Buffer.from(String(row.hash), "hex")))
    throw new Problem(401, "아이디와 비밀번호를 확인하세요.");
  const token = randomBytes(32).toString("hex");
  conn.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  const saved = conn
    .prepare(
      "INSERT INTO sessions SELECT ?,name,? FROM accounts WHERE name=? AND hash=?",
    )
    .run(digest(token), now + 8 * 3600000, name, row.hash);
  if (!saved.changes) throw new Problem(401, "다시 로그인하세요.");
  attempts.delete(address);
  return token;
}
