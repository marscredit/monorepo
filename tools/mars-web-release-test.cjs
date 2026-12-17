'use strict'
const {inspect,stage}=require('./mars-web-release.cjs')
const assert=require('node:assert/strict')
const {mkdtempSync,readdirSync,rmSync}=require('node:fs')
const {join}=require('node:path')
const {tmpdir}=require('node:os')
const status={name:'test',environments:{edges:[{node:{name:'production',id:'prod'}}]},services:{edges:[{node:{name:'node2'}}]}}
inspect(status,'test','prod')
assert.throws(()=>inspect(status,'other','prod'))
assert.throws(()=>inspect(status,'test','dev'))
assert.throws(()=>inspect({...status,services:null},'test','prod'))
for(const name of ['mars-network','mars-pool-web']){
 assert.throws(()=>inspect({...status,services:{edges:[{node:{name}}]}},'test','prod'))
}
const dir=mkdtempSync(join(tmpdir(),'stage-test-'))
try{
 stage(dir)
 assert.deepEqual(readdirSync(dir).sort(),['Dockerfile','public-apps'])
 assert.deepEqual(readdirSync(join(dir,'public-apps')).sort(),['app.js','index.html','mars.svg','network.cjs','server.cjs','style.css'])
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('Target checks and isolated web upload passed')
