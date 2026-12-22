import assert from "node:assert/strict";
import fs from "node:fs";
import { createClient } from "genlayer-js";
import { studionet as chain } from "genlayer-js/chains";
const c = createClient({ chain }),
  refresh = process.argv.includes("--snapshot");
const read = (f) => JSON.parse(fs.readFileSync(f));
const net = read(refresh ? "journal.json" : "network.json");
const { address, transactions } = net;
const cases = read("cases.json");
assert.equal(transactions.length, cases.length + 1);
assert.equal(BigInt(await c.request({ method: "eth_chainId" })), 61999n);
const get = async (owner, ref, fn = "get") =>
  c.readContract({
    address,
    functionName: fn,
    args: [owner, ref],
    transactionHashVariant: "latest-final",
  });
async function check(t, i) {
  let x = await c.getTransaction({ hash: t.hash });
  for (let a = 0; refresh && a < 50 && x.statusName === "ACCEPTED"; a++) {
    await new Promise((r) => setTimeout(r, 6000));
    x = await c.getTransaction({ hash: t.hash });
  }
  const actual = {
    status: x.statusName,
    result: x.result_name,
    execution: x.consensus_data.leader_receipt.findLast(
      (r) => r.mode === "leader",
    ).execution_result,
    leader_only: x.leader_only,
    sender: x.from_address,
    to: x.to_address,
    votes: x.consensus_data.votes,
  };
  assert.equal(actual.status, "FINALIZED");
  assert.equal(actual.result, "MAJORITY_AGREE");
  assert.equal(actual.execution, "SUCCESS");
  assert.equal(actual.leader_only, false);
  assert.equal(actual.sender.toLowerCase(), t.who.toLowerCase());
  assert.equal(actual.to.toLowerCase(), address.toLowerCase());
  assert.equal(BigInt(x.data.user_value), 0n);
  if (!i)
    assert.deepEqual(
      Buffer.from(x.data.contract_code, "base64"),
      fs.readFileSync("contract.py"),
    );
  else {
    const state = JSON.parse(await get(t.who, t.ref));
    if (i > 0) {
      assert.equal(t.ref, cases[i - 1][1]);
      assert.deepEqual(state.input, cases[i - 1][2]);
    }
    assert.equal(state.event, t.who.toLowerCase() + "/" + t.ref);
    if (refresh && i > 0) t.state = state;
    else assert.deepEqual(state, t.state);
  }
  if (refresh) Object.assign(t, actual);
  else for (const k of Object.keys(actual)) assert.deepEqual(actual[k], t[k]);
  console.log(
    t.ref,
    x.statusName,
    t.state?.result.status || "source matched",
    t.state?.gate || "",
  );
}
await Promise.all(transactions.map(check));
if (refresh)
  fs.writeFileSync("network.json", JSON.stringify(net, null, 2) + "\n");
if (fs.existsSync("browser.json")) {
  const b = read("browser.json");
  await check(b, -1);
  if (refresh)
    fs.writeFileSync("browser.json", JSON.stringify(b, null, 2) + "\n");
}
