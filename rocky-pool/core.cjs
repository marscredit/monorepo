'use strict'
const H=/^0x[0-9a-f]{64}$/,N=/^0x[0-9a-f]{16}$/
function valid(pattern,value){return typeof value==='string'&&pattern.test(value)}
function demand(ok){if(!ok)throw Error('Invalid or unavailable work')}
function address(s){
 demand(typeof s==='string'&&/^0x[0-9a-fA-F]{40}(\.[\w-]{1,32})?$/.test(s))
 const a=s.split('.')[0].toLowerCase()
 demand(a!=='0x'+'0'.repeat(40))
 return a
}
async function job(local,ref,payout,shareTarget,now=Date.now()){
 const rpc=(f,n)=>f('eth_getBlockByNumber',['0x'+n.toString(16),false])
 const [chain,peerChain,sync,peers,coinbase,head,remote,work]=await Promise.all([
  local('eth_chainId'),ref('eth_chainId'),local('eth_syncing'),local('net_peerCount'),local('eth_coinbase'),
  local('eth_getBlockByNumber',['latest',false]),ref('eth_getBlockByNumber',['latest',false]),local('eth_getWork')])
 demand(Number(chain)===110110&&Number(peerChain)===110110&&sync===false&&Number(peers)>=2&&address(coinbase)===payout)
 const height=Number(head.number),other=Number(remote.number)
 demand(Number.isSafeInteger(height)&&Number.isSafeInteger(other)&&Math.abs(height-other)<=3&&height>7624628)
 for(const b of [head,remote])demand(Math.abs(Number(b.timestamp)*1000-now)<30000&&valid(H,b.hash))
 const common=Math.min(height,other)
 const [a,b]=await Promise.all([rpc(local,common),rpc(ref,common)])
 demand(Number(a.number)===common&&Number(b.number)===common&&valid(H,a.hash)&&a.hash===b.hash)
 demand((height!==common||a.hash===head.hash)&&(other!==common||b.hash===remote.hash))
 demand(Array.isArray(work)&&work.length===4&&work.slice(0,3).every(x=>valid(H,x))&&Number(work[3])===height+1&&BigInt(work[2])>0n)
 const target=BigInt(work[2])>shareTarget?BigInt(work[2]):shareTarget
 return {work:[work[0],work[1],'0x'+target.toString(16).padStart(64,'0'),work[3]],height:height+1,parent:head.hash,network:BigInt(work[2]),target,at:now}
}
async function checkpoint(a,b,pin){
 demand(valid(H,pin))
 for(const f of [a,b]){
  const block=await f('eth_getBlockByNumber',['0x'+(7624628).toString(16),false])
  demand(block?.hash===pin&&Number(block.number)===7624628)
 }
}
async function verify(j,args,hash){
 demand(Array.isArray(args)&&args.length===3)
 const [nonce,header,mix]=args
 demand(valid(N,nonce)&&header===j.work[0]&&valid(H,mix))
 const [result,digest,seed]=await hash(Math.floor(j.height/30000),header,nonce)
 demand(valid(H,result)&&digest===mix&&seed===j.work[1]&&BigInt(result)<=j.target)
 return BigInt(result)<=j.network
}
function allocate(reward,shares){
 demand(typeof reward==='bigint'&&reward>=0n&&shares.length>0)
 const totals=new Map()
 let sum=0n
 for(const s of shares){
  const a=address(s.address),target=BigInt(s.target)
  demand(target>0n&&target<2n**256n)
  const weight=(1n<<256n)/(target+1n)
  totals.set(a,(totals.get(a)||0n)+weight);sum+=weight
 }
 const rows=[...totals].sort().map(([a,w])=>({address:a,amount:reward*w/sum}))
 return {rows,dust:reward-rows.reduce((n,x)=>n+x.amount,0n)}
}
module.exports={job,verify,address,allocate,checkpoint,demand}
