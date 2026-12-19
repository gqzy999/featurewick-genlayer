"""Replay finalized observations without a VM, network or signing key."""
import json
from pathlib import Path

source = Path("contract.py").read_text().split("class ")[0]
exec(source.replace("from genlayer import *", ""))
records = json.loads(Path("network.json").read_text())["transactions"][1:]


def rejects(fn, *args):
    try:
        fn(*args)
    except Exception:
        return
    raise AssertionError(args)


for tx in records:
    record = tx["state"]
    data = record["input"]
    prepare(data)
    observed = record["snapshot"] if "snapshot" in record else normalize(data, record["rows"])
    assert solve(data, observed) == record["result"]
    print(tx["ref"], record["result"]["status"])

assert [x["state"]["result"]["status"] for x in records] == ["EXPOSED","CLEAR","UNKNOWN"]
d = records[0]["state"]["input"]
assert prepare(d) == "https://index.crates.io/3/l/log"
rejects(prepare, dict(d, crate="../log"))
fixture = {"graph":{"a":["b"],"b":["a","z"],"z":[],"c":["dep:z"]},"yanked":False}
r = solve(dict(d, enable=["a","c"], ban=["z"]), fixture)
assert r["paths"] == {"a":[["a","b","z"]]} and r["retain"] == ["c"]
assert solve(d, {"yanked":True,"graph":{}})["status"] == "YANKED"
rejects(snapshot, d, "")
