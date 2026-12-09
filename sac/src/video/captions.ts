export interface Cue {
  t: number;
  dur: number;
  text: string;
}

/** Split a script into short caption chunks timed by character length across the voice duration. */
export function buildCues(script: string, totalSec: number, maxWords = 6): Cue[] {
  const words = script.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const chunks: string[] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= maxWords || /[.!?,;:]$/.test(w)) {
      chunks.push(cur.join(" "));
      cur = [];
    }
  }
  if (cur.length) chunks.push(cur.join(" "));
  const total = chunks.reduce((s, c) => s + c.length, 0) || 1;
  let t = 0;
  return chunks.map((text) => {
    const dur = (text.length / total) * totalSec;
    const cue = { t: +t.toFixed(3), dur: +dur.toFixed(3), text };
    t += dur;
    return cue;
  });
}
