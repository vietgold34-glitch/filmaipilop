import "dotenv/config";

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const config = {
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  shopee: {
    appId: process.env.SHOPEE_APP_ID ?? "",
    secret: process.env.SHOPEE_SECRET ?? "",
    endpoint: process.env.SHOPEE_ENDPOINT ?? "https://open-api.affiliate.shopee.vn/graphql",
  },
  llm: {
    baseUrl: process.env.LLM_BASE_URL ?? "http://localhost:3008/v1",
    apiKey: process.env.LLM_API_KEY ?? "local",
    model: process.env.LLM_MODEL ?? "auto",
  },
  filters: {
    minRating: num(process.env.SAC_MIN_RATING, 4.7),
    minPriceVnd: num(process.env.SAC_MIN_PRICE_VND, 80_000),
    maxPriceVnd: num(process.env.SAC_MAX_PRICE_VND, 600_000),
    dailyPicks: num(process.env.SAC_DAILY_PICKS, 10),
  },
};

export const shopeeConfigured = () => Boolean(config.shopee.appId && config.shopee.secret);
