// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {WMARS} from "../src/WMARS.sol";

contract Holder {
    function spend(WMARS w, uint256 n) external {
        w.transferFrom(msg.sender, address(this), n);
    }

    function redeem(WMARS w, uint256 n) external {
        w.withdraw(n);
    }
}

contract WrapperTest {
    WMARS w = new WMARS();
    Holder holder = new Holder();
    receive() external payable {}

    function testFuzzRoundTrip(uint96 n) external {
        uint256 amount = uint256(n) % 1000 ether + 1;
        uint256 start = address(this).balance;
        w.deposit{value: amount}();
        require(w.balanceOf(address(this)) == amount && address(w).balance == w.totalSupply());
        w.withdraw(amount);
        require(w.totalSupply() == 0 && address(this).balance == start);
    }

    function testAllowanceAndRejectedWithdrawal() external {
        w.deposit{value: 5}();
        w.approve(address(holder), 2);
        holder.spend(w, 2);
        try holder.spend(w, 1) {
            revert("overspent");
        }
            catch {}
        try holder.redeem(w, 2) {
            revert("recipient cannot accept");
        }
            catch {}
        require(w.balanceOf(address(holder)) == 2 && w.totalSupply() == 5);
        require(w.allowance(address(this), address(holder)) == 0);
    }

    function testOverdraw() external {
        try w.withdraw(1) {
            revert("overdraft");
        }
            catch {}
    }
}
