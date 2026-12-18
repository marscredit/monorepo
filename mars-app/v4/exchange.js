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
  const r=Math.max(w*1.08,h*.84),x=w*.83,y=h*.205+r
  const grad=g.createRadialGradient(x,y,0,x,y,r*1.21)
  for(const [n,color] of [[0,'#070608'],[.70,'#0c080c'],[.77,'#240c0e'],[.805,'#571714'],[.822,'#b13b28'],[.826,'#f58655'],[.827,'#ffb585'],[.829,'#f75330a0'],[.85,'#f0411f40'],[.9,'#f0411f0b'],[1,'#f0411f00']])grad.addColorStop(n,color)
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.clip()
  for(let i=0;i<9000;i++){
    const a=rand()*w,b=h*.2+rand()*h*.80
    g.fillStyle=rand()>.46?'#4d110a0c':'#05040a0e'
    g.beginPath();g.ellipse(a,b,rand()**4*50+.4,rand()**2*4+.3,(a-x)/r,0,Math.PI*2);g.fill()
  }
}
try{draw();window.addEventListener('resize',draw)}catch{}

const m=MarketMath(networkBuild.contracts,networkBuild.factors)
const {display,decimal,ensure,zero,call,hex}=m
const api=MarsConnection(window,m,()=>{closeModal();refresh(true)})
const st=api.state
const native={a:zero,d:18,s:'MARS'}
const tokens=[native],balances=new Map()
let route='create',router=null,publicPools=[],selectedPool=null,pair=[native,null],which=1,fee=3000,width=25
let values={price:'',low:'',high:'',max0:'',max1:''},interval,toastTimer,refreshID=0,dialogID=0,exported=null
const modal=$('modal')
const esc=s=>String(s).replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';')
const short=a=>a.slice(0,6)+'…'+a.slice(-4)
const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+({
 arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',drop:'M6 9l6 6 6-6',plus:'M12 5v14M5 12h14',close:'M5 5l14 14M5 19 19 5',wallet:'M4 6h14a3 3 0 0 1 3 3v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12M21 11h-5a2 2 0 0 0 0 4h5M16 13h.2',swap:'M4 8h16l-4-4M20 16H4l4 4',save:'M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6',refresh:'M20 11a8 8 0 1 0-1 5M20 4v7h-7'
})[name]+'"/></svg>'
const btn=(a,l,c='',attr='')=>'<button data-do="'+a+'" class="'+c+'" '+attr+'>'+l+'</button>'
const line=(a,b)=>'<div class="subrow"><span>'+a+'</span><strong>'+b+'</strong></div>'
const field=(label,id,v='',ph='0.00',mode='decimal')=>'<label>'+label+'<input id="'+id+'" inputmode="'+mode+'" value="'+esc(v)+'" placeholder="'+ph+'" autocomplete="off" spellcheck="false"></label>'
const tag=(s,hot=false)=>'<span class="tag '+(hot?'warm':'')+'">'+s+'</span>'
const title=(s,k)=>'<div class="cardtitle">'+(k?'<span class="bubble">'+k+'</span>':'')+s+'</div>'
const unit=t=>t?'<span class="unit"><span class="mark '+(t.a===zero?'mars':'')+'">'+(t.a===zero?'':esc(t.s[0]))+'</span>'+esc(t.s)+'</span>':'<span class="muted">Select token</span>'
const asset=t=>t?esc(t.s):'Token'
const fmt=(n,t)=>n==null?'—':esc(display(n,t.d))
const amount=t=>t?fmt(balances.get(t.a),t):'—'
const link=a=>'<a rel="noreferrer" target="_blank" href="'+api.explorer+'/address/'+a+'">'+short(a)+' ↗</a>'
const num=n=>Number(n).toLocaleString('en-US',{maximumSignificantDigits:7,useGrouping:false})
const pct=n=>n/10000+'%'
function notify(msg){
  $('toast').textContent=msg;$('toast').hidden=false
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4600)
}
function show(title,content){
  dialogID++
  modal.innerHTML='<div class="stack"><div class="row"><h2 id="dialogTitle">'+title+'</h2>'+btn('close',icon('close'),'x','aria-label="Close"')+'</div>'+content+'<div id="message" class="note warn" role="alert" hidden></div></div>'
  if(!modal.open)modal.showModal()
}
function closeModal(){dialogID++;if(modal.open)modal.close()}
function error(e){
  const s=e.code===4001?'Wallet request declined.':e.code===-32002?'Open your wallet to finish the pending request.':String(e.message||'Try again.').slice(0,175)
  const el=modal.open?$('message'):$('error')
  if(!el)return notify(s)
  el.hidden=false;el.textContent=s
}
function hero(heading,eyebrow,buttons=''){
  return '<div class="hero"><div><div class="crumb">Mars Credit <span>/</span> '+eyebrow+'</div><h1>'+heading+'</h1></div><div class="left">'+buttons+'</div></div>'
}
function wallet(){
  if(st.account){
    show(st.watch?'Watching address':'Connected wallet','<div class="code">'+link(st.account)+'</div><div class="big">'+amount(native)+' MARS</div>'+
      (st.provider&&!api.same(st.chain)?btn('switch','Switch to Mars Credit','primary'):'')+
      '<div class="stack tight">'+tokens.slice(1).map(t=>line(link(t.a)+' · '+asset(t),amount(t))).join('')+'</div>'+
      btn('select:1','Import ERC-20')+btn('disconnect','Disconnect from app','bare')+
      '<p class="note">Disconnecting clears this session. Revoke wallet permissions in the extension.</p>')
    return
  }
  const list=api.discover()
  show('Connect wallet','<p class="note">Read your Mars Credit address and balances. No signatures or transfers.</p>'+
    (list.length?list.map((p,i)=>btn('link:'+i,icon('wallet')+' '+esc(p.name)+icon('arrow'),'entry')).join(''):
     '<div class="banner">No browser wallet detected. Open this page in a wallet’s browser or enable a wallet extension for this site.</div>'+btn('wallet','Detect wallets again','sm'))+
    '<hr>'+field('Or view a public Mars address','watchAddress','','0x…','text')+btn('watch','View address'))
}
function status(){
  $('connect').innerHTML=icon('wallet')+(st.account?(st.watch?'View ':'')+short(st.account):'Connect wallet')
  $('network').innerHTML='<i class="dot '+(st.block?'ok':'')+'"></i>Mars<span class="wide">'+(st.provider&&!api.same(st.chain)?' · switch':' Credit')+'</span>'
  $('chain').textContent=st.block?'Block '+Number(st.block).toLocaleString('en-US')+' ↗':'RPC unavailable · retry'
  for(const el of document.querySelectorAll('[data-balance]'))el.textContent=amount(tokens.find(t=>t.a===el.dataset.balance))
  if($('switchNotice'))$('switchNotice').hidden=!(st.provider&&!api.same(st.chain))
  if($('walletAction'))$('walletAction').textContent=st.account?short(st.account):'Connect wallet'
}
async function refresh(update=false){
  const id=++refreshID
  balances.clear();status()
  try{
    await api.refresh()
    if(id!==refreshID)return
    if(st.account)await Promise.all(tokens.map(async t=>{
      try{const b=await api.balance(t);if(id===refreshID)balances.set(t.a,b)}catch{}
    }))
  }catch(e){if(update)notify('Mars RPC unavailable. Use the network menu to retry.')}
  if(id===refreshID)status()
}
function network(){
 show('Mars Credit','<div class="stack tight">'+line('Chain ID','110110')+line('Latest block',st.block?Number(st.block).toLocaleString():'Unavailable')+
 line('Wallet network',st.provider?(api.same(st.chain)?'Mars Credit':'Chain '+Number(st.chain)):'Disconnected')+
 line('Data source',st.provider&&api.same(st.chain)?'Connected wallet':'rpc.marscredit.xyz')+'</div>'+
 (st.provider&&!api.same(st.chain)?btn('switch','Switch to Mars Credit','primary'):'')+btn('refresh',icon('refresh')+' Refresh data'))
}
function chooser(i){
  which=i
  const list=tokens.map((t,k)=>btn('token:'+k,unit(t)+'<small>'+(t===native?'Native MARS':short(t.a))+' · '+amount(t)+'</small>','entry',t===pair[1-i]?'disabled':'')).join('')
  show('Select an asset',field('ERC-20 contract on Mars Credit','tokenAddress','','0x…','text')+btn('import','Check contract','primary')+
  '<p class="note">Verify the address with the issuer before using a token. Tickers can be copied.</p>'+list)
}
async function importToken(){
 const id=dialogID,t=await api.token($('tokenAddress').value.trim())
 if(id!==dialogID||!modal.open)return
 const known=tokens.find(a=>a.a===t.a)
 if(!known)tokens.push(t)
 const index=tokens.findIndex(v=>v.a===t.a)
 await refresh()
 if(id!==dialogID||!modal.open)return
 show('Contract found',unit(t)+'<code>'+t.a+'</code><div class="stack tight">'+line('Decimals',t.d)+line('Total supply',fmt(t.supply,t))+line('Wallet balance',amount(t))+'</div>'+btn('token:'+index,'Use '+asset(t),'primary',pair[1-which]?.a===t.a?'disabled':'')+link(t.a))
}
function choice(i){
 const t=pair[i]
 return btn('select:'+i,t?unit(t)+icon('drop'):'<span class="mark plus">+</span><b>Select token</b>'+icon('drop'),'asset','aria-label="Choose asset '+(i+1)+'"')
}
function deposit(i){
 const t=pair[i]
 return '<div class="pane"><div class="row"><label for="max'+i+'">Maximum '+(i+1)+'</label><small>Balance <span data-balance="'+(t?.a||'')+'">'+amount(t)+'</span> '+btn('max:'+i,'Max','link')+'</small></div><div class="row"><input id="max'+i+'" data-edit inputmode="decimal" placeholder="0.00" value="'+esc(values['max'+i])+'">'+unit(t)+'</div></div>'
}
function scale(n,direction){
 if(!n||!Number.isFinite(+n)||!(+n>0))return ''
 try{const v=decimal(n,36)*BigInt(100+direction)/100n;return display(v,36,36)}catch{return ''}
}
function chart(){
 const a=pair[0],b=pair[1],v=+values.price
 const absolute=v>0&&Number.isFinite(v)
 const custom=width==='custom'
 let lower=custom?+values.low/v:width==='full'?0:1-width/100
 let upper=custom?+values.high/v:width==='full'?Infinity:1+width/100
 if(!(lower>=0&&upper>lower&&Number.isFinite(lower))||custom&&!absolute)return '<div class="pane note">Set a starting price, minimum and maximum to graph your range.</div>'
 const span=width==='full'?1.7:Math.min(700,Math.max(.07,Math.abs(Math.log(lower||1)),Math.abs(Math.log(upper)))*1.3)
 const left=lower===0?0:Math.max(0,Math.min(640,320+320*Math.log(lower)/span))
 const right=upper===Infinity?640:Math.max(0,Math.min(640,320+320*Math.log(upper)/span))
 const points=[]
 for(let i=0;i<=160;i++){
   const p=Math.exp(span*(i/80-1)),q=Math.sqrt(p),l=Math.sqrt(lower),u=Math.sqrt(upper)
   const x=p>=upper?0:p*(1/Math.max(q,l)-1/u),y=p<=lower?0:Math.min(q,u)-l
   points.push([i*4,26+125*y/(x+y||1)])
 }
 const path=points.map(([x,y])=>x+' '+y.toFixed(2)).join(' L')
 const label=p=>absolute?num(p*v):num(p)+'×'
 return '<svg viewBox="0 0 640 188" role="img" aria-label="Calculated position composition by relative price. Shaded area is your active range.">'+
 '<defs><linearGradient id="rose" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff543b" stop-opacity=".66"/><stop offset="1" stop-color="#ff543b" stop-opacity=".08"/></linearGradient><linearGradient id="ash" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#e6c6b9" stop-opacity=".4"/><stop offset="1" stop-color="#e6c6b9" stop-opacity=".03"/></linearGradient></defs>'+
 '<rect x="'+left+'" width="'+(right-left)+'" y="20" height="136" fill="#ff6145" opacity=".085" rx="4"/>'+
 [25,57,89,121,153].map(y=>'<path d="M0 '+y+'H640" stroke="#ffffff19"/>').join('')+
 '<path d="M0 155 L'+path+' L640 155Z" fill="url(#rose)"/><path d="M0 22 L'+path+' L640 22Z" fill="url(#ash)"/>'+
 '<path d="M'+path+'" fill="none" stroke="#ff806a" stroke-width="2.4"/>'+
 [left,right].map(x=>'<path stroke="#fa735e" stroke-width="1.5" d="M'+x+' 20V156"/>').join('')+
 '<path d="M320 20V158" stroke="#f4eae4" stroke-dasharray="4 4"/><circle cx="320" cy="'+points[80][1]+'" r="5" fill="white" stroke="#fc5144" stroke-width="3"/>'+
 '<g fill="#d0c8c8" font-size="13"><text x="2" y="180">'+label(Math.exp(-span))+'</text><text x="320" text-anchor="middle" y="180">'+label(1)+'</text><text x="638" text-anchor="end" y="180">'+label(Math.exp(span))+'</text></g></svg>'+
 '<div class="row"><span class="chart-tag"><i class="swatch" style="background:#ff6952"></i>'+asset(a)+' share <i class="swatch" style="background:#d9bfb7"></i>'+asset(b)+' share</span><small>Value mix at each price</small></div>'
}
function bounds(){
 return width==='full'?[null,null]:width==='custom'?[values.low,values.high]:[scale(values.price,-width),scale(values.price,width)]
}
function amounts(){
 const [a,b]=pair
 ensure(a&&b,'Select both assets before reviewing the pool.')
 const [x,y]=[decimal(values.max0||'0',a.d),decimal(values.max1||'0',b.d)]
 return m.position(a,b,values.price,...bounds(),x,y)
}
function updateQuote(){
 if(!$('chart'))return
 $('chart').innerHTML=chart()
 const [lo,hi]=bounds()
 if(width!=='custom'){
   $('low').value=width==='full'?'0':lo
   $('high').value=width==='full'?'∞':hi
 }
 $('error').hidden=true
 const [a,b]=pair
 let details=line('Protocol fee','0.02%')+line('LP fee',pct(fee))
 try{
   const q=amounts()
   details+=line('Expected '+asset(a),fmt(q.used[0],a))+line('Expected '+asset(b),fmt(q.used[1],b))+line('Ticks',q.lo+' to '+q.hi)
 }catch{details+=line('Tick spacing','60')}
 $('summary').innerHTML=details
}
function createView(){
 const [a,b]=pair
 return hero('Create a pool','Pools',btn('pools',icon('back')+' My pools','sm')+btn('save',icon('save')+' Save draft','sm'))+
 '<div class="stack"><div class="card setup"><div>'+title('Select a pair',1)+'<div class="pair">'+choice(0)+'<span>+</span>'+choice(1)+'</div></div><div>'+
 title('Liquidity provider fee',2)+'<div class="fees">'+[500,3000,10000].map((n,i)=>btn('fee:'+n,pct(n)+'<small>'+['Low','Standard','High'][i]+'</small>',fee===n?'on':'')).join('')+'</div></div></div>'+
 '<div class="split"><section class="card stack"><div class="row"><h2>Price range</h2><div class="tabs">'+[10,25,50,'full','custom'].map(n=>btn('range:'+n,n==='full'?'Full range':n==='custom'?'Custom':'±'+n+'%',width===n?'on':'')).join('')+'</div></div>'+
 '<div class="pane"><div class="row"><label for="price">Starting price</label>'+btn('parity','Set 1 ∶ 1','link')+'</div><div class="row"><input id="price" data-edit inputmode="decimal" value="'+esc(values.price)+'" placeholder="0.00"><span class="muted">'+asset(b)+' per '+asset(a)+'</span></div></div>'+
 '<div id="chart"></div><div class="grid">'+['low','high'].map((k,i)=>'<label>'+(i?'Max':'Min')+' price<input id="'+k+'" data-edit value="'+esc(values[k])+'" placeholder="—" inputmode="decimal" '+(width==='custom'?'':'readonly')+'></label>').join('')+'</div>'+
 '<p class="note">The shaded band is the range where your position earns fees. Bounds round outward to the nearest 60 ticks.</p></section>'+
 '<section class="card stack"><div class="row"><h2>Initial liquidity</h2>'+btn('wallet',st.account?short(st.account):'Connect wallet','link','id="walletAction"')+'</div>'+
 '<div id="switchNotice" hidden>'+btn('switch','Switch to Mars Credit','sm')+'</div>'+deposit(0)+deposit(1)+'<div class="stack tight subgrid" id="summary"></div>'+
 '<div id="error" role="alert" class="note warn" hidden></div>'+btn('review','Review pool '+icon('arrow'),'primary')+
 '<p class="note">'+(router?'Review unsigned calls. This build cannot send transactions.':'No verified V4 router is configured. You can save and review this pool, but publishing is unavailable.')+' '+btn('about','Contracts','link')+'</p></section></div></div>'
}

const key='mars.pool.110110.v1'
function drafts(){try{const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function save(){
 const rows=drafts()
 const data={pair:pair.map(t=>t?{a:t.a,s:t.s}:null),fee,width,values:{...values}}
 localStorage.setItem(key,JSON.stringify([data,...rows.filter(x=>JSON.stringify(x)!==JSON.stringify(data))].slice(0,20)))
 notify('Draft saved on this device.')
}
async function load(i){
 const d=drafts()[i]
 ensure(d&&[500,3000,10000].includes(d.fee)&&[10,25,50,'full','custom'].includes(d.width),'Draft no longer available.')
 const next=await Promise.all(d.pair.map(async t=>!t?null:t.a===zero?native:api.token(t.a)))
 for(const t of next)if(t&&!tokens.some(v=>v.a===t.a))tokens.push(t)
 pair=next;width=d.width;fee=d.fee;values=Object.fromEntries(['price','low','high','max0','max1'].map(k=>[k,String(d.values[k]||'').slice(0,80)]))
 await refresh();render('create')
}
function newPool(){
 pair=[native,null];fee=3000;width=25;values={price:'',low:'',high:'',max0:'',max1:''};render('create')
}
const poolLabel=p=>asset(p.a)+' / '+asset(p.b)
const names=d=>d.pair.map(t=>t?esc(t.s):'Select token').join(' / ')
function poolsView(){
 const list=drafts()
 return hero('Liquidity pools','V4',btn('about','Contracts','sm')+btn('new',icon('plus')+' Create pool','primary','style="width:auto"'))+
 '<div class="split"><section class="card stack"><div class="row"><h2>On-chain pools</h2>'+tag('Mars Credit')+'</div>'+
 (router?publicPools.length?publicPools.map((p,i)=>btn('details:'+i,'<b>'+poolLabel(p)+'</b><span>#'+p.id+' · '+pct(p.fee)+'</span>'+icon('arrow'),'entry')).join(''):
 '<p class="muted">No pools returned by this router.</p>':'<p class="note">Add a deployed Mars V4 router to read pools directly from the network. Its code and linked contracts will be checked against this build.</p>'+btn('about','Check deployed router'))+
 (router?btn('reload','Refresh pools','sm'):'')+'</section><section class="card stack"><div class="row"><h2>Your drafts</h2>'+tag(String(list.length))+'</div>'+
 (list.length?list.map((d,i)=>btn('load:'+i,'<b>'+names(d)+'</b><small>'+pct(Number(d.fee))+'</small>'+icon('arrow'),'entry')).join(''):'<p class="note">Drafts you save here are stored on this device.</p>'+btn('create','Open pool editor'))+'</section></div>'
}
const decode=s=>(s.slice(2).match(/.{64}/g)||[]).map(n=>BigInt('0x'+n))
async function fetchPools(a){
 const verified=await api.router(a)
 const view=async (k,id)=>decode(await api.query(verified.a,call('MarsRouter',k,[id]),verified.block))
 async function token(address){
   const known=tokens.find(t=>t.a===address)
   if(known)return known
   const t=await api.token(address)
   if(!tokens.some(x=>x.a===address))tokens.push(t)
   return t
 }
 const results=[]
 for(let id=verified.count;id>Math.max(0,verified.count-20);id--){
   const [[x,y,fee,spacing,h],[p,tick,depth]]=await Promise.all([view('pools',id),view('state',id)])
   const [a,b]=await Promise.all([token(m.padAddress(x)),token(m.padAddress(y))])
   results.push({id,a,b,fee:Number(fee),spacing:Number(spacing),hook:m.padAddress(h),p,tick:Number(BigInt.asIntN(24,tick)),depth})
 }
 router=verified;publicPools=results;selectedPool=results[0]||null
 await refresh()
}
function detailView(){
 const p=selectedPool
 if(!router||!p)return poolsView()
 const dynamic=p.fee===8388608,price=(Number(p.p)/2**96)**2*10**(p.a.d-p.b.d)
 const metrics=[['Spot price',num(price)],['Active tick',p.tick],['LP fee',dynamic?'Dynamic':pct(p.fee)],['Tick spacing',p.spacing]]
 return hero(poolLabel(p),'Pool #'+p.id,btn('pools',icon('back')+' Pools','sm')+btn('reload','Refresh','sm'))+
 '<div class="stack"><div class="card rail">'+metrics.map(([k,v])=>'<div><small>'+k+'</small><div class="value">'+v+'</div></div>').join('')+'</div>'+
 '<div class="split"><div class="card stack"><h2>Pool details</h2>'+
 '<div class="stack tight">'+line('Price',num(price)+' '+asset(p.b)+' per '+asset(p.a))+line('Active liquidity units',p.depth)+line('Block',Number(router.block).toLocaleString())+
 line('Protocol fee','0.02%')+line('Pool manager',link(router.manager))+line('Router',link(router.a))+line('Hook',dynamic?link(p.hook):'None')+'</div></div>'+
 '<div class="card stack"><h2>Wallet balances</h2>'+[p.a,p.b].map(t=>line(t.a===zero?'Native MARS':asset(t)+' '+link(t.a),amount(t))).join('')+
 btn('wallet',st.account?'Manage connection':'Connect wallet')+btn('swap','Quote swap','primary')+'</div></div></div>'
}
function about(){
 show('V4 contracts','<p class="note">Mars Credit · Chain 110110</p>'+
 (router?line('Router',link(router.a))+line('Manager',link(router.manager)): '<div class="banner">No router address is published in this build. App hosting and on-chain contract deployment are separate.</div>')+
 field('Mars V4 router address','router',router?.a||'','0x…','text')+btn('verify','Verify code and read pools','primary')+
 '<p class="note">This checks the router, manager, hook factory and fee controller. A match identifies this code version. It does not establish an audit or ensure that a token is safe.</p>'+
 '<details><summary>Source licenses</summary><pre id="credits"></pre></details>')
 $('credits').textContent=networkBuild.notices
}
function preview(name,summary,body,foot){
 exported=JSON.stringify(body,(k,v)=>typeof v==='bigint'?v.toString():v,2)
 show(name,summary+'<div class="banner">'+foot+'</div><details><summary>Review unsigned data</summary><pre id="plan"></pre></details>'+btn('export','Download review file','primary'))
 $('plan').textContent=exported
}
async function review(){
 const q=amounts(),[a,b]=pair
 const deadline=Math.floor(Date.now()/1000)+1200
 const init=m.init(q,fee,deadline)
 const required=[q.t0,q.t1].filter(t=>t.a!==zero).map(t=>({asset:t.a,max:t===q.t0?q.m0:q.m1})).filter(v=>v.max>0n)
 const plan={chainId:110110,operation:'createAndAdd',verifiedRouter:null,from:st.account,asset0:q.t0.a,asset1:q.t1.a,feePips:fee,lowerTick:q.lo,upperTick:q.hi,liquidity:q.liquidity,deadline,nativeMaximumWei:q.t0.a===zero?q.m0:0n,tokenLimits:required,calldata:init}
 if(router){
   const verified=await api.router(router.a)
   ensure(verified.manager===router.manager,'Router changed. Verify the deployment.')
   plan.verifiedRouter=router.a
 }
 preview('Pool review','<div class="row"><h2>'+asset(a)+' / '+asset(b)+'</h2>'+tag(pct(fee))+'</div>'+line('Starting price',esc(values.price)+' '+asset(b))+
 line('Tick range',q.lo+' to '+q.hi)+line('Deposit '+asset(a),fmt(q.used[0],a))+line('Deposit '+asset(b),fmt(q.used[1],b))+line('Minimum liquidity',q.liquidity)+line('Call expires',new Date(deadline*1000).toLocaleTimeString()),
 plan,(router?'Unsigned contract data for review.':'A verified router is required to publish this pool.')+' No approvals, signatures or deposits have occurred.')
}
function launchView(){
 return hero('Launch a token','ERC-20')+'<div class="split"><div class="card stack"><h2>Token details</h2>'+
 field('Token name','name','','Token name','text')+'<div class="grid">'+field('Symbol','symbol','','Ticker','text')+field('Fixed supply','supply','','Total tokens')+'</div><p id="error" class="note warn" hidden></p>'+
 btn('prepareToken','Review token contract '+icon('arrow'),'primary')+'</div><div class="card stack"><h2>Allocation</h2>'+line('Decimals','18')+line('Initial supply','100% to deployer')+line('Additional minting','Disabled')+
 '<p class="note">Review the compiled ERC-20 deployment data. This version does not broadcast a deployment. After deployment, import its address in Pools.</p>'+btn('create','Open pool editor')+'</div></div>'
}
function tokenPlan(){
 const name=$('name').value.trim(),symbol=$('symbol').value.trim().toUpperCase(),supply=decimal($('supply').value)
 ensure(name&&new TextEncoder().encode(name).length<=64&&!/[\p{C}]/u.test(name),'Use a readable name of at most 64 bytes.')
 ensure(/^[A-Z][A-Z0-9]{0,9}$/.test(symbol)&&symbol!=='MARS'&&supply>0n,'Choose a unique ticker and positive supply.')
 preview('Token contract',line('Name',esc(name))+line('Symbol',symbol)+line('Supply',fmt(supply,native)),{chainId:110110,contract:'FixedSupplyToken',data:call('FixedSupplyToken','constructor',[{text:name},{text:symbol},supply]),value:'0x0'},'Unsigned creation data. No tokens have been minted.')
}
function stakeView(){
 return hero('Staking vault','ERC-4626')+'<div class="split"><div class="card stack"><h2>Reward program</h2>'+
 field('Staking and reward token','stakingAsset',pair[1]?.a||'','Mars ERC-20 address','text')+field('Total reward budget','budget')+
 '<div class="grid">'+field('Lock in days','lock','7')+field('Rewards period in days','period','30')+'</div><p class="note warn" id="error" hidden></p>'+btn('vault','Review vault contract','primary')+'</div>'+
 '<div class="card stack"><h2>Vault terms</h2>'+line('Share transfers','Disabled')+line('Reward schedule','Linear')+line('Funding','Upfront')+
 '<p class="note">The sponsor funds the stream with the staking token. Rewards pause when no shares are outstanding. A new deposit restarts that wallet’s lock.</p><p class="note">Deployment and funding require separate transactions. No vault or APY is advertised here.</p></div></div>'
}
async function vaultPlan(){
 const a=$('stakingAsset').value.trim(),days=+$('lock').value,period=+$('period').value,n=$('budget').value
 ensure(Number.isInteger(days)&&days>=0&&days<=365&&Number.isInteger(period)&&period>0&&period<=365,'Enter whole days up to 365.')
 const t=await api.token(a),budget=decimal(n,t.d)
 ensure(budget>0n,'Use a positive budget.')
 preview('Vault contract',line('Underlying',asset(t)+' '+link(t.a))+line('Budget',fmt(budget,t))+line('Lock',days+' days')+line('Emission period',period+' days'),
 {chainId:110110,contract:'RewardVault',data:call('RewardVault','constructor',[t.a,days,period]),value:'0x0',postDeploymentFunding:budget,asset:t.a},
 'Unsigned vault creation data. No funds have moved.')
}
function swapView(){
 return hero('Swap','V4')+'<div class="split"><div class="card stack"><h2>Get a quote</h2>'+
 (!selectedPool?'<div class="banner">No verified pool is selected. Load an on-chain pool to quote the trade.</div>'+btn('about','Check deployed router')+btn('create','Create pool','primary'):
 '<div class="row">'+unit(selectedPool.a)+icon('swap')+unit(selectedPool.b)+'</div>'+field('Sell '+asset(selectedPool.a),'sell')+btn('quote','Read on-chain quote','primary')+'<output id="output"></output><p class="note warn" id="error" hidden></p>')+
 '</div><div class="card stack"><h2>Order details</h2>'+line('Connected address',st.account?link(st.account):'—')+line('Available MARS',amount(native))+line('Execution','Read-only quote')+btn('pools','Select pool')+'</div></div>'
}
async function quote(){
 const p=selectedPool
 ensure(st.account,'Connect a wallet or watch a public address.')
 const input=decimal($('sell').value,p.a.d)
 ensure(input>0n&&input<(1n<<127n),'Amount is outside the supported range.')
 await api.checked()
 const req={from:st.account,to:router.a,value:'0x'+hex(p.a===native?input:0),data:call('MarsRouter','trade',[p.id,true,input,1])}
 try{const n=BigInt(await api.read('eth_call',[req,'latest']));$('output').textContent='Receive '+display(n,p.b.d)+' '+p.b.s}
 catch{throw Error('Quote unavailable. Check liquidity, balance and existing allowance. No approval has been requested.')}
}
function bridgeView(){
 return hero('Bridge','Cross-chain')+'<div class="card stack"><div class="row"><h2>Routes to Mars Credit</h2>'+tag('No verified routes',true)+'</div>'+
 '<p class="note">Deposits and withdrawals are unavailable. No bridge address has been verified. Do not send funds to an address claiming to be a Mars bridge.</p>'+
 ['Ethereum','Base','HyperEVM','Robinhood Chain'].map(s=>'<hr>'+line(s,'Unavailable')).join('')+'</div>'
}
function render(to=route){
 route=to
 const views={create:createView,pools:poolsView,details:detailView,swap:swapView,launch:launchView,stake:stakeView,bridge:bridgeView}
 $('nav').innerHTML=['Pools','Swap','Launch','Stake','Bridge'].map(s=>btn(s.toLowerCase(),s,(route==='create'||route==='details'?'pools':route)===s.toLowerCase()?'selected':'')).join('')
 app.innerHTML=views[route]()
 updateQuote();status()
}
async function action(data){
 const [k,arg]=data.split(':'),i=+arg
 if(k==='close')return closeModal()
 if(k==='wallet')return wallet()
 if(k==='network')return network()
 if(k==='about')return about()
 if(k==='refresh'){await refresh(true);return network()}
 if(k==='switch'){await api.switchNetwork();closeModal();return refresh(true)}
 if(k==='link'||k==='watch'){
   if(k==='link')await api.connect(i);else api.watch($('watchAddress').value.trim())
   closeModal();await refresh(true);wallet();return
 }
 if(k==='disconnect'){api.clear();closeModal();return refresh()}
 if(k==='select')return chooser(i)
 if(k==='import')return importToken()
 if(k==='token'){
   ensure(tokens[i]&&tokens[i].a!==pair[1-which]?.a,'Choose a different token.')
   if(pair[which]!==tokens[i]){values.max0=values.max1=values.price=values.low=values.high=''}
   pair[which]=tokens[i];closeModal();return render('create')
 }
 if(k==='fee'){fee=i;return render()}
 if(k==='range'){
   const [lo,hi]=bounds()
   if(arg==='custom'&&width!=='custom'){values.low=lo||'';values.high=hi||''}
   width=Number.isFinite(i)?i:arg;return render()
 }
 if(k==='max'){
   const t=pair[i]
   if(!t)return chooser(i)
   const b=balances.get(t.a)
   if(b==null)return wallet()
   if(t===native)notify('Allow for gas before submitting a native deposit.')
   values['max'+i]=display(b,t.d,t.d);return render()
 }
 if(k==='parity'){values.price='1';return render()}
 if(k==='review')return review()
 if(k==='save')return save()
 if(k==='new')return newPool()
 if(k==='load')return load(i)
 if(k==='prepareToken')return tokenPlan()
 if(k==='vault')return vaultPlan()
 if(k==='quote')return quote()
 if(k==='details'){selectedPool=publicPools[i];return render('details')}
 if(k==='verify'||k==='reload'){
   const id=selectedPool?.id
   await fetchPools(k==='verify'?$('router').value.trim():router.a)
   closeModal();if(k==='reload'&&route==='details'){selectedPool=publicPools.find(p=>p.id===id);return render('details')}
   return render('pools')
 }
 if(k==='export'){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([exported],{type:'application/json'}));a.download='Mars-Credit-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return
 }
 if(['create','pools','swap','launch','stake','bridge'].includes(k)){render(k);window.scrollTo(0,0)}
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-do]')
 if(!el||el.disabled)return
 el.disabled=true
 try{await action(el.dataset.do)}catch(err){error(err)}finally{el.disabled=false}
})
document.addEventListener('input',e=>{
 const t=e.target
 if(!Object.hasOwn(values,t.id))return
 values[t.id]=t.value
 updateQuote()
})
render()
refresh()
setInterval(()=>{if(!document.hidden)refresh()},30000)
})()
