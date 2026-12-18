# Mars Credit · V4 exchange

The web entry point is dist/market.html. It reads Mars Credit chain 110110 through https://rpc.marscredit.xyz or an injected wallet. It has no practice accounts, bundled markets or artificial remote balances. A local EVM remains in the test suite. Do not serve dist/index.html or use the old simulator release script.

## Start

Use Node 22 in mars-app/v4. Run `npm install --ignore-scripts`, `npm run build` and `npm test`. Build the web server from the repository root with `docker build -f Dockerfile.mars-app -t mars-app .`. Only market.html is served by nginx on port 8080. The RPC allowlist is required both in the document and in the HTTP header. Wallet extensions may require an HTTPS site. Enable site access only for the wallet you choose.

1. Connect an injected wallet or enter an address for watch-only mode. Account sharing is requested on click. Changing networks also requires a separate user gesture.
2. Choose native MARS or import a Mars ERC-20 contract. The app checks code and reads its symbol, decimals, total supply and available balance. Anyone can copy a ticker.
3. Select a fee, starting price, active range and maximum deposits. The graph shows calculated position composition by price. It contains no market history. Review shows the actual tick boundaries, deposit amounts and unsigned createAndAdd data. A draft is stored only when saved. It never appears as an on-chain pool.
4. Under Contracts, supply an existing Mars router address. Its runtime and the manager and factory runtimes must match this build outside compiler-declared immutable fields. The manager must list that router as protocol fee controller. This checks compatibility only. Never assume an address is trustworthy based on this test alone. The pool list reads up to 20 entries, newest first.
5. Launch deploys a fixed-supply ERC-20. The wallet receives the supply. Stake deploys an ERC-4626 reward vault. The sponsor approves and funds one reward budget separately. Depositing resets the depositor’s lock. Users can redeem after the lock. Only conventional fixed-balance ERC-20s should be used. Avoid taxed, rebasing and callback tokens.
6. Each step requires a separate wallet confirmation. The client checks the connected account, chain, contract addresses and allowance, calls eth_call and eth_estimateGas, then requests eth_sendTransaction. Only the selected wallet signs. Confirmations use a successful mined receipt. A single mined receipt can be reorganized. Check the explorer before retrying a pending transaction. A user who stops after an approval can revoke it in their wallet. A deposit may use less than its approved cap.
7. Trades, new positions, fee collection and withdrawals use explicit minimums and a 20-minute deadline. The default minimum for new positions in existing pools, exits, staking and swaps is 99.5% rounded down, subject to a one-base-unit floor for positive quotes. Opening a new pool pins its initial price and liquidity. Trades use exact inputs. A token sale may require an approval before a quote can be read. Verify each spender independently.

## Operator setup

No default production router is asserted. The Contracts dialog accepts an existing deployment. A verified address is remembered in this browser and shareable via the router query parameter. The operator can initiate a fresh installation of PoolManager, HookFactory, MarsRouter, then assign the router as fee controller from the manager owner wallet. Only the owner can collect protocol fees. Each newly registered pool uses a 200-pip protocol fee. Check the license and permissions, have the port and router reviewed, and confirm chain compatibility before production deployment. An approved operator signs each step separately. Record addresses outside the browser. Local progress is keyed by chain and operator. Replacing a configured controller is unsupported. This procedure is separate from publishing the website.

Bridging stays disabled until a real route is verified. No production deployment address, licensing clearance, independent audit, bridge validator set or token issuer endorsement is assumed. Native MARS uses the V4 zero currency. See v4/FORK.md for the London changes, upstream notices and bridge comparison.

## Verification

market.test.cjs runs the web application through an injected test provider on a disposable EVM. It checks authorization, contract deployments, user rejection, account changes, preflight failure, allowance amounts, rollback, transfers, refunds, swaps, liquidity, vault transactions and receipts. market.browser.cjs covers desktop and mobile Chromium. live-check.cjs reads public site and network status without a user account. mars-compat.cjs uses eth_call to run creation bytecode against a live Mars block without publishing deployments or touching a wallet. Check this optional workflow step separately if the RPC is unreachable. No test operates a real wallet or spends mainnet funds.
