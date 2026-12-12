"use client";
import { useEffect, useState } from "react";
export default function Accounts({ token }: { token: string }) {
  const [names, setNames] = useState<string[]>([]),
    [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const endpoint = "/api/admin/boss-loot-accounts";
  useEffect(() => {
    const abort = new AbortController();
    fetch(endpoint, {
      headers: { Authorization: "Bearer " + token },
      signal: abort.signal,
    })
      .then(async (r) => {
        const v = await r.json();
        if (!r.ok) throw Error(v.error);
        setNames(v.names);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setMsg(e.message);
      });
    return () => abort.abort();
  }, [token]);
  async function act(action: string) {
    if (
      action === "remove" &&
      !window.confirm(name + " 계정의 보스 분배 관리 권한을 삭제할까요?")
    )
      return;
    setBusy(true);
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action, name, password }),
      });
      const v = await r.json();
      if (!r.ok) throw Error(v.error);
      setNames(v.names);
      setPassword("");
      setMsg("계정 변경을 저장했습니다.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rounded-xl border border-line bg-surface-1 p-5">
      <h2 className="text-lg font-semibold">보스 분배 관리자 계정</h2>
      <p className="my-2 text-sm text-ink-muted">
        등록한 계정으로 보스 분배 페이지에 로그인할 수 있습니다.
      </p>
      <div className="flex flex-wrap gap-2">
        {names.map((n) => (
          <button
            type="button"
            className="rounded border border-line px-2"
            key={n}
            onClick={() => setName(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="my-3 flex flex-wrap gap-2">
        <input
          className="rounded border border-line px-3 py-2"
          aria-label="분배 관리자 아이디"
          placeholder="아이디 (예: admin)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
        />
        <input
          className="rounded border border-line px-3 py-2"
          aria-label="분배 관리자 비밀번호"
          type="password"
          placeholder="비밀번호 12자 이상"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        {[
          ["create", "계정 추가"],
          ["reset", "비밀번호 재설정"],
          ["remove", "계정 삭제"],
        ].map(([action, label]) => (
          <button
            type="button"
            className="rounded border border-line px-3 py-2 disabled:opacity-50"
            key={action}
            disabled={
              busy || !name || (action !== "remove" && password.length < 12)
            }
            onClick={() => act(action)}
          >
            {label}
          </button>
        ))}
      </div>
      <p role="status">{msg}</p>
    </section>
  );
}
