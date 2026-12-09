import { discover, scoreAndSelect } from "./products.js";
import { writeScripts } from "./content.js";
import { rollup, syncConversions } from "./reports.js";
import { renderApproved } from "./video.js";
import { publishToFacebook } from "../social/facebook.js";

/** Job registry: each AI Employee's `jobTypes` point at these names. */
export const jobs: Record<string, (data: any) => Promise<unknown>> = {
  "product.discover": (d) => discover(d?.pages ?? 1),
  "product.score": (d) => scoreAndSelect(d?.limit),
  "content.script": (d) => writeScripts(d?.limit ?? 10, d?.productId),
  "report.sync": (d) => syncConversions(d?.days ?? 7),
  "video.render": (d) => renderApproved(d?.limit ?? 5, d?.contentId),
  "video.clips": async (d) => (await import("../video/director.js")).makeClips(d.contentId, (await import("../video/render.js")).PUBLIC_DIR),
  "social.publish": (d) => publishToFacebook(d.contentId),
  "video.keyframes": async (d) => (await import("../video/director.js")).makeKeyframes(d.contentId, (await import("../video/render.js")).PUBLIC_DIR, Boolean(d.redo)),
  "finance.rollup": (d) => rollup(d?.days ?? 31),
  // Morning pipeline: discover -> score -> scripts. Links are made per platform when content is approved.
  "pipeline.morning": async () => ({
    discovered: await discover(1),
    selected: (await scoreAndSelect()).length,
    scripts: (await writeScripts()).length,
  }),
  "pipeline.evening": async () => ({ orders: await syncConversions(7), ...(await rollup(31)) }),
};
