import { gwFetch } from "../gateway.js";
import { createHash } from "node:crypto";
import { config } from "../config.js";
import { GraphQLClient, ClientError } from "graphql-request";

/** Shopee Affiliate Open API signature: sha256(AppId + Timestamp + Payload + Secret). */
export function sign(appId: string, timestamp: number, payload: string, secret: string): string {
  return createHash("sha256").update(`${appId}${timestamp}${payload}${secret}`).digest("hex");
}

export function authHeader(appId: string, timestamp: number, payload: string, secret: string): string {
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${sign(appId, timestamp, payload, secret)}`;
}

export class ShopeeApiError extends Error {}

type Fetch = typeof fetch;

/**
 * Client GraphQL dùng thư viện graphql-request, chạy sau API Gateway (giới hạn tốc độ, thử lại, đếm lỗi).
 * Shopee ký trên đúng chuỗi body gửi đi, nên chữ ký được tính trong fetch (lúc body đã thành chuỗi).
 */
function signedFetch(base: Fetch): Fetch {
  return (async (input: any, init?: RequestInit) => {
    const { appId, secret } = config.shopee;
    const payload = typeof init?.body === "string" ? init.body : "";
    const ts = Math.floor(Date.now() / 1000);
    const headers = new Headers(init?.headers);
    headers.set("Content-Type", "application/json");
    headers.set("Authorization", authHeader(appId!, ts, payload, secret!));
    return base(input, { ...init, method: "POST", headers, body: payload });
  }) as Fetch;
}

export async function gql<T>(query: string, variables: Record<string, unknown> = {}, fetchImpl: Fetch = gwFetch("shopee")): Promise<T> {
  const { appId, secret, endpoint } = config.shopee;
  if (!appId || !secret) throw new ShopeeApiError("SHOPEE_APP_ID / SHOPEE_SECRET chưa có trong .env");
  const client = new GraphQLClient(endpoint, { fetch: signedFetch(fetchImpl), method: "POST" });
  try {
    return await client.request<T>(query, variables);
  } catch (e) {
    if (e instanceof ClientError) {
      const errs = e.response.errors?.map((x) => x.message).join("; ");
      throw new ShopeeApiError(`Shopee API ${e.response.status}: ${errs || "unknown"}`);
    }
    throw e;
  }
}
