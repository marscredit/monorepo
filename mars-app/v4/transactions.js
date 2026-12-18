'use strict'
// Browser-wallet only. No account keys or custodial signer.
function Transactions(api,m){
 const {state:s}=api
 const {ensure,hex,word,address}=m
 const qty=n=>'0x'+hex(n)
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 let busy=false
 function context(){
   ensure(s.provider&&s.account&&!s.watch,'Connect a signing wallet first.')
   ensure(api.same(s.chain),'Switch your wallet to Mars Credit.')
   return {from:s.account,provider:s.provider}
 }
 async function validate(c){
   ensure(c.provider===s.provider&&c.from===s.account,'The active account changed. Review again.')
   const id=await c.provider.request({method:'eth_chainId'})
   const owners=await c.provider.request({method:'eth_accounts'})
   ensure(api.same(id)&&api.same(s.chain),'Wrong network. Switch to Mars Credit (110110).')
   ensure(c.from===s.account&&c.provider===s.provider&&owners[0]?.toLowerCase()===c.from,'Wallet changed. Review again.')
 }
 async function allowance(c,asset,spender){
   return BigInt(await api.query(asset,'0xdd62ed3e'+word(c.from)+word(spender)))
 }
 async function next(c,plan){
   await validate(c)
   if(plan.deadline)ensure(plan.deadline>Math.floor(Date.now()/1000)+30,'Review expired. Prepare a fresh quote.')
   if(plan.check)await plan.check(c)
   if(plan.router)await api.router(plan.router)
   if(plan.vault)ensure(m.match('RewardVault',await api.read('eth_getCode',[plan.vault,'latest'])),'Vault bytecode mismatch.')
   for(const limit of plan.limits||[]){
     const {asset,max}=limit
     ensure(asset!==m.zero&&max>0n&&max<(1n<<256n),'Invalid token limit.')
     const spender=address(plan.to)
     const existing=await allowance(c,asset,spender)
     if(existing<max){
       const value=existing===0n?max:0n
       return {title:value?'Approve token limit':'Reset old allowance',approval:true,asset,spender,limit:value,to:asset,value:'0x0',data:'0x095ea7b3'+word(spender)+word(value)}
     }
   }
   ensure(!plan.approveOnly,'The token allowance is already sufficient. Request a new quote.')
   return {title:plan.title,approval:false,to:plan.to,value:qty(plan.amount||0n),data:plan.data}
 }
 async function send(c,plan,reviewed,report){
   ensure(!busy,'A wallet request is pending.')
   busy=true
   try{
     const step=await next(c,plan)
     ensure(step.to===reviewed.to&&step.value===reviewed.value&&step.data===reviewed.data,'The required transaction changed. Review again.')
     const tx={from:c.from,data:step.data,value:step.value}
     if(step.to)tx.to=address(step.to)
     ensure(/^0x(?:[0-9a-f]{2})+$/i.test(tx.data),'Invalid transaction data.')
     let estimate,output
     try{
       output=await c.provider.request({method:'eth_call',params:[tx,'latest']})
       estimate=await c.provider.request({method:'eth_estimateGas',params:[tx]})
     }catch{throw Error('Preflight failed. Check balances, network, permissions and the current pool price. Nothing was sent.')}
     if(step.approval)ensure(output==='0x'||BigInt(output)===1n,'This token rejected the approval.')
     ensure(BigInt(estimate)>0n,'Wallet could not estimate gas.')
     await validate(c)
     ensure(report('confirm',estimate)!==false,'Review closed.')
     // The vault may first write streamedTime in the next block, after estimation.
     const hash=await c.provider.request({method:'eth_sendTransaction',params:[{...tx,gas:qty((BigInt(estimate)*12n+9n)/10n+(plan.vault&&!step.approval?30000n:0n)),chainId:'0x1ae1e'}]})
     ensure(/^0x[0-9a-f]{64}$/i.test(hash),'Wallet returned an invalid transaction hash. Check activity before retrying.')
     report('sent',hash)
     for(let i=0;i<80;i++){
       ensure(c.provider===s.provider&&api.same(s.chain),'Wallet changed. Check the submitted transaction in the explorer.')
       const receipt=await c.provider.request({method:'eth_getTransactionReceipt',params:[hash]})
       if(receipt){
         ensure(receipt.transactionHash.toLowerCase()===hash.toLowerCase()&&receipt.from.toLowerCase()===c.from,'Receipt mismatch. Check the explorer.')
         ensure(BigInt(receipt.status)===1n,'This transaction reverted on-chain. Gas may have been spent.')
         if(step.to)ensure(receipt.to?.toLowerCase()===step.to.toLowerCase(),'Unexpected receipt target.')
         else ensure(receipt.contractAddress&&address(receipt.contractAddress),'No deployment address returned.')
         if(step.approval)ensure(await allowance(c,step.asset,step.spender)===step.limit,'Check the resulting allowance before continuing.')
         return {receipt,approval:step.approval,hash}
       }
       await wait(2500)
     }
     throw Error('Still pending. Check the hash in your wallet before retrying.')
   }finally{busy=false}
 }
 return {context,validate,next,send}
}
if(typeof module!=='undefined')module.exports=Transactions
