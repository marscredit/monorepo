# Mars Credit V4 · fork and test notes

The hosted client is now built separately as market.html. It requests real transactions from the user's selected browser wallet on chain 110110. Only the wallet signs. The simulated fees, bridge, wallet fixtures and in-memory ledger described below apply only to the original test harness. The router also supports native MARS, atomic createAndAdd, a minimum liquidity check and a deadline. Read ../README.md for the current interface.

## Bridge comparison

I would evaluate Hyperlane first, starting with a private pair of test chains. The key condition is whether a Mars route can be operated and verified independently. No vendor support for Mars Credit, live destination route or issuer approval was verified. This simulator does not use an external bridge.

| Protocol | What could work for Mars | What would need verification |
| --- | --- | --- |
| [Hyperlane](https://docs.hyperlane.xyz/docs/guides/chains/deploy-hyperlane) | Deploy messaging on a custom chain and [configure a Warp Route](https://docs.hyperlane.xyz/docs/guides/quickstart/deploy-warp-route). An [ISM](https://docs.hyperlane.xyz/docs/protocol/ISM/modular-security) selects how incoming messages are verified. | Confirm London compatibility on the actual client. Independent validators, durable relaying, reorg handling and destination contract configuration must be demonstrated. Self-deployment puts that work on the operator. |
| [LayerZero V2](https://docs.layerzero.network/v2/deployments/deployed-contracts) | OFT adapters and configurable verification would be candidates if a supported endpoint exists. | Confirm a Mars endpoint ID, verification networks and executor coverage in both directions before choosing this route. |
| [Chainlink CCIP](https://docs.chain.link/ccip/directory/mainnet) | A supported lane could reduce the need to operate bridge infrastructure. | Verify a Mars router, chain selector, lanes and token pool support. Support for a destination alone is insufficient. |
| [Wormhole](https://docs.wormhole.com/products/token-transfers/overview/) | Native Token Transfers could suit a project-issued token. Wrapped Token Transfers are a separate model. | Check for a Mars core deployment, Guardian observation and transceiver support before investigating token routes. |

### Route plan

Start with a test WMARS round trip on Mars and Base. A real PoW source must tolerate reorganizations. Measure observed forks and require independent canonical-head agreement before choosing a confirmation policy. Simulate deep reorganizations, duplicate delivery, out-of-order messages and validator downtime with no funds. Require supply reconciliation and a tested pause procedure before expanding. No confirmation count is promised here.

Ethereum, Base, HyperEVM and Robinhood Chain are four labels on a local ledger. The demo has USDC on Base, USDT, WBTC and WETH on Ethereum, and synthetic test balances on the other two routes. No issuer, network or bridge endorses these representations. Bitcoin and Ether are represented by wrapped fixtures. Native MARS first converts to WMARS. For a Mars-origin ERC-20 the bridge contract locks and releases tokens. For a remote fixture it decreases a simulated remote balance and mints a claim on Mars, or burns the claim and restores that balance. Claims can return only to their origin. All changes occur synchronously on one EVM. There are no messages, validators, RPC calls to other chains, replay proofs, custodians or private keys for external chains.

## Fork boundary

The core is a source fork of [Uniswap v4-core v4.0.0](https://github.com/Uniswap/v4-core/tree/v4.0.0). The included production source files make up the PoolManager dependency graph plus state readers. The upstream tests, deployment scripts, Uniswap web client, Universal Router, Permit2 and NFT PositionManager are outside this build. The Mars UI and Solidity router are original implementations. Every exchange operation runs locally through the compiled PoolManager, including tick traversal, position accounting, hook dispatch, swap calculations and settlement.

The published [Mars client jump table](https://github.com/marscredit/go-marscredit/blob/v1.10.18-mars-fast1/core/vm/jump_table.go) prompted a London target. Unmodified upstream transient-storage instructions would require a newer EVM. This is a prototype compatibility port. It has not been validated against a live client or audited.

- Lock, CurrencyDelta, CurrencyReserves, NonzeroDeltaCount and Exttload use regular storage at the original slot keys. PoolManager restricts sync to an unlock session and clears reserve slots on settlement and at session end. The zero-delta invariant and relock still apply. Unlike EIP-1153, these slots do not automatically expire. A failure to clear them could affect subsequent transactions. Gas, refund and visibility behavior differ.
- Solidity 0.8.30 targets London with via-IR and optimization. Ganache runs inside the page with in-memory storage. The chain ID is 110110. The application cannot connect to a wallet or remote RPC. A reload discards the chain.
- WMARS is the local wrapper for native practice MARS. The revised router also settles native MARS. Each position has its own salt and owner. Trades are single-pool exact input with a minimum output. Partial fills revert. Range bounds snap outward to spacing 60. The UI uses floating point only for initial price and range selection and display. Amounts, execution, fees and balances use contract integers. A simulated call provides each quote.
- A CREATE2 factory finds the beforeSwap address bits. The hook compares input normalized by the square-root price against a user-defined fraction of active liquidity. Below or at the threshold it uses the low fee, above it uses the high fee. Pool creation permits fixed fees of 0.05%, 0.30% and 1%. A local protocol fee of 0.02% accrues inside the manager. There is no protocol withdrawal control.
- OpenZeppelin Contracts v5.0.2 supplies ERC-20 and ERC-4626. LaunchToken mints once to the creator. StakeVault distributes a single prefunded stream in the same asset, pauses while no shares are outstanding, resets a depositor's lock on each addition and prevents share transfers. Share rounding can leave dust. No yield is promised. Simulated fees are 1 MARS per launch, 2 MARS to sponsor a vault and 0.01 MARS per bridge move. These are test assumptions.
- The two practice accounts share pools and vaults. They grant the local router maximum approvals only inside the disposable chain. The app accepts no external contract addresses, keys, arbitrary bytecode or external wallet extensions. All test transactions can be inspected under Portfolio.
- The core license and MIT notices are in core/licenses. Keep them with distributions. See oz/LICENSE and OFL.txt for OpenZeppelin and Stack Sans Notch. Solmate Owned.sol carries its own SPDX notice. Browser dependency notices are embedded under How it works. This non-production build grants no authorization for live deployment.

## Verification

From this directory on Node 22, run `npm install --ignore-scripts`, `npm run build` and `npm test`. Open dist/index.html locally. The build embeds the contracts, Ganache web engine, in-memory database, Mars mark and font. No server is needed. test.cjs exercises deployed contracts. dom.test.cjs drives the actual standalone page using a simulated DOM. The pull request workflow also runs a headless browser test on an isolated GitHub runner.
