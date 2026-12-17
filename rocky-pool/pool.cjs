'use strict'
const net=require('node:net')
const {spawn}=require('node:child_process')
const {DatabaseSync}=require('node:sqlite')
const {createInterface}=require('node:readline')
const {address,demand,job,checkpoint,verify}=require('./core.cjs')
const env=process.env
if(env.RAILWAY_ENVIRONMENT_ID||env.RAILWAY_PROJECT_ID)throw Error('Pool must run off Railway')
const payout=address(env.POOL_ADDRESS),pin=env.CHECKPOINT_HASH
const target=(1n<<256n)/BigInt(env.SHARE_DIFFICULTY||'1000000')-1n
demand(target>0n&&target<(1n<<256n))
const localUrl=new URL(env.NODE_RPC||'http://127.0.0.1:8545')
demand(localUrl.hostname==='127.0.0.1'&&localUrl.protocol==='http:')
function rpc(url){
 return async(method,params=[])=>{
  const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(2400),redirect:'error'})
  const x=await r.json()
  demand(r.ok&&x.id===1&&!x.error&&x.result!=null)
  return x.result
 }
}
const local=rpc(localUrl),ref=rpc('https://rpc.marscredit.xyz')
process.umask(0o077)
const db=new DatabaseSync('shares.sqlite')
db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS shares (header TEXT, nonce TEXT, mix TEXT, address TEXT, height INTEGER, parent TEXT, target TEXT, time INTEGER, state TEXT, PRIMARY KEY(header,nonce))')
const record=db.prepare('INSERT OR IGNORE INTO shares VALUES(?,?,?,?,?,?,?,?,?)')
const update=db.prepare('UPDATE shares SET state=? WHERE header=? AND nonce=?')
const verifier=spawn(__dirname+'/verify',[],{stdio:['pipe','pipe','inherit']})
let pending=null,current=null,checked=0,stopping=false
verifier.on('error',()=>process.exit(1))
verifier.on('exit',()=>process.exit(stopping?0:1))
createInterface({input:verifier.stdout}).on('line',line=>{
 if(!pending)process.exit(1)
 const p=pending;pending=null;clearTimeout(p.timer)
 p.resolve(line.split(' ').map(x=>'0x'+x))
})
function hash(epoch,h,n){
 demand(!pending)
 return new Promise(resolve=>{
  pending={resolve,timer:setTimeout(()=>verifier.kill(),30000)}
  verifier.stdin.write(epoch+' '+h.slice(2)+' '+n.slice(2)+'\n')
 })
}
async function poll(){
 try{
  if(Date.now()-checked>60000){await checkpoint(local,ref,pin);checked=Date.now()}
  current=await job(local,ref,payout,target)
 }catch{
  if(current||!checked)console.error(JSON.stringify({event:'work_offline'}))
  current=null
 }
 setTimeout(poll,650)
}
function ready(j){return j&&current&&current.work[0]===j.work[0]&&current.parent===j.parent&&Date.now()-current.at<4000&&Date.now()-checked<65000}
const workers=new Set()
const server=net.createServer(socket=>{
 socket.setTimeout(90000,()=>socket.destroy())
 socket.on('error',()=>socket.destroy())
 socket.on('close',()=>workers.delete(socket))
 let worker,buffer='',busy=false,issued,windowStart=0,count=0
 function reply(id,result,error=null){
  if(socket.writableLength>65536)return socket.destroy()
  socket.write(JSON.stringify({id,jsonrpc:'2.0',result,error})+'\n')
 }
 async function handle(line){
  let id=null
  try{
   const m=JSON.parse(line)
   demand(Number.isSafeInteger(m.id));id=m.id
   if(m.method==='eth_submitLogin'){
    demand(!worker)
    worker=address(m.params[0]);workers.add(socket);return reply(id,true)
   }
   demand(worker)
   if(m.method==='eth_getWork'){
    demand(ready(current));issued=current;return reply(id,issued.work)
   }
   if(m.method==='eth_submitHashrate')return reply(id,true)
   const j=issued
   demand(m.method==='eth_submitWork'&&!busy&&ready(j))
   busy=true
   try{
    const candidate=await verify(j,m.params,hash)
    demand(ready(j))
    const [nonce,h,mix]=m.params
    const state=candidate?(env.SUBMIT_BLOCKS==='yes'?'pending':'test'):'share'
    demand(record.run(h,nonce,mix,worker,j.height,j.parent,String(j.target),Date.now(),state).changes===1)
    if(state==='pending'){
     let outcome='unknown'
     try{
      const fresh=await job(local,ref,payout,target)
      if(fresh.work[0]!==h||fresh.parent!==j.parent||!ready(j))outcome='stale'
      else outcome=(await local('eth_submitWork',m.params))===true?'submitted':'rejected'
     }finally{update.run(outcome,h,nonce)}
     if(outcome!=='submitted')return reply(id,false)
    }
    reply(id,true)
   }finally{busy=false}
  }catch{reply(id,false,{code:-32000,message:'Invalid, busy or stale work'})}
 }
 socket.on('data',chunk=>{
  buffer+=chunk.toString()
  if(buffer.length>8192)return socket.destroy()
  let i
  while((i=buffer.indexOf('\n'))>=0){
   if(Date.now()-windowStart>1000){count=0;windowStart=Date.now()}
   if(++count>25)return socket.destroy()
   const line=buffer.slice(0,i);buffer=buffer.slice(i+1)
   void handle(line)
  }
 })
})
server.maxConnections=32
server.listen(3333,'127.0.0.1',()=>console.log(JSON.stringify({event:'loopback_ready',submission:env.SUBMIT_BLOCKS==='yes'})))
poll()
if(env.TELEMETRY_URL){
 const u=new URL(env.TELEMETRY_URL)
 demand(u.protocol==='https:'&&u.pathname==='/telemetry'&&env.TELEMETRY_TOKEN?.length>=32)
 setInterval(async()=>{
  try{
   if(!ready(current))return
   const totals=db.prepare("SELECT count(*) shares, coalesce(sum(state!='share'),0) candidates FROM shares").get()
   const r=await fetch(u,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),headers:{Authorization:'Bearer '+env.TELEMETRY_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({time:Date.now(),workers:workers.size,...totals})})
   demand(r.ok)
  }catch{console.error(JSON.stringify({event:'telemetry_failed'}))}
 },30000)
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stopping=true;server.close();verifier.kill()})
