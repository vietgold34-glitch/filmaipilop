import { gwFetch } from "../gateway.js";
import { readFileSync, statSync } from "node:fs";
import type { Platform } from "@prisma/client";
import { db, log } from "../db.js";
import { linkForContent } from "../jobs/links.js";
import { hasStoryboard } from "../jobs/video.js";
import { accessToken } from "./oauth.js";
import { postText, publishToFacebook } from "./facebook.js";

const DAILY: Partial<Record<Platform, number>> = { YOUTUBE: 3, TIKTOK: 3, FACEBOOK: 3 };

/** Shared gate for every channel: approved content, rendered video, not posted there yet, under the daily cap. */
async function prepare(contentId: string, platform: Platform, handle: string) {
  const content = await db.content.findUniqueOrThrow({ where: { id: contentId }, include: { videos: true, posts: { include: { socialAccount: true } }, product: true } });
  if (!content.approvedAt) throw new Error("Nội dung chưa được CEO duyệt");
  const video = content.videos.at(-1);
  if (!video) throw new Error("Chưa có video (bấm Ghép video trước)");
  const acc =
    (await db.socialAccount.findFirst({ where: { platform, active: true } })) ??
    (await db.socialAccount.create({ data: { platform, handle, postsPerDay: DAILY[platform] ?? 2 } }));
  if (content.posts.some((p) => p.socialAccount.platform === platform && !p.manual)) throw new Error(`Nội dung này đã đăng lên ${platform} rồi`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const n = await db.post.count({ where: { socialAccountId: acc.id, OR: [{ publishedAt: { gte: today } }, { scheduledAt: { gte: today } }] } });
  if (n >= acc.postsPerDay) throw new Error(`Đã đủ ${acc.postsPerDay} bài hôm nay trên ${platform}, để mai đăng tiếp`);
  const link = await linkForContent(contentId, platform);
  return { content, video, acc, link };
}

/** YouTube Shorts via resumable upload to the CEO's own channel. AI scenes are disclosed (containsSyntheticMedia). */
export async function publishYouTube(contentId: string, fetchImpl: typeof fetch = gwFetch("youtube")) {
  const { content, video, acc, link } = await prepare(contentId, "YOUTUBE", "youtube");
  const token = await accessToken("youtube", fetchImpl);
  const ai = hasStoryboard(content.shotPlan);
  const title = `${(content.hook ?? content.product.name).replace(/[<>]/g, "").slice(0, 88)} #Shorts`;
  const description = [postText(content.caption, content.hashtags, link.shortLink), ai ? "Video có cảnh minh họa tạo bằng AI." : ""].filter(Boolean).join("\n\n");
  const size = statSync(video.filePath).size;
  const init = await fetchImpl("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(size) },
    body: JSON.stringify({
      snippet: { title, description: description.slice(0, 4900), tags: content.hashtags.slice(0, 15), categoryId: "26", defaultLanguage: "vi" },
      status: { privacyStatus: process.env.YT_PRIVACY ?? "public", selfDeclaredMadeForKids: false, containsSyntheticMedia: ai },
    }),
  });
  const where = init.headers.get("location");
  if (!init.ok || !where) throw new Error(`YouTube: ${(await init.text()).slice(0, 300)}`);
  const up = await fetchImpl(where, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(size) }, body: readFileSync(video.filePath) });
  const j = (await up.json()) as { id?: string; status?: { privacyStatus?: string }; error?: { message: string } };
  if (!up.ok || !j.id) throw new Error(`YouTube: ${j.error?.message ?? up.status}`);
  const post = await db.post.create({ data: { contentId, socialAccountId: acc.id, externalPostId: j.id, url: `https://youtube.com/shorts/${j.id}`, publishedAt: new Date() } });
  await db.content.update({ where: { id: contentId }, data: { status: "PUBLISHED" } });
  await log("social.publish", { platform: "YOUTUBE", contentId, videoId: j.id, privacy: j.status?.privacyStatus }, "SOCIAL");
  return post;
}

/** TikTok: upload to the creator's inbox as a draft (Content Posting API, video.upload).
 *  The CEO opens the TikTok app notification, pastes the caption, ticks "AI-generated" if needed, and posts. */
export async function publishTikTok(contentId: string, fetchImpl: typeof fetch = gwFetch("tiktok")) {
  const { content, video, acc, link } = await prepare(contentId, "TIKTOK", "tiktok");
  const token = await accessToken("tiktok", fetchImpl);
  const size = statSync(video.filePath).size;
  const MB = 1024 * 1024;
  const chunk = size <= 64 * MB ? size : 10 * MB;
  const count = size <= 64 * MB ? 1 : Math.floor(size / chunk); // TikTok: last chunk absorbs the remainder
  const init = await fetchImpl("https://open.tiktokapis.com/v2/post/publish/inbox/video/init/", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({ source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: count } }),
  });
  const j = (await init.json()) as { data?: { publish_id?: string; upload_url?: string }; error?: { code?: string; message?: string } };
  if (!init.ok || !j.data?.upload_url) throw new Error(`TikTok: ${j.error?.message || j.error?.code || init.status}`);
  const buf = readFileSync(video.filePath);
  for (let i = 0; i < count; i++) {
    const start = i * chunk, end = i === count - 1 ? size - 1 : start + chunk - 1;
    const r = await fetchImpl(j.data.upload_url, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4", "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}` },
      body: buf.subarray(start, end + 1),
    });
    if (!r.ok && r.status !== 206) throw new Error(`TikTok upload: ${r.status}`);
  }
  const caption = [content.caption, content.hashtags.map((h) => `#${h}`).join(" ")].filter(Boolean).join("\n");
  const post = await db.post.create({ data: { contentId, socialAccountId: acc.id, externalPostId: j.data.publish_id, scheduledAt: new Date() } });
  await log("social.publish", { platform: "TIKTOK", contentId, publishId: j.data.publish_id, draft: true }, "SOCIAL");
  return { post, draft: true, caption, link: link.shortLink };
}

export async function publish(contentId: string, platform: string = "FACEBOOK") {
  if (platform === "YOUTUBE") return publishYouTube(contentId);
  if (platform === "TIKTOK") return publishTikTok(contentId);
  return publishToFacebook(contentId);
}
