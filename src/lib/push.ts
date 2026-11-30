import "server-only";
import { APP_ICON, BADGE, tileDue, gameOf, liveTile, styleAlert, type TileLeg, type PushPayload, type PushScene } from "@/lib/pushStyle";
import webpush from "web-push";
import { gameRoute } from "@/lib/gameRoute";
import { gameEvents, keepAlert, lateGame, legEvents, readAlertPrefs, type AlertPrefs, type GameAlert } from "@/lib/alerts";
import { chatEnabled, redis } from "@/lib/chat";
import { getLive, getScores } from "@/lib/espn";
import type { LiveSnap } from "@/lib/live";
import { legFromPick, type Leg } from "@/lib/motivation";
import type { Pick as LogPick } from "@/lib/types";

export type PushProp = {
  id: string;
  league: string;
  gameId: string;
  subject: string;
  market: string;
  line: number;
  selection: "Over" | "Under" | null;
  /** Parlay legs: slip id, its leg count, legs already settled hit/push, and whether one lost. */
  slip?: { id: string; total: number; done: number; lost: boolean };
};

type PushGame = { league: string; id: string };
type PushTeam = { league: string; abbr: string; id: string };

const SUBS = "pj:push:subs";
const GAMES = "pj:push:games";
const LEGS = "pj:push:legs";
const LAST = "pj:push:last";
const TILES = "pj:push:tiles";
const INBOX = "pj:push:inbox:";
const INBOX_MAX = 50;
const PLAYER_GAP_S = 300;

/** Short, stable id for one device's subscription. Never the endpoint itself. */
export async function deviceId(endpoint: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type InboxEntry = { key: string; kind: string; title: string; body: string; url: string; at: number; pushed: boolean; code: number | null };

async function toInbox(endpoint: string, e: InboxEntry) {
  const k = INBOX + (await deviceId(endpoint));
  await redis(["LPUSH", k, JSON.stringify(e)]);
  await redis(["LTRIM", k, 0, INBOX_MAX - 1]);
  await redis(["EXPIRE", k, 60 * 60 * 24 * 14]);
}

export async function readInbox(endpoint: string): Promise<InboxEntry[]> {
  if (!chatEnabled()) return [];
  const raw = (await redis(["LRANGE", INBOX + (await deviceId(endpoint)), 0, INBOX_MAX - 1])) as string[] | null;
  return (raw ?? []).flatMap((x) => {
    try {
      return [JSON.parse(x) as InboxEntry];
    } catch {
      return [];
    }
  });
}

export async function hasSubscription(endpoint: string): Promise<boolean> {
  if (!chatEnabled()) return false;
  return Boolean(await redis(["HEXISTS", SUBS, endpoint]));
}

export type SendResult = { ok: boolean; code: number | null; error: string | null };

/** One push. Logs the result; drops dead endpoints. */
export async function sendTo(sub: webpush.PushSubscription, payload: { title: string; body: string; url: string; tag: string } & Partial<PushPayload>): Promise<SendResult> {
  webpush.setVapidDetails("mailto:juice@portaljuice.app", vapidPublic() as string, process.env.VAPID_PRIVATE_KEY as string);
  const host = (() => {
    try {
      return new URL(sub.endpoint).host;
    } catch {
      return "?";
    }
  })();
  try {
    const r = await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: payload.silent ? 180 : 600, urgency: payload.silent ? "normal" : "high" });
    console.log(JSON.stringify({ event: "push.send", host, tag: payload.tag, code: r.statusCode }));
    return { ok: true, code: r.statusCode, error: null };
  } catch (err) {
    const code = (err as { statusCode?: number }).statusCode ?? null;
    const body = String((err as { body?: string }).body ?? (err as Error).message ?? "").slice(0, 200);
    console.log(JSON.stringify({ event: "push.send", host, tag: payload.tag, code, error: body }));
    if (code === 404 || code === 410) await redis(["HDEL", SUBS, sub.endpoint]).catch(() => {});
    return { ok: false, code, error: body };
  }
}

/** Sends a test right now to a device that already subscribed. */
export async function sendTest(endpoint: string): Promise<SendResult & { stored: boolean }> {
  if (!chatEnabled() || !vapidReady()) return { ok: false, code: null, error: "Push is not set up on the server.", stored: false };
  const raw = (await redis(["HGET", SUBS, endpoint])) as string | null;
  if (!raw) return { ok: false, code: null, error: "This device is not subscribed yet. Turn notifications on first.", stored: false };
  const row = JSON.parse(raw) as Stored;
  const at = Date.now();
  const payload = themedTest(at);
  const r = await sendTo(row.sub, payload);
  await toInbox(endpoint, { key: payload.tag, kind: "test", title: payload.title, body: payload.body, url: payload.url, at, pushed: r.ok, code: r.code }).catch(() => {});
  return { ...r, stored: true };
}

export type PushHeartbeat = { at: string; source: string; subs: number; games: number; sent: number; failed: number; codes: Record<string, number> };

export async function lastRun(): Promise<PushHeartbeat | null> {
  if (!chatEnabled()) return null;
  const raw = (await redis(["GET", LAST])) as string | null;
  try {
    return raw ? (JSON.parse(raw) as PushHeartbeat) : null;
  } catch {
    return null;
  }
}

export async function subCount(): Promise<number> {
  if (!chatEnabled()) return 0;
  return Number(await redis(["HLEN", SUBS])) || 0;
}

/** One check per window, whoever asks: cron, a GitHub schedule, or an open app. */
/** Test copy only. Shows the full themed look: emoji title, rich image, badge, actions. */
export function themedTest(at: number): PushPayload {
  const q = new URLSearchParams({ k: "cleared", e: "🟡", t: "Test alert · this is how a hit looks", p: "Test player", v: "8", l: "7.5", mk: "pts", d: "Test" });
  return {
    title: "🟡 Test · Portal Juice alerts are working",
    body: "This is a test. Hits, TDs, and finals will look like this.",
    url: "/lines/portfolio",
    tag: `test:${at}`,
    renotify: true,
    image: `/api/push/img?${q.toString()}`,
    icon: APP_ICON,
    badge: BADGE,
    vibrate: [90, 40, 90, 40, 220],
    actions: [{ action: "open", title: "Open Log" }],
    game: null,
  };
}

const THEMED_ONCE = "pj:push:once:themed-20261009";

/** One themed test push to every saved subscription. Runs once ever (Redis NX), from the next check. */
async function themedOnce(): Promise<void> {
  const go = await redis(["SET", THEMED_ONCE, String(Date.now()), "EX", 30 * 86400, "NX"]);
  if (go !== "OK") return;
  const flat = (await redis(["HGETALL", SUBS])) as string[] | null;
  const out: { device: string; code: number | null; ok: boolean }[] = [];
  for (let i = 0; Array.isArray(flat) && i < flat.length; i += 2) {
    try {
      const row = JSON.parse(String(flat[i + 1])) as Stored;
      const at = Date.now();
      const payload = themedTest(at);
      const r = await sendTo(row.sub, payload);
      out.push({ device: (await deviceId(row.endpoint)).slice(0, 8), code: r.code, ok: r.ok });
      await toInbox(row.endpoint, { key: payload.tag, kind: "test", title: payload.title, body: payload.body, url: payload.url, at, pushed: r.ok, code: r.code }).catch(() => {});
    } catch {
      /* skip a bad row */
    }
  }
  await redis(["SET", `${THEMED_ONCE}:result`, JSON.stringify({ at: new Date().toISOString(), sent: out }), "EX", 30 * 86400]);
}

export async function themedResult(): Promise<unknown> {
  if (!chatEnabled()) return null;
  const raw = (await redis(["GET", `${THEMED_ONCE}:result`])) as string | null;
  return raw ? JSON.parse(raw) : null;
}

/** Mute a game on one device for two days. */
export async function muteGame(endpoint: string, game: string): Promise<boolean> {
  if (!chatEnabled() || !/^[a-z0-9]+\/\d+$/.test(game)) return false;
  const k = `pj:push:mute:${await deviceId(endpoint)}`;
  await redis(["SADD", k, game]);
  await redis(["EXPIRE", k, 172800]);
  return true;
}

export async function tryCheck(source: string, windowS = 50): Promise<{ ran: boolean; result?: Awaited<ReturnType<typeof checkPush>> }> {
  if (!chatEnabled()) return { ran: false };
  const lock = await redis(["SET", "pj:push:lock", source, "EX", windowS, "NX"]);
  if (lock !== "OK") return { ran: false };
  // The one-time themed test blast is retired: it re-fired when its 30-day key expired.
  void themedOnce;
  return { ran: true, result: await checkPush(source) };
}

const LEAGUES = new Set(["nfl", "nba", "mlb", "nhl", "ncaaf"]);

export function vapidPublic(): string | null {
  const key = process.env.VAPID_PUBLIC_KEY?.trim();
  return key && key.length > 20 ? key : null;
}

function vapidReady(): boolean {
  return Boolean(vapidPublic() && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_PRIVATE_KEY.length > 20);
}

type Stored = {
  endpoint: string;
  sub: webpush.PushSubscription;
  props: PushProp[];
  games?: PushGame[];
  team?: PushTeam | null;
  prefs?: AlertPrefs;
  /** Signed-in account this device belongs to. */
  uid?: string;
};

function cleanProp(raw: unknown): PushProp | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as PushProp;
  if (typeof p.id !== "string" || typeof p.league !== "string" || typeof p.gameId !== "string") return null;
  if (!/^\d+$/.test(p.gameId) || typeof p.subject !== "string" || typeof p.market !== "string") return null;
  if (!Number.isFinite(p.line) || p.line <= 0) return null;
  const selection = p.selection === "Over" || p.selection === "Under" ? p.selection : null;
  const sl = p.slip && typeof p.slip === "object" && typeof p.slip.id === "string" ? { id: p.slip.id.slice(0, 40), total: Math.min(30, Math.max(0, Number(p.slip.total) || 0)), done: Math.min(30, Math.max(0, Number(p.slip.done) || 0)), lost: p.slip.lost === true } : undefined;
  return { id: p.id.slice(0, 40), league: p.league.slice(0, 12), gameId: p.gameId, subject: p.subject.slice(0, 80), market: p.market.slice(0, 40), line: p.line, selection, ...(sl ? { slip: sl } : {}) };
}

function cleanGame(raw: unknown): PushGame | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as PushGame;
  if (typeof g.league !== "string" || !LEAGUES.has(g.league) || typeof g.id !== "string" || !/^\d+$/.test(g.id)) return null;
  return { league: g.league, id: g.id };
}

function cleanTeam(raw: unknown): PushTeam | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as PushTeam;
  if (typeof t.league !== "string" || !LEAGUES.has(t.league) || typeof t.abbr !== "string" || !/^[A-Za-z0-9]{1,6}$/.test(t.abbr)) return null;
  return { league: t.league, abbr: t.abbr.toUpperCase(), id: typeof t.id === "string" ? t.id.slice(0, 12) : "" };
}

export async function saveSubscription(
  sub: webpush.PushSubscription,
  props: unknown[],
  extra: { games?: unknown; team?: unknown; prefs?: unknown; uid?: string | null } = {}
): Promise<void> {
  if (!chatEnabled()) throw new Error("no-store");
  const cleaned = props.map(cleanProp).filter((p): p is PushProp => p !== null).slice(0, 20);
  const games = (Array.isArray(extra.games) ? extra.games : []).map(cleanGame).filter((g): g is PushGame => g !== null).slice(0, 30);
  let uid = extra.uid ?? undefined;
  if (!uid) {
    const prev = (await redis(["HGET", SUBS, sub.endpoint])) as string | null;
    try {
      uid = prev ? (JSON.parse(prev) as Stored).uid : undefined;
    } catch {
      uid = undefined;
    }
  }
  const row: Stored = { endpoint: sub.endpoint, sub, props: cleaned, games, team: cleanTeam(extra.team), prefs: readAlertPrefs(extra.prefs), ...(uid ? { uid } : {}) };
  await redis(["HSET", SUBS, sub.endpoint, JSON.stringify(row)]);
}

/** Slim copy of a game kept between cron runs so the next run can tell what changed. */
type SlimGame = Pick<LiveSnap, "state" | "awayScore" | "homeScore" | "awayAbbr" | "homeAbbr" | "detail"> & { playIds: string[]; situation?: LiveSnap["situation"]; period?: number | null };

function slim(s: LiveSnap): SlimGame {
  return { state: s.state, awayScore: s.awayScore, homeScore: s.homeScore, awayAbbr: s.awayAbbr, homeAbbr: s.homeAbbr, detail: s.detail, playIds: s.plays.map((p) => p.id), situation: s.situation ?? null, period: s.period ?? null };
}

function unslim(g: SlimGame): LiveSnap {
  return { ...g, plays: g.playIds.map((id) => ({ id })) } as unknown as LiveSnap;
}

function asPick(p: PushProp): LogPick {
  return {
    id: p.id, sport: "NBA", subject: p.subject, line: p.line, odds: 0, stake: 0, book: "", date: "", status: "open",
    createdAt: "", league: p.league, gameId: p.gameId, market: p.market, selection: p.selection, slipId: "push",
  };
}

/**
 * Cron: compare each tracked game and leg to the last run and push what changed.
 * Same events and wording as the in-app updates. No-op until Redis and VAPID keys exist.
 */
export async function checkPush(source = "cron"): Promise<{ enabled: boolean; subs: number; games: number; sent: number; failed: number }> {
  if (!chatEnabled() || !vapidReady()) return { enabled: false, subs: 0, games: 0, sent: 0, failed: 0 };
  const beat = async (b: Omit<PushHeartbeat, "at" | "source">) => {
    const row: PushHeartbeat = { at: new Date().toISOString(), source, ...b };
    console.log(JSON.stringify({ event: "push.check", ...row }));
    await redis(["SET", LAST, JSON.stringify(row)]).catch(() => {});
  };
  const flat = (await redis(["HGETALL", SUBS])) as string[] | null;
  if (!Array.isArray(flat) || !flat.length) {
    await beat({ subs: 0, games: 0, sent: 0, failed: 0, codes: {} });
    return { enabled: true, subs: 0, games: 0, sent: 0, failed: 0 };
  }
  const rows: Stored[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    try {
      rows.push(JSON.parse(String(flat[i + 1])) as Stored);
    } catch {
      /* skip a bad row */
    }
  }

  // Signed-in accounts: every device gets alerts for the account's picks and games, not just its own.
  const byUser = new Map<string, Stored[]>();
  for (const r of rows) if (r.uid) byUser.set(r.uid, [...(byUser.get(r.uid) ?? []), r]);
  for (const group of byUser.values()) {
    if (group.length < 2) continue;
    const props = [...new Map(group.flatMap((r) => r.props).map((p) => [p.id, p])).values()].slice(0, 40);
    const games = [...new Map(group.flatMap((r) => r.games ?? []).map((g) => [`${g.league}/${g.id}`, g])).values()].slice(0, 40);
    for (const r of group) {
      r.props = props;
      r.games = games;
    }
  }

  const board = rows.some((r) => r.team) ? (await getScores().catch(() => ({ scores: [] }))).scores : [];
  const favGame = (t: PushTeam | null | undefined): PushGame | null => {
    if (!t) return null;
    const r = board.find((x) => x.league === t.league && (x.awayAbbr === t.abbr || x.homeAbbr === t.abbr || (t.id && (x.awayId === t.id || x.homeId === t.id))));
    return r && r.state !== "pre" ? { league: r.league, id: r.id } : null;
  };

  // Every game anyone tracks, read once.
  const wanted = new Map<string, PushGame>();
  const gamesFor = rows.map((r) => {
    const list: PushGame[] = [];
    const add = (g: PushGame | null) => {
      if (!g) return;
      const k = `${g.league}/${g.id}`;
      if (!list.some((x) => `${x.league}/${x.id}` === k)) list.push(g);
      wanted.set(k, g);
    };
    for (const p of r.props ?? []) add({ league: p.league, id: p.gameId });
    for (const g of r.games ?? []) add(g);
    add(favGame(r.team));
    return list;
  });

  const snaps = new Map<string, LiveSnap | null>();
  const events = new Map<string, GameAlert[]>();
  await Promise.all(
    [...wanted.entries()].map(async ([k, g]) => {
      const snap = await getLive(g.league, g.id).catch(() => null);
      snaps.set(k, snap);
      if (!snap) return;
      const before = (await redis(["HGET", GAMES, k])) as string | null;
      let prev: LiveSnap | null = null;
      try {
        prev = before ? unslim(JSON.parse(before) as SlimGame) : null;
      } catch {
        prev = null;
      }
      events.set(k, gameEvents(g.league, g.id, prev, snap));
      await redis(["HSET", GAMES, k, JSON.stringify(slim(snap))]);
    })
  );

  let sent = 0;
  let failed = 0;
  const codes: Record<string, number> = {};
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const prefs = readAlertPrefs(row.prefs);
    const tail = row.endpoint.slice(-24);
    const out: GameAlert[] = [];
    const tileLegs = new Map<string, TileLeg[]>();
    const alerted = new Set<string>();
    const recapReady: PushProp[] = [];
    const legNow = new Map<string, Leg>();
    const liveCount = (row.props ?? []).filter((p) => snaps.get(`${p.league}/${p.gameId}`)?.state === "in").length;
    for (const g of gamesFor[i]) out.push(...(events.get(`${g.league}/${g.id}`) ?? []));
    for (const p of row.props ?? []) {
      const snap = snaps.get(`${p.league}/${p.gameId}`);
      if (!snap) continue;
      const key = `${tail}:${p.id}`;
      const raw = (await redis(["HGET", LEGS, key])) as string | null;
      let prevLeg: (Leg & { late?: boolean; st?: string }) | null = null;
      try {
        prevLeg = raw ? (JSON.parse(raw) as Leg & { late?: boolean; st?: string }) : null;
      } catch {
        prevLeg = null;
      }
      const leg = legFromPick(asPick(p), snap, prevLeg?.value ?? null);
      if (!leg) continue;
      legNow.set(p.id, leg);
      const gkey = `${p.league}/${p.gameId}`;
      if (snap.state === "post") recapReady.push(p);
      tileLegs.set(gkey, [...(tileLegs.get(gkey) ?? []), { name: leg.name, value: leg.value, line: leg.line, side: leg.side }]);
      const late = lateGame(p.league, snap.period, snap.state);
      out.push(...legEvents(prevLeg, leg, late, prevLeg?.late ?? false));
      // Your pick is live: the game went from pregame to in progress since the last look. One per game.
      if (prevLeg?.st === "pre" && snap.state === "in") {
        const n = (row.props ?? []).filter((x) => `${x.league}/${x.gameId}` === gkey).length;
        out.push({ kind: "picklive", key: `${gkey}:picklive`, title: "Your pick is live", body: `${snap.awayAbbr} @ ${snap.homeAbbr} just started · ${n} pick${n === 1 ? "" : "s"} in play. Tap to sweat it.`, url: gameRoute(p.league, p.gameId) });
      }
      // Graded: the final landed since the last look. Win / loss / push from the same ESPN final the Log grades on.
      if (prevLeg && prevLeg.st && prevLeg.st !== "post" && snap.state === "post" && leg.final) {
        const res = leg.status === "cleared" ? "Win" : leg.status === "missed" ? "Loss" : leg.value != null && leg.value === leg.line ? "Push" : null;
        if (res) out.push({ kind: "graded", key: `${p.id}:graded`, title: `${res} · ${p.subject}`.slice(0, 80), body: `${p.selection ? p.selection + " " : ""}${p.line} ${p.market}${leg.value != null ? ` · finished with ${leg.value}` : ""}`.slice(0, 140), url: "/lines/portfolio" });
      }
      await redis(["HSET", LEGS, key, JSON.stringify({ status: leg.status, value: leg.value, line: leg.line, side: leg.side, late, st: snap.state })]);
    }
    // Last leg alive: every other leg of the parlay hit; one is still live.
    const bySlip = new Map<string, PushProp[]>();
    for (const p of row.props ?? []) if (p.slip && p.slip.total > 1 && !p.slip.lost) bySlip.set(p.slip.id, [...(bySlip.get(p.slip.id) ?? []), p]);
    for (const [sid, ps] of bySlip) {
      const s0 = ps[0].slip!;
      if (s0.done + ps.length !== s0.total) continue;
      const legsNow = ps.map((p) => ({ p, leg: legNow.get(p.id) }));
      if (legsNow.some((x) => !x.leg || x.leg.status === "missed")) continue;
      const open = legsNow.filter((x) => x.leg!.status !== "cleared");
      if (open.length !== 1) continue;
      const { p, leg } = open[0];
      const snap = snaps.get(`${p.league}/${p.gameId}`);
      if (!leg || !snap || snap.state !== "in" || (leg.status !== "on-track" && leg.status !== "behind")) continue;
      const need = leg.side === "Over" && leg.value != null ? Math.floor(leg.line) + 1 - leg.value : null;
      out.push({
        kind: "sweat",
        key: `sweat:${sid}`,
        title: `🔥 Last leg alive: ${leg.name}`,
        body: `${need != null && need > 0 ? `Needs ${need} more ${p.market}` : `${leg.plus ? "" : leg.side + " "}${leg.lineText ?? leg.line} ${p.market}`} · ${s0.total - 1}/${s0.total} hit · ${snap.awayAbbr} ${snap.awayScore ?? 0}-${snap.homeScore ?? 0} ${snap.homeAbbr} ${snap.detail}`,
        url: `/live?sweat=${encodeURIComponent(p.id)}`,
      });
    }
    const muted = new Set(((await redis(["SMEMBERS", `pj:push:mute:${await deviceId(row.endpoint)}`]).catch(() => [])) as string[] | null) ?? []);
    const fav = favGame(row.team);
    const followedKeys = new Set([...(row.games ?? []), ...(fav ? [fav] : [])].map((g) => `${g.league}/${g.id}`));
    for (const a of out) {
      if (!prefs[a.kind]) continue;
      const gk = gameOf(a.url);
      const names = (row.props ?? []).filter((p) => gk === `${p.league}/${p.gameId}`).map((p) => p.subject);
      if (!keepAlert(a, gk ? followedKeys.has(gk) : false, names)) continue;
      if (gk && muted.has(gk)) continue;
      const once = await redis(["SET", `pj:push:sent:${tail}:${a.key}`, "1", "EX", 172800, "NX"]);
      if (once !== "OK") continue;
      if (a.kind === "player" && a.player) {
        const gap = await redis(["SET", `pj:push:pl:${tail}:${a.player.pickId}`, "1", "EX", PLAYER_GAP_S, "NX"]);
        if (gap !== "OK") continue;
      }
      const snap = gk ? snaps.get(gk) ?? null : null;
      const scene: PushScene | null = snap && gk ? { league: gk.split("/")[0], awayAbbr: snap.awayAbbr, homeAbbr: snap.homeAbbr, awayScore: snap.awayScore, homeScore: snap.homeScore, awayColor: snap.awayColor, homeColor: snap.homeColor, awayId: snap.awayId, homeId: snap.homeId, detail: snap.detail } : null;
      const t = row.team;
      const fav = t && snap ? (snap.awayAbbr === t.abbr ? { abbr: t.abbr, color: snap.awayColor } : snap.homeAbbr === t.abbr ? { abbr: t.abbr, color: snap.homeColor } : null) : null;
      const styled = { ...styleAlert(a, scene, fav), count: liveCount };
      const r = await sendTo(row.sub, styled);
      if (r.ok && gk) alerted.add(gk);
      codes[String(r.code)] = (codes[String(r.code)] ?? 0) + 1;
      await toInbox(row.endpoint, { key: a.key, kind: a.kind, title: styled.title, body: styled.body, url: a.url, at: Date.now(), pushed: r.ok, code: r.code }).catch(() => {});
      if (r.ok) sent += 1;
      else {
        failed += 1;
        if (r.code === 404 || r.code === 410) break;
      }
    }
    // "Your recap is ready": once per settled pick, when finals are on.
    if (prefs.final) {
      for (const p of recapReady.slice(0, 3)) {
        const once = await redis(["SET", `pj:push:sent:${tail}:recap:${p.id}`, "1", "EX", 604800, "NX"]);
        if (once !== "OK") continue;
        const title = `✨ Your recap is ready · ${p.subject}`.slice(0, 80);
        const body = `Portal AI broke down ${p.selection ? p.selection + " " : ""}${p.line} ${p.market}. Tap to read.`.slice(0, 140);
        const r = await sendTo(row.sub, { title, body, url: "/lines/portfolio", tag: `pj:recap:${p.id}`, renotify: false, icon: APP_ICON, badge: BADGE, vibrate: [60], actions: [{ action: "open", title: "Read it" }], game: null, image: null });
        codes[String(r.code)] = (codes[String(r.code)] ?? 0) + 1;
        await toInbox(row.endpoint, { key: `recap:${p.id}`, kind: "final", title, body, url: "/lines/portfolio", at: Date.now(), pushed: r.ok, code: r.code }).catch(() => {});
        if (r.ok) sent += 1;
        else failed += 1;
      }
    }
    // Live tile on the lock screen: one quiet notification per followed game, replaced in place.
    if (prefs.tile) {
      for (const g of gamesFor[i]) {
        const gk = `${g.league}/${g.id}`;
        const snap = snaps.get(gk);
        if (!snap || snap.state === "pre" || muted.has(gk)) continue;
        const ck = `${tail}:${gk}`;
        const rawTile = (await redis(["HGET", TILES, ck])) as string | null;
        let prevTile: { sig: string; at: number; final?: boolean } | null = null;
        try {
          prevTile = rawTile ? JSON.parse(rawTile) : null;
        } catch {
          prevTile = null;
        }
        if (snap.state === "post" && !prevTile) continue; // never send a tile for a game we did not follow live
        const legs = tileLegs.get(gk) ?? [];
        const sig = `${snap.awayScore}-${snap.homeScore}|${legs.map((l) => l.value).join(",")}`;
        const now = Date.now();
        const mark = (final: boolean) => redis(["HSET", TILES, ck, JSON.stringify({ sig, at: now, final })]).catch(() => {});
        if (alerted.has(gk)) {
          await mark(snap.state === "post");
          continue;
        }
        if (!tileDue(prevTile, sig, snap.state, now)) continue;
        const scene: PushScene = { league: g.league, awayAbbr: snap.awayAbbr, homeAbbr: snap.homeAbbr, awayScore: snap.awayScore, homeScore: snap.homeScore, awayColor: snap.awayColor, homeColor: snap.homeColor, awayId: snap.awayId, homeId: snap.homeId, detail: snap.detail };
        const tile = { ...liveTile(gk, gameRoute(g.league, g.id), scene, snap.state, legs), count: liveCount };
        const r = await sendTo(row.sub, tile);
        codes[String(r.code)] = (codes[String(r.code)] ?? 0) + 1;
        if (r.ok) {
          sent += 1;
          await mark(snap.state === "post");
        } else {
          failed += 1;
          if (r.code === 404 || r.code === 410) break;
        }
      }
    }
  }
  await beat({ subs: rows.length, games: wanted.size, sent, failed, codes });
  return { enabled: true, subs: rows.length, games: wanted.size, sent, failed };
}

/**
 * VIP pushes, opt-in only (prefs.vipdrop / prefs.linemove default off). `isVip` decides per account;
 * devices that are not signed in never get them. One push per device per event.
 */
export async function vipPush(
  kind: "vipdrop" | "linemove",
  isVip: (uid: string) => Promise<boolean>,
  build: (row: { games: PushGame[] }) => { title: string; body: string; url: string; tag: string } | null
): Promise<number> {
  if (!chatEnabled() || !vapidReady()) return 0;
  const flat = (await redis(["HGETALL", SUBS])) as string[] | null;
  const cache = new Map<string, boolean>();
  let sent = 0;
  for (let i = 0; Array.isArray(flat) && i < flat.length; i += 2) {
    let row: Stored;
    try {
      row = JSON.parse(String(flat[i + 1])) as Stored;
    } catch {
      continue;
    }
    if (!row.uid || !readAlertPrefs(row.prefs)[kind]) continue;
    if (!cache.has(row.uid)) cache.set(row.uid, await isVip(row.uid).catch(() => false));
    if (!cache.get(row.uid)) continue;
    const p = build({ games: [...(row.games ?? []), ...(row.props ?? []).map((x) => ({ league: x.league, id: x.gameId }))] });
    if (!p) continue;
    const r = await sendTo(row.sub, { ...p, silent: true } as Parameters<typeof sendTo>[1]);
    await toInbox(row.endpoint, { key: p.tag, kind, title: p.title, body: p.body, url: p.url, at: Date.now(), pushed: r.ok, code: r.code }).catch(() => {});
    if (r.ok) sent++;
  }
  return sent;
}
