import type { Platform } from "@prisma/client";
import { db } from "./db.js";
import { jobs } from "./jobs/index.js";
import { approve } from "./jobs/content.js";
import { linkForContent } from "./jobs/links.js";
import { importCsv } from "./importCsv.js";
import { shopeeConfigured } from "./config.js";

const [cmd, ...args] = process.argv.slice(2);
const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;

const help = `Lệnh SAC:
  run <job> [contentId]        chạy ngay 1 job trong cửa sổ này
  enqueue <job>                gửi job cho worker đang chạy
                               jobs: (${Object.keys(jobs).join(", ")})
  niche add <tên> <kw1,kw2>    thêm ngách và từ khóa
  niche list
  add-url <link Shopee>        thêm 1 sản phẩm từ link và viết kịch bản
  products [n]                 xem sản phẩm đã chọn
  queue                        nội dung chờ duyệt
  approve <contentId> <platform>   duyệt + tạo link (SHOPEE_VIDEO, FACEBOOK, YOUTUBE, TIKTOK, THREADS)
  reject <contentId> <lý do>
  import-csv <file.csv>        nhập báo cáo đơn tải từ affiliate.shopee.vn
  character create <tên> <mô tả>  tạo nhân vật AI dẫn video (trả phí ~1.000đ)
  character list
  plan <contentId>             xem/tạo kịch bản cảnh quay (bối cảnh, góc máy)
  report                       tổng kết 30 ngày (chỉ số thật)
  check                        kiểm tra cấu hình`;

async function main() {
  switch (cmd) {
    case "run": {
      const fn = jobs[args[0]];
      if (!fn) return console.log(help);
      console.log(JSON.stringify(await fn(args[1] ? { contentId: args[1] } : {}), null, 2));
      break;
    }
    case "enqueue": {
      const { enqueue, queue, connection } = await import("./queue.js");
      const j = await Promise.race([
        enqueue(args[0], args[1] ? { contentId: args[1] } : {}),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error("Không kết nối được Redis (docker compose up -d?)")), 5000)),
      ]);
      console.log("Đã gửi cho worker:", args[0], j.id);
      await queue.close();
      connection.disconnect();
      break;
    }
    case "character": {
      const { createCharacter } = await import("./video/director.js");
      if (args[0] === "create") {
        const c = await createCharacter(args[1] ?? "host", args.slice(2).join(" ") || (await import("./video/director.js")).DEFAULT_CHARACTER);
        console.log("Đã tạo nhân vật", c.name, c.localPath);
      } else console.table(await db.character.findMany({ select: { name: true, active: true, description: true, localPath: true } }));
      break;
    }
    case "plan": {
      const { planShots } = await import("./video/director.js");
      console.log(JSON.stringify(await planShots(args[0]), null, 2));
      break;
    }
    case "add-url": {
      const { addProductFromUrl } = await import("./jobs/products.js");
      const r = await addProductFromUrl(args[0]);
      console.log("Đã thêm:", r.product.name, "· kịch bản:", r.contentId ?? "chưa");
      break;
    }
    case "niche":
      if (args[0] === "add") {
        const n = await db.niche.upsert({
          where: { name: args[1] },
          create: { name: args[1], keywords: (args[2] ?? args[1]).split(",").map((s) => s.trim()) },
          update: { keywords: (args[2] ?? args[1]).split(",").map((s) => s.trim()), active: true },
        });
        console.log("Đã lưu ngách", n.name, n.keywords);
      } else console.table(await db.niche.findMany({ select: { name: true, keywords: true, active: true } }));
      break;
    case "products":
      console.table(
        (await db.product.findMany({ where: { status: "SELECTED" }, orderBy: { score: "desc" }, take: Number(args[0] ?? 20) })).map((p) => ({
          name: p.name.slice(0, 40),
          gia: vnd(p.priceVnd),
          hh: `${(p.commissionRate * 100).toFixed(1)}%`,
          hh_don: vnd(Math.round(p.priceVnd * p.commissionRate)),
          sao: p.rating,
          ban: p.sales,
          diem: p.score,
        })),
      );
      break;
    case "queue":
      for (const c of await db.content.findMany({ where: { status: { in: ["DRAFT", "READY"] } }, include: { product: true } })) {
        console.log(`\n[${c.id}] ${c.product.name.slice(0, 60)}\n  Hook: ${c.hook}\n  ${c.script}\n  Caption: ${c.caption}`);
      }
      break;
    case "approve": {
      await approve(args[0], true);
      const link = await linkForContent(args[0], (args[1] ?? "SHOPEE_VIDEO") as Platform);
      console.log("Đã duyệt. Link:", link.shortLink);
      console.log("Render video: npm run sac -- run video.render (hoặc worker tự làm khi nhận job video.render)");
      break;
    }
    case "reject":
      await approve(args[0], false, args.slice(1).join(" "));
      console.log("Đã loại.");
      break;
    case "import-csv":
      console.log("Đã nhập", await importCsv(args[0]), "dòng");
      await jobs["finance.rollup"]({});
      break;
    case "report": {
      const since = new Date(Date.now() - 30 * 86400_000);
      const rows = await db.revenue.findMany({ where: { date: { gte: since }, source: { not: "SIMULATED" } } });
      const sum = (k: "orders" | "gmvVnd" | "commissionVnd" | "expenseVnd" | "profitVnd") => rows.reduce((s, r) => s + r[k], 0);
      console.log(`30 ngày (dữ liệu thật): ${sum("orders")} đơn · GMV ${vnd(sum("gmvVnd"))} · hoa hồng ${vnd(sum("commissionVnd"))} · chi phí ${vnd(sum("expenseVnd"))} · lãi ${vnd(sum("profitVnd"))}`);
      break;
    }
    case "check":
      console.log("Shopee API:", shopeeConfigured() ? "có AppID/khóa" : "CHƯA cấu hình (dùng import-csv tạm)");
      console.log("Database:", (await db.department.count()) ? "OK" : "chưa seed (npm run db:seed)");
      break;
    default:
      console.log(help);
  }
}

main()
  .then(() => db.$disconnect().then(() => process.exit(0)))
  .catch(async (e) => {
    console.error("Lỗi:", e instanceof Error ? e.message : e);
    await db.$disconnect();
    process.exit(1);
  });
