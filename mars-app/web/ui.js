"use strict"
const el = id => document.getElementById(id)
const copy = [
  [el("title").textContent,el("intro").textContent],
  ["Swap on Mars","Explore a local pool for wrapped MARS and a proposed representation of USDC backed on Base."],
  ["Build on Mars","Test financial contracts on an EVM before deploying to the network."],
  ["Mine Mars","Help test the network from independent machines. One operator counts once, regardless of rigs or wallets."]
]
const tabs = document.querySelectorAll("nav button")
tabs.forEach((tab,i)=>tab.onclick=()=>{
  tabs.forEach((t,j)=>t.setAttribute("aria-pressed",String(i===j)))
  document.querySelectorAll("article").forEach((p,j)=>p.hidden=i!==j)
  el("title").textContent=copy[i][0]
  el("intro").textContent=copy[i][1]
})
for(const r of routes) el("choice").add(new Option(r.asset+" · "+r.remote+" ("+r.id+")",r.key))
let state={},redeem=false,flip=false
const route=()=>routes[Number(el("choice").value)]
function paint(){
  const r=route()
  el("from").textContent=redeem?r.destination:r.origin
  el("to").textContent=redeem?r.origin:r.destination
  el("pay").textContent=redeem?r.claim:r.asset
  el("receive").textContent=redeem?r.asset:r.claim
  el("balance").textContent="Available to return · "+formatUnits(state[r.key]??0n,r.decimals)+" "+r.claim
  el("mode").textContent=(redeem?"Burn the claim and release the original asset.":"Lock the original asset and mint a separate claim.")+" Model assumes 1:1 backing and excludes gas and relay costs."
  el("move").textContent=redeem?"Simulate return":"Simulate deposit"
  el("result").textContent=""
}
el("choice").onchange=()=>{redeem=false;paint()}
el("reverse").onclick=()=>{redeem=!redeem;paint()}
el("amount").oninput=()=>el("result").textContent=""
el("move").onclick=()=>{
  const r=route()
  try {
    const n=parseUnits(el("amount").value,r.decimals)
    state=bridge(state,r.key,redeem,n)
    paint()
    el("result").textContent="Simulated receipt · "+formatUnits(n,r.decimals)+" "+el("receive").textContent+" on "+el("to").textContent
  } catch(e){el("result").textContent=e.message}
}
function swap(){
  el("side").textContent=flip?"USDC.base → WMARS":"WMARS → USDC.base"
  try{
    const x=parseUnits(el("x").value,18),y=parseUnits(el("y").value,6)
    const n=parseUnits(el("input").value,flip?6:18)
    const value=flip?quote(n,y,x):quote(n,x,y)
    el("out").textContent="Simulated output · "+formatUnits(value,flip?18:6)+(flip?" WMARS":" USDC.base")
  }catch(e){el("out").textContent=e.message}
}
el("flip").onclick=()=>{flip=!flip;swap()}
for(const field of ["input","x","y"]) el(field).oninput=swap
paint()
swap()
