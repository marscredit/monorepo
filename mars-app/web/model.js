"use strict"
const routes = [
  // Each representation is specific to one origin and one destination.
  ["Base", 8453, "MARS", "wMARS", 18, true],
  ["Base", 8453, "USDC", "USDC.base", 6, false],
  ["Robinhood Chain", 4663, "MARS", "wMARS", 18, true],
  ["HyperEVM", 999, "MARS", "wMARS", 18, true],
  ["Ethereum", 1, "MARS", "wMARS", 18, true],
  ["Ethereum", 1, "USDT", "USDT.eth", 6, false],
  ["Ethereum", 1, "WETH", "WETH.eth", 18, false],
  ["Ethereum", 1, "WBTC", "WBTC.eth", 8, false]
].map(([remote,id,asset,claim,decimals,outbound],key)=>({
  key,remote,id,asset,claim,decimals,origin:outbound?"Mars Credit":remote,
  destination:outbound?remote:"Mars Credit"
}))

function parseUnits(s,d) {
  if (!/^(0|[1-9]\d{0,11})(\.\d+)?$/.test(s)) throw Error("Enter a positive decimal amount.")
  const [whole,fraction=""]=s.split(".")
  if (fraction.length>d) throw Error("Use at most "+d+" decimal places.")
  const n=BigInt(whole+fraction.padEnd(d,"0"))
  if(!n) throw Error("Enter an amount above zero.")
  return n
}
function formatUnits(n,d) {
  const raw=n.toString().padStart(d+1,"0")
  return raw.slice(0,-d)+"."+raw.slice(-d)
    .replace(/0+$/,"").padEnd(1,"0")
}
function bridge(state,index,redeem,n) {
  if(!routes[index] || n<=0n) throw Error("Invalid route or amount.")
  const next=(state[index]??0n)+(redeem?-n:n)
  if(next<0n) throw Error("Simulate a deposit on this route before returning that amount.")
  return {...state,[index]:next}
}
function quote(n,x,y) {
  if(n<=0n||x<=0n||y<=0n) throw Error("Enter positive reserves and input.")
  const result=n*997n*y/(x*1000n+n*997n)
  if(!result) throw Error("Amount too small for this pool.")
  return result
}
if(typeof module!=="undefined") module.exports={routes,parseUnits,formatUnits,bridge,quote}
