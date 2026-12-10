import { gwFetch, PROVIDERS } from "../gateway.js";

/** Gửi tin Telegram cho CEO (cảnh báo, tác vụ hỏng nhiều lần). Không cấu hình thì bỏ qua. */
export async function notify(text: string, fetchImpl: typeof fetch = gwFetch("telegram")) {
  if (!PROVIDERS.telegram.configured()) return false;
  const res = await fetchImpl(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: `SAC: ${text}`.slice(0, 4000) }),
  });
  return res.ok;
}
