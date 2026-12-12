import {
  account,
  accounts,
  deleteRaid,
  login,
  logout,
  Problem,
  saveRaid,
  saveSettings,
  state,
  viewer,
} from "./store";
import { lookupCharacter } from "./nexon";
const COOKIE = "boss_loot_session";
const reply = (
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", ...headers },
  });
function fail(e: unknown) {
  if (e instanceof Problem) return reply({ error: e.message }, e.code);
  if (e instanceof SyntaxError || e instanceof TypeError)
    return reply({ error: "입력 형식을 확인하세요." }, 400);
  console.error("[boss-loot]", e instanceof Error ? e.name : "error");
  return reply({ error: "기록을 처리할 수 없습니다." }, 500);
}
function token(req: Request) {
  return (
    req.headers
      .get("cookie")
      ?.match(/(?:^|;\s*)boss_loot_session=([a-f0-9]{64})(?:;|$)/)?.[1] ?? ""
  );
}
async function payload(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    throw new Problem(415, "JSON 요청이 필요합니다.");
  const source = req.headers.get("origin");
  if (
    source &&
    new URL(source).host !== req.headers.get("host") &&
    new URL(source).host !== new URL(req.url).host
  )
    throw new Problem(403, "사이트에서 다시 시도하세요.");
  return req.json();
}
export async function handle(req: Request) {
  try {
    const session = token(req),
      user = viewer(session);
    if (req.method === "GET") return reply({ ...state(), user: user ?? null });
    const body = await payload(req);
    if (body.action === "login") {
      const value = await login(
        body.name,
        body.password,
        req.headers.get("cf-connecting-ip") ?? "local",
      );
      return reply({ ok: true }, 200, {
        "Set-Cookie": `${COOKIE}=${value}; Path=/api/boss-loot; Max-Age=28800; HttpOnly; SameSite=Strict${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
      });
    }
    if (body.action === "logout") {
      logout(session);
      return reply({ ok: true }, 200, {
        "Set-Cookie": `${COOKIE}=; Path=/api/boss-loot; Max-Age=0; HttpOnly; SameSite=Strict`,
      });
    }
    if (!user) throw new Problem(401, "관리자 로그인이 필요합니다.");
    switch (body.action) {
      case "character":
        return reply({ character: await lookupCharacter(body.name) });
      case "save":
        return reply({ raid: saveRaid(body.raid) });
      case "delete":
        deleteRaid(body.id, body.version);
        break;
      case "settings":
        saveSettings(body.settings);
        break;
      default:
        throw new Problem(400, "지원하지 않는 작업입니다.");
    }
    return reply({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
// The host's collection-admin authentication runs before this handler.
export async function manage(req: Request) {
  try {
    if (req.method === "POST") {
      const body = await payload(req);
      await account(body.action, body.name, body.password);
    }
    return reply({ names: accounts() });
  } catch (e) {
    return fail(e);
  }
}
