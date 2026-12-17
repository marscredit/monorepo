'use strict'
// One-shot, static-only Railway release. No linked project or prior service is reused.
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {execFileSync} = require('node:child_process')
const {createHash} = require('node:crypto')
const dns = require('node:dns').promises
const assert = require('node:assert/strict')
const service = 'mars-bridge-sim'
const host = 'app.marscredit.xyz'
const expected = {
  'index.html':'49282b43cca99997e040a7b34261e600c61914b8',
  'model.js':'e48c8f68c31af882ff1bb6702ab7705b3c45dd45',
  'ui.js':'b0b93ef096188c3e802a1510bca0223f0f784dda'
}
const conf = `server {
  listen 8080;
  server_name _;
  root /usr/share/nginx/html;
  add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src https://marscredit.xyz; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" always;
  add_header X-Content-Type-Options nosniff always;
  add_header Referrer-Policy no-referrer always;
  add_header X-Robots-Tag "noindex, nofollow" always;
  add_header Cache-Control "no-store" always;
  location = /healthz { default_type text/plain; return 200 'simulation-only'; }
  location = / { try_files /index.html =404; }
  location = /index.html { }
  location = /model.js { }
  location = /ui.js { }
  location / { return 404; }
}`
function stage(dir){
  for(const [name,sha] of Object.entries(expected)){
    const bytes=fs.readFileSync(path.join(__dirname,'web',name))
    const actual=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
    assert.equal(actual,sha,'Unreviewed file '+name)
    fs.writeFileSync(path.join(dir,name),bytes)
  }
  fs.writeFileSync(path.join(dir,'app.conf'),conf)
  fs.writeFileSync(path.join(dir,'Dockerfile'),`FROM nginx:stable-alpine
COPY app.conf /etc/nginx/conf.d/default.conf
COPY index.html ui.js model.js /usr/share/nginx/html/
EXPOSE 8080
`)
}
function checkTarget(status,scope){
  assert.equal(status.name,'mars base 01','Unexpected project')
  assert.ok(scope?.projectId && scope.environmentId && status.id===scope.projectId,'Wrong project token')
  assert.ok(status.environments.edges.some(e=>e.node.id===scope.environmentId && e.node.name==='production'),'Wrong environment')
  assert.ok(!status.services.edges.some(e=>e.node.name===service),'Service exists. Do not overwrite it.')
  assert.ok(!JSON.stringify(status).includes(host),'Hostname already attached. Stop before changing anything.')
}
async function lookup(fn,name){
  try{return await fn(name)}
  catch(e){if(['ENOTFOUND','ENODATA'].includes(e.code))return [];throw e}
}
async function checkLive(base,dir){
  const get=async p=>fetch(base+p,{redirect:'error',signal:AbortSignal.timeout(10000)})
  const health=await get('/healthz')
  assert.equal(await health.text(),'simulation-only')
  for(const name of Object.keys(expected)){
    const r=await get(name==='index.html'?'/':'/'+name)
    assert.equal(r.status,200)
    assert.ok(r.headers.get('content-security-policy')?.includes("connect-src 'none'"))
    assert.ok(Buffer.from(await r.arrayBuffer()).equals(fs.readFileSync(path.join(dir,name))))
  }
  for(const p of ['/api','/rpc','/.env'])assert.equal((await get(p)).status,404)
  console.log('Verified HTTPS, exact files, CSP and closed API paths',base)
}
async function waitLive(base,dir,tries){
  for(let i=0;i<tries;i++){
    try{await checkLive(base,dir);return true}catch{}
    if(i<tries-1)await new Promise(r=>setTimeout(r,5000))
  }
  return false
}
async function release(dir){
  stage(dir)
  console.log('Verified three pinned simulator files')
  if(process.argv.includes('--check'))return
  console.log('Zone nameservers',await dns.resolveNs('marscredit.xyz'))
  const targets=await Promise.all([dns.resolveCname,dns.resolve4,dns.resolve6].map(fn=>lookup(fn.bind(dns),host)))
  console.log('Existing app DNS',targets)
  if(targets.flat().length){
    if(await waitLive('https://'+host,dir,1))return
    throw Error('Existing DNS record requires review. No changes made.')
  }
  let token=process.env.RAILWAY_TOKEN
  if(!token && process.platform==='darwin'){
    try{token=execFileSync('/usr/bin/security',['find-generic-password','-a',os.userInfo().username,'-s','Liquidity-Railway','-w'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()}catch{}
  }
  if(!token)throw Error('No Railway project credential is configured in this runner.')
  const r=await fetch('https://backboard.railway.com/graphql/v2',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','Project-Access-Token':token},body:JSON.stringify({query:'query { projectToken { projectId environmentId } }'})})
  const scope=(await r.json()).data?.projectToken
  if(!r.ok||!scope)throw Error('Project-token verification failed.')
  function cli(...args){
    try{return execFileSync('railway',args,{cwd:dir,env:{PATH:process.env.PATH,HOME:os.homedir(),CI:'true',RAILWAY_TOKEN:token},encoding:'utf8',timeout:240000,maxBuffer:16000000,stdio:['ignore','pipe','pipe']})}
    catch{throw Error('Railway '+args[0]+' failed. Inspect service inventory before retrying.')}
  }
  const status=JSON.parse(cli('status','--json'))
  checkTarget(status,scope)
  console.log('Confirmed mars base 01 production. Creating only',service)
  cli('add','--service',service,'--variables','PORT=8080','--json')
  const args=['--service',service,'--environment','production']
  const raw=cli('domain',...args,'--port','8080','--json')
  const domains=[...new Set(raw.match(/[a-zA-Z0-9-]+\.up\.railway\.app\b/g)||[])]
  assert.equal(domains.length,1,'Unexpected domain response')
  const base='https://'+domains[0]
  console.log('Preview URL',base)
  cli('up',...args,'--ci','--message','Mars Credit simulator d9e4b7e')
  if(!await waitLive(base,dir,36))throw Error('Cannot verify preview. Custom domain left unchanged.')
  const records=cli('domain',host,...args,'--port','8080','--json')
  console.log('Custom domain DNS instructions',records)
  if(!await waitLive('https://'+host,dir,3))console.log('Custom hostname pending DNS or TLS')
}
if(require.main===module){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mars-app-'))
  release(dir).catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}))
}
module.exports={stage,checkTarget}
