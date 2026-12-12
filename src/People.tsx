"use client";
import type { ReactNode } from "react";
import type { Member } from "./model";
export const ROLE = {
  seller: "판매자",
  same: "같은 서버",
  other: "다른 서버",
} as const;
export const role = (m: Member, seller: string) =>
  m.name === seller ? "seller" : m.other ? "other" : "same";
/** 스케줄러 캐릭터 이미지와 같은 방식: 96×96 그림 가운데를 원 가운데에 맞춘다. 이미지가 없으면 첫 글자. */
export function Avatar({ name, image }: { name: string; image?: string }) {
  return (
    <span aria-hidden className="loot-avatar">
      {image ? (
        <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        name.slice(0, 1)
      )}
    </span>
  );
}
/** "Lv.287 · 스카니아" (다른 서버면 월드를 강조) */
export function Describe({ m, seller }: { m: Member; seller: string }) {
  if (m.level === undefined && !m.world) return <>캐릭터 정보 없음</>;
  return (
    <>
      {m.level !== undefined && "Lv." + m.level}
      {m.level !== undefined && m.world && " · "}
      {m.world && (
        <span className={role(m, seller) === "other" ? "is-other" : ""}>
          {m.world}
        </span>
      )}
    </>
  );
}
/** 스케줄러 캐릭터 카드와 같은 크기의 파티원 카드. pick이 있으면 눌러서 판매자로 지정한다. */
export function MemberCard({
  m,
  seller,
  loading,
  pick,
  badge,
  children,
}: {
  m: Member;
  seller: string;
  loading?: boolean;
  pick?: () => void;
  badge?: ReactNode;
  children?: ReactNode;
}) {
  const kind = role(m, seller);
  const body = (
    <>
      <Avatar name={m.name} image={m.image} />
      <span className="loot-person-text">
        <strong>{m.name}</strong>
        <small>
          {loading ? (
            "캐릭터 정보 불러오는 중…"
          ) : (
            <Describe m={m} seller={seller} />
          )}
        </small>
      </span>
    </>
  );
  return (
    <div className={"loot-person is-" + kind + (loading ? " is-loading" : "")}>
      {pick ? (
        <button
          type="button"
          className="loot-person-main"
          aria-pressed={kind === "seller"}
          aria-label={
            m.name + (kind === "seller" ? " (판매자)" : " 판매자로 지정")
          }
          onClick={pick}
        >
          {body}
        </button>
      ) : (
        <span className="loot-person-main">{body}</span>
      )}
      {badge ?? <span className="loot-badge">{ROLE[kind]}</span>}
      {children}
    </div>
  );
}
