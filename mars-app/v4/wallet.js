'use strict'
// Account access, chain selection and reads. Only transactions.js can request a transaction.
function MarsConnection(win,math,onChange){
 const {zero,address,ensure,call}=math
 const chainId=110110,hexId='0x1ae1e',rpc='https://rpc.marscredit.xyz',explorer='https://blockscan.marscredit.xyz'
 const providers=[],reads=new Set(['eth_chainId','eth_blockNumber','eth_getBalance','eth_getCode','eth_call'])
 const state={account:null,provider:null,chain:null,block:null,balance:null,watch:false}
 let seq=0,active=0,detach=()=>{}
 const same=id=>Number(id)===chainId
 const safe=(s,fallback)=>String(s||'').replace(/[^\w .-]/g,'').trim().slice(0,44)||fallback
 function announce(provider,name){
   if(!provider||typeof provider.request!=='function'||providers.some(p=>p.provider===provider))return
   providers.push({provider,name:safe(name,'Browser wallet')})
 }
 win.addEventListener('eip6963:announceProvider',e=>announce(e.detail?.provider,e.detail?.info?.name))
 function discover(){
   win.dispatchEvent(new win.Event('eip6963:requestProvider'))
   const injected=win.ethereum
   if(Array.isArray(injected?.providers))for(const p of injected.providers)announce(p,'Browser wallet')
   else if(!providers.length)announce(injected,'Browser wallet')
   return providers
 }
 async function http(method,params=[]){
   ensure(reads.has(method),'That method is unavailable.')
   const id=++seq
   let res
   try{
     res=await win.fetch(rpc,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:win.AbortSignal.timeout(9500),body:JSON.stringify({jsonrpc:'2.0',id,method,params})})
   }catch{throw Error('The Mars RPC is unreachable. Retry or use a wallet on Mars Credit.')}
   ensure(res.ok,'The Mars RPC returned HTTP '+res.status+'.')
   const j=await res.json()
   ensure(j.id===id&&!j.error&&typeof j.result==='string','Mars Credit could not read this contract.')
   return j.result
 }
 async function read(method,params=[]){
   ensure(reads.has(method),'That method is unavailable.')
   const p=state.provider
   if(p&&same(state.chain)){
     const result=await p.request({method,params})
     ensure(p===state.provider&&same(state.chain),'Wallet network changed. Refresh and try again.')
     return result
   }
   return http(method,params)
 }
 async function checked(){
   ensure(same(await read('eth_chainId')),'Network mismatch. Expected Mars Credit 110110.')
 }
 async function refresh(){
   const ver=++active
   try{
     await checked()
     const block=await read('eth_blockNumber')
     ensure(/^0x[0-9a-f]+$/i.test(block)&&Number(block)>0,'Invalid block response.')
     const bal=state.account?BigInt(await read('eth_getBalance',[state.account,block])):null
     if(ver===active)Object.assign(state,{block,balance:bal})
   }catch(e){
     if(ver===active)Object.assign(state,{block:null,balance:null})
     throw e
   }
 }
 function clear(){
   active++;detach();detach=()=>{}
   Object.assign(state,{account:null,provider:null,chain:null,balance:null,watch:false,block:null})
 }
 function watch(a){a=address(a);clear();state.account=a;state.watch=true}
 async function connect(idx){
   const p=providers[idx]?.provider
   ensure(p,'Select an installed browser wallet.')
   const list=await p.request({method:'eth_requestAccounts'})
   const a=address(list?.[0]||'')
   const chain=await p.request({method:'eth_chainId'})
   clear();Object.assign(state,{account:a,provider:p,chain})
   const changed=(items)=>{
     if(p!==state.provider)return
     active++
     try{state.account=address(items?.[0]||'');state.balance=null}catch{clear()}
     onChange()
   }
   const network=id=>{
     if(p!==state.provider)return
     active++;Object.assign(state,{chain:id,balance:null,block:null});onChange()
   }
   const close=()=>{if(p===state.provider){clear();onChange()}}
   const listeners=[['accountsChanged',changed],['chainChanged',network],['disconnect',close]]
   if(p.on)for(const [k,f] of listeners)p.on(k,f)
   detach=()=>{if(p.removeListener)for(const [k,f] of listeners)p.removeListener(k,f)}
 }
 async function switchNetwork(){
   const p=state.provider
   ensure(p,'Connect a wallet first.')
   const select=()=>p.request({method:'wallet_switchEthereumChain',params:[{chainId:hexId}]})
   try{await select()}catch(e){
     if(Number(e.code)!==4902)throw e
     await p.request({method:'wallet_addEthereumChain',params:[{chainId:hexId,chainName:'Mars Credit',nativeCurrency:{name:'Mars Credit',symbol:'MARS',decimals:18},rpcUrls:[rpc],blockExplorerUrls:[explorer]}]})
     if(!same(await p.request({method:'eth_chainId'})))await select()
   }
   ensure(p===state.provider,'Wallet disconnected.')
   state.chain=await p.request({method:'eth_chainId'})
   ensure(same(state.chain),'Select Mars Credit in your wallet.')
 }
 const query=(to,data,block='latest')=>read('eth_call',[{to,data},block])
 const code=(a,b='latest')=>read('eth_getCode',[a,b])
 async function token(a){
   a=address(a)
   await checked()
   const block=await read('eth_blockNumber')
   ensure((await code(a,block)).length>4,'No contract was found at this address on Mars Credit.')
   const [s,d,supply]=await Promise.all(['0x95d89b41','0x313ce567','0x18160ddd'].map(data=>query(a,data,block)))
   ensure(/^0x[0-9a-f]{64}$/i.test(d)&&Number(d)<=36&&/^0x[0-9a-f]{64}$/i.test(supply),'Token metadata is incomplete.')
   let raw=s.slice(2)
   if(raw.length>64){
     ensure(BigInt('0x'+raw.slice(0,64))===32n&&raw.length>=128,'Unknown symbol format.')
     const n=Number('0x'+raw.slice(64,128))
     ensure(n>0&&n<=32&&raw.length>=128+2*n,'Invalid token ticker.')
     raw=raw.slice(128,128+n*2)
   }
   ensure(/^[a-f0-9]{2,64}$/i.test(raw),'Could not read token symbol.')
   const symbol=String.fromCharCode(...raw.match(/../g).map(h=>parseInt(h,16))).replace(/\x00+$/,'')
   ensure(/^[a-zA-Z0-9.$_-]{1,18}$/.test(symbol),'Unsupported token symbol.')
   return {a,s:symbol,d:Number(d),supply:BigInt(supply)}
 }
 async function balance(t){
   if(!state.account||!state.block)return null
   if(t.a===zero)return state.balance
   const n=await query(t.a,'0x70a08231'+math.word(state.account),state.block)
   ensure(/^0x[0-9a-f]{64}$/i.test(n),'Invalid balance.')
   return BigInt(n)
 }
 async function router(a){
   a=address(a);await checked()
   const block=await read('eth_blockNumber')
   const readOne=async (at,key,fn)=>BigInt(await query(at,call(key,fn),block))
   ensure(math.match('MarsRouter',await code(a,block)),'Router bytecode differs from this Mars V4 build.')
   const [m,f,n]=await Promise.all(['manager','factory','poolCount'].map(fn=>readOne(a,'MarsRouter',fn)))
   const manager=math.padAddress(m),factory=math.padAddress(f)
   ensure(math.match('PoolManager',await code(manager,block))&&math.match('HookFactory',await code(factory,block)),'The manager or hook factory did not match this build.')
   ensure(math.padAddress(await readOne(manager,'PoolManager','protocolFeeController'))===a,'Router is not the configured fee controller.')
   return {a,manager,factory,count:Number(n),block}
 }
 discover()
 return {state,discover,connect,watch,switchNetwork,clear,refresh,same,read,checked,query,token,balance,router,explorer}
}
if(typeof module!=='undefined')module.exports=MarsConnection
