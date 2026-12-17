'use strict'
const $=id=>document.getElementById(id)
let paused=false,busy=false,view=location.pathname.slice(1)
function show(page){
 view=page
 $(page).hidden=false
 document.title='Mars Credit • '+(page==='mine'?'Mine Mars':page==='network'?'Network':'Pool')
 document.querySelector('nav a[href="/'+page+'"]')?.setAttribute('aria-current','page')
}
function cost(){
 const values=['watts','hours','rate'].map(id=>$(id).valueAsNumber)
 $('bill').textContent=$('cost').checkValidity()&&values.every(Number.isFinite)?'$'+(values.reduce((a,b)=>a*b,1)/1000).toFixed(2):'—'
}
$('cost').onsubmit=e=>e.preventDefault()
$('cost').oninput=cost
cost()
function cards(id,data){
 $(id).replaceChildren(...data.map(([label,value])=>{
  const el=document.createElement('article')
  for(const [tag,s] of [['small',label],['strong',value]]){
   const item=document.createElement(tag);item.textContent=s;el.append(item)
  }
  return el
 }))
}
const short=s=>s.slice(0,8)+'…'+s.slice(-6)
function render({role,network:n,error,pool,now}){
 if(!view)show(role)
 if(view==='pool'){
  if(!pool){$('telemetry').textContent='No recent pool telemetry.';return}
  cards('telemetry',[['WORKERS',pool.workers],['VALID SHARES',pool.shares],['BLOCK CANDIDATES',pool.candidates]])
  return
 }
 if(!n){$('health').textContent='Network data unavailable. No verified sample yet.';return}
 const first=n.rows[0],age=Math.round(now/1000-first.time)
 const warning=error||age>90||age< -10||now-n.asOf>90000?'STALE / CHECK RPC':'Sampled'
 $('health').textContent=warning+' · '+new Date(n.asOf).toISOString().slice(11,19)+' UTC · '+n.agreement
 cards('stats',[['LATEST BLOCK',first.height.toLocaleString('en-US')],['AVG INTERVAL',n.interval.toFixed(2)+' s'],['EST. HASHRATE',(n.hashrate/1e6).toFixed(2)+' MH/s'],['REWARD ADDRESSES',n.beneficiaries]])
 $('checks').textContent=n.agreement+' · '+(n.checks.map(x=>x.height.toLocaleString('en-US')+' '+(x.match?'matches':'differs')).join(' / ')||'No comparable pair of RPC results.')
 const intervals=n.rows.slice(1).map((b,i)=>n.rows[i].time-b.time).reverse()
 $('bars').replaceChildren(...intervals.map(t=>{const b=document.createElement('div');b.style.height=t*100/Math.max(...intervals)+'%';b.textContent=t;return b}))
 document.querySelector('tbody').replaceChildren(...n.rows.map(b=>{
  const tr=document.createElement('tr')
  const a=document.createElement('a')
  a.href='https://blockscan.marscredit.xyz/block/'+b.height
  a.textContent=b.height.toLocaleString('en-US')
  tr.insertCell().append(a)
  for(const v of [new Date(b.time*1000).toISOString().slice(11,19),b.id,b.miner,String(b.transactions??'—')]){
   const td=tr.insertCell();td.title=v;td.textContent=v.startsWith('0x')?short(v):v
  }
  return tr
 }))
}
async function refresh(){
 if(busy||paused||view==='mine'&&document.body.dataset.links)return
 busy=true
 try{
  const res=await fetch('/status.json',{signal:AbortSignal.timeout(8000)})
  if(!res.ok)throw Error()
  const data=await res.json()
  for(const key of ['pool','network']){
   const url=data[key+'Url']
   if(url&&/^https:\/\/[a-z0-9.-]+\/?$/i.test(url)){
    document.querySelector('nav a[href="/'+key+'"]')?.setAttribute('href',url)
    if(view===key&&data.role!==key&&new URL(url).origin!==location.origin){location.replace(url);return}
   }
  }
  document.body.dataset.links='1';if(!paused&&view!=='mine')render(data)
 }catch{
  if(!view)show('network')
  $('health').textContent='Disconnected · any displayed data is stale'
  $('telemetry').textContent='Disconnected'
 }finally{busy=false}
}
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Resume updates':'Pause updates';if(paused)$('health').textContent='Updates paused';else refresh()}
if(view)show(view)
refresh()
setInterval(refresh,20000)

const copyButton=$('copy')
const originalLabel=copyButton.textContent
let resetLabel
copyButton.onclick=async()=>{
 clearTimeout(resetLabel)
 try{
  await navigator.clipboard.writeText('🔴')
  copyButton.textContent='🔴 Copied'
 }catch{
  copyButton.textContent='Select and copy 🔴'
 }
 resetLabel=setTimeout(()=>{copyButton.textContent=originalLabel},3500)
}
