import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readDocx, writeDocx } from "../spfx/src/shelf/docx";
import { compare, newWords } from "../spfx/src/shelf/diff";
import { years } from "../spfx/src/shelf/shelf";
import { fromFile } from "../site/src/file";
import { Block } from "../spfx/src/shelf/types";

const pack = JSON.parse(readFileSync("site/policies.json", "utf8")), src = fromFile(pack, "2027-01-01", "me");

test("every policy survives a trip through Word", async () => {
  for (const p of src.policies) { const h = await src.history(p), t = await src.text(p, h[h.length - 1]); assert.deepEqual(readDocx(writeDocx(t)), t, p.title); }
});
test("only what changed gets marked", () => {
  const a: Block[] = [["h1", "Passwords"], ["p", "Use at least 8 characters for every password you set."], ["p", "Ask for help."]], b: Block[] = [["h1", "Passwords"], ["p", "Use at least 12 characters for every password you set."], ["p", "Never reuse one."], ["p", "Ask for help."]];
  const c = compare(a, b); assert.deepEqual(c.map(x => x.how), ["same", "edit", "add", "same"]);
  assert.ok(c[1].how === "edit" && c[1].bits.some(([h, t]) => h === "cut" && t.trim() === "8") && c[1].bits.some(([h, t]) => h === "add" && t.trim() === "12"));
  assert.equal(newWords(compare(b, b)), 0);
});
test("comparing rebuilds both sides exactly, for real revisions", async () => {
  for (const p of src.policies.filter(x => x.revisions > 8)) { const h = await src.history(p);
    for (let i = 1; i < h.length; i++) { const a = await src.text(p, h[i - 1]), b = await src.text(p, h[i]), c = compare(a, b); assert.deepEqual(c.filter(x => x.how !== "cut").map(x => x.block), b, `${p.title} ${h[i].date}`); } }
});
test("the numbers on the page are the numbers in the data", () => {
  const P = src.policies, now = "2027-01-01"; assert.equal(P.length, 152); assert.equal(P.filter(p => years(p.changed, now) > 1).length, 151);
  const day = pack.policies.flatMap((p: { r: [string, string, string, number][] }) => p.r.filter(r => r[0] === "2024-12-11")); assert.equal(day.length, 149); assert.equal(day.filter((r: [string, string, string, number]) => r[3]).length, 0);
});
