import type { Platform } from "@prisma/client";
import { db, log } from "../db.js";
import { generateShortLink } from "../shopee/api.js";
import { buildSubIds } from "../scoring.js";

/** link.generate — one tracked short link per (content, platform). */
export async function linkForContent(contentId: string, platform: Platform, campaign = "sac") {
  const content = await db.content.findUniqueOrThrow({ where: { id: contentId }, include: { product: true } });
  const subIds = buildSubIds(campaign, platform, content.id, content.variant);
  const existing = await db.affiliateLink.findFirst({ where: { productId: content.productId, platform, subIds: { equals: subIds } } });
  if (existing) return existing;
  const shortLink = await generateShortLink(content.product.productUrl, subIds);
  const link = await db.affiliateLink.create({
    data: { source: "SHOPEE_API", productId: content.productId, campaignId: content.campaignId, shortLink, subIds, platform },
  });
  await log("link.generate", { contentId, platform, shortLink }, "AFFILIATE");
  return link;
}
