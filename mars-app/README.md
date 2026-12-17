# Mars Credit app | preflight and local lab

Proposed host: app.marscredit.xyz. This target serves the simulation only. There is no transaction signer, wallet request, bridge custody, deposit address, relayer or live trading endpoint. Use a distinct deployment from the old Solana code. Leave that system paused.

## Run

Open web/index.html, or build from the monorepo root with `docker build -f Dockerfile.mars-app -t mars-app .`. The image serves static files on port 8080. Run `node --test mars-app/model.test.cjs`. In mars-app/contracts run `npm install --ignore-scripts` and `forge test -vv`. The V2 test takes the Factory and Router02 bytecode from the upstream npm artifacts and deploys them inside an ephemeral Foundry EVM. No private key, public RPC or broadcast is used. The second local token is a mock without dollar value. Never deploy test fixtures. Upstream [core](https://github.com/Uniswap/v2-core) and [periphery](https://github.com/Uniswap/v2-periphery) have their own GPL terms. This is an independent integration, with no claim of an official Uniswap deployment.

## Route plan

| Order | Network | Chain ID | Proposed experiment |
|---|---|---:|---|
| 1 | Mars Credit | 110110 | Validate London opcode support, WMARS, V2 factory, router, liquidity and swaps on a private fork. |
| 2 | Base | 8453 | Escrow native MARS on Mars and mint wMARS on Base. Independently escrow Base USDC and mint a six-decimal USDC.base claim on Mars. Reverse by burning the destination claim before releasing escrow. |
| 3 | Robinhood Chain | 4663 | Test MARS in a separate collateral vault. Robinhood testnet is 46630. The [canonical bridge](https://docs.robinhood.com/chain/bridging/) pairs Ethereum and Robinhood Chain only. No brokerage listing is implied. |
| 4 | HyperEVM | 999 | Test MARS against an independent remote enrollment. [HyperCore transfers](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/hyperevm/hypercore-less-than-greater-than-hyperevm-transfers) and exchange access are separate. |
| 5 | Ethereum | 1 | Test MARS, then distinct routes for USDT, WETH and WBTC. Never accept native BTC at an EVM address. |

Check [registry](https://github.com/hyperlane-xyz/hyperlane-registry/tree/main/chains) entries for base, ethereum, hyperevm and robinhood and verify deployed code and ownership against independent RPCs. The Mars deployment is unresolved. A registry entry does not establish remote enrollment or relay service. Check [Circle's supported domains](https://developers.circle.com/cctp/concepts/supported-chains-and-domains). Mars is not a Circle issuance domain. Never merge claims from different collateral sources or assume interchangeability. Sponsor a bounded first gas allowance on a test chain so inbound users can swap without holding MARS.

## Security and release sequence

1. Reconcile genesis, checkpoints 5,145,000 and 7,624,627–8 and recent historical hashes between independently operated nodes. Measure reorg depth and miner concentration. Pause on disagreement. Set confirmation windows from observations and value at risk, never a two-second timer.
2. Use two isolated chains with unique domain IDs and valueless tokens. Deploy [Hyperlane core](https://docs.hyperlane.xyz/docs/guides/chains/deploy-hyperlane) only after verifying client compatibility, including opcode support. Configure a threshold security module with independently operated signers, separate relayer, monitoring and recovery. Do not treat a single team key as proof of chain state.
3. Configure [Warp Routes](https://docs.hyperlane.xyz/docs/guides/quickstart/deploy-warp-route) for one asset at a time. Pin both routers, origins, destinations, token addresses, decimals and domain IDs. Test duplicate, delayed, wrong-domain and reordered messages, source reorgs, signer outage, cap exhaustion and paused redemptions. Preserve pending liabilities on retries. Reconcile locked value against outstanding claims plus in-flight obligations for each asset and domain. Never free escrow based on a timeout alone.
4. Before any real value, obtain independent review of contract code, operator controls and the prior incident. Test emergency pause and recovery with separate signers, per-route exposure and rate caps. Start with zero limits. Publish reviewed contract addresses, custody risks, fees, gas path and redemption instructions. Assess jurisdiction, issuer policies and user eligibility separately. Require explicit release authorization before using real assets.
5. Demonstrate one actual use case on test assets: a developer funds an escrow in USDC.base, an independent miner completes a hardware benchmark, the developer accepts it and the miner redeems or swaps the payout. Measure successful independent completions, time, gas and failed exits. Do not incentivize trading volume.
