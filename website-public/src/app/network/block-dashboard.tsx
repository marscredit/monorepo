"use client"

import { useEffect, useState } from "react"
import { StatCard } from "@/components/stat-card"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import type { BlockSample } from "@/lib/block-sample"
import { links, explorerAddress } from "@/lib/config"

const utc = (ms: number) => new Date(ms).toISOString().slice(11, 19)
const short = (id: string) => id.slice(0, 8) + "…" + id.slice(-6)
const format = (n: number) => n.toLocaleString("en-US")

export function BlockDashboard() {
  const [data, setData] = useState<BlockSample>()
  const [paused, setPaused] = useState(false)
  const [status, setStatus] = useState("Checking the latest blocks…")

  useEffect(() => {
    if (paused) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    const controller = new AbortController()
    async function refresh() {
      try {
        const response = await fetch("/api/network/blocks", {
          cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        })
        if (!response.ok) throw Error()
        const sample: BlockSample & { now: number } = await response.json()
        if (!active) return
        const age = sample.now / 1000 - sample.rows[0].time
        const stale = age > 90 || age < -10 || sample.now - sample.asOf > 90000
        setData(sample)
        setStatus((stale ? "Stale sample" : "Sampled") + " at " + utc(sample.asOf) + " UTC · " + sample.agreement)
      } catch {
        if (active) setStatus("Network unavailable. Any displayed blocks are stale. Retrying in 20 seconds.")
      } finally {
        if (active) timer = setTimeout(refresh, 20000)
      }
    }
    refresh()
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [paused])

  const intervals = data?.rows.slice(1).map((b, i) => data.rows[i].time - b.time).reverse() ?? []
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p role="status">Chain 110110 · {paused ? "Updates paused" : status}</p>
        <Button size="sm" variant="secondary" onClick={() => {
          setStatus("Checking the latest blocks…")
          setPaused(!paused)
        }}>{paused ? "Resume updates" : "Pause updates"}</Button>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard glass label="Latest block" value={data ? format(data.rows[0].height) : "—"} hint="Provisional tip" />
        <StatCard glass label="Block time" value={data ? data.interval.toFixed(2) + " s" : "—"} hint="Average of 11 intervals" />
        <StatCard glass label="Est. hashrate" value={data ? (data.hashrate / 1e6).toFixed(2) + " MH/s" : "—"} hint="Based on difficulty" />
        <StatCard glass label="Reward addresses" value={data ? String(data.beneficiaries) : "—"} hint="Distinct addresses in sample" />
      </div>
      {data && <>
        <Card className="bg-white/5 backdrop-blur-md hover:translate-y-0">
          <h2 className="text-2xl sm:text-3xl font-bold">Recent blocks</h2>
          <figure className="my-6">
            <div className="h-32 flex gap-1 sm:gap-3 items-end pt-6">
              {intervals.map((seconds, index) => (
                <div key={index} className="relative flex-1 rounded-t-md bg-gradient-to-t from-mars-700 to-mars-300"
                  style={{height: (100 * seconds / Math.max(...intervals)) + "%"}}>
                  <span className="absolute -top-5 inset-x-0 text-center text-xs text-white">{seconds}</span>
                </div>
              ))}
            </div>
            <figcaption className="text-sm mt-3 text-text-lo">Seconds between blocks, oldest to newest. The latest blocks can change as the chain settles.</figcaption>
          </figure>
          <div className="overflow-x-auto" tabIndex={0}>
            <table className="w-full whitespace-nowrap text-left text-sm tabular-nums">
              <thead className="text-text-lo"><tr>
                {["Block", "UTC", "Hash", "Reward address", "Transactions"].map(label =>
                  <th key={label} className="py-3 pr-6 font-medium">{label}</th>)}
              </tr></thead>
              <tbody>{data.rows.map(b => (
                <tr key={b.id} className="border-t border-white/10">
                  <td className="pr-6 py-3"><a className="text-mars-200 hover:underline" href={links.blockscan + "block/" + b.height}>{format(b.height)}</a></td>
                  <td className="pr-6">{utc(b.time * 1000)}</td>
                  <td className="pr-6 font-mono" title={b.id}>{short(b.id)}</td>
                  <td className="pr-6 font-mono"><a title={b.miner} className="hover:underline" href={explorerAddress(b.miner)}>{short(b.miner)}</a></td>
                  <td>{b.transactions ?? "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
        <div>
          <h2 className="text-2xl font-semibold mb-2">Chain comparison</h2>
          <p>{data.agreement}{data.agreement === "Single source" && ". A second RPC is needed to compare block hashes."}</p>
          {data.checks.map(check => <p key={check.height}>Block {format(check.height)} {check.match ? "matches" : "differs"}</p>)}
        </div>
      </>}
    </section>
  )
}
