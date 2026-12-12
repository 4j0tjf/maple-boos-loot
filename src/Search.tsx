"use client";
import { useRef, useState } from "react";
import { catalog, koreaDate, status, type Raid } from "./model";
export const empty = {
  from: "",
  to: "",
  bosses: [] as string[],
  members: [] as string[],
  state: "",
};
export function matches(r: Raid, f: typeof empty) {
  return (
    (!f.from || r.date >= f.from) &&
    (!f.to || r.date <= f.to) &&
    (!f.bosses.length || f.bosses.includes(r.boss)) &&
    (!f.state || status(r) === f.state) &&
    f.members.every((s) =>
      r.members.some((m) => m.name.toLowerCase().includes(s.toLowerCase())),
    )
  );
}
export function Search({
  f,
  set,
}: {
  f: typeof empty;
  set: (f: typeof empty) => void;
}) {
  const [word, change] = useState("");
  const panel = useRef<HTMLElement>(null);
  function collapse() {
    panel.current?.querySelectorAll("details").forEach((d) => {
      d.open = false;
    });
  }
  function period(v: string) {
    const day = koreaDate();
    const last = new Date(day);
    last.setUTCMonth(last.getUTCMonth() + 1, 0);
    set({
      ...f,
      to: v === "이번 달" ? last.toISOString().slice(0, 10) : v ? day : "",
      from:
        v === "오늘"
          ? day
          : v === "최근 7일"
            ? koreaDate(Date.now() - 6 * 86400000)
            : v === "이번 달"
              ? day.slice(0, 8) + "01"
              : "",
    });
    collapse();
  }
  return (
    <section
      className="loot-panel"
      ref={panel}
      onKeyDown={(e) => {
        if (e.key === "Escape") collapse();
      }}
    >
      <header className="loot-search-title">
        <h2>기록 검색</h2>
        <button
          onClick={() => {
            change("");
            set(empty);
            collapse();
          }}
        >
          조건 초기화
        </button>
      </header>
      <div className="loot-form">
        <div className="loot-fields">
          <details name="loot-search">
            <summary>
              {f.from || f.to
                ? [f.from, f.to].join(" ~ ").replaceAll("-", ".")
                : "전체 기간"}
            </summary>
            <div className="loot-inline">
              {["오늘", "최근 7일", "이번 달", "전체 기간"].map((v) => (
                <button
                  key={v}
                  onClick={() => period(v === "전체 기간" ? "" : v)}
                >
                  {v}
                </button>
              ))}
            </div>
            <label>
              시작일
              <input
                type="date"
                value={f.from}
                onChange={(e) => set({ ...f, from: e.target.value })}
              />
            </label>
            <label>
              종료일
              <input
                type="date"
                value={f.to}
                onChange={(e) => set({ ...f, to: e.target.value })}
              />
            </label>
          </details>
          <details name="loot-search">
            <summary>
              {f.bosses.length
                ? f.bosses[0] +
                  (f.bosses.length > 1 ? " 외 " + (f.bosses.length - 1) : "")
                : "보스 전체"}
            </summary>
            {Object.keys(catalog.bosses).map((b) => (
              <label key={b}>
                <input
                  type="checkbox"
                  checked={f.bosses.includes(b)}
                  onChange={(e) =>
                    set({
                      ...f,
                      bosses: e.target.checked
                        ? [...f.bosses, b]
                        : f.bosses.filter((x) => x !== b),
                    })
                  }
                />
                {b}
              </label>
            ))}
            <button onClick={() => set({ ...f, bosses: [] })}>선택 해제</button>
          </details>
        </div>
        <div className="loot-fields">
          <label>
            파티원명
            <input
              value={word}
              placeholder="이름 입력 후 Enter"
              onChange={(e) => change(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === "Enter" && word.trim()) {
                  set({
                    ...f,
                    members: [...new Set([...f.members, word.trim()])],
                  });
                  change("");
                } else if (e.key === "Backspace" && !word)
                  set({ ...f, members: f.members.slice(0, -1) });
              }}
            />
          </label>
          <label>
            상태
            <select
              value={f.state}
              onChange={(e) => set({ ...f, state: e.target.value })}
            >
              {["", "판매 전", "분배 중", "완료"].map((v) => (
                <option key={v} value={v}>
                  {v || "전체"}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="loot-inline">
          {f.members.map((n) => (
            <button
              key={n}
              onClick={() =>
                set({ ...f, members: f.members.filter((v) => v !== n) })
              }
            >
              {n} ×
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
