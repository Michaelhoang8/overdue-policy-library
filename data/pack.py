"""data/policies.json -> site/policies.json, with each paragraph stored once however many revisions it appears in.
usage: python data/pack.py data/policies.json site/policies.json"""
import json, sys
d = json.load(open(sys.argv[1], encoding="utf-8")); pool = {}
ix = lambda b: pool.setdefault(tuple(b), len(pool))
P = [{"t": p["title"], "s": p["shelf"], "w": p["who"], "n": p["words"], "o": p["facts"].get("Policy owner", ""), "r": [[r["date"], r["id"], r["note"], int(r["real"]), [ix(b) for b in r["text"]]] for r in p["revisions"]]} for p in d["policies"]]
json.dump({"source": d["source"], "commit": d["commit"], "asOf": d["asOf"], "blocks": [list(b) for b in pool], "policies": P}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(P), "policies,", sum(len(p["r"]) for p in P), "revisions,", len(pool), "paragraphs")
