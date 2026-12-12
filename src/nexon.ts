import { IMAGE, type CharacterInfo } from "./model";
import { Problem } from "./store";
/**
 * 파티원 캐릭터 조회. 넥슨 Open API(메이플스토리)를 서버에서만 부른다.
 * - ocid: GET /id?character_name=
 * - 기본: GET /character/basic?ocid= → character_name, character_level, world_name, character_image
 * 키는 호스트 환경 변수 BOSS_LOOT_NEXON_API_KEY(없으면 NEXON_API_KEY)에서 읽고 브라우저로 보내지 않는다.
 */
const base = () =>
  (
    process.env.NEXON_API_URL || "https://open.api.nexon.com/maplestory/v1"
  ).replace(/\/$/, "");
const key = () =>
  (
    process.env.BOSS_LOOT_NEXON_API_KEY ||
    process.env.NEXON_API_KEY ||
    ""
  ).trim();
const cache = new Map<string, { at: number; value: CharacterInfo | null }>();
const KEEP = 10 * 60000;
class NexonFailure extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code || String(status));
  }
}
async function get<T>(path: string): Promise<T> {
  const response = await fetch(base() + path, {
    headers: { "x-nxopen-api-key": key() },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const data = (await response.json().catch(() => null)) as
    | (T & { error?: { name?: string } })
    | null;
  if (!response.ok || !data)
    throw new NexonFailure(data?.error?.name ?? "", response.status);
  return data;
}
function message(e: NexonFailure) {
  switch (e.code) {
    case "OPENAPI00002":
    case "OPENAPI00005":
      return "넥슨 API 키가 올바르지 않습니다.";
    case "OPENAPI00007":
      return "넥슨 API 호출 한도를 넘었습니다.";
    case "OPENAPI00009":
      return "넥슨 API 데이터가 아직 준비되지 않았습니다.";
    case "OPENAPI00010":
    case "OPENAPI00011":
      return "게임 점검 중이라 캐릭터 정보를 가져올 수 없습니다.";
    default:
      return "넥슨 API에서 캐릭터 정보를 가져오지 못했습니다.";
  }
}
export async function lookupCharacter(input: unknown): Promise<CharacterInfo> {
  const name = typeof input === "string" ? input.trim() : "";
  if (!name || name.length > 24)
    throw new Problem(400, "캐릭터명을 확인하세요.");
  if (!key())
    throw new Problem(
      503,
      "넥슨 API 키가 설정되지 않아 캐릭터 정보를 불러올 수 없습니다.",
    );
  const id = name.toLowerCase(),
    now = Date.now();
  for (const [k, v] of cache) if (now - v.at >= KEEP) cache.delete(k);
  let value = cache.get(id)?.value;
  if (value === undefined) {
    try {
      const { ocid } = await get<{ ocid?: string }>(
        "/id?character_name=" + encodeURIComponent(name),
      );
      if (!ocid) throw new NexonFailure("", 502);
      const d = await get<Record<string, unknown>>(
        "/character/basic?ocid=" + encodeURIComponent(ocid),
      );
      const text = (v: unknown) =>
        typeof v === "string" && v.trim() ? v.trim() : null;
      const image = text(d.character_image);
      value = {
        name: text(d.character_name) ?? name,
        level:
          Number.isInteger(d.character_level) &&
          (d.character_level as number) > 0
            ? (d.character_level as number)
            : null,
        world: text(d.world_name),
        image: image && IMAGE.test(image) ? image : null,
      };
    } catch (e) {
      if (e instanceof NexonFailure) {
        // 없는 캐릭터명은 /id가 400 + OPENAPI00004로 답한다.
        if (e.code === "OPENAPI00004") value = null;
        else throw new Problem(502, message(e));
      } else throw new Problem(502, "넥슨 API에 연결하지 못했습니다.");
    }
    cache.set(id, { at: now, value });
  }
  if (!value) throw new Problem(404, `‘${name}’ 캐릭터를 찾을 수 없습니다.`);
  return value;
}
