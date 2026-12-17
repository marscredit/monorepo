'use strict'
const {sample}=require('./network.cjs')
const http=require('node:http')
const {readFileSync}=require('node:fs')
const {timingSafeEqual}=require('node:crypto')
const role=process.env.APP_ROLE||'network'
if(!['pool','network'].includes(role))throw Error('Invalid APP_ROLE')
const assets=new Map(['index.html','mars.svg','style.css','app.js'].map(f=>['/'+f,readFileSync(__dirname+'/'+f)]))
function rpc(url){
 if(new URL(url).protocol!=='https:')throw Error('HTTPS required')
 return async(method,params)=>{
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:1,jsonrpc:'2.0',method,params}),signal:AbortSignal.timeout(4500),redirect:'error'})
  if(!r.ok)throw Error('RPC failed')
  const body=await r.json()
  if(body.error||body.id!==1||body.result==null)throw Error('RPC failed')
  return body.result
 }
}
const primary=rpc(process.env.MARS_RPC_PRIMARY||'https://rpc.marscredit.xyz')
const compare=process.env.MARS_RPC_COMPARE
let network=null,pool=null,error=false
async function poll(){
 try{network=await sample(primary,compare&&compare!==(process.env.MARS_RPC_PRIMARY||'https://rpc.marscredit.xyz')?rpc(compare):null);error=false}
 catch{error=true;console.error(JSON.stringify({event:'sample_failed'}))}
 setTimeout(poll,20000)
}
const token=process.env.TELEMETRY_TOKEN
async function ingest(req){
 if(role!=='pool'||!token||token.length<32)return 404
 const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+token)
 if(a.length!==b.length||!timingSafeEqual(a,b))return 403
 let s=''
 for await(const chunk of req){s+=chunk;if(s.length>2048)return 413}
 const {time,workers,shares,candidates}=JSON.parse(s)
 if(![time,workers,shares,candidates].every(n=>Number.isSafeInteger(n)&&n>=0)||Math.abs(Date.now()-time)>60000||time<=(pool?.time??0))return 400
 pool={time,workers,shares,candidates}
 return 204
}
async function handle(req,res){
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 const send=(status,type,body)=>{res.writeHead(status,{'Content-Type':type});res.end(body)}
 try{
 const {pathname:path,search}=new URL(req.url,'http://localhost')
 // Enable only after verifying the three canonical pages in production.
 if(process.env.MARS_REDIRECT_TO_MAIN==='1'&&['/','/mine','/network','/pool'].includes(path)){
  const destination=path==='/'?'/'+role:path==='/mine'?'/start-mining':path
  res.writeHead(308,{Location:'https://marscredit.xyz'+destination+search})
  return res.end()
 }
 if(path==='/telemetry'&&req.method==='POST')return send(await ingest(req),'text/plain','')
 if(req.method!=='GET'&&req.method!=='HEAD')return send(405,'text/plain','')
 if(path==='/healthz')return send(200,'text/plain','ok')
 if(path==='/status.json')return send(200,'application/json',JSON.stringify({role,networkUrl:process.env.NETWORK_URL||null,poolUrl:process.env.POOL_URL||null,network,error,pool:pool&&Date.now()-pool.time<90000?pool:null,now:Date.now()}))
 const asset=['/','/mine','/network','/pool'].includes(path)?'/index.html':path
 if(!assets.has(asset))return send(404,'text/plain','Not found')
 send(200,asset.endsWith('svg')?'image/svg+xml':asset.endsWith('css')?'text/css':asset.endsWith('js')?'text/javascript':'text/html; charset=utf-8',assets.get(asset))
 }catch{send(400,'text/plain','Invalid request')}
}
module.exports={handle}
if(require.main===module){
const server=http.createServer(handle)
server.requestTimeout=10000
server.listen(Number(process.env.PORT??3000),process.env.BIND_HOST||'0.0.0.0',()=>console.log(JSON.stringify({event:'started',role,port:server.address().port})))
process.on('SIGTERM',()=>server.close(()=>process.exit(0)))
if(role==='network'&&process.env.MARS_REDIRECT_TO_MAIN!=='1')poll()
}
