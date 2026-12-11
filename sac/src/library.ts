/**
 * Content Library: kho lưu mọi tài sản của từng video, có phiên bản. Mỗi kịch bản/video có code duy nhất
 * (SAC-YYMMDD-XXXX) để truy xuất toàn bộ lịch sử: kịch bản, 5 hook, caption, ảnh AI, clip gốc, video dựng, thumbnail, giọng.
 */
import { execFileSync } from "node:child_process";
import { db } from "./db.js";

export type AssetKind = "SCRIPT" | "HOOK" | "CAPTION" | "IMAGE" | "RAW_CLIP" | "RENDER" | "THUMBNAIL" | "VOICE";

export function newCode(now = new Date()) {
  const d = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(2, 10).replace(/-/g, "");
  return `SAC-${d}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

/** Lưu một tài sản; cùng loại thì tăng phiên bản. */
export async function saveAsset(contentId: string, kind: AssetKind, a: { text?: string; path?: string; meta?: object }) {
  const last = await db.asset.findFirst({ where: { contentId, kind }, orderBy: { version: "desc" }, select: { version: true } });
  return db.asset.create({ data: { contentId, kind, version: (last?.version ?? 0) + 1, text: a.text, path: a.path, meta: a.meta } });
}

/** Lưu cả bộ chữ của một kịch bản (kịch bản, các hook có điểm, caption) thành một phiên bản mới. */
export async function saveScriptVersion(contentId: string, s: { script: string; hook: string; caption: string; hashtags: string[] }, hooks: { formula?: string; text: string; score?: number }[], note?: string) {
  await saveAsset(contentId, "SCRIPT", { text: s.script, meta: note ? { note } : undefined });
  await saveAsset(contentId, "HOOK", { text: s.hook, meta: { candidates: hooks } });
  await saveAsset(contentId, "CAPTION", { text: s.caption, meta: { hashtags: s.hashtags } });
}

/** Thumbnail = khung hình giây thứ 1 của video dựng (ffmpeg, miễn phí). */
export function makeThumbnail(mp4: string) {
  const jpg = mp4.replace(/\.mp4$/, ".jpg");
  try {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "1", "-i", mp4, "-frames:v", "1", "-q:v", "3", jpg]);
    return jpg;
  } catch {
    return null;
  }
}

/** Lịch sử một video theo code hoặc contentId. */
export async function history(codeOrId: string) {
  const c = await db.content.findFirst({
    where: { OR: [{ code: codeOrId }, { id: codeOrId }] },
    include: { product: { select: { name: true, productUrl: true } }, videos: true, posts: true },
  });
  if (!c) throw Object.assign(new Error("Không tìm thấy video"), { status: 404 });
  const assets = await db.asset.findMany({ where: { contentId: c.id }, orderBy: [{ createdAt: "asc" }] });
  const radio = await db.agentMessage.findMany({ where: { refId: c.id }, orderBy: { createdAt: "asc" } });
  return { content: c, assets, radio };
}

export async function libraryList(q?: string) {
  const items = await db.content.findMany({
    where: q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { hook: { contains: q, mode: "insensitive" } }, { product: { name: { contains: q, mode: "insensitive" } } }] } : {},
    include: { product: { select: { name: true } }, _count: { select: { videos: true, posts: true } } },
    orderBy: { createdAt: "desc" }, take: 100,
  });
  const counts = await db.asset.groupBy({ by: ["contentId", "kind"], where: { contentId: { in: items.map((i) => i.id) } }, _count: true });
  return items.map((i) => ({ id: i.id, code: i.code, product: i.product.name, hook: i.hook, status: i.status, videos: i._count.videos, posts: i._count.posts,
    assets: Object.fromEntries(counts.filter((x) => x.contentId === i.id).map((x) => [x.kind, x._count])), createdAt: i.createdAt }));
}
