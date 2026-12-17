'use strict'
const {spawn}=require('node:child_process')
const {once}=require('node:events')
async function readyPort(child){
 const abort=new AbortController()
 child.once('exit',()=>abort.abort(Error('Server exited before startup')))
 const [ready]=await once(child.stdout,'data',{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(5000)])})
 return JSON.parse(ready.toString()).port
}
const assert=require('node:assert/strict')
async function run(){
 const token=require('node:crypto').randomBytes(32).toString('hex')
 const child=spawn(process.execPath,[__dirname+'/server.cjs'],{env:{...process.env,APP_ROLE:'pool',MARS_REDIRECT_TO_MAIN:'0',PORT:'0',BIND_HOST:'127.0.0.1',TELEMETRY_TOKEN:token}})
 try{
  const port=await readyPort(child)
  const get=(p,opts)=>fetch('http://127.0.0.1:'+port+p,opts)
  for(const p of ['/','/mine','/pool','/network','/healthz','/app.js','/style.css'])assert.equal((await get(p)).status,200)
  const icon=await get('/mars.svg')
  assert.equal(icon.headers.get('content-type'),'image/svg+xml')
  assert.match(await icon.text(),/⭕/)
  const html=await (await get('/mine')).text()
  assert.match(html,/class="mark" aria-hidden="true">⭕/)
  assert.match(html,/rel="icon" href="\/mars.svg"/)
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

async function testCopy(){
 const button={textContent:'Copy ⭕ for social posts'}
 let copied,reset
 const context={
  location:{pathname:'/mine'},document:{getElementById:id=>id==='copy'?button:{checkValidity:()=>false},querySelector:()=>null,body:{dataset:{links:true}}},
  navigator:{clipboard:{writeText:async value=>{copied=value}}},
  setTimeout:fn=>{reset=fn},clearTimeout(){},setInterval(){}
 }
 require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname+'/app.js','utf8'),context)
 await button.onclick()
 assert.equal(copied,'⭕')
 assert.equal(button.textContent,'⭕ Copied')
 reset()
 assert.equal(button.textContent,'Copy ⭕ for social posts')
 delete context.navigator.clipboard
 await button.onclick()
 assert.equal(button.textContent,'Select and copy ⭕')
}
testCopy().catch(e=>{console.error(e);process.exitCode=1})

async function testRedirects(role){
 process.env.MARS_REDIRECT_TO_MAIN='1'
 process.env.APP_ROLE=role
 delete require.cache[require.resolve('./server.cjs')]
 const {handle}=require('./server.cjs')
 for(const [path,target] of [['/','/'+role],['/mine?ref=old','/start-mining?ref=old'],['/pool','/pool'],['/network','/network']]){
  for(const method of ['GET','HEAD']){
   let result
   await handle({url:path,method},{setHeader(){},writeHead(status,headers){result={status,headers}},end(){}})
   assert.deepEqual(result,{status:308,headers:{Location:'https://marscredit.xyz'+target}})
  }
 }
}
testRedirects('pool').then(()=>testRedirects('network')).catch(e=>{console.error(e);process.exitCode=1})
