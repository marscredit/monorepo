# Mine Mars

Two Railway services share a read-only image. Only the the dedicated host host runs the pool coordinator. Miners perform proof of work on their own machines. Solo mining stays available independently. No wallet key belongs on a web service or the coordinator.

## Dedicated host pilot

Use a separate checkout on the dedicated host with Node 24, CMake 3.18+ and a C++17 toolchain. Run from the repo root.

    node rocky-pool/test.cjs
    node public-apps/smoke.cjs
    cmake -S rocky-pool -B rocky-pool/build -DCMAKE_BUILD_TYPE=Release
    cmake --build rocky-pool/build --target verify
    node rocky-pool/native-test.cjs

Before issuing jobs compare local and independently operated nodes at heights 7624627, 7624628, and a recent common height. Inspect the genesis, client revision, total difficulty and any reorg or sync errors. The public RPC alone cannot settle a fork. Preserve old chain data. Set CHECKPOINT_HASH to the independently agreed full lowercase hash at 7624628 and POOL_ADDRESS to the public pool beneficiary configured on a dedicated local node. Never repurpose a solo miner's reward address. Node must already issue eth_getWork and have at least two peers. NODE_RPC defaults to http://127.0.0.1:8545. Use a dedicated private data directory and launch node /absolute/path/to/rocky-pool/pool.cjs there. Keep SUBMIT_BLOCKS unset for testing. Run a separate fresh database for any future paid work.

The private TCP listener uses newline-delimited EthProxy JSON with numeric ids, eth_submitLogin [address.worker, password], eth_getWork [], eth_submitWork [nonce, header, mix]. Login identifies a payout address only. The worker polls for work. No password authentication or push notifications. Loopback only. SHARE_DIFFICULTY defaults to 1000000. First share of an epoch warms the cache and may expire. This single verifier rejects concurrent shares when busy. Test with an actual miner and recorded work before accepting real submissions. Do not expose TCP 3333 or forward it to the internet.

SQLite stores a unique header and nonce with beneficiary, target, parent, height and submission state. SUBMIT_BLOCKS=yes explicitly permits valid candidates to reach the local node. This is disabled by default. A submitted block has no guarantee of chain inclusion. Never retry an ambiguous submission without checking the chain. The allocation function is a pure accounting helper only. Public launch still needs miner interoperability, bounded verification capacity and rate limits, resilient host connectivity, TLS, authenticated administration, round boundaries, fee and uncle accounting, independent canonical confirmation, reorg reversal, signed payout review, backups and recovery testing. There is no payout signer or fund movement in this pilot.

## Railway

Create two new services from this repository with root / and RAILWAY_DOCKERFILE_PATH=Dockerfile.mars-public. Restrict build context to the public directory with the adjacent Dockerfile ignore file. Set the health check to /healthz and use Railway's PORT. Use APP_ROLE=network for the dashboard, APP_ROLE=pool for the pool site. Set both NETWORK_URL and POOL_URL on each service to the HTTPS origin of each respective service. Test the generated domains first. Use network.marscredit.xyz and pool.marscredit.xyz only after routing and TLS verification. Leave existing nodes untouched.

Use MARS_RPC_PRIMARY for the public network source and MARS_RPC_COMPARE for an independently verified second HTTPS RPC. An absent comparison endpoint reports Single source. The dashboard checks 12 contiguous headers, timestamps and sample hashes. These checks cannot determine canonical consensus by themselves. /healthz checks the process. Monitor /status.json separately for sample age, errors and mismatch. The pool page receives only aggregate telemetry via POST /telemetry. Generate a random secret of at least 32 bytes and set TELEMETRY_TOKEN only on the pool site and the dedicated host. Set TELEMETRY_URL on the dedicated host to the pool origin followed by /telemetry. No raw addresses are sent. Telemetry expires in 90 seconds and resets on restart.

## Campaign

Use /mine on the network service as the landing page. Check both desktop download links, verify installer provenance and confirm current mining guidance before promotion. No guaranteed income or unsupported competition claims. Count guide visits with utm_campaign=solo_launch. Pilot success means independent operators who confirm matching hashes and are still mining seven days later. Ask for opt-in reports in Discord. Wallet addresses alone cannot identify independent miners.

Launch copy for the official site and community channels after URL verification

**Mine Mars while you sleep.** Already have a Mac or Windows PC? Run a Mars Credit node and try solo mining. Start with a short session. Check your electricity cost, verify your block height and see whether you find a block. Solo rewards vary. Get the setup guide at [Mine Mars](/mine).

First week goal is ten independently operated, synced nodes. Publish the counts and any sync issues. Keep pool enrollment closed until the pilot passes.

### First deployment from an authorized Mac

The optional release helper reads a local project token at runtime. It never uploads the working tree. Use Node 24, the Railway CLI, and the exact authorized project name. Run the check first. This helper creates new services only and will stop if either already exists. If a partial deployment fails, inspect Railway and finish the missing steps manually. It does not remove any existing services.

    node tools/mars-web-release.cjs --check "PROJECT NAME"
    node tools/mars-web-release.cjs --deploy "PROJECT NAME"

Generated URLs are printed before deployment and verified afterward. Set the independent comparator and optional telemetry credentials separately on the appropriate service. The status page must continue to report single-source data until a second independently operated endpoint is configured.
