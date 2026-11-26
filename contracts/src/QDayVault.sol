// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title QDayVault (skeleton)
/// @notice Vault that must only release funds with a post-quantum ML-DSA-87
/// guardian signature, verified on chain through the QoreChain pqcVerify
/// precompile. This skeleton compiles but intentionally cannot pay out yet.
/// TODO: wire ML-DSA-87 verification following the official Workshop 2
/// vault example (01-qday-vault) in https://github.com/qorechain/build-before-qday
/// The signed message must bind: domain tag, chain id, vault address,
/// recipient, amount, and nonce. The nonce must increase before transfer
/// for replay and reentrancy protection. The guardian key must be read
/// from chain state (pqcKeyStatus), never stored in this contract, so key
/// rotation is followed automatically.
contract QDayVault {
    address public guardian;
    uint256 public nonce;

    event Withdrawn(address indexed to, uint256 amount, uint256 nonce);
    event GuardianRotated(address indexed oldGuardian, address indexed newGuardian);

    error NotGuardian();
    error PqcVerificationNotWired();
    error ZeroAddress();

    constructor(address guardian_) {
        if (guardian_ == address(0)) revert ZeroAddress();
        guardian = guardian_;
    }

    receive() external payable {}

    function rotateGuardian(address newGuardian) external {
        if (msg.sender != guardian) revert NotGuardian();
        if (newGuardian == address(0)) revert ZeroAddress();
        emit GuardianRotated(guardian, newGuardian);
        guardian = newGuardian;
    }

    /// @notice Withdraw after ML-DSA-87 guardian verification.
    /// @dev Skeleton only. Must revert until pqcVerify is wired and tested.
    function withdraw(address, uint256, bytes calldata) external pure {
        revert PqcVerificationNotWired();
    }
}
