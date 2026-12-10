import { gwFetch } from "../gateway.js";
import { createHash } from "node:crypto";
import { config } from "../config.js";

/** Shopee Affiliate Open API signature: sha256(AppId + Timestamp + Payload + Secret). */
export function sign(appId: string, timestamp: number, payload: string, secret: string): string {
  return createHash("sha256").update(`${appId}${timestamp}${payload}${secret}`).digest("hex");
}

export function authHeader(appId: string, timestamp: number, payload: string, secret: string): string {
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${sign(appId, timestamp, payload, secret)}`;
}

export class ShopeeApiError extends Error {}

type Fetch = typeof fetch;

export async function gql<T>(query: string, variables: Record<string, unknown> = {}, fetchImpl: Fetch = gwFetch("shopee")): Promise<T> {
  const { appId, secret, endpoint } = config.shopee;
  if (!appId || !secret) throw new ShopeeApiError("SHOPEE_APP_ID / SHOPEE_SECRET chưa có trong .env");
  const payload = JSON.stringify({ query, variables });
  const ts = Math.floor(Date.now() / 1000);
  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authHeader(appId, ts, payload, secret) },
    body: payload,
  });
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (!res.ok || body.errors?.length) {
    throw new ShopeeApiError(`Shopee API ${res.status}: ${body.errors?.map((e) => e.message).join("; ") ?? "unknown"}`);
  }
  return body.data as T;
}
