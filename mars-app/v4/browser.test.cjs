// Run only in the disposable CI environment, never against a connected browser.
const { chromium }=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
async function test(){
  const browser=await chromium.launch()
  try{
    for(const width of [1440,390]){
      const ctx=await browser.newContext({viewport:{width,height:900},offline:true})
      const page=await ctx.newPage()
      page.on('pageerror',e=>console.error(e.message.slice(0,200)))
      page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,230))})
      const requests=[]
      page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
      await page.goto(pathToFileURL(__dirname+'/dist/index.html').href)
      const act=a=>page.locator('[data-act="'+a+'"]').click()
      await page.locator('#trade:enabled').waitFor()
      await act('trade')
      await page.getByText(/Received .* RED/).waitFor()
      await act('page:Launch')
      await page.fill('#name','Olympus')
      await page.fill('#symbol','OLY')
      await act('launch')
      await act('page:New pool')
      await act('create')
      await act('add')
      await page.getByText('Position #2').waitFor()
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      assert.deepEqual(requests,[])
      console.log('PASS offline Chromium',width)
      await ctx.close()
    }
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e.message.slice(0,500));process.exit(1)})
