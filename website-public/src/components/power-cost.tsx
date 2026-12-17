"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"

export function electricityCost(watts: string, hours: string, rate: string) {
  const values = [watts, hours, rate].map(Number)
  if ([watts, hours, rate].some(s => !s.trim()) || values.some(n => !Number.isFinite(n) || n < 0)
      || values[1] > 24 || values[0] > 100000) return "—"
  const total = values[0] * values[1] * values[2] / 1000
  return Number.isFinite(total) ? "$" + total.toFixed(2) : "—"
}

export function PowerCost() {
  const [inputs, setInputs] = useState<[string, string, string]>(["80", "8", "0.14"])
  return (
    <section id="power" className="scroll-mt-28">
      <Card className="bg-white/5 backdrop-blur-md hover:translate-y-0">
        <h2 className="text-2xl font-semibold">What does a night of mining cost?</h2>
        <div className="grid sm:grid-cols-4 gap-4 my-5 items-end">
          {["Extra watts", "Hours", "USD per kWh"].map((label, i) => (
            <label key={label} className="text-sm">{label}
              <input type="number" min={0} step="any" max={[100000, 24][i]} value={inputs[i]}
                className="block w-full mt-2 rounded-xl bg-black/40 border border-white/15 p-3 text-white"
                onChange={event => {
                  const next: typeof inputs = [...inputs]
                  next[i] = event.target.value
                  setInputs(next)
                }} />
            </label>
          ))}
          <div className="text-sm">Estimated cost
            <output className="block text-white text-3xl font-bold mt-2 py-1">{electricityCost(...inputs)}</output>
          </div>
        </div>
        <p className="text-sm text-text-lo">Use the extra power measured at the wall and your electricity rate. Solo mining can earn zero rewards.</p>
      </Card>
    </section>
  )
}
