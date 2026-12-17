# Mars Credit · V4 simulator

This project builds a static, in-memory exchange. It is intended for simulation only. No wallet or live funds are required. The previous demo is retired.

From mars-app/v4 on Node 22, run `npm install --ignore-scripts`, `npm run build` and `npm test`. Open dist/index.html or build from the repository root with `docker build -f Dockerfile.mars-app -t mars-app .`. The static server listens on port 8080.

## Try it

1. Launch an ERC-20 using Wallet A. Choose Set up liquidity and pair it with WMARS. Set an initial price and fee policy. Initialize, choose a range and deposit both assets.
2. Open Wallet A and switch to Wallet B. It starts with 2,000 WMARS. Choose your pool, reverse direction if needed and buy your token. Switch back to A under Pools and collect fees.
3. Sponsor a vault in Stake. Choose the new token, reward budget, lock and duration. Use Wallet B to deposit tokens bought earlier, advance the local clock and redeem.
4. In Bridge, choose a network and your token. Reverse to send from Mars. Reverse again to return the balance. To bring in USDC, select Base and USDC. The resulting claim is available in Pools.
5. Inspect simulated balances, transfers, protocol fees and local transactions under either wallet. Reloading resets the session.

Read [the bridge comparison and fork notes](v4/FORK.md) for the exact source, test, licensing and security boundaries. The build is independent of the public site, live nodes and any earlier bridge.
