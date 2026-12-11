import { shopeeConfigured } from "../config.js";
import { db } from "../db.js";
import { discover, scoreAndSelect } from "./products.js";
import { writeScripts } from "./content.js";
import { rollup, syncConversions } from "./reports.js";
import { renderApproved } from "./video.js";
import { publish } from "../social/publish.js";

/** Job registry: each AI Employee's `jobTypes` point at these names. */
export const jobs: Record<string, (data: any) => Promise<unknown>> = {
  "product.discover": (d) => discover(d?.pages ?? 1),
  "product.score": (d) => scoreAndSelect(d?.limit),
  "content.script": (d) => writeScripts(d?.limit ?? 10, d?.productId),
  "report.sync": (d) => syncConversions(d?.days ?? 7),
  "video.render": (d) => renderApproved(d?.limit ?? 5, d?.contentId),
  "video.clips": async (d) => (await import("../video/director.js")).makeClips(d.contentId, (await import("../video/render.js")).PUBLIC_DIR),
  "social.publish": (d) => publish(d.contentId, d.platform),
  "video.keyframes": async (d) => (await import("../video/director.js")).makeKeyframes(d.contentId, (await import("../video/render.js")).PUBLIC_DIR, Boolean(d.redo)),
  "finance.rollup": (d) => rollup(d?.days ?? 31),
  // Morning pipeline: discover -> score -> scripts. Links are made per platform when content is approved.
  // Without a niche or Shopee API key the morning run still writes scripts for products added by link.
  "pipeline.morning": async () => ({
    discovered: shopeeConfigured() && (await db.niche.count({ where: { active: true } })) ? await discover(1) : "bỏ qua: chưa có ngách hoặc key Shopee",
    selected: await (async () => {
      const n = (await scoreAndSelect()).length;
      await (await import("../agents/radio.js")).say("PRODUCT", "CONTENT", "REPORT", n ? `Sáng nay chọn ${n} sản phẩm, giao phòng Nội dung viết kịch bản.` : "Sáng nay chưa có sản phẩm mới đạt chuẩn. Anh thêm sản phẩm bằng link giúp em.", undefined, `Lọc theo sao, giá, hoa hồng: ${n} sản phẩm đạt${shopeeConfigured() ? "" : ", chưa có API Shopee nên chỉ có hàng thêm bằng link"}.`);
      return n;
    })(),
    trends: (await (await import("./analyze.js")).refreshTrends(3)).length,
    scripts: (await writeScripts()).length,
  }),
  "pipeline.evening": async () => {
    // Không có Shopee API (Shopee từ chối cấp): bỏ qua kéo đơn tự động, đơn nhập tay/CSV vẫn được tính.
    const r = { orders: shopeeConfigured() ? await syncConversions(7) : "bỏ qua: chưa có key Shopee", ...(await rollup(31)) };
    // Phân tích nhắc nhở/chỉ trích các phòng trên bộ đàm, CEO chốt.
    const conversion = await (await import("../agents/conversion.js")).conversionReview().catch((e) => ({ error: String(e.message ?? e) }));
    return { ...r, conversion, radioLines: await (await import("../agents/radio.js")).eveningTalk() };
  },
  "sheets.sync": async () => (await import("../sheets.js")).syncSheets(),
  "product.analyze": async (d) => (await import("./analyze.js")).analyzeProduct(d.productId),
  "market.trends": async (d) => (await import("./analyze.js")).refreshTrends(d?.limit ?? 5),
  "system.backup": async () => (await import("../backup.js")).backup(),
  "conversion.review": async () => (await import("../agents/conversion.js")).conversionReview(),
  "radio.evening": async () => (await import("../agents/radio.js")).eveningTalk(),
};
