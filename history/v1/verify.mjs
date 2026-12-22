import fs from "node:fs";
import assert from "node:assert/strict";
import { createClient } from "genlayer-js";
import { studionet as chain } from "genlayer-js/chains";
const read = (name) => JSON.parse(fs.readFileSync(name));
const { address, who, transactions } = read("network.json");
const cases = read("cases.json");
const client = createClient({ chain });
assert.equal(BigInt(await client.request({ method: "eth_chainId" })), 61999n);
assert.equal(transactions.length, cases.length + 1);
for (const [i, t] of transactions.entries()) {
  const x = await client.getTransaction({ hash: t.hash });
  assert.equal(x.statusName, "FINALIZED");
  assert.equal(x.result_name, "MAJORITY_AGREE");
  assert.equal(
    x.consensus_data.leader_receipt.at(-1).execution_result,
    "SUCCESS",
  );
  assert.equal(x.leader_only, false);
  assert.equal(x.from_address.toLowerCase(), who.toLowerCase());
  assert.equal(x.to_address.toLowerCase(), address.toLowerCase());
  assert.equal(BigInt(x.data.user_value), 0n);
  if (!i) {
    assert.deepEqual(
      Buffer.from(x.data.contract_code, "base64"),
      fs.readFileSync("contract.py"),
    );
  } else {
    const [ref, input] = cases[i - 1];
    assert.equal(t.ref, ref);
    assert.deepEqual(t.state.input, input);
    const raw = await client.readContract({
      address,
      functionName: "get",
      args: [who, t.ref],
      transactionHashVariant: "latest-final",
    });
    assert.deepEqual(JSON.parse(raw), t.state);
  }
  console.log(
    t.ref,
    t.hash,
    x.statusName,
    x.result_name,
    t.state?.result.status || "source matched",
  );
}
const browser = read("browser.json");
const tx = await client.getTransaction({ hash: browser.hash });
assert.equal(tx.from_address.toLowerCase(), browser.who.toLowerCase());
assert.equal(tx.to_address.toLowerCase(), address.toLowerCase());
assert.equal(tx.statusName, "FINALIZED");
assert.equal(tx.result_name, "MAJORITY_AGREE");
assert.equal(tx.leader_only, false);
assert.equal(
  tx.consensus_data.leader_receipt.at(-1).execution_result,
  "SUCCESS",
);
assert.equal(BigInt(tx.data.user_value), 0n);
const raw = await client.readContract({
  address,
  functionName: "get",
  args: [browser.who, browser.ref],
  transactionHashVariant: "latest-final",
});
assert.deepEqual(JSON.parse(raw), browser.state);
console.log("Browser", browser.hash, browser.state.result.status);
