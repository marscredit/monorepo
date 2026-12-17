// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {WMARS} from "../src/WMARS.sol";

interface Vm {
    function readFile(string calldata path) external view returns (string memory);
    function parseJsonString(string calldata json, string calldata key) external pure returns (string memory);
    function parseBytes(string calldata data) external pure returns (bytes memory);
}

interface Router {
    function addLiquidityETH(
        address token,
        uint256 desired,
        uint256 minToken,
        uint256 minETH,
        address to,
        uint256 deadline
    ) external payable returns (uint256, uint256, uint256);
    function swapExactETHForTokens(uint256 minOut, address[] calldata path, address to, uint256 deadline)
        external
        payable
        returns (uint256[] memory);
    function swapExactTokensForETH(
        uint256 amount,
        uint256 minOut,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory);
}

// The second wrapper is a mock token. This test never broadcasts.
contract RouterTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    receive() external payable {}

    function deploy(string memory path, bytes memory args) private returns (address instance) {
        string memory hexCode = vm.parseJsonString(vm.readFile(path), ".bytecode");
        bytes memory raw = bytes(hexCode);
        if (raw[1] != bytes1("x")) hexCode = string.concat("0x", hexCode);
        bytes memory code = bytes.concat(vm.parseBytes(hexCode), args);
        assembly { instance := create(0, add(code, 32), mload(code)) }
        require(instance.code.length > 0, "V2 deploy failed");
    }

    function testV2LiquidityAndSwaps() external {
        WMARS w = new WMARS();
        WMARS token = new WMARS();
        address factory = deploy("node_modules/@uniswap/v2-core/build/UniswapV2Factory.json", abi.encode(address(this)));
        Router router = Router(
            deploy("node_modules/@uniswap/v2-periphery/build/UniswapV2Router02.json", abi.encode(factory, address(w)))
        );
        token.deposit{value: 100 ether}();
        token.approve(address(router), type(uint256).max);
        (,, uint256 lp) = router.addLiquidityETH{value: 100 ether}(
            address(token), 100 ether, 100 ether, 100 ether, address(this), block.timestamp
        );
        require(lp > 0);
        address[] memory path = new address[](2);
        path[0] = address(w);
        path[1] = address(token);
        uint256[] memory amounts =
            router.swapExactETHForTokens{value: 1 ether}(0.98 ether, path, address(this), block.timestamp);
        require(
            token.balanceOf(address(this)) == amounts[1]
                && amounts[1] == uint256(997 ether) * 100 ether / (100000 ether + 997 ether)
        );
        path[0] = address(token);
        path[1] = address(w);
        uint256 start = address(this).balance;
        router.swapExactTokensForETH(amounts[1], 0.99 ether, path, address(this), block.timestamp);
        require(address(this).balance >= start + 0.99 ether && address(this).balance < start + 1 ether);
        require(w.totalSupply() == address(w).balance);
    }
}
