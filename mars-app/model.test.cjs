"use strict"
const test = require("node:test")
const assert = require("node:assert/strict")
const {routes,parseUnits,formatUnits,bridge,quote} = require("./web/model.js")
for(const r of routes) test(r.remote+" "+r.asset+" round trip",()=>{
  const n=parseUnits("1.123456",r.decimals)
  assert.equal(formatUnits(n,r.decimals),"1.123456")
  const locked=bridge({},r.key,false,n)
  assert.throws(()=>bridge(locked,r.key,true,n+1n))
  assert.throws(()=>bridge(locked,(r.key+1)%routes.length,true,n))
  const returned=bridge(locked,r.key,true,n)
  assert.equal(returned[r.key],0n)
  assert.throws(()=>bridge(returned,r.key,true,1n))
})
test("reject invalid inputs",()=>{
  for(const bad of ["-1","1e9","0","", "0.0000001","NaN"]) assert.throws(()=>parseUnits(bad,6))
})
test("V2 rounds down and reserves remain positive",()=>{
  assert.equal(quote(1000n,10000n,20000n),1813n)
  assert.throws(()=>quote(1n,0n,1n))
  assert.throws(()=>quote(1n,1000n,1n))
})
