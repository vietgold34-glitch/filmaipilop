import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { authHeader, sign } from "../src/shopee/client.js";
import { buildSubIds, parseSubIds, passesFilters, score } from "../src/scoring.js";
import { parseShopeeCsv } from "../src/importCsv.js";
import { mapStatus } from "../src/jobs/reports.js";
import { offerToProduct } from "../src/jobs/products.js";
import { extractJson } from "../src/llm.js";

describe("shopee signature", () => {
  it("is sha256(appId+ts+payload+secret)", () => {
    const expected = createHash("sha256").update("123" + "1700000000" + '{"query":"x"}' + "sec").digest("hex");
    expect(sign("123", 1700000000, '{"query":"x"}', "sec")).toBe(expected);
    expect(authHeader("123", 1700000000, '{"query":"x"}', "sec")).toBe(
      `SHA256 Credential=123, Timestamp=1700000000, Signature=${expected}`,
    );
  });
});

describe("scoring", () => {
  const f = { minRating: 4.7, minPriceVnd: 80_000, maxPriceVnd: 600_000 };
  const base = { priceVnd: 200_000, commissionRate: 0.08, isXtra: false, rating: 4.9, sales: 5000 };
  it("filters by price, rating, commission", () => {
    expect(passesFilters(base, f)).toBe(true);
    expect(passesFilters({ ...base, priceVnd: 50_000 }, f)).toBe(false);
    expect(passesFilters({ ...base, rating: 4.2 }, f)).toBe(false);
    expect(passesFilters({ ...base, commissionRate: 0 }, f)).toBe(false);
  });
  it("ranks higher commission, more sales and Xtra above", () => {
    expect(score({ ...base, commissionRate: 0.12 })).toBeGreaterThan(score(base));
    expect(score({ ...base, sales: 50_000 })).toBeGreaterThan(score(base));
    expect(score({ ...base, isXtra: true })).toBeGreaterThan(score(base));
  });
  it("subIds are a-z0-9 and round-trip via utmContent", () => {
    const ids = buildSubIds("Tết-2027", "SHOPEE_VIDEO", "ckx_12AB", "A");
    expect(ids).toEqual(["tt2027", "shopeevideo", "ckx12ab", "a"]);
    expect(parseSubIds(ids.join("-"))).toEqual(ids);
  });
});

describe("offer mapping", () => {
  it("converts API strings to numbers", () => {
    const p = offerToProduct({
      itemId: 1, shopId: 2, productName: "Bình giữ nhiệt", imageUrl: "i", productLink: "https://shopee.vn/x",
      offerLink: "o", priceMin: "189000", priceMax: "199000", commissionRate: "0.07", sales: 1200, ratingStar: "4.8",
    });
    expect(p).toMatchObject({ priceVnd: 189000, commissionRate: 0.07, rating: 4.8, shopeeItemId: "1", shopeeShopId: "2" });
  });
});

describe("csv import", () => {
  it("parses Vietnamese export headers with BOM", () => {
    const csv = "﻿ID đơn hàng,Trạng thái đặt hàng,Thời Gian Đặt Hàng,Giá trị đơn hàng (₫),Tổng hoa hồng đơn hàng(₫),Sub_id1,Sub_id2\n" +
      '2412ABC,Hoàn thành,2026-12-01 10:00:00,"189,000",13230,sac,shopeevideo\n';
    const [r] = parseShopeeCsv(csv);
    expect(r).toMatchObject({ orderId: "2412ABC", amountVnd: 189000, commissionVnd: 13230, subIds: ["sac", "shopeevideo"] });
    expect(mapStatus(r.status)).toBe("COMPLETED");
  });
  it("explains missing columns", () => {
    expect(() => parseShopeeCsv("a,b\n1,2\n")).toThrow(/Không thấy cột mã đơn/);
  });
});

describe("llm json", () => {
  it("extracts JSON from chatty output", () => {
    expect(extractJson<{ hook: string }>('Đây: {"hook":"x"} xong')).toEqual({ hook: "x" });
  });
});

import { falRun } from "../src/video/aiScene.js";
import { shopTypeLabel } from "../src/jobs/products.js";

describe("ai scene + trust", () => {
  it("falRun submits, polls and returns the result", async () => {
    process.env.FAL_KEY = "k";
    delete process.env.FAL_QUEUE_BASE;
    const seen: string[] = [];
    const fake = (async (url: string, init?: any) => {
      seen.push(`${init?.method ?? "GET"} ${url}`);
      if (init?.method === "POST") return new Response(JSON.stringify({ status_url: "s", response_url: "r" }));
      if (url === "s") return new Response(JSON.stringify({ status: seen.filter((x) => x.endsWith(" s")).length > 1 ? "COMPLETED" : "IN_QUEUE" }));
      return new Response(JSON.stringify({ images: [{ url: "img" }] }));
    }) as typeof fetch;
    const out = await falRun<{ images: { url: string }[] }>("m/x", { prompt: "p" }, fake, 1);
    expect(out.images[0].url).toBe("img");
    expect(seen[0]).toBe("POST https://queue.fal.run/m/x");
  });
  it("maps shop types", () => {
    expect(shopTypeLabel([1, 4])).toBe("MALL");
    expect(shopTypeLabel([4])).toBe("PREFERRED_PLUS");
    expect(shopTypeLabel([])).toBeNull();
  });
});

import { fallbackShots, keyframePrompt } from "../src/video/director.js";

describe("video director", () => {
  it("fallback plan varies camera and keeps the product visible", () => {
    const shots = fallbackShots(2);
    expect(shots).toHaveLength(2);
    expect(new Set(shots.map((s) => s.camera)).size).toBe(2);
  });
  it("keyframe prompt pins same person + exact product + scene", () => {
    const p = keyframePrompt("Bình giữ nhiệt", fallbackShots(1)[0]);
    expect(p).toContain("SAME person from image 1");
    expect(p).toContain("EXACT product from image 2");
    expect(p).toMatch(/Camera: medium close-up/);
  });
});

import { normaliseScript, CTA_VOICE } from "../src/jobs/content.js";

describe("viral script structure", () => {
  const sc = (voice: string, role?: any) => ({ role, voice, setting: "s", camera: "c", surroundings: "x", action: "a", motion: "m" });
  it("keeps hook first and cta last when present", () => {
    const r = normaliseScript({ hook: "H", caption: "", hashtags: [], scenes: [sc("Hook?", "hook"), sc("Thân"), sc("Bấm giỏ hàng", "cta")] });
    expect(r.scenes.map((x) => x.role)).toEqual(["hook", "body", "cta"]);
    expect(r.script).toBe("Hook? Thân Bấm giỏ hàng");
  });
  it("adds a hook and a CTA when the LLM forgets them", () => {
    const r = normaliseScript({ hook: "Nước nóng tới chiều?", caption: "", hashtags: [], scenes: [sc("Thân 1"), sc("Thân 2")] });
    expect(r.scenes[0]).toMatchObject({ role: "hook", voice: "Nước nóng tới chiều?" });
    expect(r.scenes.at(-1)).toMatchObject({ role: "cta", voice: CTA_VOICE });
    expect(r.scenes).toHaveLength(4);
  });
});

import { parseShopeeUrl, resolveShopeeUrl } from "../src/jobs/products.js";

describe("shopee links", () => {
  it("parses common product URL shapes", () => {
    expect(parseShopeeUrl("https://shopee.vn/Binh-giu-nhiet-500ml-i.123456.987654321?sp_atk=x")).toEqual({ shopId: "123456", itemId: "987654321" });
    expect(parseShopeeUrl("https://shopee.vn/product/123/456")).toEqual({ shopId: "123", itemId: "456" });
    expect(parseShopeeUrl("https://shopee.vn/shopname/123/456?x=1")).toEqual({ shopId: "123", itemId: "456" });
    expect(parseShopeeUrl("https://shopee.vn/x?shopid=1&itemid=2")).toEqual({ shopId: "1", itemId: "2" });
    expect(parseShopeeUrl("https://example.com/a")).toBeNull();
  });
  it("follows short links via redirect headers only", async () => {
    const fake = (async (u: string) =>
      new Response(null, { status: 302, headers: { location: u.includes("s.shopee.vn") ? "https://shopee.vn/A-i.11.22" : "" } })) as typeof fetch;
    expect(await resolveShopeeUrl("https://s.shopee.vn/abc", fake)).toBe("https://shopee.vn/A-i.11.22");
  });
});

import { nameFromUrl } from "../src/jobs/products.js";
describe("nameFromUrl", () => {
  it("reads the product name from the Shopee slug", () => {
    expect(nameFromUrl("https://shopee.vn/H%E1%BA%A1t-Size-Tr%E1%BB%99n-%C4%90%C3%A1-i.123.456?sp_atk=x")).toBe("Hạt Size Trộn Đá");
    expect(nameFromUrl("https://shopee.vn/product/123/456")).toBe("");
  });
});

import { startUrl } from "../src/social/oauth.js";
describe("oauth", () => {
  it("builds consent URLs with offline access (YouTube) and PKCE (TikTok)", () => {
    process.env.YT_CLIENT_ID = "yt"; process.env.YT_CLIENT_SECRET = "s";
    process.env.TIKTOK_CLIENT_KEY = "tk"; process.env.TIKTOK_CLIENT_SECRET = "s";
    const y = new URL(startUrl("youtube"));
    expect(y.searchParams.get("access_type")).toBe("offline");
    expect(y.searchParams.get("redirect_uri")).toBe("http://localhost:3100/oauth/youtube/callback");
    const t = new URL(startUrl("tiktok"));
    expect(t.searchParams.get("client_key")).toBe("tk");
    expect(t.searchParams.get("scope")).toContain("video.upload");
    expect(t.searchParams.get("code_challenge")).toMatch(/^[0-9a-f]{64}$/);
  });
});

import { ruleIssues } from "../src/agents/radio.js";
import { startOfDayVN } from "../src/budget.js";
describe("bộ đàm + trần chi phí", () => {
  it("QA bắt lỗi luật cứng", () => {
    expect(ruleIssues("Tôi đã dùng và thấy rẻ nhất")).toHaveLength(2);
    expect(ruleIssues("Bấm giỏ hàng để xem giá")).toHaveLength(0);
  });
  it("đầu ngày theo giờ VN", () => {
    expect(startOfDayVN(new Date("2026-12-10T19:30:00Z")).toISOString()).toBe("2026-12-10T17:00:00.000Z");
    expect(startOfDayVN(new Date("2026-12-10T16:30:00Z")).toISOString()).toBe("2026-12-09T17:00:00.000Z");
  });
});

import { bestHook, scoreHook } from "../src/hookScore.js";
describe("chấm hook yt-script", () => {
  it("hook cụ thể, gọi người xem, tò mò thắng hook sáo rỗng", () => {
    const good = "Chị em mặc váy bó đừng mắc lỗi này, vì sao 12.000 người chọn?";
    const bad = "Sản phẩm tuyệt vời đỉnh cao";
    expect(scoreHook(good).total).toBeGreaterThan(scoreHook(bad).total);
    expect(scoreHook(bad).verdict).toBe("YẾU");
    expect(bestHook([{ text: bad }, { text: good }])!.text).toBe(good);
  });
});

import { aiScenes, estimateVnd } from "../src/video/mode.js";
describe("chế độ video", () => {
  it("hook / 50-50 / 100%", () => {
    expect(aiScenes("hook", 8).clips).toEqual([0]);
    expect(aiScenes("half", 8).clips).toEqual([0, 2, 4, 6]);
    expect(aiScenes("full", 8).clips).toHaveLength(8);
    expect(estimateVnd("full", 8).totalVnd).toBeGreaterThan(estimateVnd("half", 8).totalVnd);
  });
});

import { gwFetch, stats } from "../src/gateway.js";
describe("API gateway", () => {
  it("thử lại khi 503 rồi thành công", async () => {
    let n = 0;
    const fake = (async () => new Response("x", { status: ++n === 1 ? 503 : 200, headers: { "retry-after": "0.01" } })) as unknown as typeof fetch;
    const res = await gwFetch("sheets", fake)("http://x");
    expect(res.status).toBe(200);
    expect(stats.sheets!.retried).toBe(1);
  });
});

import { newCode } from "../src/library.js";
describe("kho nội dung", () => {
  it("ID video duy nhất theo ngày VN", () => {
    expect(newCode(new Date("2026-12-10T20:00:00Z"))).toMatch(/^SAC-261211-[A-Z0-9]{4}$/);
  });
});

import { googleTrends, parseTrendsCsv, trendScore } from "../src/trends.js";
import { keywordFromName } from "../src/jobs/analyze.js";
describe("Market Intelligence", () => {
  it("điểm xu hướng: tăng thì cao hơn giảm", () => {
    expect(trendScore([10, 10, 10, 10, 40, 40]).momentum).toBe(300);
    expect(trendScore([40, 40, 40, 40, 10, 10]).score).toBeLessThan(trendScore([10, 10, 10, 10, 40, 40]).score);
  });
  it("đọc CSV Google Trends", () => {
    const r = parseTrendsCsv("Danh mục: Tất cả\n\nTuần,áo định hình: (Việt Nam)\n2026-09-14,45\n2026-09-21,<1\n");
    expect(r).toEqual({ keyword: "áo định hình", series: [45, 0] });
  });
  it("gọi Google Trends 3 bước", async () => {
    const fake = (async (u: string) => {
      if (u.includes("/explore")) return new Response(`)]}'\n{"widgets":[{"id":"TIMESERIES","token":"t","request":{}}]}`);
      if (u.includes("/multiline")) return new Response(`)]}',\n{"default":{"timelineData":[{"value":[20]},{"value":[60]}]}}`);
      return new Response("", { headers: { "set-cookie": "NID=1; path=/" } });
    }) as unknown as typeof fetch;
    expect(await googleTrends("áo", "VN", "today 3-m", fake)).toEqual([20, 60]);
  });
  it("từ khóa từ tên shop", () => {
    expect(keywordFromName("[HÀNG MỚI] Áo định hình nữ cao cấp giảm eo")).toBe("áo định hình nữ");
  });
});

import { speakable } from "../src/agents/radio.js";
describe("đọc giọng Việt", () => {
  it("phiên âm từ tiếng Anh", () => {
    expect(speakable("QA bác hook, CEO xem video trên TikTok, hoa hồng 28.5k, giá 190.000đ [BẢO HÀNH]")).toBe("kiểm duyệt bác câu mở đầu, giám đốc xem vi đi ô trên tíc tốc, hoa hồng 28 phẩy 5 nghìn, giá 190000 đồng");
  });
});

import { noAccent, unaccentedRuns } from "../src/agents/radio.js";
describe("có dấu / không dấu", () => {
  it("tìm cụm không dấu, giữ khóa không dấu", () => {
    expect(unaccentedRuns("Tab Kich ban đã có ao dinh hinh, Base Primer")).toEqual(["Kich ban", "ao dinh hinh"]);
    expect(speakable("4.8 sao")).toBe("4 phẩy 8 sao");
    expect(noAccent("Áo định hình")).toBe("ao dinh hinh");
  });
});
