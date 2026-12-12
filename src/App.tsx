"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  catalog,
  defaults,
  freshRaid,
  rateExpired,
  type CharacterInfo,
  type Raid,
  type Settings,
} from "./model";
import { Modal, Icon, Editor } from "./Editor";
import { Card, number } from "./Card";
import { Search, empty, matches } from "./Search";
import "./style.css";
type Snapshot = { raids: Raid[]; settings: Settings; user: string | null };
function SettingsPanel({
  settings: s,
  admin,
  save,
  busy,
}: {
  settings: Settings;
  admin: boolean;
  save: (s: Settings) => void;
  busy: boolean;
}) {
  const [v, set] = useState(s);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section className="loot-panel">
      <h2>정산 설정</h2>
      {admin ? (
        <form
          className="loot-form"
          onSubmit={(e) => {
            e.preventDefault();
            save(v);
          }}
        >
          <div className="loot-fields">
            <label>
              경매장 수수료
              <select
                value={v.fee}
                onChange={(e) => set({ ...v, fee: +e.target.value })}
              >
                <option value={3}>3%</option>
                <option value={5}>5%</option>
              </select>
            </label>
            <label>
              1억 메소당 메포
              <input
                required
                type="number"
                min={1}
                max={1000000}
                value={v.rate || ""}
                onChange={(e) => set({ ...v, rate: Number(e.target.value) })}
              />
            </label>
          </div>
          <label>
            다른 서버 관세
            <select
              value={v.sellerPays ? "seller" : "split"}
              onChange={(e) =>
                set({ ...v, sellerPays: e.target.value === "seller" })
              }
            >
              <option value="split">분배금에서 빼기</option>
              <option value="seller">판매자 부담</option>
            </select>
          </label>
          <button disabled={busy}>정산 설정 저장</button>
        </form>
      ) : (
        <dl className="loot-read">
          <div>
            <dt>경매장 수수료</dt>
            <dd>{s.fee}%</dd>
          </div>
          <div>
            <dt>1억 메소당 메포</dt>
            <dd>{s.rate ? number(s.rate) + " 메포" : "미입력"}</dd>
          </div>
          <div>
            <dt>다른 서버 관세</dt>
            <dd>{s.sellerPays ? "판매자 부담" : "분배금에서 빼기"}</dd>
          </div>
        </dl>
      )}
      {s.updated && (
        <p className="loot-progress">
          메포 비율 입력 ·{" "}
          {new Date(s.updated).toLocaleString("ko-KR", {
            timeZone: "Asia/Seoul",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })}
        </p>
      )}
      {(!s.updated || rateExpired(s.updated, now)) && (
        <p className="loot-note">
          오전 10시 갱신 기준 메포 비율을 확인해 주세요.
        </p>
      )}
    </section>
  );
}
function Guide() {
  const [boss, setBoss] = useState(Object.keys(catalog.bosses)[0]),
    [level, setLevel] = useState(Object.keys(catalog.bosses[boss])[0]);
  return (
    <details className="loot-panel loot-guide">
      <summary>보스별 보상 아이콘</summary>
      <div className="loot-fields">
        <label>
          보스
          <select
            value={boss}
            onChange={(e) => {
              setBoss(e.target.value);
              setLevel(Object.keys(catalog.bosses[e.target.value])[0]);
            }}
          >
            {Object.keys(catalog.bosses).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          난이도
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            {Object.keys(catalog.bosses[boss]).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="loot-picks">
        {catalog.bosses[boss][level].map((n) => (
          <span key={n}>
            <Icon name={n} />
            {n}
          </span>
        ))}
      </div>
      {catalog.bosses[boss][level]
        .filter((n) => catalog.boxes[n])
        .map((n) => (
          <details key={n}>
            <summary>{n} 구성품</summary>
            <div className="loot-picks">
              {catalog.boxes[n].map((x) => (
                <span key={x}>
                  <Icon name={x} />
                  {x}
                </span>
              ))}
            </div>
          </details>
        ))}
    </details>
  );
}
export default function BossLoot() {
  const [snap, setSnap] = useState<Snapshot>({
      raids: [],
      settings: defaults,
      user: null,
    }),
    [loaded, ready] = useState(false),
    [busy, work] = useState(false),
    [error, message] = useState("");
  const [modal, show] = useState<"login" | "edit" | "delete" | null>(null),
    [selected, select] = useState<Raid | null>(null),
    [name, setName] = useState("admin"),
    [pw, setPw] = useState(""),
    [filter, setFilter] = useState(empty);
  const requestId = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    const r = await fetch("/api/boss-loot", { cache: "no-store" });
    if (!r.ok) throw Error("공유 기록을 불러오지 못했습니다.");
    const data = await r.json();
    if (id !== requestId.current) return;
    setSnap(data);
    ready(true);
  }, []);
  useEffect(() => {
    refresh().catch((e) => message(e.message));
  }, [refresh]);
  useEffect(() => {
    if (modal || busy) return;
    const update = () => {
      if (
        document.visibilityState === "visible" &&
        !(document.activeElement instanceof HTMLInputElement)
      )
        refresh().catch(() => {});
    };
    const timer = setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [refresh, busy, modal]);
  async function act(body: object, close = false) {
    requestId.current++;
    work(true);
    message("");
    try {
      const r = await fetch("/api/boss-loot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const v = await r.json();
      if (!r.ok) {
        if (r.status === 409 || r.status === 401) {
          await refresh();
          if (r.status === 409) show(null);
        }
        throw Error(v.error);
      }
      if (close) {
        show(null);
        select(null);
        setPw("");
      }
      await refresh();
    } catch (e) {
      message((e as Error).message);
    } finally {
      work(false);
    }
  }
  /** 파티원 캐릭터 조회(관리자만). 실패하면 HTTP 상태를 붙여 던진다. */
  async function lookup(name: string): Promise<CharacterInfo> {
    const r = await fetch("/api/boss-loot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "character", name }),
    }).catch(() => null);
    const v = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok)
      throw Object.assign(
        Error(v.error || "캐릭터 정보를 가져오지 못했습니다."),
        { status: r?.status ?? 0 },
      );
    return v.character;
  }
  const visible = snap.raids.filter((r) => matches(r, filter));
  function close() {
    if (!busy) {
      show(null);
      message("");
      setPw("");
    }
  }
  return (
    <main className="boss-loot">
      <header className="loot-heading">
        <div>
          <h1>보스 분배</h1>
          <p>파티격 보상과 판매가를 기록하고 파티원별 분배금을 확인하세요.</p>
        </div>
        <div className="loot-inline">
          {snap.user ? (
            <>
              <button
                disabled={busy}
                onClick={() => act({ action: "logout" }, true)}
              >
                로그아웃 · {snap.user}
              </button>
              <button
                className="primary"
                onClick={() => {
                  message("");
                  select(freshRaid());
                  show("edit");
                }}
              >
                파티격 추가
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                message("");
                show("login");
              }}
            >
              관리자 로그인
            </button>
          )}
        </div>
      </header>
      {error && !modal && (
        <p role="alert">
          {error}{" "}
          <button
            onClick={() =>
              refresh()
                .then(() => message(""))
                .catch((e) => message(e.message))
            }
          >
            새로고침
          </button>
        </p>
      )}
      <div className="loot-columns">
        <SettingsPanel
          key={snap.settings.version + String(!!snap.user)}
          settings={snap.settings}
          admin={!!snap.user}
          busy={busy}
          save={(settings) => act({ action: "settings", settings })}
        />
        <Search f={filter} set={setFilter} />
      </div>
      <section>
        <header className="loot-list-title">
          <h2>파티격 목록</h2>
          <span>{visible.length}건</span>
          <span className="loot-muted">
            {[
              (filter.from || filter.to) &&
                [filter.from, filter.to].join(" ~ ").replaceAll("-", "."),
              ...filter.bosses,
              ...filter.members,
              filter.state,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </header>
        {visible.map((r) => (
          <Card
            key={r.id + "-" + r.version}
            raid={r}
            settings={snap.settings}
            admin={!!snap.user}
            busy={busy}
            save={(raid) => act({ action: "save", raid })}
            edit={() => {
              message("");
              select(r);
              show("edit");
            }}
            remove={() => {
              message("");
              select(r);
              show("delete");
            }}
          />
        ))}
        {!visible.length && (
          <div className="loot-panel loot-empty">
            {!loaded ? (
              "공유 기록을 불러오는 중…"
            ) : snap.raids.length || filter !== empty ? (
              <>
                <p>검색 조건에 맞는 파티격이 없어요.</p>
                <button onClick={() => setFilter(empty)}>조건 초기화</button>
              </>
            ) : (
              "아직 등록된 파티격이 없어요."
            )}
          </div>
        )}
      </section>
      <Guide />
      {modal === "login" && (
        <Modal title="관리자 로그인" close={close}>
          <form
            className="loot-form"
            onSubmit={(e) => {
              e.preventDefault();
              act({ action: "login", name, password: pw }, true);
            }}
          >
            <label>
              아이디
              <input
                autoComplete="username"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              비밀번호
              <input
                type="password"
                autoComplete="current-password"
                required
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              로그인
            </button>
            <a href="/admin">관리자 계정 관리</a>
          </form>
        </Modal>
      )}
      {modal === "edit" && selected && (
        <Editor
          initial={selected}
          busy={busy}
          error={error}
          close={close}
          lookup={lookup}
          submit={(raid) => {
            const changed =
              raid.seller !== selected.seller ||
              JSON.stringify(raid.members) !==
                JSON.stringify(selected.members) ||
              JSON.stringify(raid.drops) !== JSON.stringify(selected.drops);
            act(
              {
                action: "save",
                raid: changed
                  ? {
                      ...raid,
                      members: raid.members.map((m) => ({ ...m, paid: false })),
                    }
                  : raid,
              },
              true,
            );
          }}
        />
      )}
      {modal === "delete" && selected && (
        <Modal title="파티격 기록 삭제" close={close}>
          <p>
            {selected.date} · {selected.boss} {selected.level} · 파티원{" "}
            {selected.members.length}명
          </p>
          <p>{selected.drops.map((d) => d.result || d.name).join(", ")}</p>
          <p>
            이 기록과 판매가, 분배 체크가 모든 사람의 목록에서 사라지며 복구할
            수 없습니다.
          </p>
          {error && <p role="alert">{error}</p>}
          <footer>
            <button onClick={close}>취소</button>
            <button
              className="danger"
              disabled={busy}
              onClick={() =>
                act(
                  {
                    action: "delete",
                    id: selected.id,
                    version: selected.version,
                  },
                  true,
                )
              }
            >
              기록 삭제
            </button>
          </footer>
        </Modal>
      )}
    </main>
  );
}
