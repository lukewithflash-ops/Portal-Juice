"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** Checks in once per open (signed in only) and shows the day streak from 2 days up. */
export default function DayStreakChip() {
  const [n, setN] = useState(0);
  useEffect(() => {
    fetch("/api/streak", { method: "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { count?: number } | null) => setN(j?.count ?? 0))
      .catch(() => {});
  }, []);
  if (n < 2) return null;
  return (
    <Link href="/leaders" className="streak-chip press tabular" title={`${n}-day streak. Open Portal Juice daily to keep it.`} aria-label={`${n} day streak`}>
      <span aria-hidden>📅</span>{n}
    </Link>
  );
}
