"""Offline replay of recorded observations. No live consensus is simulated."""
from pathlib import Path
import json

source = Path("contract.py").read_text().split("class ")[0]
exec(source.replace("from genlayer import *", ""))
log = json.loads(Path("network.json").read_text())
states = {t["ref"]:t["state"] for t in log["transactions"][1:]}


def rejects(fn, *args):
    try:
        fn(*args)
    except Exception:
        return
    raise AssertionError(args)


for event in states.values():
    assert prepare(event["policy"]) == event["source"]
    assert solve(event["policy"],event["snapshot"]) == event["result"]
assert states["Trace"]["gate"]=="BLOCKED"
assert states["Typo"]["gate"]=="BLOCKED"
assert states["Review"]["revision"]==2
assert states["Review"]["policy"]==states["Lean"]["policy"]
old = states["Lean"]
d, snap = old["policy"],old["snapshot"]
assert evaluate(old,d,dict(snap,yanked=True))["gate"]=="REVOKED"
assert evaluate(old,d,{})["gate"]=="UNVERIFIED"
drift = evaluate(old,d,dict(snap,checksum="changed"))
assert drift["gate"]=="REVOKED" and evaluate(drift,d,snap)["fault"]
rejects(prepare,dict(d,crate="../log"))
