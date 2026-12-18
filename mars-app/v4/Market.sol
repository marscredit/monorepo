// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC20} from "./oz/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "./oz/contracts/token/ERC20/extensions/ERC4626.sol";
import {IERC20} from "./oz/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "./oz/contracts/token/ERC20/utils/SafeERC20.sol";

/// Fixed supply with no administrative permissions or launch fee.
contract FixedSupplyToken is ERC20 {
    constructor(string memory n,string memory s,uint256 supply) ERC20(n,s){
        require(bytes(n).length>0 && bytes(n).length<=64 && bytes(s).length>0 && bytes(s).length<=10 && supply>0);
        _mint(msg.sender,supply);

    }
}

/// Non-transferable vault shares prevent bypassing the time lock.
/// The owner funds a single linear stream in the underlying token.
contract RewardVault is ERC4626 {
    using SafeERC20 for IERC20;
    uint256 public immutable lockTime;
    uint256 public immutable duration;
    address public immutable sponsor;
    uint256 public start;
    uint256 public budget;
    uint256 public streamedTime;
    mapping(address=>uint256) public unlockAt;
    constructor(address token,uint256 lockDays,uint256 rewardDays)
        ERC4626(IERC20(token)) ERC20("Mars Credit stake","mSTAKE") {
        require(lockDays<=365 && rewardDays>0 && rewardDays<=365);
        sponsor=msg.sender;
        duration=rewardDays*1 days;
        lockTime=lockDays*1 days;

    }
    function fund(uint256 amount) external {
        require(msg.sender==sponsor && budget==0 && amount>0);
        require(amount<=type(uint256).max/duration);
        uint256 beforeBalance=IERC20(asset()).balanceOf(address(this));
        budget=amount;
        IERC20(asset()).safeTransferFrom(msg.sender,address(this),amount);
        require(IERC20(asset()).balanceOf(address(this))==beforeBalance+amount,"unsupported asset");
    }
    function unvested() public view returns(uint256){
        uint256 elapsed=streamedTime+(start==0?0:block.timestamp-start);
        if(elapsed>=duration)return 0;
        return budget*(duration-elapsed)/duration;
    }
    function totalAssets() public view override returns(uint256){
        return IERC20(asset()).balanceOf(address(this))-unvested();
    }
    function _deposit(address caller,address receiver,uint256 assets,uint256 shares) internal override {
        require(budget>0 && caller==receiver && shares!=0);
        if(start==0)start=block.timestamp;
        unlockAt[receiver]=block.timestamp+lockTime;
        uint256 beforeBalance=IERC20(asset()).balanceOf(address(this));
        super._deposit(caller,receiver,assets,shares);
        require(IERC20(asset()).balanceOf(address(this))==beforeBalance+assets,"unsupported asset");
    }
    function depositUntil(uint256 assets,uint256 minShares,uint256 deadline) external returns(uint256 shares){
        require(block.timestamp<=deadline && minShares>0);
        shares=deposit(assets,msg.sender);
        require(shares>=minShares);
    }
    function redeemUntil(uint256 shares,uint256 minAssets,uint256 deadline) external returns(uint256 assets){
        require(block.timestamp<=deadline && minAssets>0);
        assets=redeem(shares,msg.sender,msg.sender);
        require(assets>=minAssets);
    }
    function _withdraw(address caller,address receiver,address owner,uint256 assets,uint256 shares) internal override {
        super._withdraw(caller,receiver,owner,assets,shares);
        if(totalSupply()==0 && start!=0){
            streamedTime+=block.timestamp-start;
            start=0;
        }
    }
    function maxWithdraw(address owner) public view override returns(uint256){
        return block.timestamp<unlockAt[owner]?0:super.maxWithdraw(owner);
    }
    function maxRedeem(address owner) public view override returns(uint256){
        return block.timestamp<unlockAt[owner]?0:super.maxRedeem(owner);
    }
    function _update(address from,address to,uint256 value) internal override {
        require(from==address(0)||to==address(0),"nontransferable shares");
        super._update(from,to,value);
    }
}

