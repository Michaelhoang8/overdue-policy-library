// Builds the library in a SharePoint site and loads every revision as a real file version, with its real date.
// Bundle it (npm run seed), open your site signed in, and run it from the browser console: see the README.
import { writeDocx } from "../spfx/src/shelf/docx";
import { Pack } from "../site/src/file";

const J = { Accept: "application/json;odata=nometadata", "Content-Type": "application/json;odata=nometadata" };
let digest = "", until = 0;
async function call(site: string, path: string, body?: unknown, how = "POST", extra: Record<string, string> = {}): Promise<any> {
  if (how !== "GET" && Date.now() > until) { const d = await (await fetch(`${site}/_api/contextinfo`, { method: "POST", headers: J })).json(); digest = d.FormDigestValue; until = Date.now() + (d.FormDigestTimeoutSeconds - 120) * 1000; }
  for (let t = 0; ; t++) {
    const r = await fetch(`${site}/_api/web/${path}`, { method: how, headers: { ...J, ...(how === "GET" ? {} : { "X-RequestDigest": digest }), ...extra }, body: body === undefined ? undefined : body instanceof Uint8Array ? (body as unknown as BodyInit) : JSON.stringify(body) });
    if ((r.status === 429 || r.status === 503) && t < 6) { await new Promise(k => setTimeout(k, 1000 * Number(r.headers.get("Retry-After") || 10))); continue; } // asked to slow down, so slow down
    if (r.status === 409 && t < 6) { await new Promise(k => setTimeout(k, 700 * (t + 1))); continue; } // SharePoint was still filing the last one
    const text = await r.text(), j = text ? JSON.parse(text) : {}; if (!r.ok) throw new Error(`${r.status}: ${j["odata.error"]?.message?.value ?? text.slice(0, 200)}`); return j;
  }
}
const field = (name: string, label: string, type: string, rest = "", inner = ""): string => `<Field Type="${type}" Name="${name}" StaticName="${name}" DisplayName="${label}" ${rest}>${inner}</Field>`;
const choices = (c: string[]): string => `<CHOICES>${c.map(x => `<CHOICE>${x.replace(/&/g, "&amp;")}</CHOICE>`).join("")}</CHOICES>`;
const us = (d: string): string => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}/${d.slice(0, 4)}`;

export async function build(site: string, d: Pack, log: (s: string) => void): Promise<void> {
  const have = (await call(site, "lists?$select=Title", undefined, "GET")).value.map((l: { Title: string }) => l.Title);
  const add = async (list: string, fields: string[]): Promise<void> => {
    const got = (await call(site, `lists/getbytitle('${list}')/fields?$select=InternalName`, undefined, "GET")).value.map((f: { InternalName: string }) => f.InternalName);
    for (const x of fields) if (got.indexOf(/Name="([^"]+)"/.exec(x)![1]) < 0) await call(site, `lists/getbytitle('${list}')/fields/createfieldasxml`, { parameters: { SchemaXml: x, Options: 8 } });
  };
  if (have.indexOf("Policies") < 0) await call(site, "lists", { BaseTemplate: 101, Title: "Policies", Description: "Every policy, with every revision.", EnableVersioning: true, MajorVersionLimit: 500 });
  await call(site, "lists/getbytitle('Policies')", { EnableVersioning: true, MajorVersionLimit: 500 }, "POST", { "X-HTTP-Method": "MERGE", "IF-MATCH": "*" });
  await add("Policies", [field("Shelf", "Shelf", "Choice", "", choices([...new Set(d.policies.map(p => p.s))])), field("Audience", "For", "MultiChoice", "", choices(["everyone", "technical", "suppliers"])), field("RevisionDate", "Edited", "DateTime", 'Format="DateOnly"'), field("LastChanged", "Really changed", "DateTime", 'Format="DateOnly"'),
    field("SaysSomethingNew", "Says something new", "Boolean", "", "<Default>1</Default>"), field("ChangeNote", "What was done", "Text", 'MaxLength="255"'), field("PolicyOwner", "Owner", "Text", 'MaxLength="255"'), field("WordCount", "Words", "Number", 'Decimals="0"'), field("RevisionCount", "Revisions", "Number", 'Decimals="0"')]);
  if (have.indexOf("Sign-offs") < 0) await call(site, "lists", { BaseTemplate: 100, Title: "Sign-offs", Description: "Who read which revision, and when." });
  // Everyone can see every sign-off, and nobody can change somebody else's.
  await call(site, "lists/getbytitle('Sign-offs')", { ReadSecurity: 1, WriteSecurity: 2, EnableAttachments: false }, "POST", { "X-HTTP-Method": "MERGE", "IF-MATCH": "*" });
  await add("Sign-offs", [field("PolicyId", "Policy ID", "Number", 'Decimals="0"'), field("RevisionRead", "Revision read", "DateTime", 'Format="DateOnly"')]);
  log("lists ready");

  const base = new URL(site).pathname.replace(/\/$/, ""), q = d.policies.slice(); let files = 0, versions = 0, broken = false; // one failure stops all four
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let p = q.shift(); p && !broken; p = q.shift()) {
      const name = `${p.t.replace(/["*:<>?/\\|#%]/g, " ").replace(/\s+/g, " ").trim()}.docx`, at = `getFileByServerRelativePath(decodedurl='${encodeURIComponent(`${base}/Policies/${name}`.replace(/'/g, "''"))}')`;
      // Finished ones are skipped; half-finished ones start over.
      const had = await fetch(`${site}/_api/web/${at}/ListItemAllFields?$select=RevisionCount,OData__UIVersionString`, { headers: J }).then(r => r.ok ? r.json() : null);
      if (had && had.RevisionCount === p.r.length && had.OData__UIVersionString === `${p.r.length}.0`) { files++; versions += p.r.length; continue; }
      if (had) await call(site, at, undefined, "POST", { "X-HTTP-Method": "DELETE" });
      let real = p.r[0][0];
      for (let i = 0; i < p.r.length && !broken; i++) {
        const [date, , note, isNew, text] = p.r[i]; if (isNew) real = date;
        await call(site, `getFolderByServerRelativePath(decodedurl='${encodeURIComponent(`${base}/Policies`)}')/files/addusingpath(decodedurl='${encodeURIComponent(name.replace(/'/g, "''"))}',overwrite=true)`, writeDocx(text.map(k => d.blocks[k])), "POST", { "Content-Type": "application/octet-stream" });
        const set: Record<string, string> = { Title: p.t, Shelf: p.s, Audience: p.w.join(";#"), RevisionDate: us(date), LastChanged: us(real), SaysSomethingNew: isNew ? "1" : "0", ChangeNote: note.slice(0, 250), PolicyOwner: p.o.slice(0, 250), WordCount: String(p.n), RevisionCount: String(i + 1), Modified: `${us(date)} 12:00 PM` };
        const r = await call(site, `${at}/ListItemAllFields/validateUpdateListItem`, { formValues: Object.keys(set).map(k => ({ FieldName: k, FieldValue: set[k] })), bNewDocumentUpdate: true });
        const bad = (r.value as { HasException: boolean; FieldName: string; ErrorMessage: string }[]).filter(x => x.HasException); if (bad.length) throw new Error(`${p.t}: ${bad.map(x => `${x.FieldName} ${x.ErrorMessage}`).join("; ")}`);
        versions++;
      }
      files++; if (files % 20 === 0) log(`${files} policies, ${versions} revisions`);
    }
  }).map(lane => lane.catch(e => { broken = true; throw e; })));
  log(`DONE ${files} policies, ${versions} revisions`);
}
(globalThis as unknown as { PolicySeed: unknown }).PolicySeed = { build, call };
