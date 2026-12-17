'use strict'
const NETWORK=110110
const hex=v=>typeof v==='string' && /^0x[0-9a-f]+$/i.test(v)
const hash=v=>hex(v)&&v.length===66
const tag=n=>'0x'+n.toString(16)
function block(x,n){
 if(!x||!hex(x.number)||!hex(x.timestamp)||!hex(x.difficulty)||!hash(x.hash)||!hash(x.parentHash)||!/^0x[a-f0-9]{40}$/i.test(x.miner))throw Error('invalid header')
 const height=Number(x.number),time=Number(x.timestamp)
 if(!Number.isSafeInteger(height)||!Number.isSafeInteger(time)||(n!==undefined&&height!==n))throw Error('wrong height')
 return {height,time,id:x.hash.toLowerCase(),parent:x.parentHash.toLowerCase(),miner:x.miner.toLowerCase(),transactions:x.transactions?.length??null,difficulty:BigInt(x.difficulty).toString()}
}
async function sample(call,second,now=Date.now()){
 const read=async (fn,n)=>block(await fn('eth_getBlockByNumber',[n===undefined?'latest':tag(n),false]),n)
 if(Number(await call('eth_chainId',[]))!==NETWORK)throw Error('wrong chain')
 const first=await read(call)
 const rows=[first]
 for(let i=1;i<12;i+=4){
  const part=await Promise.all(Array.from({length:Math.min(4,12-i)},(_,j)=>read(call,first.height-i-j)))
  for(const x of part){
   if(rows.at(-1).parent!==x.id||rows.at(-1).time<=x.time)throw Error('inconsistent sample')
   rows.push(x)
  }
 }
 let agreement='Single source'
 const checks=[]
 if(second){
  agreement='Unverified'
  try{
   if(Number(await second('eth_chainId',[]))!==NETWORK)throw Error('wrong chain')
   const other=await read(second)
   for(const height of [...new Set([7624627,7624628,Math.min(other.height,first.height)-24])]){
    const [a,b]=await Promise.all([read(call,height),read(second,height)])
    checks.push({height,match:a.id===b.id})
    if(a.id!==b.id)agreement='Mismatch'
   }
   if(agreement!=='Mismatch')agreement=Math.abs(first.height-other.height)>24||Math.abs(other.time-now/1000)>90?'Peer behind or stale':'Samples match'
  }catch{}
 }
 const seconds=first.time-rows.at(-1).time
 return {rows,asOf:now,agreement,checks,interval:seconds/11,hashrate:Number(rows.slice(0,-1).reduce((sum,b)=>sum+BigInt(b.difficulty),0n))/seconds,beneficiaries:new Set(rows.map(x=>x.miner)).size}
}
module.exports={sample,block,tag}
