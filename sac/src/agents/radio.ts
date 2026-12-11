/**
 * Bộ đàm nội bộ: các phòng AI nói với nhau khi vận hành (báo cáo, chỉ trích, nhắc nhở).
 * Lời nói lưu ở AgentMessage, dashboard đọc thành giọng (Piper trên máy, không có thì giọng trình duyệt).
 */
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { db } from "../db.js";
import { chat, extractJson } from "../llm.js";
import { ATTR_VI, scoreHook } from "../hookScore.js";

export type Kind = "REPORT" | "CRITIQUE" | "REMIND" | "REPLY" | "ALERT";

/** Mỗi phòng một giọng: Piper dùng lengthScale (>1 chậm hơn) và model riêng nếu có RADIO_VOICE_<MÃ>; trình duyệt dùng pitch/rate. */
/** Mỗi phòng có một trưởng phòng cố định: tên, giới tính (để xưng hô anh/chị) và giọng. Nam giọng trầm, nữ giọng cao. */
export const SPEAKERS: Record<string, { name: string; person: string; female: boolean; lengthScale: number; pitch: number; rate: number }> = {
  CEO: { name: "Giám đốc", person: "Quân", female: false, lengthScale: 1.1, pitch: 0.7, rate: 0.95 },
  PRODUCT: { name: "Phân tích sản phẩm", person: "Hùng", female: false, lengthScale: 0.95, pitch: 0.8, rate: 1.1 },
  MARKET: { name: "Thị trường", person: "Mai", female: true, lengthScale: 1.02, pitch: 1.15, rate: 1.05 },
  CONTENT: { name: "Nội dung", person: "Linh", female: true, lengthScale: 1.0, pitch: 1.3, rate: 1.05 },
  VIDEO: { name: "Sản xuất video", person: "Tuấn", female: false, lengthScale: 0.9, pitch: 0.85, rate: 1.15 },
  QA: { name: "Kiểm duyệt", person: "Lan", female: true, lengthScale: 1.05, pitch: 1.05, rate: 1.0 },
  SOCIAL: { name: "Phân phối", person: "Vy", female: true, lengthScale: 0.92, pitch: 1.4, rate: 1.1 },
  AFFILIATE: { name: "Đường dẫn và theo dõi", person: "Nam", female: false, lengthScale: 1.0, pitch: 0.9, rate: 1.05 },
  FINANCE: { name: "Phân tích", person: "Hà", female: true, lengthScale: 1.08, pitch: 1.1, rate: 1.0 },
  CONVERSION: { name: "Tối ưu chuyển đổi", person: "Khoa", female: false, lengthScale: 0.97, pitch: 0.95, rate: 1.08 },
};
/** Cách gọi người nghe: "anh Quân", "chị Lan". Giám đốc gọi nhân viên bằng tên. */
export const callName = (from: string, to: string) => {
  const t = SPEAKERS[to]; if (!t) return "";
  return from === "CEO" ? t.person : `${t.female ? "chị" : "anh"} ${t.person}`;
};
/** Đại từ người nói tự xưng: giám đốc xưng anh, còn lại xưng em. */
export const self = (from: string) => (from === "CEO" ? (SPEAKERS.CEO.female ? "chị" : "anh") : "em");
const cap1 = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** Danh sách nhân sự cho prompt LLM. */
export const ROSTER = Object.entries(SPEAKERS).map(([c, v]) => `${c}: ${v.female ? "chị" : "anh"} ${v.person} (${v.name})`).join("; ");
export const CALL_RULE = `Mỗi câu nói với một người phải mở đầu bằng gọi thẳng tên người nghe, không thêm "ơi", không thêm anh/chị ở đầu (vd "Lan, em gửi chị kịch bản...", "Nam, viết kịch bản này cho anh"); người nói xưng "em", giám đốc xưng "anh". Nếu báo kết quả thì đọc lại ngắn gọn nội dung mình đã làm để người nghe nắm. Nhân sự: ${ROSTER}.`;
export const CODES = Object.keys(SPEAKERS);

const JOB_VI: Record<string, string> = {
  "pipeline.morning": "ca sáng (tìm hàng, viết kịch bản)", "pipeline.evening": "ca tối (kéo đơn, tính tiền)", "product.discover": "săn sản phẩm",
  "product.score": "chấm điểm sản phẩm", "content.script": "viết kịch bản", "video.keyframes": "tạo khung hình AI", "video.clips": "tạo clip AI hook",
  "video.render": "dựng video", "social.publish": "đăng bài", "report.sync": "kéo đơn hàng", "finance.rollup": "tính doanh thu", "radio.evening": "nhận xét cuối ngày", "sheets.sync": "ghi Google Sheets", "conversion.review": "soát phễu chuyển đổi", "product.analyze": "phân tích sản phẩm", "market.trends": "cập nhật xu hướng", "system.backup": "sao lưu dữ liệu",
};
/** Phòng nhận bàn giao sau mỗi việc: dây chuyền tìm hàng → kịch bản → QA → video → đăng → link → phân tích. */
const NEXT: Record<string, string> = { PRODUCT: "CONTENT", MARKET: "PRODUCT", CONTENT: "QA", VIDEO: "QA", QA: "SOCIAL", SOCIAL: "AFFILIATE", AFFILIATE: "FINANCE", FINANCE: "CONVERSION", CONVERSION: "CEO", CEO: "CEO" };
export const deptOfJob = (job: string, dept?: string | null) =>
  job.startsWith("video.") ? "VIDEO" : job.startsWith("social.") ? "SOCIAL" : job.startsWith("product.") ? "PRODUCT" : job.startsWith("content.") ? "CONTENT"
    : job.startsWith("conversion.") ? "CONVERSION" : job.startsWith("market.") ? "MARKET" : job.startsWith("pipeline.evening") || job.startsWith("report.") || job.startsWith("finance.") || job === "radio.evening" ? "FINANCE" : job === "pipeline.morning" ? "PRODUCT" : dept && CODES.includes(dept) ? dept : "CEO";
/** Tóm tắt kết quả job bằng tiếng Việt (không đọc tên trường tiếng Anh). */
const KEY_VI: Record<string, string> = { orders: "đơn", made: "bản", rendered: "video", rows: "dòng", added: "sản phẩm mới", videos: "video", selected: "sản phẩm chọn", scripts: "kịch bản", discovered: "sản phẩm tìm thấy", trends: "xu hướng", keyword: "từ khóa", verdict: "kết luận", backups: "bản sao lưu", radioLines: "câu nhận xét", queued: "việc xếp hàng" };
const brief = (r: unknown) => {
  if (r == null) return "xong";
  if (Array.isArray(r)) return `${r.length} mục`;
  if (typeof r === "object") {
    const parts = Object.entries(r as object).filter(([k, v]) => KEY_VI[k] && (typeof v !== "object" || Array.isArray(v))).slice(0, 3)
      .map(([k, v]) => (typeof v === "number" || Array.isArray(v) ? `${Array.isArray(v) ? v.length : v} ${KEY_VI[k]}` : `${KEY_VI[k]} ${String(v).slice(0, 40)}`));
    return parts.join(", ") || "xong";
  }
  return typeof r === "number" ? `${r} mục` : String(r).slice(0, 60);
};
export const jobVi = (job: string) => JOB_VI[job] ?? job.replace(/[._]/g, " ");

/** Quy tắc chung cho mọi lời thoại sẽ đọc thành giọng Việt. */
export const VI_ONLY = `Chỉ viết tiếng Việt, KHÔNG chen từ tiếng Anh (viết "câu mở đầu" thay hook, "kịch bản" thay script, "đường dẫn" thay link, "lời kêu gọi" thay CTA, "kiểm duyệt" thay QA, "giám đốc" thay CEO, "việc" thay job, "xu hướng" thay trend).`;

/** Phiên âm những từ tiếng Anh còn sót để giọng Việt đọc đúng. Chỉ dùng cho phần đọc, chữ hiển thị giữ nguyên. */
const SAY_VI: [RegExp, string][] = [
  [/(\d+)\s?s\b/g, "$1 giây"], [/\breviews?\b/gi, "đánh giá"], [/\bsize\b/gi, "cỡ"], [/\bsale\b/gi, "giảm giá"], [/\bfreeship\b/gi, "miễn phí giao hàng"], [/(giảm|sụt|tăng)\s*[-+](\d)/g, "$1 $2"],
  [/Google Trends/gi, "gu gồ chen"], [/Product Intelligence/gi, "phòng phân tích sản phẩm"], [/Market Intelligence/gi, "phòng thị trường"], [/Conversion Intelligence/gi, "phòng tối ưu chuyển đổi"],
  [/\bQA\b/g, "kiểm duyệt"], [/\bCEO\b/g, "giám đốc"], [/\bCTA\b/g, "lời kêu gọi"], [/\bCVR\b/g, "tỉ lệ chuyển đổi"], [/\bDLQ\b/g, "hàng chờ lỗi"], [/\bAI\b/g, "ây ai"], [/\bAPI\b/g, "ây pi ai"],
  [/\bhooks?\b/gi, "câu mở đầu"], [/\bvideos?\b/gi, "vi đi ô"], [/\blinks?\b/gi, "đường dẫn"], [/\bjobs?\b/gi, "việc"], [/\btrends?\b/gi, "xu hướng"], [/\bkeywords?\b/gi, "từ khóa"],
  [/\bscripts?\b/gi, "kịch bản"], [/\bscore\b/gi, "điểm"], [/\bpipeline\b/gi, "dây chuyền"], [/\bcaption\b/gi, "chú thích"], [/\bok\b/gi, "ổn"], [/\bsubID\b/gi, "mã theo dõi"],
  [/TikTok/gi, "tíc tốc"], [/YouTube/gi, "diu túp"], [/Facebook/gi, "phây búc"], [/Shopee/gi, "sô pi"], [/Remotion/gi, "ri mô sần"], [/\bfal\b/gi, "phan"], [/Kling/gi, "clinh"], [/Telegram/gi, "tê lê gờ ram"], [/Sheets?/g, "sít"],
  [/\[[^\]]*\]|【[^】]*】/g, " "], [/(\d)[.,](\d{1,2})k\b/gi, "$1 phẩy $2 nghìn"], [/(\d)\.(\d{3})/g, "$1$2"], [/(\d)\.(\d{3})/g, "$1$2"], [/(\d)[.,](\d{1,2})(?!\d)/g, "$1 phẩy $2"], [/(\d)k\b/gi, "$1 nghìn"], [/(\d)\s?%/g, "$1 phần trăm"], [/(\d)\s?đ(?!\p{L})/gu, "$1 đồng"], [/[._]/g, " "],
];
/** Bỏ dấu tiếng Việt: dùng làm khóa tra cứu (vd "áo định hình" -> "ao dinh hinh"). */
export const noAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();

/** Âm tiết tiếng Việt viết không dấu (ao, dinh, hinh, kich, ban...). */
const VI_SYL = /^(ngh|ng|nh|ch|tr|th|ph|kh|gh|gi|qu|[bcdghklmnprstvx])?(uye|uya|ieu|uoi|oai|oay|uay|ie|ye|uo|ua|oa|oe|uy|ai|ao|au|ay|eo|eu|ia|iu|oi|ui|uu|[aeiouy])(ng|nh|ch|[cmnpt]|[iouy])?$/;
/** Các cụm >= 2 từ liền nhau viết không dấu, trông như tiếng Việt. */
/** Từ tiếng Việt đúng khi không dấu (anh, em, tuy, xu, ngay...): cụm chỉ gồm các từ này thì không thêm dấu, tránh "báo anh ngay" thành "báo ảnh ngày". */
const PLAIN_VI = new Set("anh em chi tuy xu ngay bao la va cho nay khi con nhu theo sau xin hay thi mai nam hai ba ban can tay hoa ma ve ra vao di len an tin moi tim xem nhan giup nhe vay roi cung gi ai sao lai nghe tai kia kinh doanh ca tim thu muc tieu chuan tuan tranh phan tich phong san xuat nam nu linh lan quan hung vy khoa tuan ha".split(" "));
export function unaccentedRuns(text: string) {
  const runs: string[] = [];
  let cur: string[] = [];
  // Dấu câu cắt cụm: "báo anh ngay; gen nit bung" là hai cụm.
  for (const w of text.replace(/[^A-Za-zÀ-ỹđĐ0-9\s]+/g, " | ").split(/\s+/)) {
    if (w && /^[a-z]+$/i.test(w) && VI_SYL.test(w.toLowerCase()) && !/^[A-Z]{2,}$/.test(w)) cur.push(w);
    else { if (cur.length >= 2) runs.push(cur.join(" ")); cur = []; }
  }
  if (cur.length >= 2) runs.push(cur.join(" "));
  return [...new Set(runs)].filter((r) => !r.toLowerCase().split(" ").every((w) => PLAIN_VI.has(w)));
}

const triedAccent = new Set<string>();
/** Thêm dấu cho cụm không dấu: tra từ khóa có dấu đã lưu (sản phẩm, xu hướng, bộ nhớ), không có thì nhờ LLM một lần rồi nhớ lại. */
export async function addAccents(text: string) {
  let out = text;
  for (const run of unaccentedRuns(text)) {
    const key = noAccent(run);
    let fixed: string | null = null;
    const ps = await db.product.findMany({ where: { trendKeyword: { not: null } }, select: { trendKeyword: true }, take: 300, orderBy: { discoveredAt: "desc" } });
    const known = [...ps.map((x) => x.trendKeyword), ...(await db.trendSignal.findMany({ select: { keyword: true }, take: 300, orderBy: { createdAt: "desc" } })).map((s) => s.keyword)]
      .find((k) => k && k !== noAccent(k) && noAccent(k) === key);
    if (known) fixed = known;
    if (!fixed) {
      const mem = await db.agentMemory.findUnique({ where: { key: `vi.accent:${key}` } });
      // Bỏ qua bản nhớ chưa có dấu (model từng trả nguyên văn); mỗi tiến trình chỉ thử lại 1 lần.
      if (mem && (mem.text !== noAccent(mem.text) || triedAccent.has(key))) fixed = mem.text;
    }
    if (!fixed) {
      triedAccent.add(key);
      try {
        const raw = await chat('Bạn chuyển tiếng Việt không dấu thành có dấu. Ví dụ: "ao dinh hinh" -> "áo định hình", "kich ban" -> "kịch bản", "gen nit bung" -> "gen nịt bụng". Chỉ trả lại cụm từ đã thêm dấu, giữ nguyên số từ, không giải thích.', `"${run}"`, "radio.accent");
        // Lấy dòng (hoặc đoạn trong ngoặc kép) khớp đúng cụm khi bỏ dấu.
        const cands = [...raw.split(/\n/), ...(raw.match(/"[^"]+"/g) ?? [])].map((x) => x.replace(/["'.*:]/g, "").replace(/^.*?:\s*/, "").trim());
        // Khớp đúng khi bỏ dấu; không thì chấp nhận dòng cùng số từ (model hay sửa nhẹ chính tả); vẫn không có thì nhớ cụm gốc để khỏi gọi lại mãi.
        const n = run.split(" ").length;
        const r = cands.find((x) => noAccent(x) === key && x !== noAccent(x)) ?? cands.find((x) => x && x.split(/\s+/).length === n && x !== noAccent(x)) ?? run;
        {
          if (r === run) console.error(`addAccents: không thêm được dấu cho "${run}", LLM trả: ${raw.slice(0, 80)}`);
          fixed = r;
          await db.agentMemory.upsert({ where: { key: `vi.accent:${key}` }, create: { key: `vi.accent:${key}`, dept: "SYSTEM", topic: "vi.accent", text: r }, update: { text: r } });
        }
      } catch (e) { console.error("addAccents:", (e as Error).message); }
    }
    if (fixed && fixed !== run) out = out.replace(new RegExp(`(?<![\\p{L}])${run.replace(/ /g, "\\s+")}(?![\\p{L}])`, "gu"), fixed);
  }
  return out;
}

export function speakable(text: string) {
  return SAY_VI.reduce((t, [re, v]) => t.replace(re, v), text).replace(/\s+/g, " ").trim();
}

/** Bắt buộc: MỌI việc đều có lời trao đổi thành tiếng. Mở việc: phòng làm báo, CEO đáp. Xong việc: báo kết quả, phòng kế tiếp nhận bàn giao. Không gọi LLM (không tốn token). */
export async function jobStart(job: string, dept?: string | null) {
  const d = deptOfJob(job, dept), v = JOB_VI[job] ?? job;
  if (d === "CEO") return say("CEO", null, "REPORT", `Anh bắt đầu ${v}.`, job, `Tự làm ${v}.`);
  await say(d, "CEO", "REPORT", `em bắt đầu ${v} đây ạ.`, job, `Đến lượt mình: ${v}. Kiểm tra đầu vào trước khi chạy.`);
  await say("CEO", d, "REPLY", `làm đúng luật nhé, có vướng thì báo anh ngay.`, job, `Theo dõi ${v}, sẵn sàng dừng nếu lỗi hoặc tốn tiền.`);
}
export async function jobDone(job: string, result: unknown, dept?: string | null) {
  const d = deptOfJob(job, dept), v = JOB_VI[job] ?? job, nx = NEXT[d] ?? "CEO", b = brief(result);
  if (nx === d) return say(d, null, "REPORT", `Xong ${v}: ${b}.`, job);
  const you = callName(d, nx).split(" ")[0];
  await say(d, nx, "REPORT", `${self(d)} vừa xong ${v}, kết quả là ${b}. ${cap1(you)} nhận và xem giúp ${self(d)} nhé.`, job, `Kết quả ${b}. Bàn giao để dây chuyền không đứng.`);
  await say(nx, d, "REPLY", `${self(nx)} nhận ${b} rồi, ${self(nx)} soát lại rồi làm tiếp ngay.`, job, `Nhận ${b} từ ${SPEAKERS[d].person}, phải tự kiểm tra lại.`);
}

export async function say(from: string, to: string | null, kind: Kind, text: string, refId?: string, think?: string) {
  let t = text.replace(/\s+/g, " ").trim().slice(0, 400);
  // Bắt buộc gọi tên người nghe (anh/chị + tên) nếu câu chưa gọi.
  // Gọi thẳng tên, không "ơi" (luật của anh Việt Anh): "Nam, viết kịch bản này cho anh".
  t = t.replace(/^((?:anh|chị|em)\s+)?([^\s,]+)\s+ơi\s*[,!]?\s*/i, (_m, _p, n) => `${n}, `).replace(/\s+ơi\s*,/g, ",");
  if (t && to && to !== from && SPEAKERS[to] && !t.slice(0, 30).includes(SPEAKERS[to].person)) t = `${SPEAKERS[to].person}, ${Object.values(SPEAKERS).some((v) => t.startsWith(v.person)) ? t : t.charAt(0).toLowerCase() + t.slice(1)}`;
  if (!t) return null;
  const th = think?.replace(/\s+/g, " ").trim().slice(0, 200) || null;
  // Không lặp: cùng người nói đúng câu này trong RADIO_DEDUPE_MIN phút gần đây (mặc định 20) thì im lặng.
  const win = Number(process.env.RADIO_DEDUPE_MIN ?? 20) * 60_000;
  if (win > 0 && (await db.agentMessage.findFirst({ where: { from, text: t, createdAt: { gt: new Date(Date.now() - win) } }, select: { id: true } }))) return null;
  const m = await db.agentMessage.create({ data: { from, to, kind, text: t, refId, think: th } });
  void import("../live.js").then((l) => l.live(`📻 ${t}`, from));
  // Bản để đọc: thêm dấu cho cụm không dấu (vd "ao dinh hinh", tab "Kich ban") rồi phiên âm từ tiếng Anh. Chạy nền để không chậm việc.
  if (unaccentedRuns(t).length) addAccents(t).then((a) => db.agentMessage.update({ where: { id: m.id }, data: { speak: speakable(a) } })).catch(() => {});
  // Cảnh báo quan trọng gửi thêm Telegram cho CEO thật.
  if (kind === "ALERT") (await import("../social/telegram.js")).notify(`${SPEAKERS[from]?.name ?? from}: ${t}`).catch(() => {});
  return m;
}

export const recent = (after?: string, take = 60) =>
  db.agentMessage.findMany({ where: after ? { createdAt: { gt: new Date(after) } } : {}, orderBy: { createdAt: "desc" }, take });

/** File WAV của một câu nói (cache). Ném lỗi nếu máy chưa có Piper: dashboard tự dùng giọng trình duyệt. */
export async function audioFile(id: string) {
  const m = await db.agentMessage.findUniqueOrThrow({ where: { id } });
  const { tts, PUBLIC_DIR } = await import("../video/render.js");
  const dir = join(PUBLIC_DIR, "radio");
  mkdirSync(dir, { recursive: true });
  const f = join(dir, `${id}.wav`);
  if (!existsSync(f)) {
    const sp = SPEAKERS[m.from] ?? SPEAKERS.CEO;
    tts(m.speak ?? speakable(m.text), f, { model: process.env[`RADIO_VOICE_${m.from}`], lengthScale: sp.lengthScale, female: sp.female });
  }
  return f;
}

/** Lỗi luật cứng, không cần LLM: QA bắt ngay. */
const BANNED: [RegExp, string][] = [
  [/tôi đã dùng|mình đã dùng|mình xài|tôi xài|em đã dùng|dùng thử thấy/i, "viết như người đã dùng"],
  [/rẻ nhất|tốt nhất thị trường|số 1 việt nam/i, "khẳng định tuyệt đối không có căn cứ"],
  [/chữa (khỏi|bệnh)|trị (dứt|khỏi)|giảm cân cấp tốc|cam kết hiệu quả/i, "hứa hẹn công dụng y tế"],
  [/giao (trong|ngay|chỉ) \d+|giao hỏa tốc \d/i, "hứa thời gian giao hàng"],
  [/cookie|đặt đơn ảo|click giùm/i, "vi phạm luật affiliate"],
];
export function ruleIssues(text: string) {
  return BANNED.filter(([re]) => re.test(text)).map(([, why]) => why);
}

const QA_SYSTEM = `Bạn là trưởng phòng Tuân thủ (QA) của SAC, soát kịch bản video bán hàng Shopee Affiliate trước khi tốn tiền làm video.
Chấm thêm theo skill yt-script: hook phải nói ngay sản phẩm giải quyết gì, mở câu hỏi chưa đóng, một ý, cụ thể, gọi đúng người xem; có câu bẻ lái sau hook (không chào hỏi, không xin follow); có cảnh trả thưởng giao đúng thứ hook hứa; kết bằng đúng MỘT lời kêu gọi. Không dùng công thức "tôi đã thử" hay bịa kết quả người khác.
Luật: không viết như người đã dùng; không bịa công dụng/số liệu không có trong thông tin sản phẩm; không hứa y tế; không nói rẻ nhất; không hứa thời gian giao; hook <= 12 từ gây tò mò; có kêu gọi bấm giỏ hàng; không nhắc TikTok/YouTube trong Shopee Video.
Bạn là chị Lan, nói với em Linh phòng Nội dung: mở đầu bằng "Linh," (chỉ gọi tên, không "ơi"), xưng "chị". Được chỉ trích thẳng thắn nhưng lịch sự. ${VI_ONLY}
Trả về DUY NHẤT JSON: {"think": string (suy nghĩ nội tâm trước khi nói: thấy gì trong dữ liệu, cân nhắc gì, quyết định gì; <= 20 từ), "pass": boolean, "issues": string[] (tối đa 3, ngắn), "line": string (câu bạn nói với phòng Nội dung, tiếng Việt tự nhiên để đọc thành giọng, <= 35 từ, không markdown)}`;

export interface QaResult { pass: boolean; issues: string[]; line: string; think?: string }

export async function qaReview(brief: string, c: { hook: string | null; script: string; caption: string | null }): Promise<QaResult> {
  const hard = ruleIssues(`${c.hook ?? ""} ${c.script} ${c.caption ?? ""}`);
  // Hook YẾU (< 55 theo yt-script) là lỗi bắt buộc sửa.
  const hs = scoreHook(c.hook ?? "");
  if (hs.verdict === "YẾU") hard.push(`hook yếu ${hs.total} điểm, thiếu ${ATTR_VI[hs.weakest]}`);
  try {
    const r = extractJson<QaResult>(await chat(QA_SYSTEM, `${brief}\n\nHook: ${c.hook}\nKịch bản: ${c.script}\nCaption: ${c.caption}`, "qa.review"));
    const issues = [...hard, ...(r.issues ?? [])].slice(0, 4);
    const pass = Boolean(r.pass) && !hard.length;
    return { pass, issues, think: r.think || `Hook ${hs.total} điểm, ${hard.length} lỗi luật cứng.`, line: r.line || (pass ? "Kịch bản đạt, chị chuyển giám đốc duyệt." : `Chưa đạt: ${issues.join(", ")}. Em sửa lại giúp chị.`) };
  } catch {
    // LLM lỗi: QA vẫn chấm theo luật cứng.
    return { pass: !hard.length, issues: hard, think: `LLM lỗi, tự soát luật cứng: ${hard.length} lỗi.`, line: hard.length ? `Kịch bản vi phạm: ${hard.join(", ")}. Viết lại ngay.` : "Kịch bản qua kiểm tra luật cơ bản." };
  }
}

const EVENING_SYSTEM = `Bạn tạo đoạn bộ đàm cuối ngày giữa các phòng AI của SAC (Shopee Affiliate). Phòng Phân tích (FINANCE) đọc số liệu rồi nhắc nhở hoặc chỉ trích các phòng khác; các phòng đáp lại ngắn; CEO chốt.
Mã phòng được dùng: ${"CEO, PRODUCT, MARKET, CONTENT, VIDEO, QA, SOCIAL, AFFILIATE, FINANCE, CONVERSION"}.
Chỉ dùng số liệu trong DỮ LIỆU. Không có đơn thì nói thẳng là chưa có đơn, không bịa. Được phép chê thẳng (vd video không ra click, chi phí cao, chưa đăng đủ bài) nhưng phải có lý do từ dữ liệu và đề xuất cụ thể.
Mỗi câu tiếng Việt tự nhiên để đọc thành giọng, <= 30 từ, không markdown. ${VI_ONLY} ${CALL_RULE}
Trả về DUY NHẤT JSON: {"lines":[{"from":"FINANCE","to":"CONTENT","kind":"CRITIQUE|REMIND|REPLY|REPORT","think":"suy nghĩ nội tâm trước khi nói, <= 20 từ","text":"..."}]} gồm 4-7 câu, câu cuối do CEO nói.`;

/** 21:00: Phân tích nhắc/chỉ trích các phòng dựa trên số liệu thật, CEO chốt. Một lần gọi LLM. */
export async function eveningTalk() {
  const { companyFacts } = await import("./chat.js");
  const facts = await companyFacts();
  try {
    const r = extractJson<{ lines: { from: string; to?: string; kind?: string; text: string; think?: string }[] }>(await chat(EVENING_SYSTEM, `DỮ LIỆU:\n${facts}`, "radio.evening"));
    let n = 0;
    for (const l of (r.lines ?? []).slice(0, 8)) {
      const from = CODES.includes(l.from) ? l.from : "FINANCE";
      const to = l.to && CODES.includes(l.to) ? l.to : null;
      const kind = (["CRITIQUE", "REMIND", "REPLY", "REPORT"].includes(String(l.kind)) ? l.kind : "REPORT") as Kind;
      if (await say(from, to, kind, l.text, undefined, l.think)) n++;
    }
    return n;
  } catch (e) {
    await say("FINANCE", "CEO", "REPORT", `Báo cáo tối nay chưa tạo được lời nhận xét do LLM lỗi. Số liệu vẫn đã cập nhật trên dashboard.`, undefined, "LLM không trả lời, báo thật thay vì bịa nhận xét.");
    return 0;
  }
}
