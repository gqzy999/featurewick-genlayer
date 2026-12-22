# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *
import json


def check(condition):
    if not condition:
        raise Exception("Invalid or ambiguous input")


def pack(data):
    return json.dumps(data, sort_keys=True, separators=(",", ":"))


def prepare(d):
    check(type(d) is dict and sorted(d) == ["ban","crate","enable","version"])
    name = d["crate"]
    check(type(name) is str and name.isascii() and name.islower() and 1 <= len(name) <= 48)
    check(all(c.isalnum() or c in "-_" for c in name))
    v = d["version"]
    check(type(v) is str and v.isascii() and len(v) <= 24 and len(v.split(".")) == 3)
    check(all(s.isdigit() for s in v.split(".")))
    for key in ("enable","ban"):
        values = d[key]
        check(type(values) is list and 1 <= len(values) <= 10)
        check(all(type(s) is str and 1 <= len(s) <= 64 for s in values))
        check(len(values) == len(set(values)))
    prefix = str(len(name)) if len(name)<3 else "3/"+name[0] if len(name)==3 else name[:2]+"/"+name[2:4]
    return "https://index.crates.io/"+prefix+"/"+name


def snapshot(d, body):
    for line in body.splitlines():
        if not line:
            continue
        r = json.loads(line)
        if r["name"] == d["crate"] and r["vers"] == d["version"]:
            features = dict(r["features"])
            features.update(r.get("features2", {}))
            check(len(features) <= 160)
            return {"graph":features,"checksum":r["cksum"],"yanked":r["yanked"]}
    raise Exception("Release missing")


def solve(d, snap):
    graph = snap["graph"]
    if snap["yanked"]:
        return {"status":"YANKED"}
    unknown = sorted(set(d["enable"]+d["ban"])-set(graph))
    if unknown:
        return {"status":"UNKNOWN","names":unknown}
    paths = {}
    remove = []
    reached = set()
    for root in sorted(d["enable"]):
        queue = [[root]]
        seen = {root}
        while queue:
            path = queue.pop(0)
            node = path[-1]
            reached.add(node)
            if node in d["ban"]:
                paths.setdefault(root, []).append(path)
            for child in sorted(graph[node]):
                if child in graph and child not in seen:
                    seen.add(child)
                    queue.append(path+[child])
        if root in paths:
            remove.append(root)
    return {"status":"EXPOSED" if remove else "CLEAR", "paths":paths,
            "disable":remove, "active":sorted(reached),
            "retain":sorted(set(d["enable"])-set(remove))}


def evaluate(old, data, snap):
    result = solve(data, snap) if snap else {"status":"UNVERIFIED"}
    anchor = old.get("anchor") or snap.get("checksum","")
    fault = old.get("fault",False) or bool(snap and snap["checksum"] != anchor)
    if fault:
        result = {"status":"CHECKSUM_DRIFT"}
    passed = result["status"] == "CLEAR"
    gate = "APPROVED" if passed else "BLOCKED"
    if result["status"] == "UNVERIFIED":
        gate = "UNVERIFIED"
    elif not passed and old.get("issued"):
        gate = "REVOKED"
    return {"result":result,"gate":gate,"anchor":anchor,"fault":fault,
            "issued":passed or old.get("issued",False)}


class FeatureWick(gl.Contract):
    records: TreeMap[str, str]
    latest: TreeMap[str, str]

    def __init__(self):
        pass

    @gl.public.write
    def submit(self, ref: str, payload: str) -> None:
        check(ref.isascii() and ref.isalnum() and 1 <= len(ref) <= 24)
        key = str(gl.message.sender_address).lower() + "/" + ref
        check(not self.records.get(key, "") and len(payload) <= 2400)
        request = json.loads(payload)
        plan = key
        data = request
        old = {}
        if sorted(request) == ["owner","plan","revision"]:
            plan = request["owner"].lower()+"/"+request["plan"]
            old = json.loads(self.latest[plan])
            check(type(request["revision"]) is int and old["revision"] == request["revision"])
            data = old["policy"]
        url = prepare(data)

        def observe():
            try:
                response = gl.nondet.web.get(url)
                if response.status == 200:
                    return pack(snapshot(data, response.body.decode("utf-8")))
            except Exception:
                pass
            return "{}"

        def validate(proposal):
            return isinstance(proposal, gl.vm.Return) and proposal.calldata == observe()

        snap = json.loads(gl.vm.run_nondet_unsafe(observe, validate))
        entry = evaluate(old, data, snap)
        entry.update({"input":request,"policy":data,"source":url,"snapshot":snap,
                      "plan":plan,"event":key,"revision":old.get("revision",0)+1})
        self.latest[plan] = pack(entry)
        self.records[key] = pack(entry)

    @gl.public.view
    def get(self, owner: str, ref: str) -> str:
        return self.records.get(owner.lower() + "/" + ref, "")

    @gl.public.view
    def current(self, owner: str, ref: str) -> str:
        return self.latest.get(owner.lower() + "/" + ref, "")

    @gl.public.view
    def permit(self, owner: str, ref: str) -> str:
        raw = self.latest.get(owner.lower() + "/" + ref, "")
        return raw if raw and json.loads(raw)["gate"] == "APPROVED" else ""
