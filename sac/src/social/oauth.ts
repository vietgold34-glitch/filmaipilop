import { gwFetch } from "../gateway.js";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** OAuth for the CEO's own YouTube channel and TikTok account. Tokens stay on this PC in .tokens.json (gitignored). */
const FILE = join(resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."), ".tokens.json");
const BASE = () => process.env.SAC_PUBLIC_URL ?? `http://localhost:${process.env.SAC_PORT ?? 3100}`;

export type Provider = "youtube" | "tiktok";
interface Token { access: string; refresh?: string; expiresAt: number; account?: string }

const P = {
  youtube: {
    id: () => process.env.YT_CLIENT_ID ?? "",
    secret: () => process.env.YT_CLIENT_SECRET ?? "",
    auth: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
  },
  tiktok: {
    id: () => process.env.TIKTOK_CLIENT_KEY ?? "",
    secret: () => process.env.TIKTOK_CLIENT_SECRET ?? "",
    auth: "https://www.tiktok.com/v2/auth/authorize/",
    token: "https://open.tiktokapis.com/v2/oauth/token/",
    scope: "user.info.basic,video.upload",
  },
} as const;

export const redirectUri = (p: Provider) => `${BASE()}/oauth/${p}/callback`;
export const oauthConfigured = (p: Provider) => Boolean(P[p].id() && P[p].secret());

const load = (): Partial<Record<Provider, Token>> => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {});
const save = (all: Partial<Record<Provider, Token>>) => writeFileSync(FILE, JSON.stringify(all, null, 2));
export const connection = (p: Provider) => {
  const t = load()[p];
  return t ? { connected: true, account: t.account ?? null } : { connected: false, account: null };
};
export function disconnect(p: Provider) {
  const all = load();
  delete all[p];
  save(all);
}

const pending = new Map<string, { p: Provider; verifier: string; at: number }>();

/** URL the browser is sent to so the CEO can log in and allow uploads. */
export function startUrl(p: Provider) {
  if (!oauthConfigured(p)) throw new Error(p === "youtube" ? "Thiếu YT_CLIENT_ID / YT_CLIENT_SECRET trong .env" : "Thiếu TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET trong .env");
  const state = randomBytes(12).toString("hex");
  const verifier = randomBytes(32).toString("hex");
  pending.set(state, { p, verifier, at: Date.now() });
  const q = new URLSearchParams({ redirect_uri: redirectUri(p), response_type: "code", scope: P[p].scope, state });
  if (p === "youtube") {
    q.set("client_id", P[p].id());
    q.set("access_type", "offline");
    q.set("prompt", "consent");
  } else {
    q.set("client_key", P[p].id());
    // TikTok desktop/localhost apps use PKCE with a hex SHA-256 challenge.
    q.set("code_challenge", createHash("sha256").update(verifier).digest("hex"));
    q.set("code_challenge_method", "S256");
  }
  return `${P[p].auth}?${q}`;
}

async function tokenRequest(p: Provider, params: Record<string, string>, fetchImpl: typeof fetch) {
  const body = new URLSearchParams({ ...params, [p === "youtube" ? "client_id" : "client_key"]: P[p].id(), client_secret: P[p].secret() });
  const res = await fetchImpl(P[p].token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  const j = (await res.json()) as any;
  if (!res.ok || !j.access_token) throw new Error(`${p} token: ${j.error_description ?? j.error ?? res.status}`);
  return j as { access_token: string; refresh_token?: string; expires_in: number; open_id?: string };
}

export async function handleCallback(p: Provider, code: string, state: string, fetchImpl: typeof fetch = gwFetch(p)) {
  const s = pending.get(state);
  if (!s || s.p !== p || Date.now() - s.at > 15 * 60_000) throw new Error("Phiên đăng nhập hết hạn, bấm Kết nối lại");
  pending.delete(state);
  const params: Record<string, string> = { code, grant_type: "authorization_code", redirect_uri: redirectUri(p) };
  if (p === "tiktok") params.code_verifier = s.verifier;
  const j = await tokenRequest(p, params, fetchImpl);
  const t: Token = { access: j.access_token, refresh: j.refresh_token, expiresAt: Date.now() + (j.expires_in - 60) * 1000 };
  t.account = await accountName(p, t.access, fetchImpl).catch(() => undefined);
  save({ ...load(), [p]: t });
  return t.account;
}

async function accountName(p: Provider, access: string, fetchImpl: typeof fetch) {
  const h = { Authorization: `Bearer ${access}` };
  if (p === "youtube") {
    const j = (await (await fetchImpl("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: h })).json()) as any;
    return j.items?.[0]?.snippet?.title as string | undefined;
  }
  const j = (await (await fetchImpl("https://open.tiktokapis.com/v2/user/info/?fields=display_name", { headers: h })).json()) as any;
  return j.data?.user?.display_name as string | undefined;
}

/** A valid access token, refreshed when needed. */
export async function accessToken(p: Provider, fetchImpl: typeof fetch = gwFetch(p)) {
  const all = load();
  const t = all[p];
  if (!t) throw new Error(`Chưa kết nối ${p === "youtube" ? "YouTube" : "TikTok"}: vào Social Media → Kết nối`);
  if (Date.now() < t.expiresAt) return t.access;
  if (!t.refresh) throw new Error(`Phiên ${p} hết hạn, bấm Kết nối lại`);
  const j = await tokenRequest(p, { grant_type: "refresh_token", refresh_token: t.refresh }, fetchImpl);
  all[p] = { ...t, access: j.access_token, refresh: j.refresh_token ?? t.refresh, expiresAt: Date.now() + (j.expires_in - 60) * 1000 };
  save(all);
  return j.access_token;
}
