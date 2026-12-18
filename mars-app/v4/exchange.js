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
      lastActivity()+btn('select:1','Import ERC-20')+btn('disconnect','Disconnect from app','bare')+
      '<p class="note">Disconnecting clears this session. Revoke wallet permissions in the extension.</p>')
    return
  }
  const list=api.discover()
  show('Connect wallet','<p class="note">Connect to Mars Credit. You’ll confirm each transaction separately in your wallet.</p>'+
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
 '<p class="note">'+(router?'Approve each token and confirm the deposit in your wallet.':'Connect a verified router or set up V4 to publish this pool.')+' '+btn('about','Contracts','link')+'</p></section></div></div>'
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
 router=verified;remember('router',router.a);publicPools=results;selectedPool=results[0]||null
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
 btn('wallet',st.account?'Manage connection':'Connect wallet')+btn('swap','Swap','primary')+'</div></div>'+managePositions()+'</div>'
}
function about(){
 show('V4 contracts','<p class="note">Mars Credit · Chain 110110</p>'+
 (router?line('Router',link(router.a))+line('Manager',link(router.manager))+line('Share this exchange',full('https://app.marscredit.xyz/?router='+router.a)): '<div class="banner">No router address is published in this build. App hosting and on-chain contract deployment are separate.</div>')+
 field('Mars V4 router address','router',router?.a||'','0x…','text')+btn('verify','Verify code and read pools','primary')+
 '<p class="note">This checks the router, manager, hook factory and fee controller. A match identifies this code version. It does not establish an audit or ensure that a token is safe.</p>'+
 btn('setup','Operator · Set up V4')+'<details><summary>Source licenses</summary><pre id="credits"></pre></details>')
 $('credits').textContent=networkBuild.notices
}
const tx=Transactions(api,m)
let pending,reviewed
const deadlineAt=()=>Math.floor(Date.now()/1000)+1200
const minimum=x=>x<=1n?x:x*995n/1000n
const exact=(n,t)=>esc(display(n,t.d,t.d))+' '+asset(t)
const full=a=>'<span class="long">'+esc(a)+'</span>'
const hashLink=h=>'<a class="long" target="_blank" rel="noreferrer" href="'+api.explorer+'/tx/'+h+'">'+esc(h)+' ↗</a>'
const remember=(k,v)=>{try{localStorage.setItem('mars.110110.'+k,v)}catch{}}
const recall=k=>{try{return localStorage.getItem('mars.110110.'+k)||''}catch{return ''}}
const addressCheck=async(k,a)=>{
 a=m.address(a)
 ensure(m.match(k,await api.read('eth_getCode',[a,'latest'])),k+' bytecode does not match this build.')
 return a
}
function preview(name,summary,body,foot,plan){
 exported=JSON.stringify(body,(k,v)=>typeof v==='bigint'?v.toString():v,2)
 pending=plan?{...plan,summary,from:st.account}:null
 const button=!plan?btn('about','Connect or set up V4','primary'):!st.provider?btn('wallet','Connect wallet','primary'):
 !api.same(st.chain)?btn('switch','Switch to Mars Credit','primary'):btn('prepare','Review wallet steps','primary')
 show(name,summary+'<div class="banner">'+foot+'</div>'+button+'<details><summary>Transaction data</summary><pre id="plan"></pre>'+btn('export','Download transaction data','sm')+'</details>')
 $('plan').textContent=exported
}
function planReview(plan,summary,foot){
 preview(plan.title,summary,{chainId:110110,from:st.account,to:plan.to,data:plan.data,limits:plan.limits,wei:plan.amount||0n,deadline:plan.deadline},foot||'Review the amount and destination before signing. Network fees apply.',plan)
}
async function prepare(){
 const id=dialogID,plan=pending,c=tx.context()
 ensure(plan&&plan.from===c.from,'Account changed. Prepare this transaction again.')
 const step=await tx.next(c,plan)
 if(!modal.open||id!==dialogID)return
 let details=''
 for(const lim of plan.limits||[]){
   if(step.approval&&lim.asset!==step.asset)continue
   const t=await api.token(lim.asset)
   details+=line(step.approval?'Allowance':'Maximum',exact(step.approval?step.limit:lim.max,t))+line('Token',full(t.a))
 }
 if(!modal.open||id!==dialogID)return
 reviewed={plan,c,step}
 show(step.title,line('Mars Credit','Chain 110110')+line('From',full(c.from))+
 line(step.approval?'Spender':'Destination',step.approval?full(step.spender):step.to?full(step.to):'New contract')+
 (step.approval?'<div class="banner">This sets a spending limit for '+esc(plan.title)+'. The allowance remains until used or revoked, even if you cancel the next step.</div>':plan.summary)+
 details+line('Native value',exact(BigInt(step.value),native))+
 (plan.deadline?line('Expires',new Date(plan.deadline*1000).toLocaleTimeString()):'')+
 '<p class="note">Real funds. Check the network, amounts and gas in your wallet. These contracts have no independent audit.</p>'+
 '<div id="progress" class="note" role="status"></div>'+btn('send','Confirm in wallet','primary'))
}
async function sendStep(){
 const {plan,c,step}=reviewed,id=dialogID
 const current=()=>modal.open&&id===dialogID&&st.account===c.from
 const progress=$('progress')
 $('message').hidden=true;$('message').textContent=''
 progress.textContent='Checking transaction and estimating gas…'
 let sent=false
 try{
   const result=await tx.send(c,plan,step,(phase,v)=>{
     if(phase==='sent'){
       sent=true
       remember('lastHash.'+c.from,v)
       if(current())progress.innerHTML='Waiting for receipt '+hashLink(v)
     }
     if(phase==='confirm'&&current())progress.textContent='Waiting for wallet confirmation…'
     return current()
   })
   if(!current())return
   const receipt=result.receipt
   const info=line('Block',Number(receipt.blockNumber).toLocaleString())+hashLink(result.hash)
   if(result.approval){
     show('Allowance confirmed',info+(plan.approveOnly&&step.limit>0n?btn('resumeQuote','Get swap quote','primary'):btn('prepare','Review next step','primary')))
     return
   }
   let extra=''
   try{
     if(plan.contract)extra=line('Contract',full(await addressCheck(plan.contract,receipt.contractAddress)))
     if(!current())return
     if(plan.done)extra+=(await plan.done(receipt))||''
   }catch(e){extra+='<p class="note warn">Transaction mined. Refresh failed. '+esc(e.message)+'</p>'}
   if(current())show('Transaction confirmed',info+extra+btn('close','Done',extra?'':'primary'))
   await refresh()
 }catch(e){
   if(!current())return
   if(sent)$('modal').querySelector('[data-do="send"]').remove()
   else progress.textContent=''
   throw e
 }
}
function lastActivity(){
 const h=recall('lastHash.'+st.account)
 return /^0x[0-9a-f]{64}$/i.test(h)?line('Latest submission',hashLink(h)):''
}
const stages=['PoolManager','HookFactory','MarsRouter','Fee controller']
const operatorKey=c=>'setup.'+c.from
function savedStack(c){
 const record=JSON.parse(recall(operatorKey(c))||'[]')
 ensure(Array.isArray(record)&&record.length<=3,'Invalid installation record.')
 return record.map(m.address)
}
const getAddress=async(a,k,name)=>m.padAddress(BigInt(await api.query(a,call(k,name))))
async function validateStack(c,list,activated=false){
 await tx.validate(c)
 ensure(JSON.stringify(savedStack(c))===JSON.stringify(list),'Deployment progress changed. Review again.')
 for(let i=0;i<list.length;i++)await addressCheck(stages[i],list[i])
 if(!list.length)return
 const [manager,factory,a]=list
 ensure(await getAddress(manager,'PoolManager','owner')===c.from,'Only the manager owner can continue.')
 const controller=await getAddress(manager,'PoolManager','protocolFeeController')
 if(a){
   ensure(await getAddress(a,'MarsRouter','manager')===manager&&await getAddress(a,'MarsRouter','factory')===factory,'Router links are incorrect.')
   if(activated&&controller===a)return true
 }
 ensure(controller===zero,'The manager already has a fee controller. No replacement permitted here.')
}
async function setup(){
 if(!st.provider)return wallet()
 const c=tx.context(),list=savedStack(c),index=list.length
 if(await validateStack(c,list,true)){
   await fetchPools(list[2]);closeModal();render('pools');return
 }
 const contract=stages[index],to=index===3?list[0]:undefined
 const data=index===3?call('PoolManager','setProtocolFeeController',[list[2]]):
   call(contract,'constructor',index===0?[c.from]:index===2?list:[])
 const summary=line('Operator',full(c.from))+list.map((a,i)=>line(stages[i],full(a))).join('')+
 '<p class="note">Creates a separate exchange. The manager owner controls protocol fee collection. Each new pool has a 0.02% protocol fee. Save each address. Progress is stored in this browser.</p>'
 const plan={title:(index===3?'Activate router':'Deploy '+contract),contract:index===3?null:contract,to,data,check:ctx=>validateStack(ctx,list),
 done:async r=>{
   if(index<3){
     remember(operatorKey(c),JSON.stringify([...list,m.address(r.contractAddress)]))
     return btn('setup','Review step '+(index+2)+' of 4','primary')
   }
   await fetchPools(list[2]);render('create')
   return line('Verified router',full(list[2]))+btn('about','View deployment','primary')
 }}
 preview('V4 setup · '+(index+1)+' of 4',summary,{chainId:110110,from:c.from,to,data},
 'Operator deployment. V4 Core is under BUSL 1.1. Confirm your production rights and security review before deploying. This costs real MARS.',plan)
}
const limitsFor=(a,b,x,y)=>[{asset:a.a,max:x},{asset:b.a,max:y}].filter(l=>l.asset!==zero&&l.max>0n)
const posKey=(a,from)=>'positions.'+a+'.'+from
function ids(a,from){
 try{return JSON.parse(recall(posKey(a,from))||'[]').filter(v=>Number.isSafeInteger(v)&&v>0)}catch{return []}
}
async function positionReceipt(r){
 const a=r.to.toLowerCase(),from=r.from.toLowerCase()
 const log=r.logs.find(l=>l.address.toLowerCase()===a&&l.topics.length===4&&m.padAddress(BigInt(l.topics[1]))===from)
 ensure(log,'Could not find a position in this receipt.')
 const id=Number(log.topics[2]),pos=Number(log.topics[3])
 remember(posKey(a,from),JSON.stringify([pos,...ids(a,from)]))
 await fetchPools(a)
 selectedPool=publicPools.find(p=>p.id===id)
 render(selectedPool?'details':'pools')
 return line('Pool','#'+id)+line('Position','#'+pos)
}
function managePositions(){
 const known=st.account?ids(router.a,st.account):[]
 return '<section class="card stack"><div class="row"><h2>Liquidity positions</h2>'+btn('add','Add liquidity','sm')+'</div>'+
 '<div class="grid">'+field('Position ID','positionId',known[0]||'','Enter position number','numeric')+btn('position','Check position')+'</div>'+
 (known.length?'<div class="left">'+known.slice(0,8).map(i=>btn('position:'+i,'#'+i,'sm')).join('')+'</div>':'')+
 '<p class="note">Enter a position ID to check ownership, collect fees or withdraw. Recent positions opened here are saved on this device.</p></section>'
}
async function ownerPosition(id){
 const c=tx.context(),a=router.a
 ensure(Number.isSafeInteger(id)&&id>0,'Enter a positive position ID.')
 await api.router(a)
 const [owner,pool,lo,hi,units]=decode(await api.query(a,call('MarsRouter','positions',[id])))
 ensure(m.padAddress(owner)===c.from,'This wallet does not own that position.')
 ensure(units>0n,'This position has already been withdrawn.')
 return {id,a,owner:c.from,pool:Number(pool),lo:BigInt.asIntN(24,lo),hi:BigInt.asIntN(24,hi),units}
}
async function positionPanel(id){
 const v=await ownerPosition(id)
 show('Position #'+id,line('Pool','#'+v.pool)+line('Range',v.lo+' to '+v.hi)+line('Liquidity units',v.units)+
 btn('collect:'+id,'Collect fees')+btn('remove:'+id,'Withdraw all liquidity','primary'))
}
async function exitPlan(id,collect){
 const v=await ownerPosition(id),units=collect?0n:v.units,deadline=deadlineAt()
 const [x,y]=decode(await api.read('eth_call',[{from:v.owner,to:v.a,data:call('MarsRouter','remove',[id,units])},'latest']))
 const [a,b]=decode(await api.query(v.a,call('MarsRouter','pools',[v.pool])))
 const tokens=await Promise.all([a,b].map(n=>n===0n?native:api.token(m.padAddress(n))))
 ensure(x+y>0n,'No proceeds are available.')
 const title=collect?'Collect fees':'Withdraw liquidity'
 planReview({title,router:v.a,to:v.a,deadline,data:call('MarsRouter','removeUntil',[id,units,minimum(x),minimum(y),deadline]),done:async()=>{
   await fetchPools(v.a);selectedPool=publicPools.find(p=>p.id===v.pool);render(selectedPool?'details':'pools')
 }},line('Pool / position','#'+v.pool+' / #'+id)+line('Minimum received',exact(minimum(x),tokens[0]))+line('Minimum received',exact(minimum(y),tokens[1])),'Minimum proceeds include a 0.5% tolerance, rounded down in base units.')
}
function addPanel(){
 const p=selectedPool
 show('Add liquidity',line('Pool','#'+p.id+' · '+poolLabel(p))+field('Maximum '+asset(p.a),'inputA')+field('Maximum '+asset(p.b),'inputB')+
 '<div class="grid">'+field('Lower tick','loTick','-887220')+field('Upper tick','hiTick','887220')+'</div><p class="note">Use multiples of 60. The default range spans every usable tick.</p>'+btn('addReview','Review deposit','primary'))
}
async function addReview(){
 const c=tx.context(),p=selectedPool,a=router.a,deadline=deadlineAt()
 const x=decimal($('inputA').value||'0',p.a.d),y=decimal($('inputB').value||'0',p.b.d)
 const lo=Number($('loTick').value),hi=Number($('hiTick').value)
 ensure(lo<hi&&lo>=-887220&&hi<=887220&&lo%60===0&&hi%60===0,'Use ordered ticks within ±887220 in multiples of 60.')
 const [price]=decode(await api.query(a,call('MarsRouter','state',[p.id])))
 const q=m.position(p.a,p.b,null,null,null,x,y,{p:price,lo,hi})
 await tx.validate(c)
 const limits=limitsFor(p.a,p.b,x,y),amount=p.a.a===zero?x:0n
 const data=call('MarsRouter','addUntil',[p.id,lo,hi,x,y,minimum(q.liquidity),deadline])
 planReview({title:'Add liquidity',to:a,router:a,data,limits,amount,deadline,done:positionReceipt},
 line('Pool','#'+p.id+' · '+poolLabel(p))+line('Ticks',lo+' to '+hi)+line('Expected',exact(q.paid0,p.a))+line('Expected',exact(q.paid1,p.b))+line('Minimum units',minimum(q.liquidity)),'The liquidity minimum allows 0.5% movement within your asset limits.')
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
 plan,router?'Approve token limits first. Pool creation and the initial deposit settle together. Unused native MARS is returned.':'Verify a router before creating this pool.',
 router?{title:'Create pool and deposit',to:router.a,router:router.a,data:init,limits:required,amount:plan.nativeMaximumWei,deadline,done:positionReceipt}:null)
}
function launchView(){
 return hero('Launch a token','ERC-20')+'<div class="split"><div class="card stack"><h2>Token details</h2>'+
 field('Token name','name','','Token name','text')+'<div class="grid">'+field('Symbol','symbol','','Ticker','text')+field('Fixed supply','supply','','Total tokens')+'</div><p id="error" class="note warn" hidden></p>'+
 btn('prepareToken','Review token contract '+icon('arrow'),'primary')+'</div><div class="card stack"><h2>Allocation</h2>'+line('Decimals','18')+line('Initial supply','100% to deployer')+line('Additional minting','Disabled')+
 '<p class="note">Deploy a fixed-supply token to your connected address. After confirmation, open the pool editor with this token selected.</p>'+btn('create','Open pool editor')+'</div></div>'
}
function tokenPlan(){
 const name=$('name').value.trim(),symbol=$('symbol').value.trim().toUpperCase(),supply=decimal($('supply').value)
 ensure(name&&new TextEncoder().encode(name).length<=64&&!/[\p{C}]/u.test(name),'Use a readable name of at most 64 bytes.')
 ensure(/^[A-Z][A-Z0-9]{0,9}$/.test(symbol)&&symbol!=='MARS'&&supply>0n,'Choose a unique ticker and positive supply.')
 const data=call('FixedSupplyToken','constructor',[{text:name},{text:symbol},supply])
 preview('Token contract',line('Name',esc(name))+line('Symbol',symbol)+line('Supply',fmt(supply,native)),{chainId:110110,contract:'FixedSupplyToken',data,value:'0x0'},'The entire supply goes to your wallet. Deployment is permanent.',{
 title:'Launch '+symbol,contract:'FixedSupplyToken',data,done:async r=>{
   const t=await api.token(r.contractAddress)
   ensure(t.s===symbol&&t.supply===supply,'Token metadata mismatch.')
   if(!tokens.some(v=>v.a===t.a))tokens.push(t)
   remember('token.'+st.account,t.a)
   return btn('launched:'+tokens.findIndex(v=>v.a===t.a),'Create a '+symbol+' pool','primary')
 }})
}
function stakeView(){
 return hero('Staking vault','ERC-4626')+'<div class="split"><div class="card stack"><h2>Reward program</h2>'+
 field('Staking and reward token','stakingAsset',pair[1]?.a||'','Mars ERC-20 address','text')+field('Total reward budget','budget')+
 '<div class="grid">'+field('Lock in days','lock','7')+field('Rewards period in days','period','30')+'</div><p class="note warn" id="error" hidden></p>'+btn('vault','Review vault contract','primary')+'</div>'+
 '<div class="card stack"><h2>Vault terms</h2>'+line('Share transfers','Disabled')+line('Reward schedule','Linear')+line('Funding','Upfront')+
 '<p class="note">The sponsor funds the stream with the staking token. Rewards pause when no shares are outstanding. A new deposit restarts that wallet’s lock.</p><p class="note">Deployment and funding require separate transactions. </p><hr><h2>Manage a vault</h2>'+field('Vault address','vaultAddress',recall('vault.'+st.account),'0x…','text')+btn('manageVault','Open vault')+'</div></div>'
}
async function vaultPlan(){
 const a=$('stakingAsset').value.trim(),days=+$('lock').value,period=+$('period').value,n=$('budget').value
 ensure(Number.isInteger(days)&&days>=0&&days<=365&&Number.isInteger(period)&&period>0&&period<=365,'Enter whole days up to 365.')
 const t=await api.token(a),budget=decimal(n,t.d)
 ensure(budget>0n,'Use a positive budget.')
 const data=call('RewardVault','constructor',[t.a,days,period])
 preview('Vault contract',line('Underlying',asset(t)+' '+link(t.a))+line('Budget',fmt(budget,t))+line('Lock',days+' days')+line('Emission period',period+' days'),
 {chainId:110110,contract:'RewardVault',data,value:'0x0',postDeploymentFunding:budget,asset:t.a},
 'This deploys an empty vault. Review and fund the rewards separately.',{
 title:'Deploy staking vault',contract:'RewardVault',data,done:async r=>{
   const a=m.address(r.contractAddress)
   remember('vault.'+st.account,a);remember('budget.'+a,display(budget,t.d,t.d))
   render('stake');$('vaultAddress').value=a
   return btn('manageVault','Manage and fund vault','primary')
 }})
}
let activeVault=null
async function vaultAccount(address){
 const c=tx.context(),a=await addressCheck('RewardVault',address)
 const read=async(k,args=[])=>BigInt(await api.query(a,call('RewardVault',k,args)))
 const [underlying,sponsor,budget,reserve,shares,ready,unlock,lock,duration]=await Promise.all([
  read('asset'),read('sponsor'),read('budget'),read('unvested'),read('balanceOf',[c.from]),read('maxRedeem',[c.from]),read('unlockAt',[c.from]),read('lockTime'),read('duration')])
 const t=await api.token(m.padAddress(underlying))
 await tx.validate(c)
 return {a,t,read,c,budget,reserve,shares,ready,unlock,lock,duration,sponsor:m.padAddress(sponsor)}
}
async function vaultPanel(){
 const v=await vaultAccount($('vaultAddress').value.trim())
 const {a,t,c,budget,reserve,shares,ready,unlock,sponsor,lock,duration}=v
 const proceeds=await v.read('previewRedeem',[shares])
 activeVault=a;remember('vault.'+c.from,a)
 show('Manage stake',line('Vault',full(a))+line(asset(t),full(t.a))+line('Lock',lock/86400n+' days')+line('Reward period',duration/86400n+' days')+
 line('Unvested rewards',exact(reserve,t))+line('Your stake value',exact(proceeds,t))+
 (shares?line('Unlock',new Date(Number(unlock)*1000).toLocaleString()):'')+
 (budget?field('Stake '+asset(t),'stakeAmount')+btn('depositVault','Review stake','primary')+
 (ready?btn('redeemVault','Withdraw all'):'')+'<p class="note">Depositing resets the lock on your entire position.</p>':
 sponsor===c.from?field('Fund once in '+asset(t),'stakeAmount',recall('budget.'+a))+btn('fundVault','Review funding','primary'):'<p>Awaiting sponsor funding.</p>'))
}
async function stakeAction(k){
 const a=activeVault,raw=$('stakeAmount')?.value
 const {c,t,read,ready,lock}=await vaultAccount(a)
 const redeem=k==='redeemVault',fund=k==='fundVault',n=redeem?ready:decimal(raw,t.d)
 ensure(n>0n,'Use a positive amount or wait for the lock to expire.')
 const deadline=deadlineAt()
 const value=fund?0n:await read(redeem?'previewRedeem':'previewDeposit',[n])
 ensure(fund||value>0n,'The vault cannot return a positive amount.')
 const data=call('RewardVault',fund?'fund':redeem?'redeemUntil':'depositUntil',fund?[n]:[n,minimum(value),deadline])
 await tx.validate(c)
 const limits=redeem?[]:[{asset:t.a,max:n}]
 planReview({to:a,vault:a,title:fund?'Fund rewards':redeem?'Withdraw stake':'Stake tokens',limits,data,deadline,done:async()=>{
   render('stake');return btn('manageVault','View vault','primary')
 }},line('Vault',full(a))+line(redeem?'Minimum received':'Amount',exact(redeem?minimum(value):n,t))+
 (fund||redeem?'':line('Minimum share units',minimum(value))),
 fund?'Rewards are committed to the vault. Funding is irreversible.':redeem?'All unlocked shares will be redeemed.':'This restarts a '+lock/86400n+' day lock on your entire position.')
}
let reversed=false
function swapView(){
 const p=selectedPool,sell=reversed?p?.b:p?.a,buy=reversed?p?.a:p?.b
 return hero('Swap','V4')+'<div class="split"><div class="card stack"><h2>Trade tokens</h2>'+
 (!p?'<div class="banner">Select an on-chain pool to trade.</div>'+btn('about','Connect V4 router')+btn('create','Create pool','primary'):
 '<div class="row">'+unit(sell)+btn('reverse',icon('swap'),'sm','aria-label="Reverse pair"')+unit(buy)+'</div>'+field('Sell '+asset(sell),'sell')+btn('quote','Get swap quote','primary')+'<p class="note warn" id="error" hidden></p>')+
 '</div><div class="card stack"><h2>Order details</h2>'+line('Account',st.account?link(st.account):btn('wallet','Connect wallet','sm'))+
 (p?line('Available '+asset(sell),amount(sell))+line('Pool','#'+p.id)+line('LP fee',p.fee===8388608?'Dynamic':pct(p.fee)):'')+
 line('Slippage limit','0.5%')+line('Quote validity','20 minutes')+btn('pools','Select pool')+'</div></div>'
}
async function quote(){
 const p=selectedPool,c=tx.context(),a=router.a,dir=!reversed
 const sell=dir?p.a:p.b,buy=dir?p.b:p.a
 const input=decimal($('sell').value,sell.d)
 ensure(input>0n&&input<(1n<<127n),'Amount is outside the supported range.')
 await api.router(a)
 const deadline=deadlineAt(),amount=sell.a===zero?input:0n,limits=sell.a===zero?[]:[{asset:sell.a,max:input}]
 const plan={title:'Swap',to:a,router:a,amount,limits,deadline}
 const summary=line('Pool','#'+p.id)+line('Sell',exact(input,sell))
 if(limits.length&&(await tx.next(c,plan)).approval){
   planReview({...plan,approveOnly:true},summary,'This router quotes by executing a read call. Approve only the input amount, then get a quote and review the swap separately.')
   return
 }
 const req={from:c.from,to:a,value:'0x'+hex(amount),data:call('MarsRouter','tradeUntil',[p.id,dir,input,1,deadline])}
 let n
 try{n=BigInt(await api.read('eth_call',[req,'latest']))}catch{throw Error('Quote unavailable. Check liquidity, balance and allowance.')}
 await tx.validate(c)
 ensure(n>0n,'No output at this price.')
 planReview({...plan,data:call('MarsRouter','tradeUntil',[p.id,dir,input,minimum(n),deadline]),done:async()=>{
   await fetchPools(a);selectedPool=publicPools.find(v=>v.id===p.id);render('swap')
 }},summary+line('Expected',exact(n,buy))+line('Minimum received',exact(minimum(n),buy))+line('Output asset',buy.a===zero?'Native MARS':full(buy.a)),
 'This order expires in 20 minutes. The minimum includes 0.5% slippage, rounded down in base units.')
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
 if(k==='prepare')return prepare()
 if(k==='send')return sendStep()
 if(k==='setup')return setup()
 if(k==='add')return addPanel()
 if(k==='addReview')return addReview()
 if(k==='position')return positionPanel(arg?i:Number($('positionId').value))
 if(k==='collect'||k==='remove')return exitPlan(i,k==='collect')
 if(k==='manageVault')return vaultPanel()
 if(['depositVault','redeemVault','fundVault'].includes(k))return stakeAction(k)
 if(k==='launched'){closeModal();newPool();pair[1]=tokens[i];return render()}
 if(k==='reverse'){reversed=!reversed;return render()}
 if(k==='resumeQuote'){closeModal();return quote()}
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
const initialRouter=new URLSearchParams(location.search).get('router')||recall('router')
if(initialRouter)fetchPools(initialRouter).then(()=>{if(route==='create'||route==='pools')render()}).catch(e=>{notify(e.message);refresh()})
else refresh()
setInterval(()=>{if(!document.hidden)refresh()},30000)
})()
