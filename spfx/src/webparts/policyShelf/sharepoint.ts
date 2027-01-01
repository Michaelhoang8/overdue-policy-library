import { SPHttpClient, SPHttpClientResponse } from "@microsoft/sp-http";
import { readDocx } from "../../shelf/docx";
import { Block, Policy, Revision, Source } from "../../shelf/types";

interface Row { Id: number; Title: string; Shelf: string; Audience: string[]; RevisionDate: string; LastChanged: string; WordCount: number; RevisionCount: number; PolicyOwner?: string; FileRef: string; ServerRedirectedEmbedUri?: string }
interface Old { VersionId: number; VersionLabel: string; IsCurrentVersion: boolean; RevisionDate: string; ChangeNote?: string; SaysSomethingNew: boolean }
/** SharePoint hands back midnight at the site's clock, in UTC. Noon is the same day everywhere that matters. */
const date = (s: string): string => s ? new Date(Date.parse(s) + 12 * 36e5).toISOString().slice(0, 10) : "";
/** The day it was where you are. */
const localDay = (d: Date): string => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const quote = (s: string): string => encodeURIComponent(s.replace(/'/g, "''"));

/** Reads the shelf out of a document library: one Word file per policy, one file version per revision. */
export async function fromSharePoint(http: SPHttpClient, site: string, me: { name: string; email: string }, library: string, signOffs: string): Promise<Source> {
  const api = `${site}/_api/web/lists/getbytitle('${quote(library)}')`, notes = `${site}/_api/web/lists/getbytitle('${quote(signOffs)}')/items`, J = { headers: { Accept: "application/json;odata=nometadata", "odata-version": "" } };
  const get = async <T>(url: string): Promise<T> => { const r = await http.get(url, SPHttpClient.configurations.v1, J); if (!r.ok) throw new Error(`SharePoint said ${r.status}`); return (await r.json()) as T; };
  const files = new Map<string, Promise<Block[]>>(), today = localDay(new Date());

  const user = await get<{ Id: number }>(`${site}/_api/web/currentuser?$select=Id`);
  const [rows, read] = await Promise.all([get<{ value: Row[] }>(`${api}/items?$select=Id,Title,Shelf,Audience,RevisionDate,LastChanged,WordCount,RevisionCount,PolicyOwner,FileRef&$filter=RevisionDate ne null&$orderby=Title&$top=2000`),
    get<{ value: { PolicyId: number; RevisionRead: string; Created: string }[] }>(`${notes}?$select=PolicyId,RevisionRead,Created&$filter=AuthorId eq ${user.Id}&$orderby=Id&$top=2000`)]);
  const mine = new Map(read.value.map(r => [r.PolicyId, r] as [number, typeof r]));
  const policies: Policy[] = rows.value.map(r => { const m = mine.get(r.Id); return { id: r.Id, title: r.Title, shelf: r.Shelf || "Unshelved", who: r.Audience || [], words: r.WordCount || 300, revisions: r.RevisionCount || 1, touched: date(r.RevisionDate), changed: date(r.LastChanged) || date(r.RevisionDate),
    owner: r.PolicyOwner || undefined, url: `${window.location.origin}${encodeURI(r.FileRef)}?web=1`, readOn: m ? localDay(new Date(m.Created)) : undefined, readRevision: m ? date(m.RevisionRead) : undefined }; });

  return { today, policies, me: me.name,
    async history(p) {
      const v = (await get<{ value: Old[] }>(`${api}/items(${p.id})/versions?$select=VersionId,VersionLabel,IsCurrentVersion,RevisionDate,ChangeNote,SaysSomethingNew&$top=500`)).value.reverse();
      return v.map((x): Revision => ({ n: x.IsCurrentVersion ? 0 : x.VersionId, label: x.VersionLabel, date: date(x.RevisionDate), note: x.ChangeNote || "", real: x.SaysSomethingNew }));
    },
    text(p, r) {
      const key = `${p.id}:${r.n}`; let t = files.get(key);
      if (!t) {
        t = http.get(`${api}/items(${p.id})/File${r.n ? `/versions(${r.n})` : ""}/$value`, SPHttpClient.configurations.v1).then(async (x: SPHttpClientResponse) => { if (!x.ok) throw new Error(`SharePoint said ${x.status}`); return readDocx(new Uint8Array(await x.arrayBuffer())); });
        t.catch(() => files.delete(key)); files.set(key, t);
      }
      return t;
    },
    async sign(p, r) {
      const x = await http.post(notes, SPHttpClient.configurations.v1, { headers: { ...J.headers, "Content-Type": "application/json;odata=nometadata" }, body: JSON.stringify({ Title: p.title, PolicyId: p.id, RevisionRead: `${r.date}T12:00:00Z` }) });
      if (!x.ok) throw new Error(`SharePoint said ${x.status}`); return today;
    } };
}
