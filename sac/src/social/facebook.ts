import { gwFetch } from "../gateway.js";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { db, log } from "../db.js";
import { linkForContent } from "../jobs/links.js";

const GRAPH = "https://graph.facebook.com/v23.0";
const GRAPH_VIDEO = "https://graph-video.facebook.com/v23.0";

export const fbConfigured = () => Boolean(process.env.FB_PAGE_ID && process.env.FB_PAGE_TOKEN);

async function account() {
  const pageId = process.env.FB_PAGE_ID!;
  return (
    (await db.socialAccount.findFirst({ where: { platform: "FACEBOOK", externalId: pageId } })) ??
    db.socialAccount.create({ data: { platform: "FACEBOOK", handle: `page-${pageId}`, externalId: pageId, postsPerDay: 3 } })
  );
}

export function postText(caption: string | null, hashtags: string[], link: string) {
  return [caption ?? "", `👉 Xem sản phẩm: ${link}`, hashtags.map((h) => `#${h}`).join(" "), "(Link tiếp thị liên kết Shopee)"]
    .filter(Boolean)
    .join("\n\n");
}

/** social.publish — post one approved, rendered video to the Facebook Page. Never posts unapproved content. */
export async function publishToFacebook(contentId: string, fetchImpl: typeof fetch = gwFetch("facebook")) {
  if (!fbConfigured()) throw new Error("Chưa có FB_PAGE_ID / FB_PAGE_TOKEN trong .env");
  const content = await db.content.findUniqueOrThrow({ where: { id: contentId }, include: { videos: true, posts: true } });
  if (!content.approvedAt) throw new Error("Nội dung chưa được duyệt");
  const video = content.videos.at(-1);
  if (!video) throw new Error("Chưa render video (chạy video.render trước)");
  const acc = await account();
  if (content.posts.some((p) => p.socialAccountId === acc.id)) throw new Error("Đã đăng lên Page này rồi");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const postedToday = await db.post.count({ where: { socialAccountId: acc.id, publishedAt: { gte: today } } });
  if (postedToday >= acc.postsPerDay) throw new Error(`Đã đủ ${acc.postsPerDay} bài hôm nay cho Page, để mai đăng tiếp`);

  const link = await linkForContent(contentId, "FACEBOOK");
  const form = new FormData();
  form.set("access_token", process.env.FB_PAGE_TOKEN!);
  form.set("description", postText(content.caption, content.hashtags, link.shortLink));
  form.set("source", new Blob([readFileSync(video.filePath)], { type: "video/mp4" }), basename(video.filePath));
  const res = await fetchImpl(`${GRAPH_VIDEO}/${process.env.FB_PAGE_ID}/videos`, { method: "POST", body: form });
  const body = (await res.json()) as { id?: string; error?: { message: string } };
  if (!res.ok || !body.id) throw new Error(`Facebook: ${body.error?.message ?? res.status}`);

  // Link again as first comment: captions get truncated in the Reels feed.
  await fetchImpl(`${GRAPH}/${body.id}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ access_token: process.env.FB_PAGE_TOKEN!, message: `Link sản phẩm: ${link.shortLink}` }),
  }).catch(() => undefined);

  const post = await db.post.create({
    data: { contentId, socialAccountId: acc.id, externalPostId: body.id, url: `https://www.facebook.com/${body.id}`, publishedAt: new Date() },
  });
  await db.content.update({ where: { id: contentId }, data: { status: "PUBLISHED" } });
  await log("social.publish", { platform: "FACEBOOK", contentId, postId: body.id }, "SOCIAL");
  return post;
}

/** Record a manual upload (Shopee Video, TikTok) so the dashboard counts it. */
export async function markManualPost(contentId: string, platform: "SHOPEE_VIDEO" | "TIKTOK" | "YOUTUBE" | "THREADS", url?: string) {
  const acc =
    (await db.socialAccount.findFirst({ where: { platform } })) ??
    (await db.socialAccount.create({ data: { platform, handle: platform.toLowerCase() } }));
  await db.content.update({ where: { id: contentId }, data: { status: "PUBLISHED" } });
  return db.post.create({ data: { contentId, socialAccountId: acc.id, url, manual: true, publishedAt: new Date() } });
}
