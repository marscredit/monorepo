const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
async function run(){
 const browser=await chromium.launch()
 try{
  for(const width of [1440,1024,768,390]){
   const ctx=await browser.newContext({viewport:{width,height:1024}})
   const page=await ctx.newPage()
   page.setDefaultTimeout(12000)
   const errors=[],foreign=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!=='https://rpc.marscredit.xyz')foreign.push(r.url())})
   await page.addInitScript(()=>{
    window.methods=[]
    window.addEventListener('eip6963:requestProvider',()=>window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{name:'CI Wallet'},provider:{
      request:async({method})=>{
        window.methods.push(method)
        if(method==='eth_requestAccounts')return ['0x'+'5'.repeat(40)]
        if(method==='eth_chainId')return '0x1ae1e'
        if(method==='eth_blockNumber')return '0x100'
        if(method==='eth_getBalance')return '0xde0b6b3a7640000'
        throw Error('Unexpected wallet call')
      }
    }}})))
   })
   await page.goto(pathToFileURL(path.resolve('dist/market.html')).href)
   await page.evaluate(()=>document.fonts.ready)
   const click=a=>page.locator('[data-do="'+a+'"]').first().click()
   await page.screenshot({path:'dist/pool-'+width+'.png',fullPage:true})
   await page.locator('#connect').click();await click('link:0')
   await page.getByText('1 MARS',{exact:true}).waitFor()
   await click('close');await click('range:custom')
   await page.fill('#price','10');await page.fill('#low','5');await page.fill('#high','15')
   await page.locator('svg[aria-label^="Calculated"]').waitFor()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   const card=await page.locator('.setup').boundingBox()
   if(width>=1024)assert(card.width>width*.8)
   await click('launch');await page.fill('#name','A');await page.fill('#symbol','Q');await page.fill('#supply','12')
   await click('prepareToken');await page.locator('#modal summary').click();await page.locator('#plan').waitFor()
   await click('close')
   for(const tab of ['stake','bridge','swap','pools','new'])await click(tab)
   assert.deepEqual(foreign,[])
   assert.deepEqual(errors,[])
   const methods=await page.evaluate(()=>window.methods)
   assert(methods.every(m=>['eth_requestAccounts','eth_chainId','eth_blockNumber','eth_getBalance'].includes(m)))
   console.log('PASS market Chromium, wallet reads and layout',width)
   await ctx.close()
  }
 }finally{await browser.close()}
}
run().catch(err=>{console.error(err.message.slice(0,480));process.exit(1)})