# Mars Credit · V4 exchange

The web entry point is dist/market.html. It reads Mars Credit chain 110110 through https://rpc.marscredit.xyz or an injected wallet. It has no practice accounts, bundled markets or artificial remote balances. A local EVM remains in the test suite. Do not serve dist/index.html or use the old simulator release script.

## Start

Use Node 22 in mars-app/v4. Run `npm install --ignore-scripts`, `npm run build` and `npm test`. Build the web server from the repository root with `docker build -f Dockerfile.mars-app -t mars-app .`. Only market.html is served by nginx on port 8080. The RPC allowlist is required both in the document and in the HTTP header. Wallet extensions may require an HTTPS site. Enable site access only for the wallet you choose.

1. Connect an injected wallet or enter an address for watch-only mode. Account sharing is requested on click. Changing networks also requires a separate user gesture.
2. Choose native MARS or import a Mars ERC-20 contract. The app checks code and reads its symbol, decimals, total supply and available balance. Anyone can copy a ticker.
3. Select a fee, starting price, active range and maximum deposits. The graph shows calculated position composition by price. It contains no market history. Review shows the actual tick boundaries, deposit amounts and unsigned createAndAdd data. A draft is stored only when saved. It never appears as an on-chain pool.
4. Under Contracts, supply an existing Mars router address. Its runtime and the manager and factory runtimes must match this build outside compiler-declared immutable fields. The manager must list that router as protocol fee controller. This checks compatibility only. Never assume an address is trustworthy based on this test alone. The pool list reads up to 20 entries, newest first.
5. Launch and Stake produce unsigned creation data for a fixed-supply ERC-20 and an ERC-4626 reward vault. No unapproved fee recipient is included. Quotes are calls against verified pools. This client never submits or signs transactions. Bridging is unavailable until a real route is verified.

## Scope and verification

No production deployment address, production licensing clearance, audit, bridge validator set or token issuer endorsement is assumed. Native MARS uses the V4 zero currency. The router limits native settlement to the caller's value and refunds excess after settlement. Atomic creation enforces a deadline and minimum liquidity. See v4/FORK.md for the London changes, upstream notices and bridge comparison.

market.test.cjs executes the UI's actual encoded calls against disposable contracts and checks rollback, transfers, refunds, the wallet interface, token deployment and vault deployment. market.browser.cjs checks desktop and mobile Chromium on a GitHub runner with a test provider. live-check.cjs reads public site and network status without a user account. These tests do not replace a security review.
