'use strict'
// Amounts, initial prices and tick boundaries use integers. Display formatting stays outside the calculations.
function MarketMath(contracts, factors) {
 const zero='0x'+'0'.repeat(40), Q=1n<<96n, upper=887220
 const ensure=(ok,msg)=>{if(!ok)throw Error(msg)}
 const ten=d=>10n**BigInt(d)
 const hex=n=>BigInt(n).toString(16)
 const word=n=>hex(BigInt.asUintN(256,BigInt(n))).padStart(64,'0')
 const padAddress=n=>'0x'+word(n).slice(-40)
 function address(s){
   ensure(/^0x[a-fA-F0-9]{40}$/.test(s),'Enter the full 42-character contract address.')
   ensure(s.toLowerCase()!==zero,'Use the MARS option for native currency.')
   return s.toLowerCase()
 }
 function decimal(s,d=18){
   const m=/^(\d{1,40})(?:\.(\d{0,36}))?$/.exec(String(s).trim())
   ensure(m&&(m[2]||'').length<=d,'Use a nonnegative number with up to '+d+' decimal places.')
   return BigInt(m[1]+(m[2]||'').padEnd(d,'0'))
 }
 function display(n,d=18,places=6){
   if(n==null)return '—'
   let [a,b]=[n/ten(d),(n%ten(d)).toString().padStart(d,'0').slice(0,places).replace(/0+$/,'')]
   if(n>0n&&a===0n&&!b)return '<0.'+'0'.repeat(places-1)+'1'
   return a.toString()+(b?'.'+b:'')
 }
 function encode(args){
   let head='',tail=''
   for(const x of args){
     if(x&&typeof x==='object'&&'text' in x){
       const bytes=new TextEncoder().encode(x.text)
       head+=word(args.length*32+tail.length/2)
       tail+=word(bytes.length)+Array.from(bytes,b=>hex(b).padStart(2,'0')).join('').padEnd(Math.ceil(bytes.length/32)*64,'0')
     }else head+=word(x)
   }
   return head+tail
 }
 function call(key,name,args=[]){
   const c=contracts[key]
   if(name==='constructor')return '0x'+c.code+encode(args)
   const sig=Object.keys(c.methods).find(k=>k.startsWith(name+'('))
   ensure(sig,'Unknown contract method.')
   return '0x'+c.methods[sig]+encode(args)
 }
 function match(key,code){
   const c=contracts[key]
   if(!c.runtime||!code||code.length!==c.runtime.length+2)return false
   let clean=code.slice(2).toLowerCase()
   // Solidity writes one value to every reference of a given immutable.
   // A contract with an honest getter and a different spender must fail.
   for(const refs of Object.values(c.immutables||{})){
     let value
     for(const {start,length} of refs){
       const part=clean.slice(start*2,(start+length)*2)
       if(value!==undefined&&value!==part)return false
       value=part
       clean=clean.slice(0,start*2)+'0'.repeat(2*length)+clean.slice((start+length)*2)
     }
   }
   return clean===c.runtime
 }
 function root(n){
   ensure(n>=0n,'Negative square root.')
   if(n<2n)return n
   let a=1n<<BigInt(Math.ceil(n.toString(2).length/2))
   for(;;){let b=(a+n/a)/2n;if(b>=a)return a;a=b}
 }
 function sqrtAt(t){
   ensure(Number.isInteger(t)&&Math.abs(t)<=887272,'Tick outside V4 limits.')
   let x=1n<<128n
   for(let i=0;i<20;i++)if(Math.abs(t)&(1<<i))x=x*BigInt(factors[i])>>128n
   if(t>0)x=((1n<<256n)-1n)/x
   return (x+4294967295n)>>32n
 }
 const ceilDiv=(x,y)=>(x+y-1n)/y
 function ratioAt(price,a,b,reverse){
   let n=decimal(price,36)*ten(b.d),d=ten(36+a.d)
   ensure(n>0n,'Starting price must be above zero.')
   if(reverse)[n,d]=[d,n]
   return root((n<<192n)/d)
 }
 function nearest(x,up){
   let l=-14787,h=14787
   while(l<h){const mid=Math.floor((l+h+1)/2);if(sqrtAt(mid*60)<=x)l=mid;else h=mid-1}
   return 60*(l+(up&&sqrtAt(60*l)<x?1:0))
 }
 function position(a,b,price,low,high,x,y,existing){
   ensure(a&&b&&a.a!==b.a,'Choose two different assets.')
   const rev=a.a>b.a
   const p=existing?.p??ratioAt(price,a,b,rev)
   let lo=existing?.lo??-upper,hi=existing?.hi??upper
   ensure(p>sqrtAt(lo)&&p<sqrtAt(hi),'Starting price exceeds the supported range.')
   if(low!==null||high!==null){
     const l=ratioAt(rev?high:low,a,b,rev),h=ratioAt(rev?low:high,a,b,rev)
     ensure(l<h&&l>=sqrtAt(-upper)&&h<=sqrtAt(upper),'Choose valid prices with the minimum below the maximum.')
     lo=nearest(l,false);hi=nearest(h,true)
   }
   const [t0,t1]=rev?[b,a]:[a,b]
   const [m0,m1]=rev?[y,x]:[x,y]
   const lowP=sqrtAt(lo),highP=sqrtAt(hi),start=p>lowP?p:lowP,end=p<highP?p:highP
   let liquidity=1n<<127n
   if(p<highP)liquidity=m0*((start*highP)/Q)/(highP-start)
   if(p>lowP){const q=m1*Q/(end-lowP);if(q<liquidity)liquidity=q}
   ensure(liquidity>0n&&liquidity<(1n<<127n),'Enter the amounts needed inside the selected range.')
   const paid0=p<highP?ceilDiv(liquidity*Q*(highP-start),highP*start):0n
   const paid1=p>lowP?ceilDiv(liquidity*(end-lowP),Q):0n
   ensure(paid0<=m0&&paid1<=m1,'Amount exceeds your deposit limit.')
   return {p,lo,hi,t0,t1,m0,m1,liquidity,paid0,paid1,used:rev?[paid1,paid0]:[paid0,paid1]}
 }
 function init(q,fee,deadline,hook=zero){
   ensure([500,3000,10000].includes(fee)&&hook===zero,'Select a supported fixed fee.')
   return call('MarsRouter','createAndAdd',[q.t0.a,q.t1.a,fee,q.p,hook,q.lo,q.hi,q.m0,q.m1,q.liquidity,deadline])
 }
 return {ensure,zero,ten,word,hex,address,padAddress,decimal,display,call,match,sqrtAt,position,init}
}
if(typeof module!=='undefined')module.exports=MarketMath
