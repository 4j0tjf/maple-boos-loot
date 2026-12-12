"use client";
import {
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
} from "react";
import { calculate, kor, status, type Raid, type Settings } from "./model";
import { Icon } from "./Editor";
import { Avatar, Describe, MemberCard, ROLE, role } from "./People";
export const number = (n: number) => n.toLocaleString("ko-KR");
/**
 * 입력하는 동안 세 자리마다 쉼표를 붙이는 메소 입력칸. 숫자 외 문자는 버리고,
 * 쉼표가 늘거나 줄어도 커서는 입력하던 숫자 바로 뒤에 둔다.
 */
function MesoInput({
  value,
  change,
  ...rest
}: {
  value: number | null;
  change: (digits: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const input = useRef<HTMLInputElement>(null),
    caret = useRef<number | null>(null);
  const text = value === null ? "" : number(value);
  useLayoutEffect(() => {
    const el = input.current,
      want = caret.current;
    caret.current = null;
    if (!el || want === null || document.activeElement !== el) return;
    let at = 0;
    for (let seen = 0; at < text.length && seen < want; at++)
      if (/\d/.test(text[at])) seen++;
    el.setSelectionRange(at, at);
  });
  return (
    <input
      {...rest}
      ref={input}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={text}
      onChange={(e) => {
        const raw = e.target.value,
          digits = raw.replace(/\D/g, ""),
          lead = digits.length - digits.replace(/^0+/, "").length,
          before = raw
            .slice(0, e.target.selectionStart ?? raw.length)
            .replace(/\D/g, "").length;
        caret.current = Math.max(0, before - lead);
        change(digits);
      }}
    />
  );
}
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
  const state = status(r);
  const recipients = r.members.filter((m) => m.name !== r.seller);
  const other = recipients.filter((m) => m.other);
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
  function sellerNote() {
    const points = settings.rate
      ? number(amounts.points * other.length) + " 메포"
      : "메포(비율 미입력)";
    const head = "판매자 " + r.seller + ": 자기 몫 " + number(amounts.share) + " 메소";
    if (!other.length) return head + "를 갖습니다.";
    return settings.sellerPays
      ? head + "를 갖고, 다른 서버 관세 " + points + "는 따로 부담합니다."
      : head +
          "에 더해, 다른 서버 관세 " +
          points +
          "를 내는 대신 " +
          number((amounts.share - amounts.listing) * other.length) +
          " 메소를 남겨 갖습니다.";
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
              (state === "완료" ? "done" : sold ? "active" : "wait")
            }
          >
            {state}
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
          <p className="loot-progress">
            파티원 {r.members.length}명 · 분배 체크{" "}
            {recipients.filter((m) => m.paid).length}/{recipients.length}
          </p>
          <div className="loot-people">
            {r.members.map((m) => (
              <MemberCard key={m.name} m={m} seller={r.seller} />
            ))}
          </div>
          <div
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) commit();
            }}
          >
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
                    <MesoInput
                      disabled={busy}
                      placeholder="판매 전"
                      value={d.price}
                      change={(digits) => price(i, digits)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                    />
                    <small className="loot-kor" aria-live="polite">
                      {d.price ? "= " + kor(d.price) + " 메소" : ""}
                    </small>
                  </label>
                ) : (
                  <span>
                    {d.price === null ? "판매 전" : number(d.price) + " 메소"}
                  </span>
                )}
              </div>
            ))}
          </div>
          {error && <p role="alert">{error}</p>}
          {sold > 0 ? (
            <section className="loot-payouts" aria-label="지급">
              <p className="loot-breakdown">
                판매가 입력 {sold}/{r.drops.length} · 판매가{" "}
                {number(amounts.total)} → 수수료 {settings.fee}% −
                {number(amounts.fee)} → 실수령 {number(amounts.net)} ÷{" "}
                {r.members.length}명 = 1인 분배금{" "}
                <b>{number(amounts.share)} 메소</b>
              </p>
              <ul>
                {recipients.map((m) => (
                  <li key={m.name} className="loot-payout">
                    <div className="loot-payout-who">
                      <Avatar name={m.name} image={m.image} />
                      <span>
                        <span className="loot-payout-name">
                          <strong>{m.name}</strong>
                          <span
                            className={"loot-badge is-" + role(m, r.seller)}
                          >
                            {ROLE[role(m, r.seller)]}
                          </span>
                        </span>
                        <small>
                          {(m.level !== undefined || m.world) && (
                            <>
                              <Describe m={m} seller={r.seller} />
                              {" · "}
                            </>
                          )}
                          {m.other
                            ? "옥션에 올리면 판매자가 구매"
                            : "메소 직접 전달"}
                        </small>
                      </span>
                    </div>
                    <div className="loot-payout-amount">
                      <small>{m.other ? "옥션 등록가" : "줄 금액"}</small>
                      <strong className={m.other ? "is-other" : "is-same"}>
                        {number(m.other ? amounts.listing : amounts.share)}{" "}
                        <span>메소</span>
                      </strong>
                      {m.other && (
                        <small>
                          판매자가 낼 관세{" "}
                          <b>
                            {settings.rate
                              ? number(amounts.points) + " 메포"
                              : "메포 비율 미입력"}
                          </b>{" "}
                          · {number(amounts.duty)} 메소 가치
                        </small>
                      )}
                    </div>
                    {admin ? (
                      <label className="loot-paid">
                        <input
                          type="checkbox"
                          checked={m.paid}
                          disabled={busy || !!error}
                          onChange={(e) =>
                            save({
                              ...r,
                              members: r.members.map((p) =>
                                p.name === m.name
                                  ? { ...p, paid: e.target.checked }
                                  : p,
                              ),
                            })
                          }
                        />
                        지급 완료
                      </label>
                    ) : (
                      <span className={"loot-paid" + (m.paid ? " is-done" : "")}>
                        {m.paid ? "지급 완료" : "지급 전"}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="loot-muted loot-seller-note">
                {sellerNote()}
              </p>
            </section>
          ) : (
            <p className="loot-muted">
              판매가를 입력하면 파티원마다 줄 금액과 옥션 등록가가 계산됩니다.
            </p>
          )}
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
