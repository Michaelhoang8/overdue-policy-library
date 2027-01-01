/** A piece of a policy: [kind, text]. Kinds: h1-h4, p, li, tr, pre. */
export type Block = [string, string];
export interface Revision { n: number; label: string; date: string; note: string; real: boolean }
export interface Policy {
  id: number; title: string; shelf: string; who: string[]; words: number; revisions: number;
  /** Last edit of any kind, and the last one that changed what the policy says. */
  touched: string; changed: string;
  owner?: string; url?: string;
  /** The day you last said you'd read it, and the revision you read. */
  readOn?: string; readRevision?: string;
}
/** Where the books come from: SharePoint in the real thing, a file on the web page. */
export interface Source {
  today: string; policies: Policy[]; me: string;
  history(p: Policy): Promise<Revision[]>;
  text(p: Policy, r: Revision): Promise<Block[]>;
  sign(p: Policy, r: Revision): Promise<string>;
}
