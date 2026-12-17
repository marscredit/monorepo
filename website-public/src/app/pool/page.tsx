import Link from "next/link"
import { Pickaxe, Users, Wallet } from "lucide-react"
import { Card } from "@/components/ui/card"
import { MiningPage } from "@/components/mining-page"

export const metadata = {
  title: "Mining Pool",
  description: "Check Mars Credit mining pool availability and learn how to start solo mining on your own node.",
  alternates: { canonical: "/pool" },
}

export default function PoolPage() {
  return (
    <MiningPage title="Mars Mining Pool" intro="The pool is in private testing. Public connections and payouts are closed.">
      <div className="grid md:grid-cols-3 gap-5">
        {[
          { Icon: Pickaxe, title: "Mine solo", text: "Run a local node on Mac, Windows or Linux. You can also connect an Ethash rig to your node.", href: "/start-mining", link: "Choose your setup" },
          { Icon: Users, title: "Check your node", text: "Compare your node’s block height with the network before mining. The public wallet RPC cannot issue mining work.", href: "/network", link: "View network stats" },
          { Icon: Wallet, title: "Block rewards", text: "Solo miners receive rewards directly at their configured address for blocks that stay on the chain. Rewards can be zero.", href: "/start-mining#wallet", link: "Set up your wallet" },
        ].map(({Icon, title, text, href, link}) => (
          <Card key={title} className="flex flex-col bg-white/5 backdrop-blur-md">
            <Icon aria-hidden className="w-8 h-8 text-mars-300 mb-5" />
            <h2 className="text-2xl font-semibold mb-3">{title}</h2>
            <p className="leading-relaxed mb-5">{text}</p>
            <Link className="mt-auto text-white underline underline-offset-4 decoration-mars-300" href={href}>{link}</Link>
          </Card>
        ))}
      </div>
    </MiningPage>
  )
}
