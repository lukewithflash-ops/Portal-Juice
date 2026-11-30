"use client";
import { useState } from "react";

/** Delete is only offered (and only accepted by the server) within 5 minutes of posting, before start. */
export default function CapperDelete({ id }: { id: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const go = async () => {
    if (!confirm("Delete this pick? This only works within 5 minutes of posting.")) return;
    setMsg("…");
    const r = await fetch("/api/capper", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "delete", id }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) location.reload();
    else setMsg(j.error ?? "Could not delete.");
  };
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" onClick={go} className="font-bold text-[color:var(--minus)]" data-testid="capper-delete">Delete</button>
      {msg ? <span className="text-zinc-400">{msg}</span> : null}
    </span>
  );
}
