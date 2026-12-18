const fs=require('node:fs'),path=require('node:path')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8')
const b64=f=>fs.readFileSync(f,'base64')
const compiled=JSON.parse(read('dist/contracts.json'))
const included=['MarsRouter','PoolManager','HookFactory','FixedSupplyToken','RewardVault']
const contracts=Object.fromEntries(included.map(k=>{
 const {code,runtime,methods,immutables}=compiled[k]
 return [k,{code,runtime,methods,immutables}]
}))
const factors=[...new Set(read('core/src/libraries/TickMath.sol').match(/0x[0-9a-f]{22,32}\b/g))]
if(factors.length!==20)throw Error('Tick constants '+factors.length)
const notices=['core/licenses/BUSL_LICENSE','core/licenses/MIT_LICENSE','oz/LICENSE','OFL.txt'].map(read).join('\n\n')
const config=JSON.stringify({contracts,factors,notices})
const code=['const networkBuild='+config,read('market.js'),read('wallet.js'),read('transactions.js'),read('exchange.js')].join('\n;\n')
if(/eth_sendRawTransaction|personal_sign|eth_sign|ganache|BridgeModel|RemoteClaim|<\/script/i.test(code))throw Error('Disallowed embedded code')
const parts={code,font:b64('StackSansNotch.ttf'),mark:b64('mark.png')}
const digest=require('node:crypto').createHash('sha256').update(code.replace(/\r\n?/g,'\n')).digest('base64')
const html=read('exchange.html').replace("script-src 'unsafe-inline'","script-src 'sha256-"+digest+"'").replace(/{{(font|mark|code)}}/g,(_,k)=>parts[k])
fs.writeFileSync('dist/market.json',JSON.stringify({contracts,factors}))
fs.writeFileSync('dist/market.html',html)
console.log('Wallet build',Buffer.byteLength(html),'bytes')
