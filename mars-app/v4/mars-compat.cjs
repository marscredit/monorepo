'use strict'
// Read-only compatibility check on the live chain. No wallet or project credentials.
const {contracts,factors}=require('./dist/market.json')
const math=require('./market')(contracts,factors)
const endpoint='https://rpc.marscredit.xyz'
const {strict:assert}=require('node:assert')
let seq=0
async function read(method,params=[]){
 assert(['eth_chainId','eth_call','eth_getBlockByNumber'].includes(method))
 const id=++seq
 const r=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
   headers:{'Content-Type':'application/json'},body:JSON.stringify({id,method,params,jsonrpc:'2.0'})})
 if(!r.ok)throw Error('HTTP '+r.status)
 const j=await r.json()
 if(j.id!==id||j.error)throw Error('RPC '+String(j.error?.message||'invalid response').slice(0,130))
 return j.result
}
async function run(){
 assert.equal(Number(await read('eth_chainId')),110110)
 const b=await read('eth_getBlockByNumber',['latest',false])
 console.log('Mars block',Number(b.number),'gas limit',Number(b.gasLimit))
 const a='0x'+'1'.repeat(40),f='0x'+'2'.repeat(40)
 let failures=0
 for(const [key,args] of [
  ['FixedSupplyToken',[{text:'Compatibility check'},{text:'CHECK'},1n]],
  ['PoolManager',[a]],['HookFactory',[]],['MarsRouter',[a,f]],['RewardVault',[a,1,30]]
 ]){
   try{
   const data=math.call(key,'constructor',args)
   const result=await read('eth_call',[{from:a,data,gas:b.gasLimit},b.number])
   if(!math.match(key,result))throw Error(key+' bytecode mismatch')
   console.log('PASS live eth_call constructor',key,'block',Number(b.number),'runtime bytes',(result.length-2)/2)
   }catch(e){failures++;console.error('Constructor check failed',key,e.message)}
 }
 assert.equal(failures,0)
}
run().catch(e=>{console.error('RPC compatibility check incomplete',e.message);process.exitCode=1})
