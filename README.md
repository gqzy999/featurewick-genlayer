# FeatureWick

[Open FeatureWick](https://gqzy999.github.io/featurewick-genlayer/) · [Contract](https://explorer-studio.genlayer.com/address/0x9E0aC4b1C6847Fd71Aa22614A3B81d0F8800D3ff) · [Source](contract.py) · [Records](network.json)

A Rust release owner can publish a feature policy for one pinned crate. A downstream builder can independently refresh that policy and check whether the release still qualifies without trusting a screenshot or the original publisher's server.

## Release gate

Read Trace to inspect why log 0.4.22 activates std through kv_serde → kv_std → std. The traversal finds a shortest witness per offending root and forbidden key. Under the additive local graph model every offending root must be removed. Lean has no such path. Review is a second address checking Lean at revision 1. Typo blocks an unknown feature.

Enter a lowercase crate name, a numeric x.y.z version and two comma-separated lists of 1–10 explicit feature keys each. Defaults are off unless default is listed. Attach a browser wallet to write. Latest gate reads the current revision. Recheck on chain uses the original policy and requires the exact current revision. Any address may refresh. A stale refresh fails. Export saves the selected snapshot. Resume checks a pending hash in the same browser.

## Integration boundary

Only permit(owner,ref) on the original plan returns the latest APPROVED record. All other states return an empty string. Require a recent successful refresh before building. A receipt for an older event cannot authorize a new release. There is no automatic scheduler. Failed transactions do not replace prior state.

Validators independently fetch the official crates.io sparse index and compare the pinned release checksum, merged features and features2 graph and withdrawal flag. Unrelated releases may differ. Agreed unavailable data yields UNVERIFIED. A yanked release or changed checksum blocks new clearance and revokes previous approval. Checksum drift permanently quarantines that plan. A restored release can clear a prior withdrawal if the checksum still matches. The offline tests exercise withdrawal, unavailable data and checksum drift using fixtures.

Only explicit local feature keys are followed, up to 160 keys. This excludes dependency features, implicit optional dependencies, target resolution and workspace unification. Run Cargo on the actual build. Consensus cannot detect a uniformly incorrect registry response.

## Calling the contract

Stable Studionet 61999 · https://studio.genlayer.com/api

[Examples](cases.json) are ordered triples of signer index, event reference and input. Replace the example addresses throughout when running your own sequence. A reference is unique per sender, 1–24 ASCII alphanumeric characters. Each successful write stores an immutable event. To read the latest state call current with the original creator and opening reference. Event keys use the lowercase sender address, a slash and the case-sensitive reference.

With a funded genlayer-js 2.2.1 client on Studionet:

```js
const address = "0x9E0aC4b1C6847Fd71Aa22614A3B81d0F8800D3ff"
const [actor, ref, input] = cases[0]
const fees = await client.estimateTransactionFees({})
const hash = await client.writeContract({
  address, functionName: "submit", args: [ref, JSON.stringify(input)],
  value: 0n, leaderOnly: false, fees
})
// Check finality and execution before reading, as in verify.mjs.
const raw = await client.readContract({
  address, functionName: "get", args: [senderAddress, ref],
  transactionHashVariant: "latest-final"
})
```

Inputs are public. The application receives no value. Studionet charges a consensus deposit in test GEN. Use Node 24 with npm ci and npm run verify for read-only checks of deployment bytes, receipts, sender, target and finalized readbacks. Run python3 test.py for offline checks. The recorded scenarios use controlled test signers, not independent human witnesses.

[Earlier deployment](history/v1/network.json) · [Earlier source](history/v1/contract.py). Historical files refer to their own deployment.

Run npm run dev locally or npm run build for static hosting. The [browser transaction](browser.json) used Chromium and an injected EIP-1193 adapter with a separate faucet signer. Extension-specific dialogs were not tested.

## Studionet transactions

| Event | Outcome | Explorer |
|---|---|---|
| deploy | Deployment | [0x3c978fd623…](https://explorer-studio.genlayer.com/tx/0x3c978fd62321d164e8d5c4997210b68a48596a282c4801160321c7a6b78925fc) |
| Trace | BLOCKED | [0x95a9d9e3be…](https://explorer-studio.genlayer.com/tx/0x95a9d9e3bee70d5329a9f786cc00d9e72a26f88b61b9be5ce3efc5772973b0dc) |
| Lean | APPROVED | [0x4fb62f89c3…](https://explorer-studio.genlayer.com/tx/0x4fb62f89c3ee88d43855724f5b65b1d562badeef3b0a5e41c8d610b4ee377430) |
| Review | APPROVED | [0x2459c569a6…](https://explorer-studio.genlayer.com/tx/0x2459c569a6cfdc7f9526e0e0978a3e7ac3a61a345ddd3a5fd6e6219ff400f0a3) |
| Typo | BLOCKED | [0x2c7a1f98a5…](https://explorer-studio.genlayer.com/tx/0x2c7a1f98a5fc3cfa6934cb4c31160dff7987c2f799f4ad94b0316f4f44757a51) |
| 6b8611127e98 | APPROVED | [0x3cd99f74c7…](https://explorer-studio.genlayer.com/tx/0x3cd99f74c7c0e3116d54249b05c62339c1f86c9e94a8a0a99af1d88ffaa9e81c) |
