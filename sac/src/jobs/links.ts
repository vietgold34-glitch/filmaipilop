import type { Platform } from "@prisma/client";
import { db, log } from "../db.js";
import { generateShortLink } from "../shopee/api.js";
import { buildSubIds } from "../scoring.js";
import { shopeeConfigured } from "../config.js";

/** link.generate — one tracked short link per (content, platform). */
export async function linkForContent(contentId: string, platform: Platform, campaign = "sac") {
  const content = await db.content.findUniqueOrThrow({ where: { id: contentId }, include: { product: true } });
  const subIds = buildSubIds(campaign, platform, content.id, content.variant);
  const existing = await db.affiliateLink.findFirst({ where: { productId: content.productId, platform, subIds: { equals: subIds } } });
  if (existing) return existing;
  if (!shopeeConfigured()) {
    // No Open API yet: use the link the CEO made by hand on affiliate.shopee.vn (Custom Link) for this product.
    const manual = await db.affiliateLink.findFirst({ where: { productId: content.productId, source: "MANUAL" }, orderBy: { createdAt: "desc" } });
    if (manual) return manual;
    throw new Error("Chưa có link affiliate: dán link tạo ở affiliate.shopee.vn (Custom Link) vào nội dung này, hoặc thêm key Shopee API.");
  }
  const shortLink = await generateShortLink(content.product.productUrl, subIds);
  const link = await db.affiliateLink.create({
    data: { source: "SHOPEE_API", productId: content.productId, campaignId: content.campaignId, shortLink, subIds, platform },
  });
  await log("link.generate", { contentId, platform, shortLink }, "AFFILIATE");
  return link;
}

/** Link affiliate dán tay cho cả sản phẩm (chưa gắn video nào). subId tuỳ chọn = Sub_id1 anh điền trên Shopee. */
export async function setProductLink(productId: string, url: string, subId?: string) {
  const u = url.trim();
  if (!/^https:\/\/(s\.shopee\.vn|shope\.ee|shp\.ee|vn\.shp\.ee|shopee\.vn)\//.test(u)) throw new Error("Link phải là link Shopee (s.shopee.vn/...)");
  await db.product.findUniqueOrThrow({ where: { id: productId } });
  const subIds = subId?.trim() ? [subId.trim()] : [];
  const link = await db.affiliateLink.upsert({ where: { shortLink: u }, create: { source: "MANUAL", productId, shortLink: u, subIds }, update: { subIds } });
  await log("link.manual", { productId, shortLink: u }, "AFFILIATE");
  return link;
}

/** CEO pastes an affiliate link created by hand on affiliate.shopee.vn (legit Custom Link tool). */
export async function setManualLink(contentId: string, url: string) {
  const u = url.trim();
  if (!/^https:\/\/(s\.shopee\.vn|shope\.ee|shp\.ee|vn\.shp\.ee|shopee\.vn)\//.test(u)) throw new Error("Link phải là link Shopee (s.shopee.vn/...)");
  const content = await db.content.findUniqueOrThrow({ where: { id: contentId } });
  // Sub_id1 = mã nội dung (anh điền khi tạo Custom Link) để báo cáo CSV khớp đơn/click về đúng video.
  const subIds = content.code ? [content.code] : [];
  const link = await db.affiliateLink.upsert({
    where: { shortLink: u },
    create: { source: "MANUAL", productId: content.productId, campaignId: content.campaignId, shortLink: u, subIds },
    update: { subIds },
  });
  await log("link.manual", { contentId, shortLink: u }, "AFFILIATE");
  return link;
}
