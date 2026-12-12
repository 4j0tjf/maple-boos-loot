"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { catalog, validRaid, type Raid } from "./model";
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
}: {
  initial: Raid;
  submit: (r: Raid) => void;
  close: () => void;
  busy: boolean;
  error: string;
}) {
  const [r, set] = useState<Raid>(structuredClone(initial)),
    [draft, setDraft] = useState("");
  function addMember() {
    const name = draft.trim();
    if (
      !name ||
      r.members.length >= 6 ||
      r.members.some((m) => m.name.toLowerCase() === name.toLowerCase())
    )
      return;
    set({
      ...r,
      seller: r.seller || name,
      members: [...r.members, { name, paid: false, other: false }],
    });
    setDraft("");
  }
  function remove(name: string) {
    const members = r.members.filter((m) => m.name !== name),
      seller = r.seller === name ? (members[0]?.name ?? "") : r.seller;
    set({
      ...r,
      seller,
      members: members.map((m) =>
        m.name === seller ? { ...m, other: false } : m,
      ),
    });
  }
  const options = catalog.bosses[r.boss][r.level];
  function changeBoss(boss: string, level: string) {
    set({
      ...r,
      boss,
      level,
      drops:
        boss === r.boss
          ? r.drops.filter((d) => catalog.bosses[boss][level].includes(d.name))
          : [],
    });
  }
  return (
    <Modal title={r.version ? "파티격 수정" : "파티격 추가"} close={close}>
      <div className="loot-form">
        <label>
          진행 날짜
          <input
            type="date"
            value={r.date}
            onChange={(e) => set({ ...r, date: e.target.value })}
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
          {r.members.map((m) => (
            <div className="loot-member" key={m.name}>
              <strong>{m.name}</strong>
              <label>
                <input
                  type="radio"
                  checked={r.seller === m.name}
                  onChange={() =>
                    set({
                      ...r,
                      seller: m.name,
                      members: r.members.map((p) =>
                        p.name === m.name ? { ...p, other: false } : p,
                      ),
                    })
                  }
                />
                판매자
              </label>
              {m.name !== r.seller && (
                <label>
                  <input
                    type="checkbox"
                    checked={m.other}
                    onChange={(e) =>
                      set({
                        ...r,
                        members: r.members.map((p) =>
                          p === m ? { ...p, other: e.target.checked } : p,
                        ),
                      })
                    }
                  />
                  다른 서버
                </label>
              )}
              <button
                aria-label={m.name + " 삭제"}
                onClick={() => remove(m.name)}
              >
                ×
              </button>
            </div>
          ))}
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
                    set({
                      ...r,
                      drops: selected
                        ? r.drops.filter((d) => d.name !== name)
                        : [...r.drops, { name, result: "", price: null }],
                    })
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
                      set({
                        ...r,
                        drops: r.drops.map((drop) =>
                          drop === d
                            ? {
                                ...drop,
                                result: n,
                                price: n === d.result ? d.price : null,
                              }
                            : drop,
                        ),
                      })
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
            disabled={!validRaid(r) || busy}
            onClick={() => submit(r)}
          >
            {r.version ? "저장" : "파티격 추가"}
          </button>
        </footer>
      </div>
    </Modal>
  );
}
