'use strict'
// Run from a trusted checkout on a Mac with the Railway project token in Keychain.
// No pool coordinator, Git metadata or local credentials enter the upload directory.
const {execFileSync}=require('node:child_process')
const {join}=require('node:path')
const {tmpdir,userInfo}=require('node:os')
const {mkdtempSync,rmSync,copyFileSync,mkdirSync}=require('node:fs')
const roles={network:'mars-network',pool:'mars-pool-web'}
class ReleaseError extends Error {}
function check(ok,message){if(!ok)throw new ReleaseError(message)}
function inspect(status,expected,envId){
 check(expected&&status.name===expected,'Unexpected project')
 const environments=status.environments?.edges?.map(e=>e.node)||[]
 check(environments.some(e=>e.id===envId&&e.name==='production'),'Token is outside production')
 check(Array.isArray(status.services?.edges),'Unknown Railway service response')
 const services=status.services.edges.map(e=>e.node)
 check(!services.some(s=>Object.values(roles).includes(s.name)),'Service name in use. Inspect existing deployment before continuing.')
}
function stage(dir){
 mkdirSync(join(dir,'public-apps'))
 for(const file of ['index.html','mars.svg','style.css','app.js','network.cjs','server.cjs']){
  copyFileSync(join(__dirname,'../public-apps',file),join(dir,'public-apps',file))
 }
 copyFileSync(join(__dirname,'../Dockerfile.mars-public'),join(dir,'Dockerfile'))
}
async function main(){
 const [mode,expected]=process.argv.slice(2)
 check(['--check','--deploy'].includes(mode)&&expected,'Supply --check or --deploy and the exact project name')
 const dir=mkdtempSync(join(tmpdir(),'mars-public-'))
 try{
  stage(dir)
  const token=execFileSync('/usr/bin/security',['find-generic-password','-a',userInfo().username,'-s','Liquidity-Railway','-w'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  check(token.length>10,'Project token unavailable')
  const env={HOME:process.env.HOME,PATH:process.env.PATH,RAILWAY_TOKEN:token,CI:'true'}
  function railway(...args){
   try{return execFileSync('railway',args,{env,cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:180000,maxBuffer:8000000})}
   catch{throw new ReleaseError('Railway '+args[0]+' failed. Check service inventory before any retry.')}
  }
  const auth=await fetch('https://backboard.railway.com/graphql/v2',{method:'POST',redirect:'error',headers:{'Project-Access-Token':token,'Content-Type':'application/json'},body:JSON.stringify({query:'query { projectToken { projectId environmentId } }'}),signal:AbortSignal.timeout(15000)})
  const scope=(await auth.json()).data?.projectToken
  check(auth.ok&&scope?.projectId&&scope.environmentId,'Project authentication failed')
  const status=JSON.parse(railway('status','--json'))
  check(status.id===scope.projectId,'Project ID mismatch')
  inspect(status,expected,scope.environmentId)
  console.log('Verified target and unused names',expected,'production',Object.values(roles))
  if(mode==='--check')return
  const urls={}
  for(const [role,name] of Object.entries(roles)){
   railway('add','--service',name,'--variables','APP_ROLE='+role,'--json')
   const raw=railway('domain','--service',name,'--json')
   const domains=[...new Set(raw.match(/[a-zA-Z0-9-]+\.up\.railway\.app\b/g)||[])]
   check(domains.length===1,'Unrecognized generated domain for '+name)
   urls[role]='https://'+domains[0]
   console.log(name,urls[role])
  }
  for(const name of Object.values(roles)){
   const target=['--project',scope.projectId,'--environment',scope.environmentId,'--service',name]
   railway('variable','set',...target,'--skip-deploys','NETWORK_URL='+urls.network,'POOL_URL='+urls.pool)
   railway('up',...target,'--ci')
  }
  for(const [role,url] of Object.entries(urls)){
   let good=false
   for(let n=0;n<24&&!good;n++){
    try{
     const state=await (await fetch(url+'/status.json',{signal:AbortSignal.timeout(5000)})).json()
     good=state.role===role&&state.networkUrl===urls.network&&state.poolUrl===urls.pool&&
      (role==='pool'||(!state.error&&Math.abs(Date.now()-state.network.rows[0].time*1000)<90000))
    }catch{}
    if(!good)await new Promise(r=>setTimeout(r,5000))
   }
   check(good,'Live check failed for '+role)
  }
  console.log('Both roles verified. Solo campaign',urls.network+'/mine')
 }finally{rmSync(dir,{recursive:true,force:true})}
}
module.exports={inspect,stage}
if(require.main===module)main().catch(e=>{console.error(e instanceof ReleaseError?e.message:'Release halted. Check Keychain, Railway connectivity and CLI response format.');process.exitCode=1})
