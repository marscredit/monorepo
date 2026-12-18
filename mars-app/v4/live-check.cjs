'use strict'
// Public reads only. No account, project credential, transaction or signer is involved.
const origin='https://app.marscredit.xyz'
const rpc='https://rpc.marscredit.xyz'
const opts={redirect:'error',signal:AbortSignal.timeout(18000)}
async function probe(){
 const reads=await Promise.allSettled([
   fetch(origin,{...opts}).then(async r=>console.log('App HTTPS',r.status,'CSP',r.headers.get('content-security-policy'),'sha256',require('node:crypto').createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex'))),
   fetch(rpc,{...opts,method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}}).then(r=>console.log('CORS',r.status,r.headers.get('access-control-allow-origin'),r.headers.get('access-control-allow-methods'))),
   ...['eth_chainId','eth_blockNumber'].map(async method=>{
     const r=await fetch(rpc,{...opts,method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params:[]})})
     const {result}=await r.json()
     if(!/^0x[0-9a-f]+$/i.test(result))throw Error(method+' invalid')
     console.log(method,Number(result),'HTTP',r.status,'Origin',r.headers.get('access-control-allow-origin'))
     if(method==='eth_chainId'&&Number(result)!==110110)throw Error('Chain mismatch')
   }),
   fetch('https://blockscan.marscredit.xyz/api/v2/tokens?type=ERC-20',{...opts}).then(async r=>{
     console.log('Token directory',r.status)
     if(r.ok)console.log('ERC20 entries',((await r.json()).items||[]).slice(0,15).map(t=>[t.address_hash||t.address,String(t.symbol).replace(/[^A-Za-z0-9]/g,'').slice(0,12)]))
   })
 ])
 for(const x of reads)if(x.status==='rejected')console.log('Unavailable',x.reason?.cause?.code||x.reason.message)
}
probe().catch(()=>process.exitCode=1)
