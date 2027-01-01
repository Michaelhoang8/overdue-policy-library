import { Block } from "./types";

/** Same, added, removed, or reworded (with the words that changed marked). */
export type Change = { how: "same" | "add" | "cut"; block: Block } | { how: "edit"; block: Block; bits: [("same" | "add" | "cut"), string][] };

/** The longest list of things both sides share, in order. */
function shared<T>(a: T[], b: T[], eq: (x: T, y: T) => boolean): [number, number][] {
  const w = b.length + 1, t = new Uint32Array((a.length + 1) * w), out: [number, number][] = [];
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i * w + j] = eq(a[i], b[j]) ? t[(i + 1) * w + j + 1] + 1 : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
  for (let i = 0, j = 0; i < a.length && j < b.length;) { if (eq(a[i], b[j])) out.push([i++, j++]); else if (t[(i + 1) * w + j] >= t[i * w + j + 1]) i++; else j++; }
  return out;
}
const plain = (s: string): string => s.toLowerCase().replace(/\W+/g, " ").trim();
function alike(a: string, b: string): number {
  const x = new Set(plain(a).split(" ")), y = new Set(plain(b).split(" ")); let n = 0; x.forEach(w => { if (y.has(w)) n++; }); return n / Math.max(x.size, y.size, 1);
}
function reword(a: string, b: string): [("same" | "add" | "cut"), string][] {
  const x = a.match(/\S+\s*/g) || [], y = b.match(/\S+\s*/g) || [], out: [("same" | "add" | "cut"), string][] = []; let i = 0, j = 0;
  const put = (how: "same" | "add" | "cut", s: string): void => { const l = out[out.length - 1]; if (l && l[0] === how) l[1] += s; else if (s) out.push([how, s]); };
  shared(x, y, (p, q) => p.trim() === q.trim()).concat([[x.length, y.length]]).forEach(([p, q]) => { while (i < p) put("cut", x[i++]); while (j < q) put("add", y[j++]); if (p < x.length) put("same", y[q]); i = p + 1; j = q + 1; });
  return out;
}
export function compare(before: Block[], after: Block[]): Change[] {
  const out: Change[] = []; let i = 0, j = 0;
  const pairs = shared(before, after, (p, q) => plain(p[1]) === plain(q[1])).concat([[before.length, after.length]]);
  pairs.forEach(([p, q]) => {
    const cut = before.slice(i, p), add = after.slice(j, q);
    add.forEach(b => {
      let best = -1, score = 0.45; cut.forEach((c, k) => { const s = alike(c[1], b[1]); if (s > score) { score = s; best = k; } });
      if (best < 0) { out.push({ how: "add", block: b }); return; }
      cut.splice(0, best).forEach(c => out.push({ how: "cut", block: c })); const c = cut.shift() as Block; out.push({ how: "edit", block: b, bits: reword(c[1], b[1]) });
    });
    cut.forEach(c => out.push({ how: "cut", block: c }));
    if (q < after.length) out.push({ how: "same", block: after[q] });
    i = p + 1; j = q + 1;
  });
  return out;
}
/** Words someone has to read if they only read what's new. */
export const newWords = (c: Change[]): number => c.reduce((t, x) => t + (x.how === "add" || x.how === "edit" ? x.block[1].split(/\s+/).length : 0), 0);
