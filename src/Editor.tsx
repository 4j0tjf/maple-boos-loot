"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  catalog,
  validRaid,
  withServers,
  type CharacterInfo,
  type Raid,
} from "./model";
import { MemberCard, ROLE } from "./People";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
      className="loot-dialog"
    >
      <header>
        <h2>{title}</h2>
        <button aria-label="닫기" onClick={close} type="button">
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Icon({ name }: { name: string }) {
  return (
    <img
      className="loot-icon"
      alt=""
      src={"/boss-loot-icons/" + catalog.icons[name] + ".png"}
      width={38}
      height={38}
    />
  );
}
export function Editor({
  initial,
  submit,
  close,
  busy,
  error,
  lookup,
}: {
  initial: Raid;
  submit: (r: Raid) => void;
  close: () => void;
  busy: boolean;
  error: string;
  /** 넥슨 API 캐릭터 조회. 실패하면 status(404: 없는 캐릭터)가 붙은 Error를 던진다. */
  lookup: (name: string) => Promise<CharacterInfo>;
}) {
  const [r, set] = useState<Raid>(() => withServers(structuredClone(initial))),
    [draft, setDraft] = useState(""),
    [pending, setPending] = useState<string[]>([]),
    [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  /** 파티원·판매자가 바뀔 때마다 월드로 같은 서버·다른 서버를 다시 정한다. */
  const update = (change: (r: Raid) => Raid) =>
    set((current) => withServers(change(current)));
  const has = (list: Raid["members"], name: string) =>
    list.some((m) => m.name.toLowerCase() === name.toLowerCase());
  async function addMember() {
    const name = draft.trim();
    if (!name || r.members.length >= 6 || has(r.members, name)) return;
    setDraft("");
    setNote(null);
    update((c) => ({
      ...c,
      seller: c.seller || name,
      members: [...c.members, { name, paid: false, other: false }],
    }));
    setPending((p) => [...p, name]);
    try {
      const info = await lookup(name);
      update((c) => {
        if (!c.members.some((m) => m.name === name)) return c;
        // 넥슨에 저장된 표기로 맞춘다(영문 대소문자 등).
        const canonical =
          info.name &&
          !c.members.some(
            (m) =>
              m.name !== name &&
              m.name.toLowerCase() === info.name.toLowerCase(),
          )
            ? info.name
            : name;
        return {
          ...c,
          seller: c.seller === name ? canonical : c.seller,
          members: c.members.map((m) =>
            m.name === name
              ? {
                  name: canonical,
                  paid: m.paid,
                  other: m.other,
                  ...(info.level ? { level: info.level } : {}),
                  ...(info.world ? { world: info.world } : {}),
                  ...(info.image ? { image: info.image } : {}),
                }
              : m,
          ),
        };
      });
    } catch (e) {
      const status = (e as Error & { status?: number }).status;
      if (status === 404) {
        update((c) =>
          c.members.some((m) => m.name === name) ? dropMember(c, name) : c,
        );
        // 이름을 고쳐 다시 넣을 수 있게 입력칸에 돌려놓는다(새로 입력 중이면 두고).
        setDraft((d) => d || name);
        setNote({ text: (e as Error).message, error: true });
      } else
        setNote({
          text:
            (e as Error).message +
            " 이름만 추가했습니다. 배지를 눌러 같은 서버·다른 서버를 직접 고르세요.",
          error: false,
        });
    } finally {
      setPending((p) => p.filter((x) => x !== name));
    }
  }
  function dropMember(c: Raid, name: string): Raid {
    const members = c.members.filter((m) => m.name !== name);
    return {
      ...c,
      seller: c.seller === name ? (members[0]?.name ?? "") : c.seller,
      members,
    };
  }
  const sellerWorld = r.members.find((m) => m.name === r.seller)?.world;
  const counts = { same: 0, other: 0 };
  for (const m of r.members)
    if (m.name !== r.seller) counts[m.other ? "other" : "same"]++;
  const options = catalog.bosses[r.boss][r.level];
  function changeBoss(boss: string, level: string) {
    update((c) => ({
      ...c,
      boss,
      level,
      drops:
        boss === c.boss
          ? c.drops.filter((d) => catalog.bosses[boss][level].includes(d.name))
          : [],
    }));
  }
  return (
    <Modal title={r.version ? "파티격 수정" : "파티격 추가"} close={close}>
      <div className="loot-form">
        <label>
          진행 날짜
          <input
            type="date"
            value={r.date}
            onChange={(e) => {
              const date = e.target.value;
              update((c) => ({ ...c, date }));
            }}
          />
        </label>
        <fieldset>
          <legend>파티원 · {r.members.length}/6</legend>
          <div className="loot-inline">
            <input
              aria-label="캐릭터명"
              maxLength={24}
              placeholder="캐릭터명 입력 후 Enter"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.nativeEvent.isComposing &&
                  e.keyCode !== 229
                ) {
                  e.preventDefault();
                  addMember();
                }
              }}
            />
            <button
              onClick={addMember}
              disabled={!draft.trim() || r.members.length === 6}
            >
              추가
            </button>
          </div>
          <p className="loot-hint">
            Enter를 누르면 넥슨 API로 캐릭터를 찾아 추가합니다. 카드를 누르면
            판매자가 바뀌고, 같은 서버·다른 서버는 판매자와 월드를 비교해
            정합니다.
          </p>
          {note && (
            <p
              role={note.error ? "alert" : "status"}
              className={note.error ? "" : "loot-note"}
            >
              {note.text}
            </p>
          )}
          {r.members.length > 0 && (
            <>
              <p className="loot-progress">
                판매자 {r.seller || "없음"} · 같은 서버 {counts.same}명 · 다른
                서버 {counts.other}명
              </p>
              <div className="loot-people">
                {r.members.map((m) => {
                  const manual =
                    m.name !== r.seller && !(sellerWorld && m.world);
                  return (
                    <MemberCard
                      key={m.name}
                      m={m}
                      seller={r.seller}
                      loading={pending.includes(m.name)}
                      pick={() => update((c) => ({ ...c, seller: m.name }))}
                      badge={
                        manual && !pending.includes(m.name) ? (
                          <button
                            type="button"
                            className="loot-badge"
                            aria-label={
                              m.name +
                              " 서버: " +
                              ROLE[m.other ? "other" : "same"] +
                              " (눌러서 바꾸기)"
                            }
                            onClick={() =>
                              update((c) => ({
                                ...c,
                                members: c.members.map((p) =>
                                  p.name === m.name
                                    ? { ...p, other: !p.other }
                                    : p,
                                ),
                              }))
                            }
                          >
                            {ROLE[m.other ? "other" : "same"]} ⇄
                          </button>
                        ) : undefined
                      }
                    >
                      <button
                        type="button"
                        className="loot-person-remove"
                        aria-label={m.name + " 빼기"}
                        onClick={() => update((c) => dropMember(c, m.name))}
                      >
                        ×
                      </button>
                    </MemberCard>
                  );
                })}
              </div>
            </>
          )}
        </fieldset>
        <div className="loot-fields">
          <label>
            보스
            <select
              value={r.boss}
              onChange={(e) =>
                changeBoss(
                  e.target.value,
                  Object.keys(catalog.bosses[e.target.value])[0],
                )
              }
            >
              {Object.keys(catalog.bosses).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            난이도
            <select
              value={r.level}
              onChange={(e) => changeBoss(r.boss, e.target.value)}
            >
              {Object.keys(catalog.bosses[r.boss]).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>획득한 보상</legend>
          <div className="loot-picks">
            {options.map((name) => {
              const selected = r.drops.some((d) => d.name === name);
              return (
                <button
                  type="button"
                  key={name}
                  aria-pressed={selected}
                  onClick={() =>
                    update((c) => ({
                      ...c,
                      drops: c.drops.some((d) => d.name === name)
                        ? c.drops.filter((d) => d.name !== name)
                        : [...c.drops, { name, result: "", price: null }],
                    }))
                  }
                >
                  <Icon name={name} />
                  {name}
                </button>
              );
            })}
          </div>
        </fieldset>
        {r.drops
          .filter((d) => catalog.boxes[d.name])
          .map((d) => (
            <fieldset key={d.name}>
              <legend>{d.name} 개봉 결과</legend>
              <div className="loot-picks">
                {["", ...catalog.boxes[d.name]].map((n) => (
                  <button
                    key={n}
                    aria-pressed={n === d.result}
                    onClick={() =>
                      update((c) => ({
                        ...c,
                        drops: c.drops.map((drop) =>
                          drop.name === d.name
                            ? {
                                ...drop,
                                result: n,
                                price: n === drop.result ? drop.price : null,
                              }
                            : drop,
                        ),
                      }))
                    }
                  >
                    {n && <Icon name={n} />} {n || "미개봉"}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button onClick={close}>취소</button>
          <button
            className="primary"
            disabled={!validRaid(r) || busy || pending.length > 0}
            onClick={() => submit(r)}
          >
            {r.version ? "저장" : "파티격 추가"}
          </button>
        </footer>
      </div>
    </Modal>
  );
}
