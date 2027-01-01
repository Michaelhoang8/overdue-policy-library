"""Every revision of every policy, from the git history of a published policy set.

usage: git clone https://github.com/ministryofjustice/security-guidance
       python data/history.py path/to/security-guidance data/policies.json

A revision counts when the words change. Fixes to tags, links and layout don't, and several edits on one day are one revision."""
import json, re, subprocess, sys, xml.etree.ElementTree as ET
from pathlib import Path

WHO = {"audience-basic": "everyone", "audience-tech": "technical", "audience-suppliers": "suppliers"}
SKIP = {"conrefs", "tstamp-src", "changelog", "intranet-landing-page", "cyber-and-technical-security-guidance", "glossary", "standards-assurance-tables"}

def git(repo, *a): return subprocess.run(["git", "-C", repo, *a], capture_output=True, check=True).stdout.decode("utf-8", "replace")
def parse(s):
    try: return ET.fromstring(re.sub(r"<!DOCTYPE.*?>", "", s, flags=re.S).replace("&nbsp;", " "))
    except ET.ParseError: return None

def phrases(s):
    """The set's own shorthand, such as the organisation's name."""
    t = parse(s); return {} if t is None else {e.get("id"): e for e in t.iter() if e.get("id")}

# One source makes a public website, an intranet and PDFs. This keeps the public website's wording.
other = lambda e: bool(e.get("platform")) and not {"github", "html"} & set(e.get("platform").split())

def words(e, ref, who="audience-basic"):
    if e.tag in ("draft-comment", "image", "data", "indexterm", "prolog") or other(e) or (e.get("audience") and e.tag == "ph" and who not in e.get("audience")): return ""
    src = e.get("conref"); t = e.text or ""
    if src and "#" in src: k = src.split("#")[-1].split("/")[-1]; t = words(ref[k], ref, who) if k in ref and ref[k] is not e else ""
    return t + "".join(words(c, ref, who) + (c.tail or "") for c in e)

BLOCK = {"p", "li", "title", "note", "codeblock", "row", "strow", "sthead", "dt", "dd", "shortdesc", "lines", "pre", "example", "section", "ul", "ol", "table", "dl", "body", "topic", "sl", "sli"}
def blocks(root, ref, who):
    out, tidy = [], lambda s: re.sub(r"\s+", " ", s).strip()
    def add(kind, s):
        s = tidy(s)
        if s: out.append([kind, s])
    def walk(e, depth, li=False):
        if e.tag in ("draft-comment", "prolog", "related-links") or other(e) or (e.get("audience") and who not in e.get("audience") and e.tag != "topic"): return
        if e.tag == "title": add("h" + str(min(4, max(1, depth))), words(e, ref, who)); return
        if e.tag in ("row", "strow", "sthead"): add("tr", " | ".join(tidy(words(c, ref, who)) for c in e)); return
        if e.tag in ("codeblock", "pre", "lines"): add("pre", words(e, ref, who)); return
        deep = depth + (e.tag in ("topic", "section", "example")); kind = "li" if e.tag in ("li", "sli", "dd") or li else "p"
        run = (words_ref(e, ref, who) if e.get("conref") else e.text or "")
        for c in e:
            if c.tag in BLOCK: add(kind, run); run = ""; walk(c, deep, e.tag in ("li", "sli", "dd") and c.tag in ("p", "note")); run = c.tail or ""
            else: run += words(c, ref, who) + (c.tail or "")
        add(kind, run)
    walk(root, 0); return out
def words_ref(e, ref, who): k = e.get("conref").split("#")[-1].split("/")[-1]; return words(ref[k], ref, who) if k in ref else ""

CONTACT = re.compile(r"^(feedback|contacts?( details| and feedback)?)\b(?!.{200})|questions or comments about this guidance|suggestions for improvement|^for any (further )?(questions|queries)|contact the (security team|cyber)|^(email|slack|intranet)\s*:", re.I)
def substance(b):
    """The policy without its "contact us" box. If this didn't change, nobody has to read it again."""
    return [re.sub(r"\W+", " ", t).lower().strip() for _, t in b if not CONTACT.search(t) and "@" not in t]

def shelves(repo):
    """Which shelf each policy sits on, and who it's for, from the set's own table of contents."""
    out = {}
    def walk(e, shelf, who):
        for c in e:
            w = [WHO[a] for a in (c.get("audience") or "").split() if a in WHO] or who
            if c.tag == "topichead": n = c.find("topicmeta/navtitle"); walk(c, shelf or (re.sub(r"\s+", " ", "".join(n.itertext())).strip() if n is not None else c.get("navtitle")), w)
            elif c.tag == "topicref":
                k = (c.get("href") or "").split("#")[0].removesuffix(".dita")
                if k and k not in out: out[k] = (shelf or "General", sorted(set(w)))
                walk(c, shelf, w)
    walk(parse(Path(repo, "dita/moj-guidance.ditamap").read_text(encoding="utf-8")), None, ["everyone"]); return out

def main(repo, out):
    ref, where, policies = phrases(Path(repo, "dita/conrefs.dita").read_text(encoding="utf-8")), shelves(repo), []
    for f in sorted(Path(repo, "dita").glob("*.dita")):
        k = f.stem
        if k in SKIP or k not in where: continue
        who = next(a for a, n in WHO.items() if n in where[k][1]); revs, day = [], None
        for line in git(repo, "log", "--reverse", "--no-merges", "--date=short", "--format=%H\t%ad\t%s", "--", f"dita/{f.name}").splitlines():
            h, d, note = line.split("\t", 2)
            try: root = parse(git(repo, "show", f"{h}:dita/{f.name}"))
            except subprocess.CalledProcessError: continue
            if root is None: continue
            b = blocks(root, ref, who)
            if not b or (revs and b == revs[-1]["text"]): continue
            r = {"date": d, "id": h[:8], "note": re.sub(r"\s*https?://\S+|\.$", "", note).strip(), "text": b, "real": not revs or substance(b) != substance(revs[-1]["text"])}
            if revs and revs[-1]["date"] == d: r["real"] = len(revs) == 1 or substance(b) != substance(revs[-2]["text"]); revs[-1] = r
            else: revs.append(r)
        if not revs: continue
        last = revs[-1]["text"]; facts = dict(re.match(r"([^:]+):\s*(.*)", t).groups() for _, t in last[:14] if re.match(r"(Policy owner|Authorised by|Date of publication|Document version|Review|Authors|Classification|Scope|Expiry):", t))
        policies.append({"key": k, "title": next((t for h, t in last if h == "h1"), k), "shelf": where[k][0], "who": where[k][1], "facts": facts, "words": sum(len(t.split()) for _, t in last), "revisions": revs})
    Path(out).write_text(json.dumps({"source": "ministryofjustice/security-guidance", "commit": git(repo, "rev-parse", "HEAD").strip(), "asOf": git(repo, "log", "-1", "--date=short", "--format=%ad").strip(), "policies": policies}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n = sum(len(p["revisions"]) for p in policies); print(len(policies), "policies,", n, "revisions,", len({p["shelf"] for p in policies}), "shelves")

if __name__ == "__main__": main(*sys.argv[1:])
