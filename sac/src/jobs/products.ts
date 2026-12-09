import { config } from "../config.js";
import { db, log } from "../db.js";
import { productOffers, type ProductOffer } from "../shopee/api.js";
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
