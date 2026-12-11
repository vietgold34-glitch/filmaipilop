import { db, log } from "../db.js";
import { chat, extractJson } from "../llm.js";
import { qaReview, say } from "../agents/radio.js";
import { memoryFacts, remember } from "../agents/memory.js";
import { newCode, saveScriptVersion } from "../library.js";
import { bestHook, scoreHook } from "../hookScore.js";

const QA_ROUNDS = Number(process.env.QA_ROUNDS ?? 2);
const AUTO_APPROVE = process.env.AUTO_APPROVE === "1";

const SYSTEM = `Bạn là biên kịch video viral 60 giây bán hàng tiếng Việt cho Shopee Video, Facebook Reels, TikTok.
Viết trung thực: không bịa công dụng, không hứa hẹn y tế, không nói "rẻ nhất". Chỉ dùng thông tin được cung cấp.
KHÔNG viết ở ngôi người đã dùng ("tôi đã dùng", "mình xài thử thấy"): người dẫn là người giới thiệu, dẫn chứng bằng số sao, lượt bán, loại shop.
KHÔNG nói thời gian giao hàng cụ thể; chỉ được nói "giao qua Shopee, đổi trả theo chính sách Shopee".
Cấu trúc viral 60 giây, 8-10 cảnh, mỗi cảnh 5-8 giây, tổng lời đọc 140-170 từ:
1) Hook 0-3s gây tò mò/chạm nỗi đau; 2) vấn đề quen thuộc; 3) sản phẩm xuất hiện như giải pháp; 4-6) 3 điểm nổi bật cho thấy cách dùng thật (cầm, mở, dùng); 7) bằng chứng: số sao, lượt bán, loại shop; 8) mua có yên tâm không: giao và đổi trả qua Shopee; 9) kêu gọi bấm giỏ hàng.
BẮT BUỘC: cảnh 1 là HOOK (role "hook"): lời đọc 6-14 từ, nói trong 3 giây, hình ảnh mạnh nhất.
HOOK theo skill yt-script: 3 giây đầu là toàn bộ công việc. Hook phải (a) nói ngay sản phẩm giải quyết chuyện gì, (b) mở một câu hỏi người xem chưa đóng được, (c) cho thấy phần thưởng có thật trong 5 giây đầu. Một ý duy nhất, cụ thể thắng to tát (có số, tên, tình huống), gọi đúng người xem (bạn/chị em/mẹ bỉm...) trong 6 từ đầu, nêu cái giá nếu cứ làm như cũ. Không mở đầu bằng chào hỏi hay xin follow. Tránh từ sáo rỗng: tuyệt vời, đỉnh cao, siêu phẩm, thần thánh, bí mật.
Viết 5 hook theo 5 công thức KHÁC NHAU trong danh sách: Con số (chỉ số có trong thông tin), Sai lầm (gọi tên lỗi người xem đang mắc), Lật ngược số đông, Tiết lộ, Đồng hồ (thời gian thật), Câu hỏi (đúng câu người xem gõ tìm), Trước-Sau, Cảnh báo (cái giá sắp trả), Danh sách, Bằng chứng (số sao/lượt bán thật), A vs B, Gọi đích danh.
CẤM công thức "Tôi đã thử", "Kết quả người khác", "Người trong cuộc" (sẽ thành bịa trải nghiệm hoặc bịa nguồn).
Nhịp sau hook: cảnh 2 là câu bẻ lái nói video sẽ cho xem gì rồi làm luôn; thân bài mỗi cảnh một ý; có cảnh TRẢ THƯỞNG giao đúng thứ hook đã hứa; kết bằng MỘT lời kêu gọi duy nhất.
BẮT BUỘC: cảnh cuối là CTA (role "cta"): kêu gọi bấm giỏ hàng/link bên dưới để xem giá và đánh giá, hình người dẫn chỉ xuống dưới.
Mỗi cảnh có hình ảnh khác nhau (đổi góc máy/bối cảnh) để giữ người xem.
Trả về DUY NHẤT JSON:
{"hooks": [{"formula": string, "text": string}] (đúng 5), "hook": string (hook bạn chọn), "caption": string (<= 150 ký tự), "hashtags": string[] (3-5, không dấu #),
 "scenes": [{"role": "hook"|"body"|"cta", "voice": string (lời đọc tiếng Việt của cảnh), "setting": string (English, nơi chốn cụ thể), "camera": string (English, cỡ cảnh + góc máy), "surroundings": string (English, 3-5 đồ vật, ánh sáng), "action": string (English, người dẫn làm gì với sản phẩm, sản phẩm thấy rõ), "motion": string (English, chuyển động máy + chủ thể trong 5 giây)}]}`;

export interface SceneIn {
  role?: "hook" | "body" | "cta";
  voice: string;
  setting: string;
  camera: string;
  surroundings: string;
  action: string;
  motion: string;
}

export interface Script {
  hook: string;
  hooks?: { formula?: string; text: string }[];
  script?: string;
  caption: string;
  hashtags: string[];
  scenes?: SceneIn[];
}

export const CTA_VOICE = "Bấm vào giỏ hàng bên dưới để xem giá và đánh giá thật nhé!";

/** Normalise LLM output: script = all scene voices; drop scenes without a voice line. */
export function normaliseScript(s: Script): Required<Pick<Script, "hook" | "caption" | "hashtags">> & { script: string; scenes: SceneIn[] } {
  // Chấm 5 hook theo yt-script, giữ hook điểm cao nhất (so cả hook LLM tự chọn).
  const best = bestHook([...(s.hooks ?? []), ...(s.hook ? [{ formula: "tự chọn", text: s.hook }] : [])]);
  if (best) s.hook = best.text.trim();
  const scenes = (s.scenes ?? []).filter((x) => x && typeof x.voice === "string" && x.voice.trim());
  if (best && s.hooks?.length && scenes[0]?.role === "hook") scenes[0].voice = s.hook;
  if (scenes.length) {
    // Guarantee a hook opening and a CTA ending even if the LLM forgot them.
    if (scenes[0].role !== "hook") {
      scenes.unshift({ ...scenes[0], role: "hook", voice: s.hook || scenes[0].voice.split(/[.!?]/)[0], camera: "extreme close-up, eye level", motion: "fast push-in to the presenter holding the product" });
    }
    const last = scenes[scenes.length - 1];
    if (last.role !== "cta") {
      scenes.push({ ...last, role: "cta", voice: CTA_VOICE, action: "presenter smiles and points down toward the shopping cart button", motion: "slow push-in, presenter points down" });
    }
    scenes.forEach((x, i) => (x.role = i === 0 ? "hook" : i === scenes.length - 1 ? "cta" : x.role === "hook" || x.role === "cta" ? "body" : x.role ?? "body"));
  }
  const script = scenes.length ? scenes.map((x) => x.voice.trim()).join(" ") : (s.script ?? "");
  if (!script) throw new Error("LLM không trả kịch bản");
  return { hook: s.hook ?? "", caption: s.caption ?? "", hashtags: s.hashtags ?? [], script, scenes };
}

const SHOP_LABEL: Record<string, string> = { MALL: "Shopee Mall", PREFERRED: "Shop Yêu thích", PREFERRED_PLUS: "Shop Yêu thích+" };
export const shopLabel = (t?: string | null) => (t ? SHOP_LABEL[t] ?? null : null);

export function productBrief(p: { name: string; priceVnd: number; rating: number | null; sales: number | null; shopType?: string | null }) {
  return [
    `Sản phẩm: ${p.name}`,
    p.priceVnd > 0 ? `Giá: ${p.priceVnd.toLocaleString("vi-VN")}đ` : "Giá: chưa rõ (không nhắc số tiền cụ thể)",
    p.rating ? `Đánh giá: ${p.rating}/5` : "",
    p.sales ? `Đã bán: ${p.sales}` : "",
    shopLabel(p.shopType) ? `Shop: ${shopLabel(p.shopType)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** content.script — write a draft script for each SELECTED product without content. */
export async function writeScripts(limit = 10, productId?: string) {
  const products = await db.product.findMany({ where: { status: "SELECTED", contents: { none: {} }, ...(productId ? { id: productId } : {}) }, take: limit });
  const made = [];
  for (const p of products) {
    const brief = `${productBrief(p)}\n\nBỘ NHỚ CHUNG:\n${await memoryFacts(p.id)}`;
    const first = extractJson<Script>(await chat(SYSTEM, brief, "content.script"));
    let s = normaliseScript(first);
    // Mọi bản nháp (kể cả bản bị QA bác) lưu vào Kho nội dung như các phiên bản.
    const drafts: { s: typeof s; hooks: Script["hooks"]; note: string }[] = [{ s, hooks: first.hooks, note: "bản đầu" }];
    // QA soát trước khi tốn tiền làm video; được bác và trả về Nội dung sửa, tối đa QA_ROUNDS vòng.
    const kw = p.trendKeyword ?? p.name.replace(/\[[^\]]*\]/g, "").slice(0, 30);
    const hs0 = scoreHook(s.hook);
    await say("CONTENT", "QA", "REPORT", `em vừa viết xong kịch bản ${kw} với câu mở đầu "${s.hook}", em tự chấm ${hs0.total} điểm. Chị kiểm duyệt giúp em.`, p.id, "Chấm các câu mở đầu theo yt-script, giữ câu điểm cao nhất rồi nhờ kiểm duyệt.");
    let qa = await qaReview(brief, s);
    for (let round = 1; !qa.pass && round <= QA_ROUNDS; round++) {
      await say("QA", "CONTENT", "CRITIQUE", qa.line, undefined, qa.think);
      for (const i of qa.issues) await remember("QA", "qa.issue", i);
      const raw = await chat(SYSTEM, `${brief}\n\nPhòng QA bác bản trước vì: ${qa.issues.join("; ")}. Viết lại sửa đúng các lỗi đó. Thêm trường "think": suy nghĩ nội tâm của bạn về góp ý (<= 20 từ) và "reply": câu bạn (Linh, xưng em) đáp lại chị Lan bên kiểm duyệt (<= 25 từ).`, "content.rewrite");
      const fixed = extractJson<Script & { reply?: string; think?: string }>(raw);
      s = normaliseScript(fixed);
      drafts.push({ s, hooks: fixed.hooks, note: `sửa vòng ${round} theo QA: ${qa.issues.join("; ")}` });
      await say("CONTENT", "QA", "REPLY", `${fixed.reply || "em sửa theo góp ý rồi."} Câu mở đầu mới là "${s.hook}", chị soát lại giúp em.`, undefined, fixed.think);
      qa = await qaReview(brief, s);
    }
    const c = await db.content.create({
      data: {
        productId: p.id, code: newCode(), hook: s.hook, script: s.script, caption: s.caption, hashtags: s.hashtags,
        shotPlan: s.scenes.length ? (s.scenes as object[]) : undefined,
        rejectReason: qa.pass ? null : `QA chưa đạt: ${qa.issues.join("; ")}`,
      },
    });
    for (const d of drafts) await saveScriptVersion(c.id, d.s, (d.hooks ?? []).map((h) => ({ ...h, score: scoreHook(h.text).total })), d.note);
    await say("QA", qa.pass ? "CEO" : "CONTENT", qa.pass ? "REPORT" : "CRITIQUE",
      qa.pass ? `kịch bản ${kw} của Linh, câu mở đầu "${s.hook}", đã đạt kiểm duyệt. ${AUTO_APPROVE ? "Theo luật tự duyệt, em chuyển phòng Video dựng luôn." : "Anh duyệt giúp em."}` : `${qa.line} Bản này chị đánh dấu chưa đạt.`, c.id, qa.think);
    // AUTO_APPROVE=1: QA đạt là tự duyệt và giao dựng video (Remotion miễn phí, không gọi fal) để dây chuyền chạy liền mạch.
    if (qa.pass && AUTO_APPROVE) await approve(c.id, true);
    made.push(c);
  }
  await log("content.script", { made: made.length }, "CONTENT");
  if (made.length) await say("CONTENT", "CEO", "REPORT", `Phòng Nội dung xong ${made.length} kịch bản hôm nay, đã qua QA soát.`, undefined, `${made.filter((x) => !x.rejectReason).length}/${made.length} bản QA cho đạt, báo CEO duyệt.`);
  return made;
}

/** Human approval gate: nothing is published without approvedAt. */
export async function approve(contentId: string, approve: boolean, reason?: string) {
  const c = await db.content.update({
    where: { id: contentId },
    data: approve
      ? { status: "APPROVED", approvedAt: new Date(), rejectReason: null }
      : { status: "REJECTED", rejectReason: reason ?? "" },
  });
  // Dây chuyền: CEO duyệt kịch bản là giao phòng Video dựng ngay (không chờ ai bấm thêm).
  if (approve) {
    await (await import("../queue.js")).enqueue("video.render", { contentId }).catch(() => {});
    await (await import("../agents/radio.js")).say("CEO", "VIDEO", "REMIND", `anh duyệt kịch bản ${c.code ?? ""} rồi, dựng video ngay cho anh.`).catch(() => {});
  }
  return c;
}
