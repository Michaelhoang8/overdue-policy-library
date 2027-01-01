// The bookshelf. Thicker = longer. Taller = revised more often. Colour = who it's for. Faded = years since it really changed.
import { Block, Policy, Revision, Source } from "./types";
import { Change, compare, newWords } from "./diff";

const esc = (s: unknown): string => String(s === undefined || s === null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
const DAY = 864e5, MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const years = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / DAY / 365.25;
export const day = (d: string): string => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const ago = (y: number): string => y < 1 / 12 ? "this month" : y < 1 ? `${Math.round(y * 12)} months ago` : y < 1.5 ? "a year ago" : `${Math.round(y)} years ago`;
const median = (n: number[]): number => n.slice().sort((a, b) => a - b)[Math.floor(n.length / 2)];
/** Who has to read it: one colour each. */
export const reader = (p: Policy): "all" | "sup" | "tech" => p.who.indexOf("everyone") >= 0 ? "all" : p.who.indexOf("suppliers") >= 0 ? "sup" : "tech";
const WHO = { all: "Everyone", sup: "Suppliers and technical staff", tech: "Technical staff only" };
const CLOTH = { all: [228, 87, 46], sup: [242, 177, 52], tech: [63, 150, 214] }, DUST = [126, 132, 158];
const fade = (w: keyof typeof CLOTH, y: number): string => { const k = Math.min(0.86, Math.max(0, (y - 0.5) / 5)); return `rgb(${CLOTH[w].map((c, i) => Math.round(c + (DUST[i] - c) * k)).join(",")})`; };

export function shelf(root: HTMLElement, src: Source, opts: { title?: boolean } = {}): void {
  let truth = true, mine = "";
  const P = src.policies, now = src.today, age = (p: Policy): number => years(truth ? p.changed : p.touched, now);
  const shelves: string[] = []; P.forEach(p => { if (shelves.indexOf(p.shelf) < 0) shelves.push(p.shelf); });
  shelves.sort((a, b) => P.filter(p => p.shelf === b).length - P.filter(p => p.shelf === a).length);
  const stale = (p: Policy): boolean => !!p.readRevision && Date.parse(p.changed) > Date.parse(p.readRevision);

  root.classList.add("pl");
  root.innerHTML = `<div class="pl-top">${opts.title === false ? "" : `<h2 class="pl-h"></h2>`}<p class="pl-sub" aria-live="polite"></p>
    <div class="pl-tools"><div class="pl-seg" role="group" aria-label="Which date to trust"><button type="button" data-t="0">Last edited</button><button type="button" data-t="1">Last really changed</button></div>
    <label>I'm <select class="pl-who"><option value="">anyone</option><option value="all">ordinary staff</option><option value="tech">technical staff</option><option value="sup">a supplier</option></select></label>
    <label class="pl-find">Find <input type="search" placeholder="passwords"></label></div></div>
    <div class="pl-room">${shelves.map(s => `<section class="pl-shelf"><div class="pl-books">${P.map((p, i) => p.shelf !== s ? "" :
      `<button type="button" class="pl-book" data-i="${i}" style="width:${Math.round(19 + Math.sqrt(p.words) * 0.62)}px;height:${Math.round(168 + Math.min(72, p.revisions * 3.6))}px"><span>${esc(p.title)}</span></button>`).join("")}</div><h3>${esc(s)}</h3></section>`).join("")}</div>
    <p class="pl-key">${(Object.keys(WHO) as (keyof typeof WHO)[]).map(k => `<span><i style="background:${fade(k, 0)}"></i>${WHO[k]}</span>`).join("")}<span><i class="pl-old"></i>Faded: hasn't changed in years</span><span><i class="pl-rib"></i>You've read it</span><span>Thick = long. Tall = revised a lot.</span></p>
    <div class="pl-tip" hidden></div><dialog class="pl-open"></dialog>`;
  const $ = <T extends Element>(q: string): T => root.querySelector(q) as T, all = (q: string): HTMLElement[] => Array.prototype.slice.call(root.querySelectorAll(q));
  const tip = $<HTMLElement>(".pl-tip"), box = $<HTMLDialogElement>(".pl-open"), find = $<HTMLInputElement>(".pl-find input");

  const paint = (): void => {
    const a = P.map(age), late = a.filter(x => x > 1).length, old = median(a);
    const h = root.querySelector(".pl-h"); if (h) h.textContent = truth ? `Half of these policies haven't really changed in ${Math.round(old)} years` : `On paper, most of these look about ${Math.round(old)} years old`;
    $(".pl-sub").innerHTML = truth ? `Take away edits that only touched the “contact us” box or a comma, and this is what's left. ${late} of ${P.length} are past a yearly review. Open one to see what changed, and when.` : `That's the date on the file. But a lot of those edits only touched the “contact us” box. Switch over to see when the words last changed.`;
    all(".pl-seg button").forEach(b => b.setAttribute("aria-pressed", String((b.dataset.t === "1") === truth)));
    const q = find.value.trim().toLowerCase();
    all(".pl-book").forEach(b => {
      const p = P[Number(b.dataset.i)], w = reader(p), for_me = !mine || (mine === "all" ? p.who.indexOf("everyone") >= 0 : p.who.indexOf(mine === "tech" ? "technical" : "suppliers") >= 0);
      b.style.background = fade(w, age(p)); b.classList.toggle("pl-dim", !for_me || (!!q && p.title.toLowerCase().indexOf(q) < 0));
      b.classList.toggle("pl-read", !!p.readOn && !stale(p)); b.classList.toggle("pl-again", stale(p));
      b.setAttribute("aria-label", `${p.title}. ${WHO[w]}. Last really changed ${day(p.changed)}.`);
    });
  };
  all(".pl-seg button").forEach(b => { b.onclick = () => { truth = b.dataset.t === "1"; paint(); }; });
  $<HTMLSelectElement>(".pl-who").onchange = e => { mine = (e.target as HTMLSelectElement).value; paint(); };
  find.oninput = paint;
  const room = $<HTMLElement>(".pl-room");
  room.onmousemove = e => {
    const b = (e.target as Element).closest(".pl-book") as HTMLElement; tip.hidden = !b; if (!b) return;
    const p = P[Number(b.dataset.i)], r = root.getBoundingClientRect();
    tip.innerHTML = `<b>${esc(p.title)}</b>Last edited ${ago(years(p.touched, now))}<br>Really changed ${ago(years(p.changed, now))}${stale(p) ? "<br>Changed since you read it" : ""}`;
    tip.style.left = `${Math.max(6, Math.min(e.clientX - r.left + 14, r.width - 250))}px`; tip.style.top = `${e.clientY - r.top + 20}px`;
  };
  room.onmouseleave = () => { tip.hidden = true; };
  room.onclick = e => { const b = (e.target as Element).closest(".pl-book") as HTMLElement; if (b) { tip.hidden = true; open(P[Number(b.dataset.i)]).catch(() => { box.innerHTML = `<p class="pl-oops">That policy didn't open. Close this and try again.</p>`; }); } };

  const para = (b: Block, inner: string, cls: string): string => { const t = b[0][0] === "h" ? `h${Math.min(6, Number(b[0][1]) + 2)}` : b[0] === "pre" ? "pre" : "p"; return `<${t} class="pl-${b[0]}${cls}">${inner}</${t}>`; };
  const page = (c: Change[]): string => c.map(x => x.how === "edit" ? para(x.block, x.bits.map(([h, t]) => h === "add" ? `<ins>${esc(t)}</ins>` : h === "cut" ? `<del>${esc(t)}</del>` : esc(t)).join(""), " pl-hit") : para(x.block, x.how === "add" ? `<ins>${esc(x.block[1])}</ins>` : x.how === "cut" ? `<del>${esc(x.block[1])}</del>` : esc(x.block[1]), x.how === "same" ? "" : " pl-hit")).join("");
  /** Only what changed, with a line either side for context. */
  const brief = (c: Change[]): string => { let gap = false; return c.map((x, i) => { const near = x.how !== "same" || (c[i - 1] && c[i - 1].how !== "same") || (c[i + 1] && c[i + 1].how !== "same"); if (near) { gap = false; return page([x]); } if (gap) return ""; gap = true; return `<p class="pl-gap">unchanged</p>`; }).join(""); };

  let latest = 0; // if you open another policy before this one arrives, this one gives way
  const fill = (html: string): void => { box.innerHTML = html; box.scrollTop = 0; };
  const mark = (p: Policy, on: string, rev: string): void => { p.readOn = on; p.readRevision = rev; };
  async function open(p: Policy): Promise<void> {
    const turn = ++latest; fill(`<p class="pl-oops">Opening…</p>`); if (!box.open) box.showModal();
    const H = await src.history(p), last = H[H.length - 1], text = await src.text(p, last), again = stale(p), was = again ? H.filter(r => r.date <= (p.readRevision as string)).pop() : undefined;
    const real = H.filter(r => r.real).length; if (turn !== latest) return;
    fill(`<button type="button" class="pl-x" aria-label="Close">×</button><div class="pl-cols"><aside class="pl-slip"><h3>Date slip</h3><p>${H.length} ${H.length === 1 ? "revision" : "revisions"}, ${real} that say something new. Pick one to see what it changed.</p><ol>${H.slice().reverse().map(r => `<li><button type="button" data-n="${r.n}" class="${r.real ? "" : "pl-pale"}" style="transform:rotate(${((r.n * 37) % 7 - 3) * 0.6}deg)">${day(r.date)}</button>${r.real ? "" : "<small>nothing new to read</small>"}</li>`).join("")}</ol></aside>
      <article class="pl-page"><h2>${esc(p.title)}</h2><p class="pl-facts">${WHO[reader(p)]}. ${esc(p.shelf)}. About ${Math.max(1, Math.round(p.words / 230))} min to read.${p.owner ? ` Owner: ${esc(p.owner)}.` : ""}${p.url ? ` <a href="${esc(p.url)}" target="_blank" rel="noopener">Open in Word</a>` : ""}</p>
      <p class="pl-state"></p><div class="pl-sign"></div><div class="pl-note" aria-live="polite"></div><div class="pl-text"></div></article></div>`);
    const q = <T extends Element>(s: string): T => box.querySelector(s) as T, note = q<HTMLElement>(".pl-note"), body = q<HTMLElement>(".pl-text"), y = years(p.changed, now);
    q(".pl-state").innerHTML = `${y > 1 ? `<b class="pl-late">${y < 1.17 ? "Its yearly review is due now." : "Past its yearly review."}</b>` : `<b class="pl-fine">Changed within the last year.</b>`} Last edited ${day(p.touched)}${p.touched === p.changed ? "." : `, but the words haven't changed since <b>${day(p.changed)}</b>.`}`;
    const whole = (): void => { note.innerHTML = ""; body.innerHTML = text.slice(text[0] && text[0][0] === "h1" ? 1 : 0).map(b => para(b, esc(b[1]), "")).join(""); box.querySelectorAll(".pl-slip button").forEach(b => b.classList.remove("pl-on")); };
    const show = async (from: Revision | undefined, to: Revision, why: string): Promise<void> => {
      const c = compare(from ? await src.text(p, from) : [], to === last ? text : await src.text(p, to)), n = newWords(c), total = text.reduce((t, b) => t + b[1].split(/\s+/).length, 0);
      note.innerHTML = `<p>${from ? `${why} ${n ? `<b>${n.toLocaleString("en-US")} ${n === 1 ? "word" : "words"} to read instead of ${total.toLocaleString("en-US")}.</b>` : "<b>Nothing new to read.</b>"}` : `${day(to.date)}: the first version on record.`}</p><button type="button">Show the whole policy</button>`;
      (note.querySelector("button") as HTMLButtonElement).onclick = whole; body.innerHTML = from ? brief(c) : page(c.map(x => ({ how: "same", block: x.block } as Change)));
      box.querySelectorAll<HTMLElement>(".pl-slip button").forEach(b => b.classList.toggle("pl-on", Number(b.dataset.n) === to.n));
    };
    box.querySelectorAll<HTMLElement>(".pl-slip button").forEach(b => { b.onclick = () => { const i = H.map(r => r.n).indexOf(Number(b.dataset.n)); show(H[i - 1], H[i], `${day(H[i].date)}${H[i].note ? `, “${esc(H[i].note)}”.` : "."}`).catch(() => { note.textContent = "That revision didn't load. Try again."; }); }; });
    const sign = (): void => {
      const s = q<HTMLElement>(".pl-sign"); if (p.readOn && !stale(p)) { s.innerHTML = `<span class="pl-stamp">Read ${day(p.readOn)}<small>${esc(src.me)}</small></span>`; return; }
      s.innerHTML = `<button type="button">${stale(p) ? "I've read the changes" : "I've read this"}</button><span role="status"></span>`;
      (s.querySelector("button") as HTMLButtonElement).onclick = async e => { const b = e.target as HTMLButtonElement; b.disabled = true; try { mark(p, await src.sign(p, last), last.date); sign(); s.classList.add("pl-thump"); paint(); } catch { b.disabled = false; (s.querySelector("span") as HTMLElement).textContent = "That didn't save. Try again."; } };
    };
    whole(); sign(); if (was) await show(was, last, `You read this on ${day(p.readOn as string)}. Here's what's changed since.`);
    (q(".pl-x") as HTMLButtonElement).onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); };
  }
  paint();
}
