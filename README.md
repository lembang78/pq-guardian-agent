# PQ Guardian Agent

Track: Post-Quantum AI Agents (Advanced A), QoreChain Developer Fest, Build Before Q-Day.
Network: QoreChain Diana testnet only. Throwaway testnet accounts only.

PQ Guardian Agent is an operations bill paying agent for a small team or DAO. The agent pays allowlisted vendors inside value, daily, and expiry limits enforced on chain, while larger funds sit in a vault that only releases with a post quantum ML-DSA-87 guardian signature. A leaked classical key or a compromised agent server cannot drain the treasury.

Enforcement is layered and stated honestly: the documented SpendingRule has no recipient allowlist field, so the vendor allowlist is checked by the agent before signing, the recipient is bound inside the signed bytes so a relayer cannot redirect a payment, and the on chain value, daily, and expiry limits are the backstop.

## Status

Scaffold created 26 Nov 2026 from the project blueprint. The vault contract and the agent chain integration are skeletons to be wired to the official Workshop 2 example. The local bill checker in `agent/agent.mjs` runs today and simulates the demo payment sequence against the allowlist and limits.

## Architecture

Three keys, three roles:

- Owner: hybrid secp256k1 plus ML-DSA-87 account. Holds funds, links the agent, writes spending rules, guards the vault, revokes the agent in one transaction.
- Agent key: ed25519 key owned by the agent. Requests spends from the owner account inside the rules. Holds no funds.
- Gas wallet: small separate account that submits agent requests and pays fees. Never holds owner funds.

Components:

- `contracts/src/QDayVault.sol`: vault skeleton. Withdrawals must be wired to ML-DSA-87 verification through the chain pqcVerify precompile, following the official Workshop 2 vault example.
- `agent/agent.mjs`: bill paying agent CLI skeleton with a working local bill checker. Chain signing and submission follow the official Workshop 2 agent example.
- `scripts/verify-demo.mjs`: verification helper skeleton for checking post quantum status of demo transactions.

## Demo flow

1. Owner funds, registers the PQ key, links the agent at 1 QOR per payment, 3 QOR per day, 24 hour expiry.
2. Agent pays hosting 0.8 QOR to an allowlisted vendor. Paid.
3. Agent tries a foreign invoice of 5 QOR. Refused by the chain for the per payment limit.
4. Agent pays API credits 1 QOR. Paid.
5. Agent tries monitoring 0.9 QOR. Refused for the daily limit.
6. Attacker with only a classical key tries a vault withdrawal. Blocked.
7. Guardian signs with ML-DSA-87. Withdrawal succeeds.
8. Owner revokes the agent. The next payment is refused.

## Run the local checker

```bash
node agent/agent.mjs check agent/bills.example.json agent/vendors.allowlist.json
```

The checker validates bills against the vendor allowlist, the per payment limit, and the daily limit, and prints a paid or refused line per bill. It is a local simulation only. Real refusals must come from the chain.

## Testnet addresses and transactions

Recorded in `docs/addresses.md` as the build progresses. No secrets are stored in this repository.

## Credits

Built during QoreChain Developer Fest. Official QoreChain kits, SDKs, and Workshop examples are credited here and in the code they inform: https://github.com/qorechain/build-before-qday

## License

MIT. See `LICENSE`.
