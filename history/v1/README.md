# FeatureWick

[Stable Studionet](https://explorer-studio.genlayer.com/address/0x25743Ae624d75938d69996892689cbddaBA6bAC9) · [Contract](contract.py) · [Cases](cases.json) · [Evidence](network.json)

A Rust maintainer can check a proposed feature list before approving a constrained build. One transitive edge can turn on a forbidden feature even when the top-level configuration omits it.

Start with Node 24, `npm ci` and `npm run dev`. Read **Trace** to see why log 0.4.22 activates std via kv_serde → kv_std → std. Removing kv_serde leaves max_level_info available. **Lean** demonstrates a clean set and **Typo** refuses to certify an unknown key. Attach a browser wallet to the signer line to inspect another release. Export the record to keep the graph and release checksum with a build review.

## What the certificate covers

Supply a lowercase crate, numeric x.y.z version, and 1–10 distinct names each for enabled roots and forbidden keys. The contract constructs a fixed-host crates.io sparse index URL. Validators independently fetch that release and compare the merged features and features2 map, yanked flag and registry checksum. Missing releases and failed requests produce no usable clearance.

Breadth-first traversal from each root yields a shortest witness per reachable banned key. Under the add-only local graph model every offending root must be disabled, and every other root may be retained. CLEAR and EXPOSED refer only to explicit keys in that snapshot. UNKNOWN and YANKED provide no pass. The graph is limited to 160 keys.

Assume default features off unless default is explicitly listed. Dependency edges, implicit optional features, target resolution and workspace feature unification are outside scope. Check the real build with Cargo before shipping. A checksum is registry metadata, not an independent audit of downloaded bytes. A release can be yanked after observation. Tests include cycles, unknown names, a yanked fixture and malformed URLs.


## Contract interface

Stable Studionet (61999) · https://studio.genlayer.com/api

`submit(ref, payload)` writes once per sender and reference. Use 1–24 ASCII letters or digits and a JSON string up to 2400 characters. An immutable record appears only after successful execution. Use a fresh reference for a revision. Read `get(owner, ref)` at latest-final. An empty string means no such record. Example for a funded genlayer-js 2.2.1 Studionet client with signing enabled:

```js
const address = "0x25743Ae624d75938d69996892689cbddaBA6bAC9"
const input = {
  "crate": "log",
  "version": "0.4.22",
  "enable": [
    "kv_serde",
    "max_level_info"
  ],
  "ban": [
    "std"
  ]
}
const ref = crypto.randomUUID().replaceAll("-", "").slice(0, 18)
const fees = await client.estimateTransactionFees({})
const hash = await client.writeContract({
  address, functionName: "submit", args: [ref, JSON.stringify(input)],
  value: 0n, leaderOnly: false, fees
})
// After checking the receipt as in verify.mjs, use the sender's address.
const raw = await client.readContract({
  address, functionName: "get", args: [owner, ref],
  transactionHashVariant: "latest-final"
})
```

All inputs are public. Contract call value is zero. The protocol requires a test GEN consensus deposit. A finalized transaction can still fail. Require FINALIZED, SUCCESS, MAJORITY_AGREE and a matching readback before using a result.

## Reproduction

Run `python3 test.py` offline for deterministic checks using recorded observations. Run `npm ci` with Node 24 and `npm run verify` for read-only RPC checks of deployment bytes, sender, destination, receipts and finalized state. No signer is required for verification.

Run `npm run build` for the static site. The Pages workflow expects GitHub Actions as the publishing source. The app uses an injected EIP-1193 wallet. Check the fee prompt and choose Resume after a timeout or reload in the same browser. The pending transaction is stored locally. Preserve the explorer link before clearing browser storage.

[Browser record](browser.json) was produced with Chromium and an injected EIP-1193 test adapter backed by a separate faucet-funded signer. The receipt and state were recovered through Resume using the original hash and request. Direct extension UX was not tested.

Source SHA-256 `f7d2da2a601e9c5be3c892581eb367e06fb653287fd95d7fc6e3ef0f3810cc44`

| Reference | Result | Explorer |
|---|---|---|
| deploy | Deployment | [0x763449068a…](https://explorer-studio.genlayer.com/tx/0x763449068a8bea2de811edb374f087874e1b75a4b77b120aa07902276f70fbd3) |
| Trace | EXPOSED | [0xaac37b7397…](https://explorer-studio.genlayer.com/tx/0xaac37b73974aac4144b500f0a60f8894a6e4ba8b2e73cd159388f7ef40fb7f52) |
| Lean | CLEAR | [0xf572ec8ec1…](https://explorer-studio.genlayer.com/tx/0xf572ec8ec1fc1a76f6734b7f173bedd31073a91c35d7958c88edfb02755ec3cd) |
| Typo | UNKNOWN | [0x3d62f08e59…](https://explorer-studio.genlayer.com/tx/0x3d62f08e5946891427939b7dd4f429fdbaa66c2779ebeaccc61caa37dd665e01) |
| 2a3a5a38c596 | CLEAR | [0xc7855fae98…](https://explorer-studio.genlayer.com/tx/0xc7855fae9879adecdef16877c66e9b26445ad098115f4a3bd5074da8cd015bc1) |
