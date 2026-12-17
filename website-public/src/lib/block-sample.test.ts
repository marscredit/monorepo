import { describe, expect, it } from "vitest"
import { sample } from "./block-sample"
import { electricityCost } from "@/components/power-cost"
import sitemap from "@/app/sitemap"

const hex = (n: number) => "0x" + n.toString(16)
const hash = (n: number) => "0x" + n.toString(16).padStart(64, "0")
const height = 7800000
const now = Math.floor(Date.now() / 1000)
function source(offset = 0, broken = false) {
  return async (method: string, params: unknown[]) => {
    if (method === "eth_chainId") return hex(110110)
    const n = params[0] === "latest" ? height : Number(params[0])
    return {
      number: hex(n), timestamp: hex(now - 2 * (height - n)), difficulty: hex(4000000),
      hash: hash(n + offset), parentHash: hash(n + offset - (broken ? 2 : 1)),
      miner: "0x" + String(n % 2).repeat(40), transactions: [],
    }
  }
}

describe("network dashboard", () => {
  it("estimates work over 11 linked intervals", async () => {
    const result = await sample(source())
    expect(result.rows).toHaveLength(12)
    expect(result).toMatchObject({ agreement: "Single source", interval: 2, hashrate: 2000000, beneficiaries: 2 })
  })
  it("rejects another chain and a broken parent link", async () => {
    await expect(sample(async () => "0x1")).rejects.toThrow("Wrong chain")
    await expect(sample(source(0, true))).rejects.toThrow("Inconsistent")
  })
  it("distinguishes disagreement from missing evidence", async () => {
    expect((await sample(source(), source())).agreement).toBe("Samples match")
    expect((await sample(source(), source(1))).agreement).toBe("Hash mismatch")
    expect((await sample(source(), async () => null)).agreement).toBe("Comparison unavailable")
  })
})

it("calculates one session and rejects incomplete or impossible inputs", () => {
  expect(electricityCost("80", "8", "0.14")).toBe("$0.09")
  expect(electricityCost("0", "24", "1")).toBe("$0.00")
  for (const h of ["", "-1", "25", "NaN"]) expect(electricityCost("80", h, "1")).toBe("—")
})

it("lists the canonical pages without the mining alias", () => {
  const urls = sitemap().map(entry => new URL(entry.url).pathname)
  expect(urls).toEqual(expect.arrayContaining(["/network", "/pool", "/start-mining"]))
  expect(urls).not.toContain("/mine")
})
