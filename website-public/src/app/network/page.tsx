import { MiningPage } from "@/components/mining-page"
import { BlockDashboard } from "./block-dashboard"

export const metadata = {
  title: "Network Stats",
  description: "Track Mars Credit blocks, block times, estimated Ethash hashrate and reward addresses on chain 110110.",
  alternates: { canonical: "/network" },
}

export default function NetworkPage() {
  return (
    <MiningPage title="Mars Credit Network" intro="Follow the latest 12 blocks on the Mars Credit proof-of-work chain.">
      <BlockDashboard />
    </MiningPage>
  )
}
