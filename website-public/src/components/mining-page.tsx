import Image from "next/image"
import Link from "next/link"
import { Navigation } from "@/components/navigation"
import { Button } from "@/components/ui/button"
import { links } from "@/lib/config"
import { CopyMars } from "./copy-mars"

export function MiningPage({ title, intro, children }: {
  title: string, intro: string, children: React.ReactNode
}) {
  return (
    <>
      <Navigation />
      <main className="relative pb-20">
        <div className="absolute inset-x-0 top-0 h-[34rem]">
          <Image src="/media/mars_00017.png" alt="" fill priority className="object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/50 to-background" />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 sm:px-8 pt-36 sm:pt-40 space-y-10">
          <header className="text-center mx-auto max-w-3xl">
            <h1 className="text-4xl sm:text-6xl font-display font-bold text-white mb-6 text-balance">{title}</h1>
            <p className="text-xl text-text-med max-w-2xl mx-auto text-balance">{intro}</p>
          </header>
          {children}
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild><Link href={links.startMining}>Start solo mining</Link></Button>
            <Button asChild variant="secondary"><a href={links.blockscan}>Explore Blockscan</a></Button>
            <CopyMars />
          </div>
        </div>
      </main>
    </>
  )
}
