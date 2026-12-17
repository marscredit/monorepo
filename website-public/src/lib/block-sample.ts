import { RPC_PRIMARY } from "./network"

type Rpc = (method: string, params: unknown[]) => Promise<unknown>
type Header = Record<string, unknown>

function rpc(url: string, signal: AbortSignal): Rpc {
  return async (method, params) => {
    const response = await fetch(url, {
      method: "POST", signal, redirect: "error", cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    })
    if (!response.ok) throw Error("RPC unavailable")
    const body = await response.json()
    if (body.id !== 1 || body.error || body.result == null) throw Error("RPC error")
    return body.result
  }
}

function hex(value: unknown, digits?: number) {
  if (typeof value !== "string" || !/^0x[0-9a-f]+$/i.test(value) || (digits && value.length !== digits + 2))
    throw Error("Invalid header")
  return value.toLowerCase()
}

async function read(call: Rpc, expected?: number) {
  const tag = expected === undefined ? "latest" : "0x" + expected.toString(16)
  const b = await call("eth_getBlockByNumber", [tag, false]) as Header
  const height = Number(hex(b.number))
  const time = Number(hex(b.timestamp))
  if (!Number.isSafeInteger(height) || !Number.isSafeInteger(time) || (expected !== undefined && height !== expected))
    throw Error("Invalid height or timestamp")
  return {
    height, time, id: hex(b.hash, 64), parent: hex(b.parentHash, 64), miner: hex(b.miner, 40),
    transactions: Array.isArray(b.transactions) ? b.transactions.length : null,
    difficulty: hex(b.difficulty),
  }
}

async function tip(call: Rpc) {
  if (Number(await call("eth_chainId", [])) !== 110110) throw Error("Wrong chain")
  return read(call)
}

export async function sample(call: Rpc, peer?: Rpc) {
  const first = await tip(call)
  const rows = [first]
  for (let i = 1; i < 12; i += 4) {
    const group = await Promise.all(Array.from({ length: Math.min(4, 12 - i) },
      (_, j) => read(call, first.height - i - j)))
    for (const block of group) {
      const previous = rows[rows.length - 1]
      if (previous.parent !== block.id || previous.time <= block.time) throw Error("Inconsistent sample")
      rows.push(block)
    }
  }
  const seconds = first.time - rows[11].time
  const work = rows.slice(0, 11).reduce((sum, b) => sum + BigInt(b.difficulty), BigInt(0))
  const hashrate = Number(work) / seconds
  if (!Number.isFinite(hashrate)) throw Error("Invalid difficulty")
  const checks: { height: number, match: boolean }[] = []
  let agreement = "Single source"
  if (peer) {
    try {
      const other = await tip(peer)
      const heights = new Set([7624627, 7624628, Math.min(first.height, other.height) - 24])
      for (const height of heights) {
        const [a, b] = await Promise.all([read(call, height), read(peer, height)])
        checks.push({ height, match: a.id === b.id })
      }
      agreement = Math.abs(first.height - other.height) > 24 || Math.abs(Date.now()/1000 - other.time) > 90
        ? "Peer behind or stale" : "Samples match"
    } catch {
      agreement = "Comparison unavailable"
    }
    if (checks.some(check => !check.match)) agreement = "Hash mismatch"
  }
  return {
    rows, hashrate, interval: seconds / 11, asOf: Date.now(), checks, agreement,
    beneficiaries: new Set(rows.map(b => b.miner)).size,
  }
}

export type BlockSample = Awaited<ReturnType<typeof sample>>

// Bound RPC traffic across visitors, including during an outage.
let pending: Promise<BlockSample> | undefined
let nextRefresh = 0
export function latestSample() {
  if (!pending || Date.now() >= nextRefresh) {
    const compare = process.env.MARS_RPC_COMPARE
    const signal = AbortSignal.timeout(12000)
    nextRefresh = Date.now() + 20000
    pending = sample(rpc(RPC_PRIMARY, signal),
      compare && new URL(compare).href !== new URL(RPC_PRIMARY).href ? rpc(compare, signal) : undefined)
      .catch(error => {
        console.warn("[network] Block sample unavailable")
        throw error
      })
  }
  return pending
}
