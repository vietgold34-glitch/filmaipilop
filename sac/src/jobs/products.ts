import { gwFetch } from "../gateway.js";
import { config } from "../config.js";
import { db, log } from "../db.js";
import { productById, productOffers, type ProductOffer } from "../shopee/api.js";
import { shopeeConfigured } from "../config.js";
import { passesFilters, score } from "../scoring.js";

export function shopTypeLabel(t?: number[]): string | null {
  if (!t?.length) return null;
  if (t.includes(1)) return "MALL";
  if (t.includes(4)) return "PREFERRED_PLUS";
  if (t.includes(2)) return "PREFERRED";
  return null;
}

export function offerToProduct(o: ProductOffer) {
  const priceVnd = Math.round(Number(o.priceMin));
  return {
    shopeeItemId: String(o.itemId),
    shopeeShopId: String(o.shopId),
    name: o.productName,
    imageUrl: o.imageUrl,
    productUrl: o.productLink,
    priceVnd,
    commissionRate: Number(o.commissionRate),
    isXtra: false,
    rating: o.ratingStar ? Number(o.ratingStar) : null,
    sales: o.sales ?? null,
    shopType: shopTypeLabel(o.shopType),
    shopName: o.shopName ?? null,
  };
}

/** product.discover — pull offers for each active niche keyword from the Shopee Open API. */
export async function discover(pagesPerKeyword = 1) {
  if (!(await import("../config.js")).shopeeConfigured()) return "chế độ thủ công: thêm sản phẩm bằng link";
  const niches = await db.niche.findMany({ where: { active: true } });
  if (!niches.length) throw new Error("Chưa có ngách nào. Chạy: npm run sac -- niche add <tên> <từ khóa,...>");
  let saved = 0;
  for (const niche of niches) {
    for (const keyword of niche.keywords) {
      for (let page = 1; page <= pagesPerKeyword; page++) {
        const { nodes, pageInfo } = await productOffers(keyword, page);
        for (const o of nodes) {
          const p = offerToProduct(o);
          if (!passesFilters(p, config.filters)) continue;
          const row = await db.product.upsert({
            where: { shopeeShopId_shopeeItemId: { shopeeShopId: p.shopeeShopId, shopeeItemId: p.shopeeItemId } },
            create: { ...p, source: "SHOPEE_API", nicheId: niche.id },
            update: { priceVnd: p.priceVnd, commissionRate: p.commissionRate, rating: p.rating, sales: p.sales, shopType: p.shopType },
          });
          await db.productSnapshot.create({
            data: { productId: row.id, priceVnd: p.priceVnd, commissionRate: p.commissionRate, sales: p.sales },
          });
          saved++;
        }
        if (!pageInfo.hasNextPage) break;
      }
    }
  }
  await log("product.discover", { saved }, "PRODUCT");
  return saved;
}

/** product.score — score NEW products and select today's top picks. */
export async function scoreAndSelect(limit = config.filters.dailyPicks) {
  const fresh = await db.product.findMany({ where: { status: "NEW" } });
  for (const p of fresh) await db.product.update({ where: { id: p.id }, data: { score: score(p) } });
  const top = await db.product.findMany({ where: { status: "NEW" }, orderBy: { score: "desc" }, take: limit });
  await db.product.updateMany({ where: { id: { in: top.map((t) => t.id) } }, data: { status: "SELECTED" } });
  await log("product.score", { scored: fresh.length, selected: top.length }, "PRODUCT");
  return top;
}

/** Shop + item ids from any Shopee product URL: /Name-i.SHOP.ITEM, /product/SHOP/ITEM, /SHOP/ITEM, or ?shopid=&itemid=. */
export function parseShopeeUrl(url: string): { shopId: string; itemId: string } | null {
  const u = url.trim();
  const m =
    u.match(/-i\.(\d+)\.(\d+)/) ??
    u.match(/shopee\.vn\/(?:product|universal-link\/product)\/(\d+)\/(\d+)/) ??
    u.match(/shopee\.vn\/[^/?#]+\/(\d+)\/(\d+)/) ??
    (() => {
      const q = u.match(/[?&]shopid=(\d+)/i), i = u.match(/[?&]itemid=(\d+)/i);
      return q && i ? ([u, q[1], i[1]] as unknown as RegExpMatchArray) : null;
    })();
  return m ? { shopId: m[1], itemId: m[2] } : null;
}

/** Follow a short link (s.shopee.vn / shp.ee) one redirect at a time, without loading the page. */
export async function resolveShopeeUrl(url: string, fetchImpl: typeof fetch = gwFetch("shopee")): Promise<string> {
  let cur = url.trim();
  for (let i = 0; i < 5 && !parseShopeeUrl(cur); i++) {
    if (!/^https?:\/\/(s\.shopee\.vn|shp\.ee|shope\.ee|vn\.shp\.ee)\//.test(cur)) break;
    const res = await fetchImpl(cur, { redirect: "manual" });
    const next = res.headers.get("location");
    if (!next) break;
    cur = new URL(next, cur).toString();
  }
  return cur;
}

/** Product name from the URL slug: "/Hạt-Size-Trộn-i.1.2" → "Hạt Size Trộn". Empty for /product/S/I links. */
export function nameFromUrl(url: string): string {
  try {
    const path = new URL(url.trim()).pathname;
    const m = path.match(/^\/(.+?)-i\.\d+\.\d+/);
    if (!m) return "";
    return decodeURIComponent(m[1]).replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  } catch {
    return "";
  }
}

export interface ManualProduct {
  name?: string;
  priceVnd?: number;
  imageUrl?: string;
  commissionPct?: number;
  rating?: number;
  sales?: number;
}

/** CEO pastes a Shopee link: fetch details + commission from the Open API, or use the fields typed by hand. Then queue a script. */
export async function addProductFromUrl(url: string, manual: ManualProduct = {}, opts: { script?: boolean } = {}) {
  const full = await resolveShopeeUrl(url);
  const ids = parseShopeeUrl(full);
  if (!ids) throw new Error("Không đọc được mã sản phẩm từ link. Dán link trang sản phẩm Shopee (có dạng ...-i.123.456).");
  type ProductData = Omit<ReturnType<typeof offerToProduct>, "sales" | "rating" | "imageUrl"> & { sales: number | null; rating: number | null; imageUrl: string | null };
  let data: ProductData | null = null;
  let source: "SHOPEE_API" | "MANUAL" = "MANUAL";
  if (shopeeConfigured()) {
    const offer = await productById(ids.shopId, ids.itemId);
    if (offer) {
      data = offerToProduct(offer);
      source = "SHOPEE_API";
    }
  }
  if (!data) {
    // Without the API only the link is required: the name comes from the URL slug; price and image can be added later.
    const name = manual.name || nameFromUrl(url) || nameFromUrl(full);
    if (!name) {
      throw new Error(
        shopeeConfigured()
          ? "Shopee API không trả sản phẩm này (có thể không có hoa hồng). Điền tay tên sản phẩm để tiếp tục."
          : "Link này không có tên sản phẩm: điền tay tên sản phẩm.",
      );
    }
    manual = { ...manual, name };
    data = {
      shopeeItemId: ids.itemId,
      shopeeShopId: ids.shopId,
      name,
      imageUrl: manual.imageUrl ?? null,
      productUrl: `https://shopee.vn/product/${ids.shopId}/${ids.itemId}`,
      priceVnd: Math.round(manual.priceVnd ?? 0),
      commissionRate: (manual.commissionPct ?? 0) / 100,
      isXtra: false,
      rating: manual.rating ?? null,
      sales: manual.sales ?? null,
      shopType: null,
      shopName: null,
    };
  }
  const d: ProductData = data;
  const product = await db.product.upsert({
    where: { shopeeShopId_shopeeItemId: { shopeeShopId: d.shopeeShopId, shopeeItemId: d.shopeeItemId } },
    create: { ...d, source, status: "SELECTED", score: score(d) },
    update: { ...d, status: "SELECTED", score: score(d) },
  });
  await log("product.add_url", { productId: product.id, source }, "PRODUCT");
  // Luồng phân tích: xu hướng + kết luận trước khi viết kịch bản. Bị kết luận BỎ thì không viết.
  const an = await (await import("./analyze.js")).analyzeProduct(product.id).catch(() => null);
  let contentId: string | undefined;
  if (opts.script !== false && an?.verdict !== "BỎ") {
    const { writeScripts } = await import("./content.js");
    contentId = (await writeScripts(1, product.id))[0]?.id;
    contentId ??= (await db.content.findFirst({ where: { productId: product.id }, orderBy: { createdAt: "desc" } }))?.id;
  }
  return { product, contentId };
}
