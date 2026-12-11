// Seeds the 8 departments and their AI staff as real configuration (no fake orders or revenue).
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const departments = [
  { code: "CEO", name: "CEO Office", description: "Điều hành, phân bổ, báo cáo chủ doanh nghiệp", staff: [["AI CEO", "AI Manager", ["ceo.daily_brief"]]] },
  { code: "PRODUCT", name: "Product Intelligence", description: "Phân tích sản phẩm: hoa hồng, giá, đánh giá, xu hướng", staff: [["Product Hunter", "AI Manager", ["product.discover", "product.analyze"]], ["Product Scorer", "AI Employee", ["product.score"]]] },
  { code: "MARKET", name: "Market Intelligence", description: "Xu hướng Google Trends, TikTok, ngách, đối thủ", staff: [["Market Analyst", "AI Manager", ["market.trends", "market.niche_report"]]] },
  { code: "AFFILIATE", name: "Affiliate Marketing", description: "Chiến dịch và link có subId", staff: [["Affiliate Manager", "AI Manager", ["link.generate"]]] },
  { code: "CONTENT", name: "Content Production", description: "Kịch bản, hook, caption", staff: [["Content Director", "AI Manager", ["pipeline.morning"]], ["Script Writer", "AI Employee", ["content.script"]]] },
  { code: "QA", name: "Kiểm duyệt (QA)", description: "Soát luật Shopee/TikTok, bác kịch bản sai trước khi tốn tiền", staff: [["QA Reviewer", "AI Manager", ["qa.review"]]] },
  { code: "VIDEO", name: "Video Production", description: "Khung hình AI, clip, dựng video, thumbnail", staff: [["Video Director", "AI Team Leader", ["video.keyframes", "video.clips", "video.director", "video.plan"]], ["Video Editor", "AI Employee", ["video.render"]]] },
  { code: "SOCIAL", name: "Social Media", description: "Đăng và đo các kênh", staff: [["Social Manager", "AI Manager", ["social.publish"]]] },
  { code: "SALES", name: "Sales & Conversion", description: "Click → đơn, thử biến thể", staff: [["Sales Manager", "AI Manager", ["sales.ab_review"]]] },
  { code: "CONVERSION", name: "Conversion Intelligence", description: "Tối ưu chuyển đổi: click → đơn, hook/CTA/giá nào thắng", staff: [["Conversion Lead", "AI Manager", ["conversion.review"]]] },
  { code: "FINANCE", name: "Finance & Analytics", description: "Doanh thu, chi phí, ROI", staff: [["AI CFO", "AI Manager", ["pipeline.evening", "finance.rollup"]], ["Report Clerk", "AI Employee", ["report.sync"]]] },
] as const;

let order = 1;
for (const d of departments) {
  const dep = await db.department.upsert({
    where: { code: d.code },
    create: { code: d.code, name: d.name, description: d.description, order: order++ },
    update: { name: d.name, description: d.description },
  });
  for (const [name, title, jobTypes] of d.staff) {
    // Tìm theo tên để nhân viên chuyển phòng (vd Video Director sang Video Production) không bị tạo trùng.
    const exists = await db.aiEmployee.findFirst({ where: { name } });
    if (exists) await db.aiEmployee.update({ where: { id: exists.id }, data: { departmentId: dep.id, jobTypes: [...jobTypes] } });
    else {
      await db.aiEmployee.create({
        data: { name, title, rank: title === "AI Manager" ? 1 : 3, description: `${title} - ${d.name}`, departmentId: dep.id, jobTypes: [...jobTypes], status: "ONLINE" },
      });
    }
  }
}
console.log(`Đã tạo ${departments.length} phòng ban và nhân viên AI.`);
await db.$disconnect();
