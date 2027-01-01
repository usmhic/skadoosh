// SPDX-License-Identifier: AGPL-3.0-or-later
pragma solidity 0.8.28;

import {KudosPoints} from "../src/KudosPoints.sol";
import {Cheats} from "../test/Vm.sol";

/// @notice Deploys Kudos. See ../README.md for the command.
///   KUDOS_OWNER        who may change the daily limit later (your own address)
///   KUDOS_DAILY_LIMIT  most Kudos one wallet may claim per UTC day, default 500
contract Deploy is Cheats {
    function run() external returns (KudosPoints kudos) {
        address owner = vm.envAddress("KUDOS_OWNER");
        uint256 limit = vm.envOr("KUDOS_DAILY_LIMIT", uint256(500));
        vm.startBroadcast();
        kudos = new KudosPoints(owner, limit);
        vm.stopBroadcast();
    }
}
