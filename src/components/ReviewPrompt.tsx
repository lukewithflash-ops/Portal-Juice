"use client";

import { useEffect } from "react";
import { getPicks, subscribe } from "@/lib/pickStore";
import { requestNativeReview, isNativeApp } from "@/lib/native";
import { parseReview, REVIEW_KEY, shouldAskReview, type ReviewMoment, type ReviewState } from "@/lib/reviewPromptCore";

/**
 * Asks the system for an App Store rating after a good moment: a pick you logged grades as a win, or your 3rd visit.
 * Native only. Needs the in-app-review plugin from a newer iOS build; until then requestNativeReview() returns
 * false, nothing is asked and nothing is recorded. Safe to ship before that build.
 */
export default function ReviewPrompt() {
  useEffect(() => {
    if (!isNativeApp()) return;
    let st: ReviewState;
    const save = () => {
      try {
        localStorage.setItem(REVIEW_KEY, JSON.stringify(st));
      } catch {}
    };
    try {
      st = parseReview(localStorage.getItem(REVIEW_KEY));
      if (!sessionStorage.getItem(REVIEW_KEY)) {
        sessionStorage.setItem(REVIEW_KEY, "1");
        st.visits += 1;
        save();
      }
    } catch {
      return;
    }
    let busy = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async (moment: ReviewMoment) => {
      if (busy || !shouldAskReview(st, moment, Date.now())) return;
      busy = true;
      if (await requestNativeReview()) {
        st.lastAsked = Date.now();
        save();
      }
      busy = false;
    };
    // 3rd-visit moment: after the app has been open a while, so it never lands on launch.
    const visitTimer = setTimeout(() => void ask("visit"), 45_000);
    // Win moment: a pick flips to W while the app is open; wait for the win animation to finish.
    let seen = new Map(getPicks().map((p) => [p.id, p.status]));
    const off = subscribe(() => {
      const now = getPicks();
      const won = now.some((p) => p.status === "win" && seen.has(p.id) && seen.get(p.id) !== "win");
      seen = new Map(now.map((p) => [p.id, p.status]));
      if (!won) return;
      st.wins += 1;
      save();
      clearTimeout(timer);
      timer = setTimeout(() => void ask("win"), 4000);
    });
    return () => {
      clearTimeout(visitTimer);
      clearTimeout(timer);
      off();
    };
  }, []);
  return null;
}
