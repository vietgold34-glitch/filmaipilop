import { gql } from "./client.js";

export interface ProductOffer {
  itemId: number;
  shopId: number;
  productName: string;
  imageUrl: string;
  productLink: string;
  offerLink: string;
  priceMin: string;
  priceMax: string;
  commissionRate: string; // "0.05" = 5%
  sales: number;
  ratingStar: string;
  shopName?: string;
  shopType?: number[];
}

const PRODUCT_OFFERS = `
query ($keyword: String, $sortType: Int, $page: Int, $limit: Int) {
  productOfferV2(keyword: $keyword, sortType: $sortType, page: $page, limit: $limit) {
    nodes { itemId shopId productName imageUrl productLink offerLink priceMin priceMax commissionRate sales ratingStar shopName shopType }
    pageInfo { page limit hasNextPage }
  }
}`;

/** sortType 2 = most sold, 5 = highest commission (per Shopee docs). */
export async function productOffers(keyword: string, page = 1, limit = 50, sortType = 2) {
  const data = await gql<{ productOfferV2: { nodes: ProductOffer[]; pageInfo: { hasNextPage: boolean } } }>(
    PRODUCT_OFFERS,
    { keyword, sortType, page, limit },
  );
  return data.productOfferV2;
}

const PRODUCT_BY_ID = `
query ($shopId: Int64, $itemId: Int64) {
  productOfferV2(shopId: $shopId, itemId: $itemId, limit: 1) {
    nodes { itemId shopId productName imageUrl productLink offerLink priceMin priceMax commissionRate sales ratingStar shopName shopType }
  }
}`;

export async function productById(shopId: string, itemId: string): Promise<ProductOffer | null> {
  const data = await gql<{ productOfferV2: { nodes: ProductOffer[] } }>(PRODUCT_BY_ID, { shopId: Number(shopId), itemId: Number(itemId) });
  return data.productOfferV2.nodes[0] ?? null;
}

const SHORT_LINK = `
mutation ($originUrl: String!, $subIds: [String]) {
  generateShortLink(input: { originUrl: $originUrl, subIds: $subIds }) { shortLink }
}`;

export async function generateShortLink(originUrl: string, subIds: string[]) {
  const data = await gql<{ generateShortLink: { shortLink: string } }>(SHORT_LINK, { originUrl, subIds: subIds.slice(0, 5) });
  return data.generateShortLink.shortLink;
}

export interface ConversionNode {
  conversionId: string;
  purchaseTime: number;
  totalCommission: string;
  utmContent: string; // subIds joined by "-"
  orders: { orderId: string; orderStatus: string; items: { itemId: number; actualAmount: string; itemTotalCommission: string }[] }[];
}

const CONVERSIONS = `
query ($start: Int64, $end: Int64, $scrollId: String, $limit: Int) {
  conversionReport(purchaseTimeStart: $start, purchaseTimeEnd: $end, scrollId: $scrollId, limit: $limit) {
    nodes { conversionId purchaseTime totalCommission utmContent
      orders { orderId orderStatus items { itemId actualAmount itemTotalCommission } } }
    pageInfo { scrollId hasNextPage }
  }
}`;

export async function* conversionReport(start: number, end: number) {
  let scrollId: string | undefined;
  for (let i = 0; i < 100; i++) {
    const data = await gql<{ conversionReport: { nodes: ConversionNode[]; pageInfo: { scrollId: string; hasNextPage: boolean } } }>(
      CONVERSIONS,
      { start, end, scrollId, limit: 500 },
    );
    yield* data.conversionReport.nodes;
    if (!data.conversionReport.pageInfo.hasNextPage) return;
    scrollId = data.conversionReport.pageInfo.scrollId;
  }
}
