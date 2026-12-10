// Seeds the 8 departments and their AI staff as real configuration (no fake orders or revenue).
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const departments = [
  { code: "CEO", name: "CEO Office", description: "Điều hành, phân bổ, báo cáo chủ doanh nghiệp", staff: [["AI CEO", "AI Manager", ["ceo.daily_brief"]]] },
  { code: "PRODUCT", name: "Product Research", description: "Tìm và chấm điểm sản phẩm Shopee", staff: [["Product Hunter", "AI Manager", ["product.discover"]], ["Product Scorer", "AI Employee", ["product.score"]]] },
  { code: "MARKET", name: "Market Analysis", description: "Xu hướng, ngách, đối thủ", staff: [["Market Analyst", "AI Manager", ["market.niche_report"]]] },
  { code: "AFFILIATE", name: "Affiliate Marketing", description: "Chiến dịch và link có subId", staff: [["Affiliate Manager", "AI Manager", ["link.generate"]]] },
  { code: "CONTENT", name: "Content Production", description: "Kịch bản, giọng đọc, video", staff: [["Content Director", "AI Manager", ["pipeline.morning"]], ["Script Writer", "AI Employee", ["content.script"]], ["Video Director", "AI Team Leader", ["video.keyframes", "video.director", "video.plan"]], ["Video Editor", "AI Employee", ["video.render"]]] },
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
    const exists = await db.aiEmployee.findFirst({ where: { name, departmentId: dep.id } });
    if (!exists) {
      await db.aiEmployee.create({
        data: { name, title, rank: title === "AI Manager" ? 1 : 3, description: `${title} - ${d.name}`, departmentId: dep.id, jobTypes: [...jobTypes], status: "ONLINE" },
      });
    }
  }
}
console.log("Đã tạo 8 phòng ban và nhân viên AI.");
await db.$disconnect();
