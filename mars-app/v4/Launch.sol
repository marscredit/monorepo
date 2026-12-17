// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC20} from "./oz/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "./oz/contracts/token/ERC20/extensions/ERC4626.sol";
import {IERC20} from "./oz/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "./oz/contracts/token/ERC20/utils/SafeERC20.sol";

/// Simulation fees are denominated in sandbox MARS.
contract LaunchToken is ERC20 {
    constructor(string memory n,string memory s,uint256 supply,address payable treasury) payable ERC20(n,s){
        require(bytes(n).length>0 && bytes(n).length<=64 && bytes(s).length>0 && bytes(s).length<=10 && supply>0 && msg.value==1 ether);
        _mint(msg.sender,supply);
        treasury.transfer(msg.value);
    }
}

/// Non-transferable vault shares prevent bypassing the time lock.
/// The owner funds a single linear stream in the underlying token.
contract StakeVault is ERC4626 {
    using SafeERC20 for IERC20;
    uint256 public immutable lockTime;
    uint256 public immutable duration;
    address public immutable sponsor;
    uint256 public start;
    uint256 public budget;
    uint256 public streamedTime;
    mapping(address=>uint256) public unlockAt;
    constructor(address token,uint256 lockDays,uint256 rewardDays,address payable treasury)
        payable ERC4626(IERC20(token)) ERC20("Mars Credit stake","mSTAKE") {
        require(lockDays<=365 && rewardDays>0 && rewardDays<=365 && msg.value==2 ether);
        sponsor=msg.sender;
        duration=rewardDays*1 days;
        lockTime=lockDays*1 days;
        treasury.transfer(msg.value);
    }
    function fund(uint256 amount) external {
        require(msg.sender==sponsor && budget==0 && amount>0);
        budget=amount;
        IERC20(asset()).safeTransferFrom(msg.sender,address(this),amount);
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
        super._deposit(caller,receiver,assets,shares);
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

/// Test-only ledger. All "remote" balances exist here on the same instance.
/// There is no cross-chain transport, validator key or production withdrawal path.
contract RemoteClaim is ERC20 {
    address immutable model;
    uint8 immutable precision;
    constructor(string memory ticker,uint8 d) ERC20(ticker,ticker) {model=msg.sender;precision=d;}
    function decimals() public view override returns(uint8){return precision;}
    function issue(address owner,uint256 n) external {require(msg.sender==model);_mint(owner,n);}
    function burn(address owner,uint256 n) external {require(msg.sender==model);_burn(owner,n);}
}
contract BridgeModel {
    using SafeERC20 for IERC20;
    address payable public immutable treasury;
    address public immutable operator;
    mapping(address=>mapping(uint256=>mapping(address=>uint256))) public remote;
    mapping(address=>uint256) public origin;
    mapping(address=>uint256) public locked;
    mapping(address=>uint256) public routeCap;
    address[] public fixtures;
    constructor(address payable t) {treasury=t;operator=msg.sender;}
    function seed(string calldata ticker,uint8 decimals,uint256 domain,uint256 amount) external {
        require(msg.sender==operator && domain!=0 && amount>0);
        address token=address(new RemoteClaim(ticker,decimals));
        fixtures.push(token);
        remote[msg.sender][domain][token]=amount;
        origin[token]=domain;
        routeCap[token]=amount;
    }
    function move(address token,uint256 domain,uint256 n,bool toMars) external payable {
        require(n>0 && msg.value==0.01 ether && (domain==1||domain==8453||domain==4663||domain==999));
        uint256 home=origin[token];
        require(home==0||domain==home);
        if(toMars){
            remote[msg.sender][domain][token]-=n;
            if(home==0){
                locked[token]-=n;
                IERC20(token).safeTransfer(msg.sender,n);
            }else{
                require(RemoteClaim(token).totalSupply()+n<=routeCap[token]);
                RemoteClaim(token).issue(msg.sender,n);
            }
        }else{
            if(home==0){
                IERC20(token).safeTransferFrom(msg.sender,address(this),n);
                locked[token]+=n;
            }else RemoteClaim(token).burn(msg.sender,n);
            remote[msg.sender][domain][token]+=n;
        }
        treasury.transfer(msg.value);
    }
}
