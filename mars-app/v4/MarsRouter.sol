// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IPoolManager} from "./core/src/interfaces/IPoolManager.sol";
import {IHooks} from "./core/src/interfaces/IHooks.sol";
import {PoolKey} from "./core/src/types/PoolKey.sol";
import {Currency} from "./core/src/types/Currency.sol";
import {BalanceDelta} from "./core/src/types/BalanceDelta.sol";
import {BeforeSwapDelta} from "./core/src/types/BeforeSwapDelta.sol";
import {TickMath} from "./core/src/libraries/TickMath.sol";
import {FullMath} from "./core/src/libraries/FullMath.sol";
import {StateLibrary} from "./core/src/libraries/StateLibrary.sol";
import {IERC20} from "./oz/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "./oz/contracts/token/ERC20/utils/SafeERC20.sol";

/// Reference beforeSwap implementation. Permission bits are mined by the simulator at creation.
contract MarsFeeHook {
    using StateLibrary for IPoolManager;
    uint24 public immutable lowFee;
    uint24 public immutable highFee;
    uint16 public immutable thresholdBps;
    constructor(uint24 low,uint24 high,uint16 threshold){
        require(low>0 && high>=low && high<=50000 && threshold>0 && threshold<=10000);
        lowFee=low;
        highFee=high;
        thresholdBps=threshold;
    }
    function beforeSwap(address, PoolKey calldata key, IPoolManager.SwapParams calldata params, bytes calldata)
        external view returns (bytes4, BeforeSwapDelta, uint24)
    {
        (uint160 price,,,) = IPoolManager(msg.sender).getSlot0(key.toId());
        uint128 depth = IPoolManager(msg.sender).getLiquidity(key.toId());
        uint256 size = uint256(params.amountSpecified < 0 ? -params.amountSpecified : params.amountSpecified);
        uint256 normalized = params.zeroForOne ? FullMath.mulDiv(size,price,1<<96) : FullMath.mulDiv(size,1<<96,price);
        uint24 fee = normalized > uint256(depth)*thresholdBps/10000 ? highFee : lowFee;
        return (IHooks.beforeSwap.selector, BeforeSwapDelta.wrap(0), fee | 0x400000);
    }
}
contract HookFactory {
    mapping(address=>bool) public created;
    function deploy(bytes32 salt,uint24 low,uint24 high,uint16 threshold) external returns (address hook) {
        hook = address(new MarsFeeHook{salt:salt}(low,high,threshold));
        require(uint160(hook) & 0x3fff == 0x80);
        created[hook]=true;
    }
}

interface IOwner { function owner() external view returns(address); }

/// Exact-input adapter for native MARS and ERC-20s. Each position has a separate owner and salt.
contract MarsRouter {
    using SafeERC20 for IERC20;
    using StateLibrary for IPoolManager;
    IPoolManager public immutable manager;
    HookFactory public immutable factory;
    struct Position { address owner; uint256 pool; int24 lo; int24 hi; uint128 liquidity; }
    struct Operation { address payer; uint256 pool; uint256 position; int256 amount; bool zeroForOne; uint256 nativeBudget; }
    mapping(uint256=>PoolKey) public pools;
    mapping(uint256=>Position) public positions;
    uint256 public poolCount;
    uint256 public positionCount;
    event PositionOpened(address indexed owner,uint256 indexed pool,uint256 indexed position);
    constructor(IPoolManager m,HookFactory f) { manager=m; factory=f; }

    function create(address a,address b,uint24 fee,uint160 sqrtPrice,address hook) public returns(uint256 id) {
        require(a<b);
        bool dyn=fee==0;
        require(dyn ? factory.created(hook) : hook==address(0) && (fee==500 || fee==3000 || fee==10000));
        PoolKey memory k=PoolKey(Currency.wrap(a),Currency.wrap(b),dyn?uint24(0x800000):fee,60,IHooks(hook));
        manager.initialize(k,sqrtPrice);
        manager.setProtocolFee(k,uint24(200 | (200<<12)));
        pools[id=++poolCount]=k;
    }
    function state(uint256 id) public view returns(uint160 p,int24 tick,uint128 depth) {
        PoolKey memory k=pools[id];
        (p,tick,,)=manager.getSlot0(k.toId());
        depth=manager.getLiquidity(k.toId());
    }
    /// Price initialization and first position must succeed together. The deadline
    /// and minimum liquidity guard against accidentally using a stale draft.
    function createAndAdd(address a,address b,uint24 fee,uint160 sqrtPrice,address hook,int24 lo,int24 hi,uint256 max0,uint256 max1,uint128 minUnits,uint256 deadline)
        external payable returns(uint256 id,uint256 pos,uint128 units,uint256 paid0,uint256 paid1) {
        require(block.timestamp<=deadline && minUnits>0,"stale quote");
        id=create(a,b,fee,sqrtPrice,hook);
        (pos,units,paid0,paid1)=add(id,lo,hi,max0,max1);
        require(units>=minUnits,"liquidity minimum");
    }
    function add(uint256 id,int24 lo,int24 hi,uint256 max0,uint256 max1) public payable returns(uint256 pos,uint128 units,uint256 paid0,uint256 paid1) {
        (uint160 p,,)=state(id);
        uint160 a=TickMath.getSqrtPriceAtTick(lo);
        uint160 b=TickMath.getSqrtPriceAtTick(hi);
        require(lo<hi && lo%60==0 && hi%60==0 && p!=0);
        uint256 q=type(uint256).max;
        if(p<b){
            uint160 start=p>a?p:a;
            q=FullMath.mulDiv(max0,FullMath.mulDiv(start,b,1<<96),b-start);
        }
        if(p>a){
            uint256 q1=FullMath.mulDiv(max1,1<<96,(p<b?p:b)-a);
            if(q1<q)q=q1;
        }
        require(q>0 && q<=uint128(type(int128).max));
        units=uint128(q);
        positions[pos=++positionCount]=Position(msg.sender,id,lo,hi,units);
        emit PositionOpened(msg.sender,id,pos);
        (int256 d0,int256 d1)=execute(Operation(msg.sender,id,pos,int256(q),false,msg.value));
        require(d0<=0 && d1<=0);
        paid0=uint256(-d0);
        paid1=uint256(-d1);
        require(paid0<=max0 && paid1<=max1);
        uint256 nativePaid=Currency.unwrap(pools[id].currency0)==address(0)?paid0:0;
        require(msg.value==(Currency.unwrap(pools[id].currency0)==address(0)?max0:0),"native maximum");
        if(msg.value>nativePaid){
            (bool refunded,)=payable(msg.sender).call{value:msg.value-nativePaid}("");
            require(refunded,"refund failed");
        }
    }
    function addUntil(uint256 id,int24 lo,int24 hi,uint256 max0,uint256 max1,uint128 minUnits,uint256 deadline)
        external payable returns(uint256 pos,uint128 units,uint256 paid0,uint256 paid1) {
        require(block.timestamp<=deadline && minUnits>0,"stale quote");
        (pos,units,paid0,paid1)=add(id,lo,hi,max0,max1);
        require(units>=minUnits,"liquidity minimum");
    }
    function removeUntil(uint256 pos,uint128 units,uint256 min0,uint256 min1,uint256 deadline)
        external returns(uint256 a,uint256 b) {
        require(block.timestamp<=deadline,"stale quote");
        (a,b)=remove(pos,units);
        require(a>=min0 && b>=min1,"position minimum");
    }
    function remove(uint256 pos,uint128 units) public returns(uint256,uint256) {
        Position storage s=positions[pos];
        require(s.owner==msg.sender && s.liquidity>0 && s.liquidity>=units);
        s.liquidity-=units;
        (int256 a,int256 b)=execute(Operation(msg.sender,s.pool,pos,-int256(uint256(units)),false,0));
        require(a>=0 && b>=0);
        return (uint256(a),uint256(b));
    }
    /// Only the current PoolManager owner can collect fees to its own account.
    function withdrawProtocolFees(address token) external returns(uint256) {
        address owner=IOwner(address(manager)).owner();
        require(msg.sender==owner,"only manager owner");
        return manager.collectProtocolFees(owner,Currency.wrap(token),0);
    }
    function tradeUntil(uint256 id,bool zeroForOne,uint128 input,uint256 minOutput,uint256 deadline) external payable returns(uint256) {
        require(block.timestamp<=deadline && minOutput>0,"quote expired");
        return trade(id,zeroForOne,input,minOutput);
    }
    function trade(uint256 id,bool zeroForOne,uint128 input,uint256 minOutput) public payable returns(uint256 output) {
        require(input>0);
        require(msg.value==(zeroForOne && Currency.unwrap(pools[id].currency0)==address(0)?input:0),"native input");
        (int256 a,int256 b)=execute(Operation(msg.sender,id,0,-int256(uint256(input)),zeroForOne,msg.value));
        require((zeroForOne?a:b)==-int256(uint256(input)),"partial fill");
        int256 result=zeroForOne?b:a;
        require(result>0 && uint256(result)>=minOutput,"insufficient output");
        output=uint256(result);
    }
    function execute(Operation memory op) private returns(int256,int256) {
        return abi.decode(manager.unlock(abi.encode(op)),(int256,int256));
    }
    function unlockCallback(bytes calldata data) external returns(bytes memory) {
        require(msg.sender==address(manager));
        Operation memory op=abi.decode(data,(Operation));
        PoolKey memory k=pools[op.pool];
        BalanceDelta delta;
        if(op.position==0) {
            delta=manager.swap(k,IPoolManager.SwapParams(op.zeroForOne,op.amount,
                op.zeroForOne?TickMath.MIN_SQRT_PRICE+1:TickMath.MAX_SQRT_PRICE-1),"");
        }else{
            Position memory s=positions[op.position];
            (delta,)=manager.modifyLiquidity(k,IPoolManager.ModifyLiquidityParams(s.lo,s.hi,op.amount,bytes32(op.position)),"");
        }
        settle(k.currency0,delta.amount0(),op.payer,op.nativeBudget);
        settle(k.currency1,delta.amount1(),op.payer,0);
        return abi.encode(int256(delta.amount0()),int256(delta.amount1()));
    }
    function settle(Currency c,int256 delta,address payer,uint256 nativeBudget) private {
        if(delta<0 && Currency.unwrap(c)==address(0)){
            uint256 n=uint256(-delta);
            require(n<=nativeBudget,"native budget");
            manager.sync(c);
            require(manager.settle{value:n}()==n);
        }else if(delta<0){
            manager.sync(c);
            IERC20(Currency.unwrap(c)).safeTransferFrom(payer,address(manager),uint256(-delta));
            require(manager.settle()==uint256(-delta));
        }else if(delta>0)manager.take(c,payer,uint256(delta));
    }
}
