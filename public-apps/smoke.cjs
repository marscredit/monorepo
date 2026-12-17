'use strict'
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const assert=require('node:assert/strict')
async function run(){
 const token=require('node:crypto').randomBytes(32).toString('hex')
 const child=spawn(process.execPath,[__dirname+'/server.cjs'],{env:{...process.env,APP_ROLE:'pool',PORT:'0',BIND_HOST:'127.0.0.1',TELEMETRY_TOKEN:token}})
 try{
  const [ready]=await once(child.stdout,'data',{signal:AbortSignal.timeout(5000)})
  const get=(p,opts)=>fetch('http://127.0.0.1:'+JSON.parse(ready.toString()).port+p,opts)
  for(const p of ['/','/mine','/pool','/network','/healthz','/app.js','/style.css'])assert.equal((await get(p)).status,200)
  assert.equal((await get('/.env')).status,404)
  const telemetry={workers:1,shares:43,candidates:0,time:Date.now()}
  const opts={method:'POST',body:JSON.stringify({...telemetry,secret:'exclude'})}
  assert.equal((await get('/telemetry',opts)).status,403)
  opts.headers={authorization:'Bearer '+token}
  assert.equal((await get('/telemetry',opts)).status,204)
  assert.equal((await get('/telemetry',opts)).status,400)
  const result=await (await get('/status.json')).json()
  assert.deepEqual(result.pool,telemetry)
  assert.equal(result.network,null)
  console.log('Pool site smoke checks passed')
 }finally{child.kill()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
