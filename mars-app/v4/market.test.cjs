'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {JSDOM,VirtualConsole}=require('jsdom')
const {contracts,factors}=require('./dist/market.json')
const m=require('./market')(contracts,factors)
const {keccak_256}=require('js-sha3')
const Mars=require('./engine')
const {EventEmitter}=require('events')
global.window=global
global.self=global
global.location={protocol:'https:',hostname:'localhost',href:'https://localhost/'}
Object.defineProperty(global,'navigator',{value:{userAgent:'Mozilla/5.0',platform:'MacIntel'}})
require('fake-indexeddb/auto')

const G=require('ganache/dist/web/ganache.min.js')
let vm
const test=Mars({provider:opt=>(vm=G.provider(opt))},require('./dist/contracts.json'),keccak_256)
const eth=10n**18n
const bit=n=>'0x'+m.hex(n)
const rpc=(method,...params)=>vm.request({method,params})
async function run(){
 const {router,manager,me,account}=await test.start()
 const native={a:m.zero,d:18,s:'MARS'},t=test.tokens[1]
 const env=new EventEmitter()
 env.request=async ({method,params=[]})=>method==='eth_requestAccounts'?[me]:rpc(method,...params)
 const events=[]
 const web=fs.readFileSync('dist/market.html','utf8')
 assert(!/BridgeModel|Ganache|eth_send|personal_sign|eth_sign|unsafe-eval/i.test(web))
 assert(web.includes('connect-src https://rpc.marscredit.xyz'))
 const vc=new VirtualConsole()
 const errors=[]
 vc.on('jsdomError',e=>errors.push(e.message))
 const dom=new JSDOM(web,{url:'https://app.marscredit.xyz/',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
   w.TextEncoder=TextEncoder
   w.HTMLCanvasElement.prototype.getContext=()=>null
   w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
   w.HTMLDialogElement.prototype.close=function(){this.open=false}
   w.scrollTo=()=>{}
   w.addEventListener('eip6963:requestProvider',()=>w.dispatchEvent(new w.CustomEvent('eip6963:announceProvider',{detail:{info:{name:'Wallet <svg>'},provider:env}})))
   w.fetch=async (url,opts)=>{
    assert.equal(url,'https://rpc.marscredit.xyz')
    const {method,params,id}=JSON.parse(opts.body)
    events.push(method)
    const result=await rpc(method,...params)
    return {ok:true,json:async()=>({id,result})}
   }
 }})
 const w=dom.window,d=w.document,$=id=>d.getElementById(id),btn=a=>d.querySelector('[data-do="'+a+'"]')
 const until=async fn=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,10))}throw Error('Timeout. '+d.body.textContent.slice(0,180)+' '+errors+' '+$('message')?.textContent+' '+$('toast')?.textContent)}
 const click=async a=>{let b=btn(a);assert(b&&!b.disabled,a);b.click();await until(()=>!b.disabled||!b.isConnected)}
 const put=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new w.Event('input',{bubbles:true}))}
 await until(()=>$('chain').textContent.includes('Block'))
 await click('wallet')
 assert(!btn('link:0').querySelector('svg svg'))
 await click('link:0')
 await until(()=>$('modal').textContent.includes('Connected wallet'))
 assert($('modal').textContent.includes(me.slice(0,6)))
 await click('close')
 await click('select:1');put('tokenAddress',t.a);await click('import');await until(()=>btn('token:1'))
 await click('token:1')
 put('price','2');put('max0','12');put('max1','18')
 await click('save');await click('pools');await click('load:0')
 assert.equal($('price').value,'2')
 await click('review');await until(()=>$('plan'))
 const plan=JSON.parse($('plan').textContent)
 assert.equal(plan.verifiedRouter,null)
 assert.equal(plan.nativeMaximumWei,String(12n*eth))
 await click('close')
 const q=m.position(native,t,'2','1.5','2.5',12n*eth,18n*eth)
 const rev=m.position(t,native,'0.5','0.4','0.666666666666666666',18n*eth,12n*eth)
 assert.equal(q.p,rev.p)
 const expiry=plan.deadline
 assert.equal(plan.calldata,m.init(q,3000,expiry))
 const send=async(data,value=q.m0,from=me,to=router)=>{
   const tx={from,gas:'0x1800000',value:bit(value),data}
   if(to)tx.to=to
   const receipt=await rpc('eth_getTransactionReceipt',await rpc('eth_sendTransaction',tx))
   assert.equal(receipt.status,'0x1')
   return receipt.contractAddress
 }
 for(const [data,value,from] of [[m.init(q,3000,1),q.m0,me],[plan.calldata,q.m0,account],[plan.calldata,q.m0-1n,me]]){
   await assert.rejects(send(data,value,from))
   assert.equal((await test.read(router,'poolCount'))[0],1n)
 }
 const before=await test.balance(t)
 await send(plan.calldata)
 assert.equal((await test.read(router,'poolCount'))[0],2n)
 assert.equal((await test.read(router,'positions',[2]))[4],q.liquidity)
 assert.equal(before-await test.balance(t),q.paid1)
 assert.equal(await test.native(manager),q.paid0)
 assert.equal(await test.native(router),0n)
 const trade=m.call('MarsRouter','trade',[2,true,eth/10n,1n])
 await send(trade,eth/10n)
 await send(m.call('MarsRouter','trade',[2,false,eth/20n,1n]),0n)
 await send(m.call('MarsRouter','remove',[2,q.liquidity]),0n)
 assert.equal((await test.read(router,'state',[2]))[2],0n)
 console.log('PASS native MARS atomic creation, deposits, exact amounts, refunds, both swap directions, removal and 3 rollbacks')
 await click('about');put('router',t.a);await click('verify')
 assert.match($('message').textContent,/differs/)
 put('router',router);await click('verify');await until(()=>btn('details:0'))
 await click('details:0')
 assert($('main').textContent.includes('MARS / RED'))
 await click('launch');put('name','Test Asset');put('symbol','UNIT');put('supply','125')
 await click('prepareToken')
 const created=await send(JSON.parse($('plan').textContent).data,0n,me,null)
 assert.equal(BigInt(await rpc('eth_call',{to:created,data:'0x18160ddd'},'latest')),125n*eth)
 await click('close');await click('stake');put('stakingAsset',created);put('budget','5')
 await click('vault');const vault=await send(JSON.parse($('plan').textContent).data,0n,me,null)
 assert.equal(BigInt(await rpc('eth_call',{to:vault,data:m.call('RewardVault','asset')},'latest')),BigInt(created))
 await click('close');await click('bridge');assert($('main').textContent.includes('No verified routes'))
 env.emit('chainChanged','0x1')
 await until(()=>$('network').textContent.includes('switch'))
 env.emit('accountsChanged',[]);await until(()=>$('connect').textContent.includes('Connect wallet')&&$('chain').textContent.includes('Block'))
 assert.deepEqual(errors,[])
 assert(events.every(v=>/^eth_(chainId|getBalance|blockNumber|call|getCode)$/.test(v)))
 console.log('PASS provider discovery, account change, balance, verified token and router, full-width detail view, launch and vault data')
 w.close();await test.close()
}
run().then(()=>process.exit(0)).catch(e=>{console.error(e.message,String(e.stack).slice(-850));process.exit(1)})