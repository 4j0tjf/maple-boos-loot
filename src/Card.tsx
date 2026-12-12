"use client";
import { useState } from "react";
import { calculate, status, type Raid, type Settings } from "./model";
import { Icon } from "./Editor";
export const number = (n: number) => n.toLocaleString("ko-KR");
export function Card({
  raid,
  settings,
  admin,
  busy,
  save,
  edit,
  remove,
}: {
  raid: Raid;
  settings: Settings;
  admin: boolean;
  busy: boolean;
  save: (r: Raid) => void;
  edit: () => void;
  remove: () => void;
}) {
  const [r, set] = useState(raid),
    [expanded, open] = useState(status(raid) !== "완료"),
    [error, err] = useState("");
  const amounts = calculate(r, settings),
    sold = r.drops.filter((d) => d.price !== null).length;
  function price(i: number, value: string) {
    if (
      value !== "" &&
      (!/^\d+$/.test(value) ||
        Number(value) > 9999999999999 ||
        Number(value) < 1)
    ) {
      err("판매가는 1~9,999,999,999,999 메소 사이로 입력하세요.");
      return;
    }
    err("");
    set({
      ...r,
      drops: r.drops.map((d, index) =>
        i === index ? { ...d, price: value === "" ? null : Number(value) } : d,
      ),
    });
  }
  function commit() {
    if (!error && JSON.stringify(r.drops) !== JSON.stringify(raid.drops))
      save({ ...r, members: r.members.map((m) => ({ ...m, paid: false })) });
  }
  return (
    <article className="loot-panel loot-card">
      <header>
        <div>
          <span className="loot-muted">{r.date.replaceAll("-", ".")}</span>
          <h3>
            {r.boss} <small>{r.level}</small>
          </h3>
        </div>
        <div className="loot-inline">
          <span
            className={
              "loot-state state-" +
              (status(r) === "완료" ? "done" : sold ? "active" : "wait")
            }
          >
            {status(r)}
          </span>
          <button
            aria-label={expanded ? "기록 접기" : "기록 펼치기"}
            aria-expanded={expanded}
            onClick={() => open(!expanded)}
          >
            {expanded ? "접기" : "펼치기"}
          </button>
        </div>
      </header>
      {!expanded && (
        <p>
          {r.members.map((m) => m.name).join(" · ")}　{number(amounts.share)}{" "}
          메소 / 인
        </p>
      )}
      {expanded && (
        <>
          <div className="loot-inline loot-members">
            {r.members.map((m) => (
              <label key={m.name}>
                <input
                  type="checkbox"
                  checked={m.name === r.seller || m.paid}
                  disabled={
                    !admin ||
                    busy ||
                    m.name === r.seller ||
                    sold !== r.drops.length
                  }
                  onChange={(e) =>
                    save({
                      ...r,
                      members: r.members.map((p) =>
                        p === m ? { ...p, paid: e.target.checked } : p,
                      ),
                    })
                  }
                />
                {m.name}{" "}
                <small>
                  {m.name === r.seller
                    ? "판매자"
                    : m.other
                      ? "다른 서버"
                      : "같은 서버"}
                </small>
              </label>
            ))}
          </div>
          {r.drops.map((d, i) => (
            <div className="loot-sale" key={d.name}>
              <Icon name={d.result || d.name} />
              <div>
                <strong>{d.result || d.name}</strong>
                {d.result && <small>{d.name}</small>}
              </div>
              {admin ? (
                <label>
                  판매가 (메소)
                  <input
                    type="text"
                    inputMode="numeric"
                    disabled={busy}
                    placeholder="판매 전"
                    value={d.price ?? ""}
                    onChange={(e) =>
                      price(i, e.target.value.replaceAll(",", ""))
                    }
                    onBlur={commit}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                  />
                </label>
              ) : (
                <span>
                  {d.price === null ? "판매 전" : number(d.price) + " 메소"}
                </span>
              )}
            </div>
          ))}
          {error && <p role="alert">{error}</p>}
          <dl className="loot-totals">
            <div>
              <dt>
                실수령 · 판매가 입력 {sold}/{r.drops.length}
              </dt>
              <dd>{number(amounts.net)} 메소</dd>
            </div>
            <div>
              <dt>같은 서버 · 1인 분배금</dt>
              <dd>{number(amounts.share)} 메소</dd>
            </div>
            {r.members.some((m) => m.other) && (
              <div>
                <dt>다른 서버 · 옥션 등록가 / 관세</dt>
                <dd>
                  {number(amounts.listing)} 메소 / {number(amounts.points)} 메포
                </dd>
              </div>
            )}
          </dl>
          {admin && (
            <footer>
              <button disabled={busy} onClick={edit}>
                수정
              </button>
              <button className="danger" disabled={busy} onClick={remove}>
                삭제
              </button>
            </footer>
          )}
        </>
      )}
    </article>
  );
}
