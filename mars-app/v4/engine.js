'use strict'
function Mars(Ganache, contracts, hash) {
  const vm=Ganache.provider({wallet:{totalAccounts:3,defaultBalance:100000},chain:{chainId:110110,hardfork:'london',vmErrorsOnRPCResponse:true},logging:{quiet:true}})
  const rpc=(method,...params)=>vm.request({method,params})
  const eth=10n**18n,hex=x=>BigInt(x).toString(16),word=x=>hex(BigInt.asUintN(256,BigInt(x))).padStart(64,'0')
  const bytes=h=>Uint8Array.from(h.match(/../g),b=>parseInt(b,16))
  const addr=v=>'0x'+word(v).slice(-40)
  const kinds={},tokens=[],pools=[],vaults=[],positions=[],history=[]
  let factory
  const hooks=new Map()
  let me,treasury,manager,router,hook,bridge,wrap,account,founder
  const peers=[]
  function check(ok,msg){if(!ok)throw Error(msg)}
  function units(str,d=18) {
    const parts=String(str).trim().split('.')
    check(/^\d{1,24}$/.test(parts[0])&&parts.length<=2&&/^\d*$/.test(parts[1]||'')&&(parts[1]||'').length<=d,'Use a positive amount with up to '+d+' decimals.')
    const n=BigInt(parts[0]+(parts[1]||'').padEnd(d,'0'))
    check(n>0n,'Enter an amount above zero.')
    return n
  }
  function pack(args){
    let head='',tail=''
    for(const a of args){
      if(typeof a==='object'){
        const data=new TextEncoder().encode(a.str)
        head+=word(args.length*32+tail.length/2)
        tail+=word(data.length)+Array.from(data,b=>hex(b).padStart(2,'0')).join('').padEnd(Math.ceil(data.length/32)*64,'0')
      }else head+=word(a)
    }
    return head+tail
  }
  function tx(to,name,args,value) {
    const c=contracts[to?kinds[to]:name]
    const sig=to&&Object.keys(c.methods).find(s=>s.startsWith(name+'('))
    const prefix=to?c.methods[sig]:c.code
    check(prefix,'Unknown operation '+name)
    return {from:me,...(to?{to}:{}),gas:'0x1800000',value:'0x'+hex(value),data:'0x'+prefix+pack(args)}
  }
  async function read(to,name,args=[],value=0n){
    const result=await rpc('eth_call',tx(to,name,args,value),'latest')
    return (result.slice(2).match(/.{64}/g)||[]).map(h=>BigInt('0x'+h))
  }
  async function send(to,name,args=[],value=0n){
    const id=await rpc('eth_sendTransaction',tx(to,name,args,value))
    const r=await rpc('eth_getTransactionReceipt',id)
    check(r.status==='0x1','Transaction reverted.')
    history.unshift({name,id,block:parseInt(r.blockNumber,16),contract:to||r.contractAddress})
    if(!to)kinds[r.contractAddress]=name
    return r.contractAddress
  }
  const deploy=(name,args=[],value=0n)=>send(null,name,args,value)
  const first=async(...args)=>(await read(...args))[0]
  const approve=(t,to,n)=>send(t.a,'approve',[to,n])
  const balance=t=>first(t.a,'balanceOf',[me])
  const native=async(a=me)=>BigInt(await rpc('eth_getBalance',a,'latest'))
  const remote=(t,d)=>first(bridge,'remote',[me,d,t.a])
  const accrued=t=>first(manager,'protocolFeesAccrued',[t.a])
  const now=async()=>Number((await rpc('eth_getBlockByNumber','latest',false)).timestamp)
  async function register(a,s,d=18,domain=0) {
    const t={a,s,d,domain}
    tokens.push(t)
    await approve(t,router,(1n<<256n)-1n)
    return t
  }
  async function launch(name,s,supply) {
    s=s.toUpperCase().trim()
    check(/^[A-Z][A-Z0-9]{0,9}$/.test(s)&&s!=='MARS'&&!tokens.some(t=>t.s===s),'Choose a unique ticker of 1–10 letters or digits, starting with a letter.')
    check(name.trim()&&new TextEncoder().encode(name.trim()).length<=64,'Enter a name up to 64 bytes.')
    const a=await deploy('LaunchToken',[{str:name.trim()},{str:s},units(supply),treasury],eth)
    return register(a,s)
  }
  async function wrapMars(n,out=false){
    if(out)await send(wrap.a,'withdraw',[n])
    else await send(wrap.a,'deposit',[],n)
  }
  async function hookFor(config){
    const key=config.join('/')
    if(hooks.has(key))return hooks.get(key)
    const [salt,h]=hookSalt(factory,config)
    await send(factory,'deploy',[salt,...config])
    hooks.set(key,h)
    return h
  }
  async function create(x,y,rate,fee,config=[1500,5000,100]){
    const [low,high,threshold]=config
    check(fee||config.every(Number.isInteger)&&low>=1&&low<=high&&high<=50000&&threshold>=1&&threshold<=10000,'Set fees from 0.0001% to 5% in ascending order and a threshold from 0.01% to 100%.')
    check(x!==y,'Select two different currencies.')
    const [a,b]=x.a<y.a?[x,y]:[y,x]
    check(!pools.some(p=>p.a===a&&p.b===b&&p.fee===fee&&(fee||p.config.join('/')===config.join('/'))),'This pool already exists. Select it under Pools.')
    const ratio=(a===x?+rate:1/rate)*10**(b.d-a.d)
    check(ratio>=1e-34&&ratio<=1e34,'Enter a valid starting price.')
    const sqrt=BigInt(Math.round(Math.sqrt(ratio)*2**96))
    const handler=fee?0:await hookFor(config)
    await send(router,'create',[a.a,b.a,fee,sqrt,handler])
    const p={id:Number(await first(router,'poolCount')),a,b,fee,config,handler}
    pools.push(p)
    return p
  }
  async function state(p){
    const [sqrt,t,depth]=await read(router,'state',[p.id])
    const tick=Number(BigInt.asIntN(24,t))
    return {sqrt,depth,tick,price:(Number(sqrt)/2**96)**2*10**(p.a.d-p.b.d)}
  }
  function range(p,lo,hi){
    if(!lo&&!hi)return [-887220,887220]
    check(+lo>0&&+hi>+lo,'Set a lower and a higher price.')
    const tick=r=>Math.log(r*10**(p.b.d-p.a.d))/Math.log(1.0001)/60
    const l=Math.floor(tick(lo))*60,h=Math.ceil(tick(hi))*60
    check(l>=-887220&&h<=887220,'Price range exceeds V4 tick limits.')
    return [l,h]
  }
  async function add(p,lo,hi,n,m){
    const args=[p.id,lo,hi,n,m]
    const [id,q,x,y]=await read(router,'add',args)
    await send(router,'add',args)
    const pos={p,lo,hi,id,q,x,y,owner:me}
    positions.push(pos)
    return pos
  }
  async function remove(pos,n){
    const args=[pos.id,n]
    const out=await read(router,'remove',args)
    await send(router,'remove',args)
    pos.q-=n
    return out
  }
  async function quote(p,t,n){
    check(t===p.a||t===p.b,'Currency is outside this pool.')
    check(n<=await balance(t),'Insufficient simulated balance.')
    const z=t===p.a
    const {sqrt,depth}=await state(p)
    const size=z?n*sqrt/(1n<<96n):n*(1n<<96n)/sqrt
    const fee=p.fee||(size>depth*BigInt(p.config[2])/10000n?p.config[1]:p.config[0])
    const out=await first(router,'trade',[p.id,z,n,0])
    return {out,fee,z}
  }
  async function trade(p,t,n,min){
    const {out,z}=await quote(p,t,n)
    check(min>0n&&out>=min,'Price moved beyond your limit.')
    await send(router,'trade',[p.id,z,n,min])
    return out
  }
  async function sponsor(t,days,length,budget){
    check(Number.isInteger(days)&&days>=0&&days<=365&&Number.isInteger(length)&&length>=1&&length<=365,'Use whole days up to 365.')
    check(budget>0n&&budget<=await balance(t),'Check your reward budget and balance.')
    const a=await deploy('StakeVault',[t.a,days,length,treasury],2n*eth)
    await approve(t,a,budget)
    await send(a,'fund',[budget])
    const v={a,t,days,length,budget}
    vaults.push(v)
    return v
  }
  async function stake(v,n){
    check(n<=await balance(v.t),'Insufficient balance.')
    await approve(v.t,v.a,n)
    await send(v.a,'deposit',[n,me])
  }
  async function status(v){
    const shares=await first(v.a,'balanceOf',[me])
    const assets=await first(v.a,'previewRedeem',[shares])
    const unlock=Number(await first(v.a,'unlockAt',[me]))
    return {shares,assets,seconds:Math.max(0,unlock-await now()),remaining:await first(v.a,'unvested')}
  }
  async function redeem(v){
    const n=await first(v.a,'maxRedeem',[me])
    check(n>0n,'No unlocked shares.')
    await send(v.a,'redeem',[n,me,me])
  }
  async function advance(days){
    check(Number.isInteger(days)&&days>=1&&days<=365,'Use 1–365 whole days.')
    await rpc('evm_increaseTime',days*86400)
    await rpc('evm_mine')
  }
  async function move(t,domain,n,inbound){
    check(!t.domain||domain===t.domain,'Use this token’s origin network.')
    check(n<=await (inbound?remote(t,domain):balance(t)),'Insufficient balance on the sending network.')
    if(!inbound&&!t.domain)await approve(t,bridge,n)
    await send(bridge,'move',[t.a,domain,n,inbound],eth/100n)
  }
  function hookSalt(factory,config){
    const codeHash=hash(bytes(contracts.MarsFeeHook.code+pack(config)))
    const preimage=bytes('ff'+factory.slice(2)+word(0)+codeHash)
    const dv=new DataView(preimage.buffer)
    for(let i=0;i<2**24;i++){
      dv.setUint32(49,i)
      const h=hash(preimage)
      if((parseInt(h.slice(-4),16)&16383)===128)return [i,'0x'+h.slice(-40)]
    }
    throw Error('Could not derive hook address.')
  }
  async function switchTo(index){
    check(index===0||index===1,'Select a practice wallet.')
    me=peers[index]
    for(const t of tokens){
      if(await first(t.a,'allowance',[me,router])===0n)await approve(t,router,(1n<<256n)-1n)
    }
    return me
  }
  async function transfer(t,n){
    const to=me===founder?account:founder
    check(n>0n&&n<=await balance(t),'Insufficient balance.')
    await send(t.a,'transfer',[to,n])
  }
  async function start(){
    ;[me,treasury,account]=await rpc('eth_accounts')
    founder=me
    peers.push(me,account)
    manager=await deploy('PoolManager',[me])
    factory=await deploy('HookFactory')
    hook=await hookFor([1500,5000,100])
    router=await deploy('MarsRouter',[manager,factory])
    await send(manager,'setProtocolFeeController',[router])
    bridge=await deploy('BridgeModel',[treasury])
    wrap=await register(await deploy('WMARS'),'WMARS')
    await wrapMars(10000n*eth)
    const red=await launch('Red Planet','RED','1000000')
    const p=await create(wrap,red,1,0)
    await add(p,-887220,887220,5000n*eth,5000n*eth)
    let i=0
    for(const [s,d,domain,n] of [['USDC',6,8453,25000],['USDT',6,1,25000],['WBTC',8,1,2],['WETH',18,1,25],['USDC.h',6,999,5000],['USD.r',6,4663,5000]]){
      await send(bridge,'seed',[{str:s},d,domain,BigInt(n)*10n**BigInt(d)])
      const a=addr(await first(bridge,'fixtures',[i++]))
      kinds[a]='RemoteClaim'
      await register(a,s,d,domain)
    }
    await transfer(wrap,2000n*eth)
    return {me,treasury,manager,router,hook,bridge,wrap,account}
  }
  return {start,transfer,switchTo,launch,units,native,wrapMars,balance,accrued,read,send,remote,now,create,state,range,add,remove,quote,trade,sponsor,stake,status,redeem,advance,move,tokens,pools,vaults,positions,history,close:()=>vm.disconnect()}
}
if(typeof module!=='undefined')module.exports=Mars
