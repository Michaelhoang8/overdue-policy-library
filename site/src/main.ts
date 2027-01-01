import { shelf, years } from "../../spfx/src/shelf/shelf";
import { fromFile } from "./file";
const $ = (id: string) => document.getElementById(id)!, now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
(async () => {
  const d = await (await fetch("policies.json")).json(), src = fromFile(d, today, "You");
  shelf($("shelf"), src);
  // The day everything was "updated".
  const day: Record<string, [number, number]> = {}; d.policies.forEach((p: { r: [string, string, string, number, number[]][] }) => p.r.slice(1).forEach(r => { const x = day[r[0]] ??= [0, 0]; x[r[3] ? 1 : 0]++; }));
  const from = Date.parse("2020-08-01"), span = Date.parse(today) - from, W = 1000, H = 220, k = (H - 30) / Math.max(...Object.values(day).map(x => x[0] + x[1]));
  const bar = (r: [string, [number, number]]) => { const x = ((Date.parse(r[0]) - from) / span) * (W - 12), [quiet, real] = r[1]; return `<rect x="${x.toFixed(1)}" y="${(H - 24 - real * k).toFixed(1)}" width="5" height="${(real * k).toFixed(1)}" class="real"/><rect x="${x.toFixed(1)}" y="${(H - 24 - (real + quiet) * k).toFixed(1)}" width="5" height="${(quiet * k).toFixed(1)}" class="quiet"/>`; };
  const ticks = [2021, 2022, 2023, 2024, 2025, 2026].map(y => `<text x="${((Date.parse(`${y}-01-01`) - from) / span) * (W - 12)}" y="${H - 4}">${y}</text>`).join(""), big = ((Date.parse("2024-12-11") - from) / span) * (W - 12);
  $("days").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Edits per day since 2020. The tallest bar is 11 December 2024, when 149 policies changed only their contact box.">${Object.entries(day).map(bar).join("")}<path d="M0 ${H - 24}H${W}"/>${ticks}<text class="call" x="${big - 10}" y="28" text-anchor="end">11 Dec 2024: 149 policies “updated”,</text><text class="call" x="${big - 10}" y="48" text-anchor="end">0 of them say anything new</text></svg>`;
  const gap = src.policies.filter(p => years(p.changed, today) - years(p.touched, today) > 1).length; $("gap").textContent = String(gap);
})().catch(() => { $("shelf").textContent = "The policies didn't load. Refresh to try again."; });
