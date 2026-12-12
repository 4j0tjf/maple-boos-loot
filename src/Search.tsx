"use client";
import { useEffect, useRef, useState } from "react";
import { catalog, cleanDate, koreaDate, status, type Raid } from "./model";
export const empty = {
  period: "전체 기간",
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
  function period(value: string) {
    if (value === "직접 입력") {
      set({ ...f, period: value });
      return;
    }
    const day = koreaDate();
    const monthEnd = new Date(day);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
    const quarterStart = new Date(day);
    // Clamp to the last day when the target month is shorter.
    quarterStart.setUTCDate(1);
    quarterStart.setUTCMonth(quarterStart.getUTCMonth() - 2, 0);
    quarterStart.setUTCDate(
      Math.min(quarterStart.getUTCDate(), Number(day.slice(-2))),
    );
    const ranges: Record<string, [string, string]> = {
      "전체 기간": ["", ""],
      오늘: [day, day],
      "최근 7일": [koreaDate(Date.parse(day) - 6 * 86400000), day],
      "이번 달": [day.slice(0, 8) + "01", monthEnd.toISOString().slice(0, 10)],
      "최근 3개월": [quarterStart.toISOString().slice(0, 10), day],
    };
    const [from, to] = ranges[value];
    set({ ...f, period: value, from, to });
  }
  return (
    <section className="loot-panel loot-search">
      <header className="loot-search-title">
        <h2>기록 검색</h2>
        <button
          onClick={() => {
            change("");
            set(empty);
          }}
        >
          조건 초기화
        </button>
      </header>
      <div className="loot-form">
        <div className="loot-fields">
          <label>
            기간
            <select value={f.period} onChange={(e) => period(e.target.value)}>
              {[
                "전체 기간",
                "오늘",
                "최근 7일",
                "이번 달",
                "최근 3개월",
                "직접 입력",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <BossFilter
            selected={f.bosses}
            change={(bosses) => set({ ...f, bosses })}
          />
        </div>
        <div className="loot-fields loot-dates">
          {(["from", "to"] as const).map((key) => (
            <DateField
              key={key}
              label={key === "from" ? "시작일" : "종료일"}
              value={f[key]}
              min={key === "to" ? f.from : ""}
              max={key === "from" ? f.to : ""}
              change={(value) =>
                set({ ...f, period: "직접 입력", [key]: value })
              }
            />
          ))}
        </div>
        {f.from && f.to && f.from > f.to && (
          <p role="alert">종료일을 시작일 이후로 지정하세요.</p>
        )}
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

function DateField({
  label,
  value,
  change,
  min,
  max,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  min: string;
  max: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const calendar = useRef<HTMLInputElement>(null);
  const text = draft ?? value.replaceAll("-", "/");
  const normalized = text.trim().replaceAll("/", "-");
  const invalid = !!normalized && !cleanDate(normalized);
  function commit() {
    if (!invalid && normalized !== value) change(normalized);
    setDraft(null);
  }
  return (
    <div className="loot-date-field">
      <label>
        {label}
        <input
          type="text"
          placeholder="YYYY/MM/DD"
          value={text}
          aria-invalid={invalid}
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            const date = next.trim().replaceAll("/", "-");
            if (date === "" || cleanDate(date)) change(date);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </label>
      <span className="loot-calendar">
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <rect x="3.5" y="5" width="17" height="16" rx="3" />
          <path d="M7 3v5m10-5v5M4 11h16" />
        </svg>
        <input
          ref={calendar}
          type="date"
          aria-label={label + " 달력"}
          value={value}
          min={min || undefined}
          max={max || undefined}
          onClick={() => calendar.current?.showPicker?.()}
          onChange={(e) => {
            setDraft(null);
            change(e.target.value);
          }}
        />
      </span>
      {invalid && <small>YYYY/MM/DD 형식으로 입력하세요.</small>}
    </div>
  );
}

const portraitKeys: Record<string, string> = {
  "선택받은 세렌": "chosen_seren",
  "감시자 칼로스": "guardian_kalos",
  "최초의 대적자": "first_adversary",
  카링: "kaling",
  "찬란한 흉성": "radiant_malefic_star",
  벨로나: "bellona",
  림보: "limbo",
  발드릭스: "bardrix",
  유피테르: "jupiter",
  스우: "lotus",
  "검은 마법사": "black_mage",
};

function Portrait({ name }: { name: string }) {
  const [failed, setFailed] = useState(false);
  const key = portraitKeys[name];
  return (
    <span aria-hidden className="loot-portrait">
      {key && !failed ? (
        <img
          src={"/scheduler/api/boss-icons?key=" + key}
          alt=""
          onError={() => setFailed(true)}
        />
      ) : (
        name.split(" ").at(-1)?.slice(0, 2)
      )}
    </span>
  );
}

function BossFilter({
  selected,
  change,
}: {
  selected: string[];
  change: (bosses: string[]) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="loot-boss-filter"
      ref={root}
      onBlur={(e) => {
        // 탭으로 밖에 나갈 때만 닫는다. 보스 이름(label)을 누르면 포커스 대상이 없어 relatedTarget이 비고,
        // 바깥을 누른 경우는 pointerdown 처리에서 닫는다.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false);
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <label htmlFor="loot-boss-trigger">보스</label>
      <button
        ref={trigger}
        id="loot-boss-trigger"
        type="button"
        aria-expanded={open}
        aria-controls={open ? "loot-boss-choices" : undefined}
        className="loot-boss-trigger"
        onClick={() => setOpen(!open)}
      >
        {selected.length > 0 && (
          <Portrait key={selected[0]} name={selected[0]} />
        )}
        <span>
          {selected[0] || "전체"}
          {selected.length > 1 && " 외 " + (selected.length - 1)}
        </span>
      </button>
      {open && (
        <div
          id="loot-boss-choices"
          role="group"
          aria-label="보스 선택"
          className="loot-boss-choices"
        >
          <div className="loot-boss-list">
            {Object.keys(catalog.bosses).map((name) => (
              <label key={name} className="loot-boss-option">
                <Portrait name={name} />
                <span className="loot-boss-name">{name}</span>
                <input
                  type="checkbox"
                  checked={selected.includes(name)}
                  onChange={(e) =>
                    change(
                      e.target.checked
                        ? [...selected, name]
                        : selected.filter((b) => b !== name),
                    )
                  }
                />
              </label>
            ))}
          </div>
          <div className="loot-boss-actions">
            <button type="button" onClick={() => change([])}>
              선택 해제
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
            >
              적용
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
