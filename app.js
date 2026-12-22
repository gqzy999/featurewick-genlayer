import { createClient } from "genlayer-js";
import { studionet as chain } from "genlayer-js/chains";
import net from "./network.json";
import samples from "./cases.json";
const $ = (id) => document.getElementById(id),
  reader = createClient({ chain }),
  address = net.address,
  base = "https://explorer-studio.genlayer.com/";
const tell = (message) => ($("status").textContent = message);
let account = "",
  busy = false;
const provider = window.ethereum;
$("contract").href = base + "address/" + address;
$("contract").textContent = address.slice(0, 8) + "…" + address.slice(-6);
const action = async (fn) => {
  if (busy) return;
  busy = true;
  document
    .querySelectorAll("button,select,input,textarea")
    .forEach((b) => (b.disabled = true));
  try {
    await fn();
  } catch (e) {
    tell(e.shortMessage || e.message || String(e));
  } finally {
    busy = false;
    document
      .querySelectorAll("button,select,input,textarea")
      .forEach((b) => (b.disabled = false));
  }
};
const reset = () => {
  account = "";
  $("wallet").textContent = walletText;
};
provider?.on?.("accountsChanged", reset);
provider?.on?.("chainChanged", reset);
provider?.on?.("disconnect", reset);
const request = (method, params = []) => provider.request({ method, params });
$("wallet").onclick = () =>
  action(async () => {
    if (account) {
      reset();
      tell("Wallet detached from this page.");
      return;
    }
    if (!provider)
      throw Error("Open this page in a browser with an EIP-1193 wallet.");
    await request("eth_requestAccounts");
    if (BigInt(await request("eth_chainId")) !== 61999n) {
      try {
        await request("wallet_switchEthereumChain", [{ chainId: "0xf22f" }]);
      } catch (e) {
        if (e.code !== 4902) throw e;
        await request("wallet_addEthereumChain", [
          {
            chainId: "0xf22f",
            chainName: "GenLayer Studionet",
            rpcUrls: chain.rpcUrls.default.http,
            nativeCurrency: { name: "GEN", symbol: "GEN", decimals: 18 },
          },
        ]);
      }
    }
    if (BigInt(await request("eth_chainId")) !== 61999n)
      throw Error("Switch to Studionet 61999.");
    account = (await request("eth_accounts"))[0];
    if (!account) throw Error("No account selected");
    $("wallet").textContent =
      account.slice(0, 6) + "…" + account.slice(-4) + " ×";
    $("owner").value = account;
    tell("Connected · public writes require faucet GEN.");
  });
function showLink(hash) {
  $("tx").hidden = !hash;
  if (hash) $("tx").href = base + "tx/" + hash;
}
async function read(who, ref, expected, fn = "get") {
  if (!/^0x[0-9a-f]{40}$/i.test(who) || !/^[a-z0-9]{1,24}$/i.test(ref))
    throw Error("Enter an address and an alphanumeric reference.");
  tell("Reading finalized state…");
  $("output").textContent = "";
  const raw = await reader.readContract({
    address,
    functionName: fn,
    args: [who, ref],
    transactionHashVariant: "latest-final",
  });
  if (!raw) throw Error("No finalized record for this owner and reference.");
  const record = JSON.parse(raw);
  if (fn === "current") [who, ref] = record.event.split("/");
  if (
    expected &&
    Object.keys(expected).some(
      (k) => JSON.stringify(expected[k]) !== JSON.stringify(record.input[k]),
    )
  )
    throw Error("Readback mismatch");
  $("owner").value = who;
  $("lookup").value = ref;
  $("output").textContent = JSON.stringify(record, null, 2);
  render(record);
  history.replaceState(null, "", "#" + who + "/" + ref);
  tell("Finalized record · " + ref + " · " + record.result.status);
}
$("read").onclick = () =>
  action(() => {
    showLink();
    return read($("owner").value.trim(), $("lookup").value.trim());
  });
const key = "pending/" + address;
async function track(t) {
  showLink(t.hash);
  for (let i = 0; i < 90; i++) {
    const x = await reader.getTransaction({ hash: t.hash }).catch(() => null);
    tell(
      (x?.statusName || "Awaiting receipt") +
        " · " +
        t.ref +
        " · You can resume after reload.",
    );
    if (["CANCELED", "REJECTED", "UNDETERMINED"].includes(x?.statusName)) {
      localStorage.removeItem(key);
      throw Error("Stopped · " + x.statusName);
    }
    if (x?.statusName === "FINALIZED") {
      if (
        x.result_name !== "MAJORITY_AGREE" ||
        x.consensus_data?.leader_receipt?.findLast((r) => r.mode === "leader")
          ?.execution_result !== "SUCCESS" ||
        x.leader_only !== false ||
        x.from_address.toLowerCase() !== t.who.toLowerCase() ||
        x.to_address.toLowerCase() !== address.toLowerCase()
      ) {
        localStorage.removeItem(key);
        throw Error(
          "Finalized without verified majority success. Inspect transaction.",
        );
      }
      await read(t.who, t.ref, t.input);
      localStorage.removeItem(key);
      tell("FINALIZED · SUCCESS · MAJORITY_AGREE · State verified");
      return;
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  tell("Still waiting. Resume this transaction before starting another.");
}
$("resume").onclick = () =>
  action(() => {
    const t = localStorage.getItem(key);
    if (!t) throw Error("No pending transaction in this browser.");
    return track(JSON.parse(t));
  });
function send(override) {
  action(async () => {
    if (localStorage.getItem(key))
      throw Error("Resume your pending transaction first.");
    const who = account,
      input = override || collect(),
      ref = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
    if (!who) throw Error("Connect your wallet first.");
    tell("Checking network and consensus deposit…");
    const client = createClient({ chain, account: who, provider });
    const fees = await client.estimateTransactionFees({});
    if (
      BigInt(await request("eth_getBalance", [who, "latest"])) < fees.feeValue
    )
      throw Error("Insufficient faucet GEN.");
    if (
      BigInt(await request("eth_chainId")) !== 61999n ||
      BigInt(await request("eth_gasPrice")) !== 0n ||
      (await request("eth_accounts"))[0]?.toLowerCase() !== who.toLowerCase()
    )
      throw Error("Check account, network and gas price.");
    if (
      !confirm(
        "Public Studionet record " +
          ref +
          " · consensus deposit " +
          Number(fees.feeValue) / 1e18 +
          " test GEN. Continue?",
      )
    )
      return tell("Cancelled");
    tell("Waiting for signature…");
    const hash = await client.writeContract({
      address,
      functionName: "submit",
      args: [ref, JSON.stringify(input)],
      fees,
      leaderOnly: false,
      value: 0n,
    });
    const t = { who, ref, input, hash };
    showLink(hash);
    localStorage.setItem(key, JSON.stringify(t));
    await track(t);
  });
}
$("send").onclick = () => send();
function boot() {
  reset();
  $("owner").value = net.who;
  $("lookup").value = samples[0][0];
  for (const [, ref] of samples) {
    const b = document.createElement("button");
    b.textContent = ref + " ↗";
    b.onclick = () =>
      action(() => {
        showLink(net.transactions.find((x) => x.ref === ref)?.hash);
        return read(net.transactions.find((x) => x.ref === ref).who, ref);
      });
    $("examples").append(b);
  }
  if (localStorage.getItem(key))
    tell("Transaction saved · Resume to check finality.");
  else if (location.hash)
    action(() => read(...location.hash.slice(1).split("/").slice(0, 2)));
}
const walletText = "Attach browser wallet ↗";
function collect() {
  const input = {
    crate: $("crate").value.trim(),
    version: $("version").value.trim(),
  };
  if (
    !/^[a-z0-9_-]{1,48}$/.test(input.crate) ||
    !/[a-z]/.test(input.crate) ||
    !/^\d+\.\d+\.\d+$/.test(input.version) ||
    input.version.length > 24
  )
    throw Error("Check crate name and exact numeric version.");
  for (const k of ["enable", "ban"]) {
    const a = $(k)
      .value.split(",")
      .map((x) => x.trim());
    if (
      a.length > 10 ||
      a.some((x) => !x || x.length > 64) ||
      new Set(a).size !== a.length
    )
      throw Error("Enter 1–10 distinct feature names per list.");
    input[k] = a;
  }
  return input;
}
function paths(all) {
  $("paths").replaceChildren();
  for (const path of all) {
    const row = document.createElement("div");
    for (const name of path) {
      const code = document.createElement("code");
      code.textContent = name;
      if (row.children.length) row.append("→");
      row.append(code);
    }
    $("paths").append(row);
  }
}
function render(record) {
  const r = record.result;
  for (const [k, v] of Object.entries(record.policy))
    $(k).value = Array.isArray(v) ? v.join(", ") : v;
  $("kind").textContent =
    "FINALIZED / " + record.policy.crate + " @ " + record.policy.version;
  $("verdict").textContent = record.gate;
  const [owner, plan] = record.plan.split("/");
  $("kind").textContent += " · v" + record.revision + " · " + r.status;
  $("latest").hidden = $("review").hidden = false;
  $("latest").onclick = () =>
    action(() => {
      showLink();
      return read(owner, plan, null, "current");
    });
  $("review").onclick = () => send({ owner, plan, revision: record.revision });
  paths(Object.values(r.paths || {}).flat());
  $("hint").textContent = r.names
    ? "Unknown keys · " + r.names.join(", ")
    : !r.active
      ? "No release clearance. Check the latest gate."
      : "Disable · " +
        (r.disable.join(", ") || "none") +
        "\nRetain · " +
        (r.retain.join(", ") || "none") +
        "\nActive before changes · " +
        r.active.join(", ");
  $("source").textContent =
    record.source + " · " + (record.snapshot.checksum || "No snapshot");
  $("export").hidden = false;
  const data = {
    address,
    owner: $("owner").value,
    ref: $("lookup").value,
    record,
  };
  $("export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    a.download = "featurewick-" + data.ref + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
}
paths([["kv_serde", "kv_std", "std"]]);
$("hint").textContent =
  "Read Trace below to verify this example against finalized state. This analysis excludes dependency features, implicit optional dependencies and workspace unification.";
document.querySelector("main").oninput = () => {
  $("kind").textContent = "UNSUBMITTED INPUT";
  $("verdict").textContent = "Awaiting check";
  paths([]);
  $("source").textContent = "";
  $("hint").textContent = "";
  $("export").hidden = $("latest").hidden = $("review").hidden = true;
};
boot();
