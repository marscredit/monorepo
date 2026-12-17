"use client"

import { useState } from "react"
import { Button } from "./ui/button"

export function CopyMars() {
  const [label, setLabel] = useState("Copy ⭕")
  return (
    <Button variant="ghost" aria-live="polite" className="select-text" onClick={async () => {
      try {
        await navigator.clipboard.writeText("⭕")
        setLabel("Copied ⭕")
      } catch {
        setLabel("Select and copy ⭕")
      }
      setTimeout(() => setLabel("Copy ⭕"), 3500)
    }}>{label}</Button>
  )
}
