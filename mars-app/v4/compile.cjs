const fs=require('node:fs'),path=require('node:path'),solc=require('solc')
process.chdir(__dirname)
const contracts={}
const input={language:'Solidity',sources:{},settings:{
  viaIR:true,optimizer:{enabled:true,runs:200},evmVersion:'london',
  remappings:['solmate/=core/solmate/'],
  outputSelection:{'*':{'*':['evm.methodIdentifiers','evm.bytecode.object','evm.deployedBytecode.object','evm.deployedBytecode.immutableReferences']}}
}}
for(const name of ['core/src/PoolManager.sol','MarsRouter.sol','WMARS.sol','Launch.sol','Market.sol'])
  if(fs.existsSync(name))input.sources[name]={content:fs.readFileSync(name,'utf8')}
const result=JSON.parse(solc.compile(JSON.stringify(input),{import:name=>({contents:fs.readFileSync(name,'utf8')})}))
for(const e of result.errors||[])if(e.severity==='error')console.error(e.formattedMessage)
if(result.errors?.some(e=>e.severity==='error')) process.exit(1)
for(const [file,items] of Object.entries(result.contracts)){
  for(const [name,c] of Object.entries(items)){
    if(!['FixedSupplyToken','RewardVault','PoolManager','MarsRouter','MarsFeeHook','HookFactory','WMARS','LaunchToken','StakeVault','BridgeModel','RemoteClaim'].includes(name))continue
    const size=c.evm.deployedBytecode.object.length/2
    if(size>24576)throw Error(name+' exceeds EIP-170')
    console.log(name,size)
    contracts[name]={code:c.evm.bytecode.object,methods:c.evm.methodIdentifiers,runtime:c.evm.deployedBytecode.object,immutables:c.evm.deployedBytecode.immutableReferences}
  }
}
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/contracts.json',JSON.stringify(contracts))
