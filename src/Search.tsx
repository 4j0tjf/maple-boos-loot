"use client";
import { useState } from "react";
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
  function period(v: string) {
    const day = koreaDate();
    set({
      ...f,
      to: v ? day : "",
      from:
        v === "오늘"
          ? day
          : v === "최근 7일"
            ? koreaDate(Date.now() - 6 * 86400000)
            : v === "이번 달"
              ? day.slice(0, 8) + "01"
              : "",
    });
  }
  return (
    <section className="loot-panel">
      <h2>기록 검색</h2>
      <div className="loot-form">
        <div className="loot-fields">
          <details>
            <summary>기간 · {f.from || f.to ? "직접 설정" : "전체"}</summary>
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
          <details>
            <summary>보스 · {f.bosses.length || "전체"}</summary>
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
                if (e.nativeEvent.isComposing) return;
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
