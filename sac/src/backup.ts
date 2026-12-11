/**
 * Sao lưu / khôi phục PostgreSQL bằng pg_dump / pg_restore (có sẵn khi cài PostgreSQL).
 *   npm run backup            -> backups/sac-YYMMDD-HHmm.dump, giữ BACKUP_KEEP bản mới nhất
 *   npm run restore -- <file> -> GHI ĐÈ toàn bộ DB bằng bản sao lưu (chỉ chạy tay)
 * Worker tự sao lưu 03:00 mỗi ngày (job system.backup).
 */
import "dotenv/config";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const BACKUP_DIR = join(ROOT, "backups");
const bin = (name: string) => process.env[name === "pg_dump" ? "PG_DUMP" : "PG_RESTORE"] || name;
const dbUrl = () => (process.env.DATABASE_URL ?? "").replace(/\?.*$/, "");

export function listBackups() {
  if (!existsSync(BACKUP_DIR)) return [];
  return readdirSync(BACKUP_DIR).filter((f) => f.endsWith(".dump")).sort().reverse()
    .map((f) => ({ file: f, sizeKb: Math.round(statSync(join(BACKUP_DIR, f)).size / 1024), at: statSync(join(BACKUP_DIR, f)).mtime.toISOString() }));
}

export function backup() {
  mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date(Date.now() + 7 * 3600_000).toISOString().slice(2, 16).replace(/[-:]/g, "").replace("T", "-");
  const file = join(BACKUP_DIR, `sac-${stamp}.dump`);
  const r = spawnSync(bin("pg_dump"), ["-Fc", "-f", file, dbUrl()], { shell: process.platform === "win32" });
  if (r.status !== 0) throw new Error(`pg_dump lỗi: ${r.stderr?.toString().slice(0, 300) || r.error?.message}. Đặt PG_DUMP=<đường dẫn pg_dump> trong .env nếu chưa có trong PATH.`);
  const keep = Number(process.env.BACKUP_KEEP ?? 14);
  for (const old of listBackups().slice(keep)) unlinkSync(join(BACKUP_DIR, old.file));
  return { file, backups: listBackups().length };
}

export function restore(file: string) {
  const f = existsSync(file) ? file : join(BACKUP_DIR, file);
  if (!existsSync(f)) throw new Error(`Không có file ${file}`);
  const r = spawnSync(bin("pg_restore"), ["--clean", "--if-exists", "--no-owner", "-d", dbUrl(), f], { shell: process.platform === "win32", stdio: "inherit" });
  if (r.status !== 0) throw new Error("pg_restore lỗi");
  return { restored: f };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [cmd, arg] = process.argv.slice(2);
  try {
    console.log(cmd === "restore" ? restore(arg ?? "") : cmd === "list" ? listBackups() : backup());
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
