'use strict'
const {job,address,allocate,verify,checkpoint}=require('./core.cjs')
const {sample}=require('../public-apps/network.cjs')
async function test(){
 let passed=0
 function ok(b){if(!b)throw Error('assertion '+(passed+1));passed++}
 async function rejects(f){try{await f()}catch{passed++;return}throw Error('expected rejection '+(passed+1))}
 const num=n=>'0x'+n.toString(16)
 const h=n=>'0x'+n.toString(16).padStart(64,'0')
 const a='0x'+'a'.repeat(40),b='0x'+'b'.repeat(40),height=7800000,now=1800000000000
 const fake=(opts={})=>async(m,p)=>{
  if(m==='eth_getBlockByNumber'){
   const n=p[0]==='latest'?height:Number(p[0])
   return {number:num(n),timestamp:num(now/1000-(height-n)*2),hash:h(n+(opts.split===n?1:0)),parentHash:h(n-1),miner:a,difficulty:num(2000000),transactions:[]}
  }
  return {eth_syncing:opts.sync||false,eth_chainId:opts.chain||num(110110),net_peerCount:opts.peers||'0x4',eth_coinbase:a,eth_getWork:[h(1234),h(5),h(10),num(height+1)]}[m]
 }
 const j=await job(fake(),fake(),a,100n,now)
 ok(j.target===100n&&j.height===height+1)
 await checkpoint(fake(),fake(),h(7624628))
 await rejects(()=>checkpoint(fake(),fake({split:7624628}),h(7624628)))
 for(const opts of [{sync:true},{chain:'0x1'},{peers:'0x0'},{split:height}])await rejects(()=>job(fake(opts),fake(),a,100n,now))
 await rejects(()=>job(fake(),fake(),b,100n,now))
 await rejects(()=>job(fake(),fake(),a,100n,now+60000))
 const args=['0x0000000000000001',h(1234),h(7)]
 const hash=n=>async()=>[h(n),h(7),h(5)]
 ok(await verify(j,args,hash(10)))
 ok(!await verify(j,args,hash(11)))
 await rejects(()=>verify(j,args,hash(101)))
 await rejects(()=>verify(j,args,async()=>[h(1),h(11),h(5)]))
 await rejects(()=>verify(j,args,async()=>[h(1),h(7),h(6)]))
 await rejects(()=>verify(j,['0x0',h(1234),h(7)],hash(2)))
 ok(address(a+'.gpu')===a)
 await rejects(()=>address('0x'+'0'.repeat(40)))
 const shares=[a,b,b].map(address=>({address,target:'99'}))
 const result=allocate(100n,shares)
 ok(result.rows[0].amount===33n&&result.rows[1].amount===66n&&result.dust===1n)
 const data=await sample(fake(),fake(),now)
 ok(data.rows.length===12&&data.interval===2&&data.hashrate===1000000&&data.agreement==='Samples match')
 ok((await sample(fake(),null,now)).agreement==='Single source')
 ok((await sample(fake(),fake({split:7624628}),now)).agreement==='Mismatch')
 await rejects(()=>sample(fake({split:height-1}),null,now))
 await rejects(()=>sample(fake({chain:1}),null,now))
 return passed
}
test().then(n=>console.log(n+' checks passed')).catch(e=>{console.error(e);process.exitCode=1})
