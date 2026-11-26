// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {QDayVault} from "../src/QDayVault.sol";

/// Stand-ins for the QoreChain precompiles on Foundry's local EVM, which has
/// none. The real ones run on the testnet. A signature counts as valid here
/// when it equals keccak256("ok", key, message).
/// Mock and the first eight tests follow the official Workshop 2 vault
/// example (Apache-2.0) in https://github.com/qorechain/build-before-qday
/// credited here. Tests after `test_acceptsDeposits` are original to this
/// project: zero guards, guardian key rotation, and failed transfers.
contract MockPqc {
    bool public registered = true;
    bool public proven = true;
    bytes public key = hex"c0ffee";

    function set(bool registered_, bool proven_) external {
        registered = registered_;
        proven = proven_;
    }

    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        pure
        returns (bool)
    {
        return keccak256(signature) == keccak256(abi.encodePacked(keccak256(abi.encodePacked("ok", pubkey, message))));
    }

    function pqcKeyStatus(address) external view returns (bool, uint8, bytes memory, bool) {
        return (registered, 1, registered ? key : bytes(""), proven);
    }
}

/// Recipient that always refuses payment, to prove TransferFailed handling.
contract RejectingRecipient {
    receive() external payable {
        revert("no thanks");
    }
}

contract QDayVaultTest is Test {
    address constant PQC_VERIFY = 0x0000000000000000000000000000000000000a01;
    address constant PQC_KEYS = 0x0000000000000000000000000000000000000a02;

    QDayVault vault;
    MockPqc keys;
    address guardian = makeAddr("guardian");
    address payable alice = payable(makeAddr("alice"));

    function setUp() public {
        MockPqc impl = new MockPqc();
        vm.etch(PQC_VERIFY, address(impl).code);
        vm.etch(PQC_KEYS, address(impl).code);
        keys = MockPqc(PQC_KEYS);
        vm.store(PQC_KEYS, bytes32(uint256(0)), bytes32(uint256(0x0101))); // registered = proven = true
        // key = hex"c0ffee" (short bytes layout: data left-aligned, length*2 in the last byte)
        vm.store(PQC_KEYS, bytes32(uint256(1)), bytes32(hex"c0ffee0000000000000000000000000000000000000000000000000000000006"));
        vault = new QDayVault{value: 5 ether}(guardian);
    }

    function signWith(bytes memory key_, address to, uint256 amount, uint256 n) internal view returns (bytes memory) {
        return abi.encodePacked(keccak256(abi.encodePacked("ok", key_, vault.withdrawalMessage(to, amount, n))));
    }

    function sign(address to, uint256 amount, uint256 n) internal view returns (bytes memory) {
        return signWith(hex"c0ffee", to, amount, n);
    }

    function test_withdrawWithGuardianSignature() public {
        vault.withdraw(alice, 1 ether, sign(alice, 1 ether, 0));
        assertEq(alice.balance, 1 ether);
        assertEq(vault.nonce(), 1);
    }

    function test_anyoneMaySubmitTheSignedWithdrawal() public {
        vm.prank(makeAddr("relayer"));
        vault.withdraw(alice, 1 ether, sign(alice, 1 ether, 0));
        assertEq(alice.balance, 1 ether);
    }

    function test_revertsOnBadSignature() public {
        vm.expectRevert(QDayVault.BadPqcSignature.selector);
        vault.withdraw(alice, 1 ether, hex"deadbeef");
    }

    function test_signatureIsBoundToAmountAndRecipient() public {
        bytes memory sig = sign(alice, 1 ether, 0);
        vm.expectRevert(QDayVault.BadPqcSignature.selector);
        vault.withdraw(alice, 2 ether, sig);
        vm.expectRevert(QDayVault.BadPqcSignature.selector);
        vault.withdraw(payable(makeAddr("mallory")), 1 ether, sig);
    }

    function test_signatureWorksOnce() public {
        bytes memory sig = sign(alice, 1 ether, 0);
        vault.withdraw(alice, 1 ether, sig);
        vm.expectRevert(QDayVault.BadPqcSignature.selector);
        vault.withdraw(alice, 1 ether, sig);
    }

    function test_revertsWhenGuardianHasNoKey() public {
        vm.store(PQC_KEYS, bytes32(uint256(0)), bytes32(uint256(0x0100))); // registered = false
        bytes memory sig = sign(alice, 1 ether, 0); // sign first: expectRevert applies to the next call
        vm.expectRevert(QDayVault.GuardianKeyNotRegistered.selector);
        vault.withdraw(alice, 1 ether, sig);
    }

    function test_revertsWhenKeyWasNotProven() public {
        vm.store(PQC_KEYS, bytes32(uint256(0)), bytes32(uint256(0x0001))); // proven = false
        bytes memory sig = sign(alice, 1 ether, 0); // sign first: expectRevert applies to the next call
        vm.expectRevert(QDayVault.GuardianKeyNotProven.selector);
        vault.withdraw(alice, 1 ether, sig);
    }

    function test_acceptsDeposits() public {
        (bool ok,) = address(vault).call{value: 1 ether}("");
        assertTrue(ok);
        assertEq(address(vault).balance, 6 ether);
    }

    // --- Original tests for this project ---

    function test_revertsOnZeroGuardian() public {
        vm.expectRevert(QDayVault.ZeroAddress.selector);
        new QDayVault(address(0));
    }

    function test_revertsOnZeroRecipientAndZeroAmount() public {
        bytes memory sig = sign(alice, 1 ether, 0);
        vm.expectRevert(QDayVault.ZeroAddress.selector);
        vault.withdraw(payable(address(0)), 1 ether, sig);
        vm.expectRevert(QDayVault.ZeroAmount.selector);
        vault.withdraw(alice, 0, sig);
        assertEq(vault.nonce(), 0);
    }

    function test_guardianKeyRotationIsFollowed() public {
        // Rotate the guardian key on chain: key becomes hex"beef" (2 bytes, last byte 0x04).
        vm.store(PQC_KEYS, bytes32(uint256(1)), bytes32(hex"beef000000000000000000000000000000000000000000000000000000000004"));
        // Old key signature must now fail.
        bytes memory oldSig = sign(alice, 1 ether, 0);
        vm.expectRevert(QDayVault.BadPqcSignature.selector);
        vault.withdraw(alice, 1 ether, oldSig);
        // New key signature succeeds without touching the vault.
        vault.withdraw(alice, 1 ether, signWith(hex"beef", alice, 1 ether, 0));
        assertEq(alice.balance, 1 ether);
        assertEq(vault.nonce(), 1);
    }

    function test_revertsWhenTransferFails() public {
        RejectingRecipient bad = new RejectingRecipient();
        address payable badPayable = payable(address(bad));
        bytes memory sig = sign(badPayable, 1 ether, 0);
        vm.expectRevert(QDayVault.TransferFailed.selector);
        vault.withdraw(badPayable, 1 ether, sig);
        // Whole transaction reverted, so the nonce did not move.
        assertEq(vault.nonce(), 0);
        assertEq(address(vault).balance, 5 ether);
    }
}
