// The bookshelf fed from a file instead of SharePoint. Sign-offs last until you close the page.
import { Block, Policy, Source } from "../../spfx/src/shelf/types";
export interface Pack { commit: string; asOf: string; blocks: Block[]; policies: { t: string; s: string; w: string[]; n: number; o: string; r: [string, string, string, number, number[]][] }[] }
export function fromFile(d: Pack, today: string, me: string): Source {
  const policies: Policy[] = d.policies.map((p, i) => ({ id: i, title: p.t, shelf: p.s, who: p.w, words: p.n, revisions: p.r.length, owner: p.o || undefined, touched: p.r[p.r.length - 1][0], changed: p.r.filter(r => r[3]).pop()![0] }));
  return { today, policies, me,
    history: async p => d.policies[p.id].r.map((r, n) => ({ n, label: String(n + 1), date: r[0], note: r[2], real: !!r[3] })),
    text: async (p, r) => d.policies[p.id].r[r.n][4].map(i => d.blocks[i]), sign: async () => today };
}
