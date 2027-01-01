// SPDX-License-Identifier: AGPL-3.0-or-later
pragma solidity 0.8.28;

import {KudosPoints} from "../src/KudosPoints.sol";
import {Cheats} from "./Vm.sol";

contract KudosPointsTest is Cheats {
    KudosPoints internal kudos;

    address internal owner = address(0x0A11);
    address internal alice = address(0xA11CE);
    address internal bob = address(0xB0B);
    uint256 internal constant LIMIT = 500;
    // 2027-01-01 00:00 UTC, so days are easy to reason about.
    uint256 internal constant START = 1_798_761_600;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Claimed(address indexed player, uint256 amount);
    event Spent(address indexed player, uint256 amount);

    function setUp() public {
        vm.warp(START);
        kudos = new KudosPoints(owner, LIMIT);
    }

    function _eq(uint256 a, uint256 b, string memory what) internal pure {
        if (a != b) revert(string.concat(what, ": values differ"));
    }

    // ── Reads ────────────────────────────────────────────────────────────────

    function test_readsLikeAnErc20() public view {
        require(keccak256(bytes(kudos.name())) == keccak256("Kudos"), "name");
        require(keccak256(bytes(kudos.symbol())) == keccak256("KUDOS"), "symbol");
        _eq(kudos.decimals(), 0, "decimals");
        _eq(kudos.totalSupply(), 0, "supply");
        _eq(kudos.dailyLimit(), LIMIT, "limit");
        require(kudos.owner() == owner, "owner");
    }

    /// @dev The web client in ../../src/abi.ts hard-codes these; abi.test.ts checks they match.
    function test_selectorsMatchTheWebClient() public view {
        require(kudos.claim.selector == bytes4(0x379607f5), "claim");
        require(kudos.spend.selector == bytes4(0x1dbf3bc7), "spend");
        require(kudos.balanceOf.selector == bytes4(0x70a08231), "balanceOf");
        require(kudos.claimableToday.selector == bytes4(0xabce9950), "claimableToday");
        require(kudos.dailyLimit.selector == bytes4(0x67eeba0c), "dailyLimit");
    }

    // ── Claiming ─────────────────────────────────────────────────────────────

    function test_claim_mintsToTheCaller() public {
        vm.expectEmit();
        emit Transfer(address(0), alice, 40);
        vm.expectEmit();
        emit Claimed(alice, 40);
        vm.prank(alice);
        kudos.claim(40);
        _eq(kudos.balanceOf(alice), 40, "balance");
        _eq(kudos.totalSupply(), 40, "supply");
        _eq(kudos.claimableToday(alice), LIMIT - 40, "left today");
        _eq(kudos.claimableToday(bob), LIMIT, "others untouched");
    }

    function test_claim_rejectsZero() public {
        vm.expectRevert(KudosPoints.ZeroAmount.selector);
        vm.prank(alice);
        kudos.claim(0);
    }

    function test_claim_stopsAtTheDailyLimit() public {
        vm.prank(alice);
        kudos.claim(LIMIT - 10);
        vm.expectRevert(abi.encodeWithSelector(KudosPoints.OverDailyLimit.selector, 11, 10));
        vm.prank(alice);
        kudos.claim(11);
        vm.prank(alice);
        kudos.claim(10);
        _eq(kudos.claimableToday(alice), 0, "used up");
    }

    function test_claim_limitResetsAtMidnightUtc() public {
        vm.prank(alice);
        kudos.claim(LIMIT);
        vm.warp(START + 1 days - 1);
        _eq(kudos.claimableToday(alice), 0, "same day");
        vm.warp(START + 1 days);
        _eq(kudos.claimableToday(alice), LIMIT, "next day");
        vm.prank(alice);
        kudos.claim(LIMIT);
        _eq(kudos.balanceOf(alice), 2 * LIMIT, "two days");
    }

    function testFuzz_neverMoreThanTheLimitInADay(uint256 a, uint256 b) public {
        a = a % (LIMIT + 1);
        if (a > 0) {
            vm.prank(alice);
            kudos.claim(a);
        }
        b = b % (2 * LIMIT) + 1;
        if (a + b > LIMIT) {
            vm.expectRevert(abi.encodeWithSelector(KudosPoints.OverDailyLimit.selector, b, LIMIT - a));
        }
        vm.prank(alice);
        kudos.claim(b);
        require(kudos.balanceOf(alice) <= LIMIT, "over the limit");
    }

    // ── Spending ─────────────────────────────────────────────────────────────

    function test_spend_burnsTheCallersKudos() public {
        vm.prank(alice);
        kudos.claim(30);
        vm.expectEmit();
        emit Transfer(alice, address(0), 12);
        vm.expectEmit();
        emit Spent(alice, 12);
        vm.prank(alice);
        kudos.spend(12);
        _eq(kudos.balanceOf(alice), 18, "balance");
        _eq(kudos.totalSupply(), 18, "supply");
    }

    function test_spend_cannotGoBelowZero() public {
        vm.prank(alice);
        kudos.claim(5);
        vm.expectRevert(abi.encodeWithSelector(KudosPoints.NotEnoughKudos.selector, 6, 5));
        vm.prank(alice);
        kudos.spend(6);
        vm.expectRevert(KudosPoints.ZeroAmount.selector);
        vm.prank(alice);
        kudos.spend(0);
    }

    function test_spend_doesNotGiveBackTodaysClaims() public {
        vm.prank(alice);
        kudos.claim(LIMIT);
        vm.prank(alice);
        kudos.spend(LIMIT);
        _eq(kudos.claimableToday(alice), 0, "spending doesn't reopen the limit");
    }

    // ── Kudos stay with the player ───────────────────────────────────────────

    function test_cannotBeTransferredOrApproved() public {
        vm.prank(alice);
        kudos.claim(10);
        vm.expectRevert(KudosPoints.NotTransferable.selector);
        vm.prank(alice);
        kudos.transfer(bob, 1);
        vm.expectRevert(KudosPoints.NotTransferable.selector);
        vm.prank(alice);
        kudos.approve(bob, 1);
        vm.expectRevert(KudosPoints.NotTransferable.selector);
        vm.prank(bob);
        kudos.transferFrom(alice, bob, 1);
        _eq(kudos.allowance(alice, bob), 0, "allowance");
        _eq(kudos.balanceOf(alice), 10, "alice keeps hers");
    }

    // ── Owner ────────────────────────────────────────────────────────────────

    function test_onlyTheOwnerSetsTheLimit() public {
        vm.expectRevert(KudosPoints.NotOwner.selector);
        vm.prank(alice);
        kudos.setDailyLimit(1);
        vm.prank(owner);
        kudos.setDailyLimit(50);
        _eq(kudos.dailyLimit(), 50, "new limit");
        vm.expectRevert(KudosPoints.LimitTooLarge.selector);
        vm.prank(owner);
        kudos.setDailyLimit(uint256(type(uint128).max) + 1);
    }

    function test_loweringTheLimitKeepsClaimedKudos() public {
        vm.prank(alice);
        kudos.claim(300);
        vm.prank(owner);
        kudos.setDailyLimit(100);
        _eq(kudos.claimableToday(alice), 0, "nothing left today");
        _eq(kudos.balanceOf(alice), 300, "kept");
    }

    function test_ownershipMovesInTwoSteps() public {
        vm.prank(owner);
        kudos.transferOwnership(bob);
        require(kudos.owner() == owner, "not yet");
        vm.expectRevert(KudosPoints.NotPendingOwner.selector);
        vm.prank(alice);
        kudos.acceptOwnership();
        vm.prank(bob);
        kudos.acceptOwnership();
        require(kudos.owner() == bob, "moved");
        require(kudos.pendingOwner() == address(0), "cleared");
    }

    function test_renouncingFreezesTheLimit() public {
        vm.prank(owner);
        kudos.renounceOwnership();
        require(kudos.owner() == address(0), "no owner");
        vm.expectRevert(KudosPoints.NotOwner.selector);
        vm.prank(owner);
        kudos.setDailyLimit(1);
    }
}
