"""Evidence flags in docs/protocol.md order. 1 point per Y, 0 per dot."""
import json
import sys
from statistics import median

WEIGHTS = [20, 10, 8, 10, 9, 8, 10, 12, 8, 5]
# Fixed judgements: geometry last two, parameters last two, assembly, agent,
# development, deployment, manufacturing last two, licensing and maturity.
EVIDENCE = {
    "native":  ["YY", ".Y", "YYYY.", "YYYYY", "YY.YY", "YYYY.", "Y.", "YYY.Y", "YYYY."],
    "builder": ["YY", "YY", "YYYYY", "YYYYY", "YYYY.", "YYYY.", "YY", "YYY.Y", "YYYYY"],
    "wasm":    ["YY", "YY", "YYYY.", "YYYYY", "YYYYY", "YYYYY", "Y.", "YYY.Y", "YYYYY"],
    "mesh":    ["..", "Y.", "YYY..", "YYYYY", "YYY.Y", "YYYY.", "Y.", "YYYYY", "YYYYY"],
}


def score(report, name):
    trials = report["trials"][name]
    rows = [r for t in trials.values() for r in t["rows"]]
    if len(rows) != 18 or set(trials) != {"phone", "enclosure", "watch"}:
        raise ValueError("Full measurements required")
    geom, param, assembly, agent, dev, deploy, manufacture, license_, mature = EVIDENCE[name]
    passes = []
    for trial in trials.values():
        r = trial["rows"]
        assert len(r) == 6 and [i["variant"] for i in r] == [0, 1]*3
        passes.append(all(i["checks"]["raw"] for i in r) and
                      r[0]["raw"]["size"] != r[1]["raw"]["size"])
    stl = all(r["checks"]["stl"] for r in rows)
    step = all(r["checks"].get("step", False) for r in rows)
    cylinders = step and all(r["checks"].get("cylinder", False)
                             for k in ("enclosure", "watch") for r in trials[k]["rows"])
    peak = max(i["peak_kib"]/1024 for i in trials.values())
    speed = median(r["build_ms"] for r in rows)
    init = median(i["init_ms"] for i in trials.values())
    perf = [speed<=500, speed<=100, peak<=500, peak<=200, init<=500]
    def flags(values):
        return "".join("Y" if x else "." for x in values)
    bits = [flags(passes)+geom, flags(passes)+param, assembly, agent, dev, deploy, flags(perf),
            flags([stl, step, cylinders])+manufacture, license_, mature]
    assert all(len(i)==5 for i in bits)
    points = [i.count("Y") for i in bits]
    return dict(evidence=bits, scores=points, total=sum(x*w for x,w in zip(points, WEIGHTS))/5,
                eligible=step and cylinders and all(passes) and all(r["ok"] for r in rows))


if __name__ == "__main__":
    with open(sys.argv[1]) as f:
        data = json.load(f)
    print(json.dumps({k:score(data,k) for k in EVIDENCE},indent=2))
