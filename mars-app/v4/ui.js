'use strict'
;(()=>{
const $=id=>document.getElementById(id)
const app=$('main')
const sky=$('planet')
function draw(){
  const g=sky.getContext('2d')
  if(!g)return
  const w=sky.width=innerWidth,h=sky.height=innerHeight
  let seed=1017
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<w*h/4100;i++){
    g.fillStyle='rgba(255,231,222,'+rand()*.62+')'
    g.beginPath();g.arc(rand()*w,rand()*h,rand()**3+.25,0,2*Math.PI);g.fill()
  }
  const r=Math.max(w*1.05,h*.84),x=w*.46,y=h*.69+r
  const grad=g.createRadialGradient(x,y,0,x,y,r*1.21)
  for(const [n,color] of [[0,'#070608'],[.70,'#0c080c'],[.77,'#240c0e'],[.805,'#571714'],[.822,'#b13b28'],[.826,'#f58655'],[.827,'#ffb585'],[.829,'#f75330a0'],[.85,'#f0411f40'],[.9,'#f0411f0b'],[1,'#f0411f00']])grad.addColorStop(n,color)
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.clip()
  for(let i=0;i<9000;i++){
    const a=rand()*w,b=h*.68+rand()*h*.32
    g.fillStyle=rand()>.46?'#4d110a0c':'#05040a0e'
    g.beginPath();g.ellipse(a,b,rand()**4*50+.4,rand()**2*4+.3,(a-x)/r,0,Math.PI*2);g.fill()
  }
}
try{draw();window.addEventListener('resize',draw)}catch{}
const s=Mars(Ganache,bytecode,keccak)
const {tokens,pools,positions,vaults,units}=s
const val=id=>$(id).value
const pick=id=>tokens[+val(id)]
const domains={1:'Ethereum',8453:'Base',999:'HyperEVM',4663:'Robinhood Chain'}
const pages=['Swap','Pools','Launch','Stake','Bridge']
const by=t=>tokens.indexOf(t)
const fmt=(n,d=18)=>Number(n)/10**d
const pretty=f=>f!==0&&Math.abs(f)<.000001?f.toPrecision(5):f.toLocaleString('en-US',{maximumFractionDigits:7})
const amount=(n,t)=>pretty(fmt(n,t?.d))
const full=(n,d)=>{const v=n.toString().padStart(d+1,'0');return v.slice(0,-d)+(v.slice(-d).replace(/0+$/,'')?'.'+v.slice(-d).replace(/0+$/,''):'')}
const line=(a,b)=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>'
const note=t=>'<p class="sub">'+t+'</p>'
const btn=(act,title,c='',more='')=>'<button type="button" class="'+c+'" data-act="'+act+'" '+more+'>'+title+'</button>'
const go=(act,title)=>btn(act,title,'primary')
const options=(o,key)=>Object.entries(o).map(([k,v])=>'<option value="'+k+'" '+(String(k)===String(key)?'selected':'')+'>'+v+'</option>').join('')
const menu=(label,id,items,key)=>'<label>'+label+'<select id="'+id+'">'+options(items,key)+'</select></label>'
const field=(label,id,v='',mode='decimal',placeholder='0')=>'<label>'+label+'<input id="'+id+'" inputmode="'+mode+'" value="'+v+'" placeholder="'+placeholder+'" autocomplete="off"></label>'
const tokenMenu=(label,id,t,list=tokens)=>menu(label,id,Object.fromEntries(list.map(a=>[by(a),a.s])),by(t))
const help=(title,body)=>'<details><summary>'+title+'</summary><p>'+body+'</p></details>'
const pair=p=>p.a.s+' / '+p.b.s
const fee=p=>p.fee?p.fee/10000+'%':'Dynamic '+p.config[0]/10000+'–'+p.config[1]/10000+'%'
const poolMenu=(p,label='Pool')=>menu(label,'pool',pools.map(t=>'#'+t.id+' '+pair(t)+' · '+fee(t)),pools.indexOf(p))
const icon=t=>'<span class="icon '+(t===tokens[0]?'ring':'')+'">'+(by(t)?t.s[0]:'')+'</span>'
const coin=t=>'<span class="token">'+icon(t)+t.s+'</span>'
const navbtn=(p,i)=>btn('page:'+p,p,page===p||page==='New pool'&&i===1||page==='Create vault'&&i===3?'active':'')
let env,page='Swap',pool,input,special,route=8453,inbound=true,asset,flashTimer,quoteId=0,waiting=false,swapAmount='10',slippage=50,latest,selectedVault
let bal=[],native=0n,clockDays=0,walletIndex=0
const cash=t=>amount(bal[by(t)],t)
function flash(msg){
  $('notice').hidden=false
  $('notice').textContent=msg
  clearTimeout(flashTimer)
  flashTimer=setTimeout(()=>$('notice').hidden=true,5500)
}
function friendly(e){
  console.warn('Simulation action rejected',e.message)
  if(/revert|VM Exception|invalid opcode|exceeds balance/i.test(e.message))return 'Transaction reverted. Check the balance, liquidity range and amount.'
  return e.message
}
async function refresh(){
  native=await s.native()
  bal=await Promise.all(tokens.map(t=>s.balance(t)))
  $('wallet').disabled=false
  $('wallet').textContent=walletIndex?'Wallet B':'Wallet A'
}
function shell(title,content,tag='Mars Credit  /  V4',wide=false){
  app.className=wide?'wide':''
  app.innerHTML='<div class="eyebrow">'+tag+'</div><h1>'+title+'</h1>'+content
}
function card(content){return '<div class="card stack">'+content+'</div>'}
function tabs(...a){return '<div class="tabs">'+a.join('')+'</div>'}
function choose(p,t){pool=p;input=t||p.a;swapAmount='1'}
function swap(){
  const t=input,o=t===pool.a?pool.b:pool.a
  const box=(title,token,inner)=>'<div class="box"><div class="row"><small>'+title+'</small><small>Balance '+cash(token)+' '+(title==='Sell'?btn('max','Max','action'):'')+'</small></div><div class="row">'+inner+coin(token)+'</div></div>'
  return card(poolMenu(pool,'Trading pair')+'<div>'+box('Sell',t,'<input class="amount" aria-label="Sell amount" id="pay" inputmode="decimal" value="'+swapAmount+'" placeholder="0">')+
    btn('flip','↓','flip','aria-label="Reverse trade"')+box('Buy',o,'<output class="output" id="out">…</output>')+'</div>'+
    '<div id="quote" class="info"></div><div id="note"></div>'+
    '<div class="row"><small>Slippage limit</small>'+tabs(...[10,50,100].map(n=>btn('slip:'+n,n/100+'%',slippage===n?'active small':'small')))+'</div>'+
    btn('trade','Swap','primary','id="trade" disabled')+
    help('How this trade works','The local V4 PoolManager executes an exact-input swap. Dynamic pools use the Mars beforeSwap hook. The high fee applies above '+(pool.config[2]/100)+'% of active depth in a dynamic pool. The 0.02% protocol fee is taken first.'))
}
async function preview(){
  const id=++quoteId
  latest=null
  $('trade').disabled=true
  $('note').textContent=''
  $('quote').innerHTML=''
  $('out').textContent='…'
  const t=input,o=t===pool.a?pool.b:pool.a
  try{
    const n=units(val('pay'),t.d)
    swapAmount=val('pay').trim()
    const q=await s.quote(pool,t,n)
    if(id!==quoteId)return
    const min=q.out*(10000n-BigInt(slippage))/10000n||1n
    latest={n,min}
    $('out').textContent=amount(q.out,o)
    $('out').title=full(q.out,o.d)
    $('quote').innerHTML=line('1 '+t.s,pretty(fmt(q.out,o.d)/fmt(n,t.d))+' '+o.s)+line('Minimum received',amount(min,o)+' '+o.s)+line('LP fee · '+fee(pool),q.fee/10000+'%')+line('Protocol fee','0.02%')
    $('trade').disabled=false
  }catch(e){
    if(id!==quoteId)return
    $('out').textContent='0'
    $('note').textContent=/revert|VM Exception/i.test(e.message)?'Insufficient active liquidity. Try a smaller trade or add a position.':e.message
  }
}
async function poolView(){
  const p=pool,{price,tick}=await s.state(p),unit=p.b.s+' per '+p.a.s
  const pos=positions.filter(x=>x.p===p&&x.q&&x.owner===env.me)
  const tile=x=>{
    const id=positions.indexOf(x)
    const at=t=>pretty(1.0001**t*10**(p.a.d-p.b.d))
    const span=x.lo===-887220&&x.hi===887220?'Full range':at(x.lo)+' – '+at(x.hi)+' '+unit
    return '<div class="item stack"><div class="row"><h3>Position #'+x.id+'</h3><span class="pill">'+(tick>=x.lo&&tick<x.hi?'In range':'Out of range')+'</span></div>'+note(span)+
    '<div class="info">'+line('Original deposit',amount(x.x,p.a)+' '+p.a.s+' + '+amount(x.y,p.b)+' '+p.b.s)+line('Liquidity units',x.q)+'</div>'+
    tabs(btn('collect:'+id,'Collect fees'),btn('half:'+id,'Remove 50%'),btn('remove:'+id,'Remove all'))+'</div>'
  }
  return card('<div class="row"><h2>Liquidity</h2>'+btn('page:New pool','+ New pool','small')+'</div>'+poolMenu(p)+
    '<div class="info">'+line('Current price',pretty(price)+' '+unit)+line('LP fee',fee(p))+(p.fee?'':line('High fee above',p.config[2]/100+'% of depth')+'<code>Hook '+p.handler+'</code>')+'</div><hr>'+
    '<div class="grid">'+field('Max '+p.a.s+' · '+cash(p.a)+' available','a','100')+field('Max '+p.b.s+' · '+cash(p.b)+' available','b','100')+'</div>'+
    menu('Price range','range',{all:'Full range',tight:'±10% around current price',half:'±50% around current price',custom:'Custom prices in '+unit},'all')+
    '<div id="custom" hidden><div class="grid">'+field('Lower price','lo')+field('Upper price','hi')+'</div></div>'+
    note('V4 uses the amounts that fit your range. Unused tokens stay in your portfolio. Prices round outward to the nearest 60 ticks.')+
    go('add','Add liquidity')+btn('swap','Trade this pair','flat')+btn('wallet','Switch practice wallet','flat'))+
    (pos.length?pos.map(tile).join(''):'<div class="item">You have no open positions in this pool.</div>')
}
function newPool(){
  return card('<div class="grid">'+tokenMenu('Base token','token',special||tokens[1])+tokenMenu('Quote token','other',special===tokens[0]?tokens[1]:tokens[0])+'</div>'+
    field('Starting price · quote tokens per base token','rate','1')+
    menu('Liquidity provider fee','fee',{0:'Dynamic · Mars volume hook',500:'0.05% · fixed',3000:'0.30% · fixed',10000:'1.00% · fixed'},0)+
    '<div id="hookFields"><div class="grid">'+field('Base fee · %','low','0.15')+field('High fee · %','high','0.50')+'</div><br>'+field('Apply high fee above this % of active depth','threshold','1')+'</div>'+
    note('The first price sets the pool ratio. You’ll choose your range and deposit both assets next. The protocol fee is 0.02%.')+go('create','Initialize pool')+btn('page:Pools','Back to pools','flat'))
}
function launch(){
  return card(field('Token name','name','','text','e.g. Olympus Mons')+
    '<div class="grid">'+field('Ticker','symbol','','text','OLY')+field('Fixed supply','supply','1000000')+'</div>'+
    '<div class="info">'+line('Standard','ERC-20 · 18 decimals')+line('Allocation','100% to your wallet')+line('Launch fee','1 MARS')+'</div>'+
    note('Supply is minted once. There is no owner mint function, tax or freeze switch. Each token is available across the app immediately.')+
    go('launch','Launch token'))
}
function created(){
  const t=special
  return card('<div class="row">'+coin(t)+'<div class="big">'+cash(t)+'</div></div>'+note('Local contract')+'<code>'+t.a+'</code>'+
    go('page:New pool','Set up liquidity')+btn('page:Create vault','Create a staking vault')+btn('outbound','Bridge '+t.s))
}
function vaultForm(){
  return card(tokenMenu('Staking and reward token','token',special||tokens[1])+field('Reward budget in tokens','budget','300')+
    '<div class="grid">'+field('Lock · days','lock','7')+field('Emission period · days','duration','30')+'</div>'+
    note('You fund the full budget now. Rewards stream linearly while shares are outstanding. Each new deposit resets that wallet’s lock. Vault shares cannot be transferred.')+
    '<div class="info">'+line('Vault standard','ERC-4626')+line('Setup fee','2 MARS')+'</div>'+go('sponsor','Create and fund vault')+btn('page:Stake','Back to staking','flat'))
}
async function stakeView(){
  if(!vaults.length)return card('<h2>Start a reward program</h2>'+note('Choose an ERC-20, fund the rewards and set a lock period. Advance the simulation clock to watch the stake grow.')+go('page:Create vault','Create staking vault'))
  const v=selectedVault||vaults[0],t=v.t
  const st=await s.status(v)
  return card('<div class="row"><h2>Staking</h2>'+btn('page:Create vault','+ New vault','small')+'</div>'+
    menu('Vault','vault',vaults.map((x,i)=>x.t.s+' #'+(i+1)+' · '+x.days+' day lock'),vaults.indexOf(v))+
    '<div class="big">'+amount(st.assets,t)+' '+t.s+'</div><div class="info">'+line('Unvested rewards',amount(st.remaining,t)+' '+t.s)+line('Emission schedule',amount(v.budget,t)+' '+t.s+' over '+v.length+' days')+
    line('Withdrawal',st.seconds?Math.ceil(st.seconds/86400)+' days remaining':st.shares?'Unlocked':'No shares')+'</div>'+
    field('Deposit '+t.s+' · '+cash(t)+' available','deposit','100')+note('A new deposit locks all your shares for '+v.days+' days.')+
    go('stake','Stake '+t.s)+btn('redeem','Redeem all','',st.seconds||!st.shares?'disabled':'')+
    '<hr><div class="row"><small>Simulation clock · +'+clockDays+'d</small>'+tabs(...[1,7,30].map(n=>btn('advance:'+n,'+'+n+'d')))+'</div>')
}
async function bridgeView(){
  const list=tokens.filter(t=>!t.domain||t.domain===route)
  if(!list.includes(asset))asset=list.find(t=>t.domain)||list[0]
  const other=await s.remote(asset,route)
  const from=inbound?domains[route]:'Mars Credit',to=inbound?'Mars Credit':domains[route]
  return card(menu('Remote network','route',domains,route)+
    '<div class="box stack"><div class="row"><h3>'+from+'</h3>'+btn('reverse','⇄','small','aria-label="Reverse transfer"')+'<h3>'+to+'</h3></div>'+
    '<div class="grid">'+tokenMenu('Asset','asset',asset,list)+field('Amount','bridgeQty','1')+'</div>'+
    '<div class="info">'+line(domains[route],amount(other,asset)+' '+asset.s)+line('Mars Credit',cash(asset)+' '+asset.s)+'</div></div>'+
    '<div class="info">'+line('Bridge fee','0.01 MARS')+line('Settlement','Local ledger only')+'</div>'+
    go('move','Bridge to '+to)+note('All routes and assets are fictional balances. No message leaves this page. Wrap native MARS in Portfolio before bridging it.')+
    help('Why Hyperlane first?','A custom chain can configure its own validation and relaying. LayerZero, CCIP and Wormhole would need confirmed chain support. No provider or issuer has been connected here.'))
}
async function portfolio(){
  const fees=await Promise.all(tokens.map(t=>s.accrued(t)))
  const credit=await s.native(env.treasury)-100000n*10n**18n
  const rows=tokens.map((t,i)=>'<div class="row">'+coin(t)+'<b>'+cash(t)+'</b></div><code>'+t.a+'</code>').join('')
  return card('<div class="row"><h2>Portfolio</h2>'+tabs(btn('switch:0','Wallet A',walletIndex?'':'active'),btn('switch:1','Wallet B',walletIndex?'active':''))+'</div>'+note('Both wallets share this exchange. Use Wallet B to trade against a pool you set up with Wallet A.')+'<code>'+env.me+'</code>'+
    '<div class="big">'+amount(native)+' MARS</div>'+field('Native MARS ⇄ WMARS','wrapQty','100')+
    tabs(btn('wrap','Wrap MARS'),btn('unwrap','Unwrap WMARS'))+'<hr><h3>Send to Wallet '+(walletIndex?'A':'B')+'</h3><div class="grid">'+tokenMenu('Token','gift',special||tokens[1])+field('Amount','giftQty','100')+'</div>'+btn('transfer','Transfer tokens')+'<hr>'+rows)+
    '<div class="item stack"><h3>Protocol fees</h3><div class="info">'+line('Launch, vault and bridge',amount(credit)+' MARS')+tokens.map((t,i)=>fees[i]?line('Swaps · '+t.s,full(fees[i],t.d)):'' ).join('')+'</div>'+note('Includes the starter pool and RED launch. Swap fees accrue in the V4 PoolManager.')+'</div>'+
    '<div class="item stack"><h3>Local transactions</h3>'+s.history.map(h=>'<details><summary>#'+h.block+' · '+h.name+'</summary><code>'+h.id+'</code></details>').join('')+'</div>'
}
function about(){
  return card('<h2>Simulation only</h2>'+note('This page runs a fresh London EVM in memory with 100,000 practice MARS. It wraps 10,000 and supplies 5,000 WMARS and 5,000 RED to the starter pool. Wallet B receives 2,000 WMARS and has its own practice gas balance. Reload to reset everything.')+
  note('V4 core is adapted for the Mars client. This app uses a custom router and volume hook. Every local token preapproves that router. The changes are unaudited. No external wallet, RPC, issuer, bridge validator or real asset is connected.')+
  help('Try a new market','Launch an ERC-20, initialize its pool against WMARS and add liquidity. Swap in both directions, collect fees and remove liquidity. Use Stake to sponsor rewards. Use Bridge to move your token out and back.')+
  '<h3>Local contracts</h3>'+['manager','router','hook','bridge'].map(k=>'<div><small>'+k+'</small><br><code>'+env[k]+'</code></div>').join('')+
  '<details><summary>Source licenses and notices</summary><pre style="white-space:pre-wrap;font-size:11px" id="licenses"></pre></details>')
}
async function render(dest=page){
  ++quoteId
  page=dest
  $('nav').innerHTML=pages.map(navbtn).join('')
  const view={'Swap':swap,'Pools':poolView,'New pool':newPool,'Launch':launch,'Token launched':created,'Stake':stakeView,'Create vault':vaultForm,'Bridge':bridgeView,'Portfolio':portfolio,'How it works':about}
  const label={'Launch':'Launch a token','Stake':'Stake tokens','Pools':'Liquidity pools','Bridge':'Bridge assets'}
  const tags={'Bridge':'Simulated routes','Stake':'ERC-4626 vaults','Launch':'Mars Credit  /  ERC-20','Create vault':'ERC-4626 vaults'}
  shell(label[page]||page,await view[page](),tags[page])
  if(page==='Swap')await preview()
  if(page==='How it works')$('licenses').textContent=notices
}
async function act(action){
  const [cmd,arg]=action.split(':')
  let dest=page,msg=''
  const idx=Number(arg)
  if(cmd==='switch'){
    env.me=await s.switchTo(idx)
    walletIndex=idx
    msg='Switched to Wallet '+(idx?'B':'A')
  }else if(cmd==='transfer'){
    const t=pick('gift')
    await s.transfer(t,units(val('giftQty'),t.d))
    msg='Sent '+t.s+' to Wallet '+(walletIndex?'A':'B')
  }else if(cmd==='page')dest=arg
  else if(cmd==='wallet')dest='Portfolio'
  else if(cmd==='about')dest='How it works'
  else if(cmd==='max')swapAmount=full(bal[by(input)],input.d)
  else if(cmd==='flip')input=input===pool.a?pool.b:pool.a
  else if(cmd==='slip')slippage=idx
  else if(cmd==='swap')dest='Swap'
  else if(cmd==='trade'){
    if(!latest)return
    const t=input===pool.a?pool.b:pool.a
    const out=await s.trade(pool,input,latest.n,latest.min)
    msg='Received '+amount(out,t)+' '+t.s
  }else if(cmd==='launch'){
    special=await s.launch(val('name'),val('symbol'),val('supply'))
    dest='Token launched'
  }else if(cmd==='create'){
    const t=pick('token')
    choose(await s.create(t,pick('other'),val('rate'),+val('fee'),[Math.round(+val('low')*10000),Math.round(+val('high')*10000),Math.round(+val('threshold')*100)]),t)
    dest='Pools';msg='Pool initialized. Add your first position.'
  }else if(cmd==='add'){
    const {price}=await s.state(pool)
    const width=val('range')==='tight'?.1:.5
    const span=val('range')==='all'?[-887220,887220]:val('range')==='custom'?s.range(pool,val('lo'),val('hi')):s.range(pool,price*(1-width),price*(1+width))
    const max=(id,t)=>val(id)==='0'?0n:units(val(id),t.d)
    const x=await s.add(pool,...span,max('a',pool.a),max('b',pool.b))
    msg='Added '+amount(x.x,pool.a)+' '+pool.a.s+' and '+amount(x.y,pool.b)+' '+pool.b.s
  }else if(['collect','half','remove'].includes(cmd)){
    const pos=positions[idx]
    const [a,b]=await s.remove(pos,cmd==='collect'?0n:cmd==='half'?pos.q/2n:pos.q)
    msg='Received '+amount(a,pool.a)+' '+pool.a.s+' and '+amount(b,pool.b)+' '+pool.b.s
  }else if(cmd==='sponsor'){
    const t=pick('token')
    selectedVault=await s.sponsor(t,+val('lock'),+val('duration'),units(val('budget'),t.d))
    dest='Stake';msg='Vault funded'
  }else if(cmd==='stake'){
    await s.stake(selectedVault,units(val('deposit'),selectedVault.t.d))
    msg='Staked in vault'
  }else if(cmd==='redeem'){
    await s.redeem(selectedVault);msg='Shares redeemed'
  }else if(cmd==='advance'){
    await s.advance(idx);clockDays+=idx
  }else if(cmd==='outbound'){
    asset=special;inbound=false;dest='Bridge'
  }else if(cmd==='reverse')inbound=!inbound
  else if(cmd==='move'){
    const n=units(val('bridgeQty'),asset.d)
    await s.move(asset,route,n,inbound)
    msg='Moved '+amount(n,asset)+' '+asset.s+' to '+(inbound?'Mars Credit':domains[route])
  }else if(cmd==='wrap'||cmd==='unwrap'){
    await s.wrapMars(units(val('wrapQty')),cmd==='unwrap')
    msg=cmd==='wrap'?'MARS wrapped':'WMARS unwrapped'
  }
  if(msg)flash(msg)
  if(msg||cmd==='launch'||cmd==='advance')await refresh()
  if(dest!==page)window.scrollTo(0,0)
  await render(dest)
}
async function lock(fn){
  if(waiting||!env)return
  waiting=true
  document.body.classList.add('busy')
  try{await fn()}catch(e){flash(friendly(e))}
  finally{waiting=false;document.body.classList.remove('busy')}
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button[data-act]')
  if(el&&!el.disabled)lock(()=>act(el.dataset.act))
})
document.addEventListener('change',e=>{
  const id=e.target.id
  if(id==='fee')$('hookFields').hidden=val('fee')!=='0'
  else if(id==='range')$('custom').hidden=val(id)!=='custom'
  else if(['pool','asset','route','vault'].includes(id))lock(async()=>{
    if(id==='pool')choose(pools[+val(id)])
    if(id==='asset')asset=pick(id)
    if(id==='route'){route=+val(id);asset=null}
    if(id==='vault')selectedVault=vaults[+val(id)]
    await render()
  })
})
document.addEventListener('input',e=>{if(e.target.id==='pay')preview()})
;(async()=>{
  env=await s.start()
  pool=pools[0];input=env.wrap;asset=tokens[2]
  await refresh()
  await render()
  console.info('Mars Credit V4 sandbox ready')
})().catch(e=>{
  console.error('Local EVM failed',e)
  app.innerHTML=card('<h2>Unable to start the local EVM</h2><p id="error"></p>')
  $('error').textContent=e.message
})
})()
