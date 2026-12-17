'use strict'
const {checkTarget,stage}=require('./release.cjs')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const test=require('node:test')
test('Only pinned static files are staged and the browser cannot contact APIs',()=>{
  const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'mars-sim-check-'))
  try{
    stage(dir)
    assert.deepEqual(fs.readdirSync(dir).sort(),['Dockerfile','app.conf','index.html','model.js','ui.js'])
    assert.match(fs.readFileSync(dir+'/app.conf','utf8'),/connect-src 'none'/)
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
})
test('Require the correct production target and prevent overwrites',()=>{
  const data={name:'mars base 01',id:'1',environments:{edges:[{node:{id:'2',name:'production'}}]},services:{edges:[]}}
  const scope={projectId:'1',environmentId:'2'}
  checkTarget(data,scope)
  for(const diff of [{id:'3'},{name:'not mars'},{environments:{edges:[]}},{services:{edges:[{node:{name:'mars-bridge-sim'}}]}},{domains:['app.marscredit.xyz']}])
    assert.throws(()=>checkTarget({...data,...diff},scope))
})
