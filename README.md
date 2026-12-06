# PQ Guardian Agent

![PQ Guardian Agent cover](docs/cover.png)

[![Built on QoreChain](https://build.qorechain.io/badge/pq-guardian-agent.svg)](https://build.qorechain.io/p/pq-guardian-agent)

Project page: https://build.qorechain.io/p/pq-guardian-agent · Demo video: https://youtu.be/hYndPuNmRVU · Story video (Indonesian): https://youtu.be/sjCInicNFII

People's Choice voting is open 6–15 December 2026 — votes are cast on the project page above.

Track: Post-Quantum AI Agents (Advanced A), QoreChain Developer Fest, Build Before Q-Day.
Network: QoreChain Diana testnet only. Throwaway testnet accounts only.

PQ Guardian Agent is an operations bill paying agent for a small team or DAO. The agent pays allowlisted vendors inside value, daily, and expiry limits enforced on chain, while larger funds sit in a vault that only releases with a post quantum ML-DSA-87 guardian signature. A leaked classical key or a compromised agent server cannot drain the treasury.

Enforcement is layered and stated honestly: the documented SpendingRule has no recipient allowlist field, so the vendor allowlist is checked by the agent before signing, the recipient is bound inside the signed bytes so a relayer cannot redirect a payment, and the on chain value, daily, and expiry limits are the backstop.

## Status

Built 26 Nov 2026 from the project blueprint. The vault is wired to the QoreChain pqcVerify and pqcKeyStatus precompiles following the official Workshop 2 example, with original zero guards and rotation tests. Foundry tests pass 12 of 12 locally (8 adapted from the official example, 4 original). The agent chain integration is ported from the official Workshop 2 agent example with original allowlist and invoice-hash layers: `init`, `owner-init`, `whoami`, `balance`, `register`, `link`, `rules`, `pay`, `run`, and `revoke` are implemented, smoke-tested without funds (key creation with 0600 files, live balance reads, graceful faucet errors, agent-side refusals), and the local checker passes 7 selftest cases. The read-only verifier in `scripts/verify-demo.mjs` checks demo transaction hashes against the public testnet REST endpoint. The funded Diana testnet run was executed on 26 November 2026 with throwaway testnet accounts: PQ key registration, agent link at 1 QOR per payment and 3 QOR per day, three paid bills, two payments refused by the chain (per-payment and daily limits), one refused by the agent (vendor not on the allowlist), QDayVault deployment with a blocked forged-signature withdrawal and a successful ML-DSA-87 guardian withdrawal, then agent revocation and a post-revoke payment refused by the chain. Every transaction hash is recorded in `docs/addresses.md`. The agent key is revoked and the link expired on 2026-11-27T07:55Z.

## Architecture

Three keys, three roles:

- Owner: hybrid secp256k1 plus ML-DSA-87 account. Holds funds, links the agent, writes spending rules, guards the vault, revokes the agent in one transaction.
- Agent key: ed25519 key owned by the agent. Requests spends from the owner account inside the rules. Holds no funds.
- Gas wallet: small separate account that submits agent requests and pays fees. Never holds owner funds.

Components:

- `contracts/src/QDayVault.sol`: ML-DSA-87 guardian vault. Withdrawals verify the guardian signature through the pqcVerify precompile (0xa01) against the key read from pqcKeyStatus (0xa02) on every withdrawal, so on-chain key rotation is followed automatically. Based on the official Workshop 2 vault example (Apache-2.0, credited in the file) with original zero guards. Tests in `contracts/test/QDayVault.t.sol`, deploy script in `contracts/script/QDayVault.s.sol`.
- `agent/agent.mjs`: bill paying agent CLI. Local `check` and `selftest` need no dependencies. Chain commands (`init`, `owner-init`, `whoami`, `balance`, `register`, `link`, `rules`, `pay`, `run`, `revoke`) use the QoreChain SDK loaded lazily and follow the official Workshop 2 agent example (Apache-2.0, credited in the file). Keys live in `~/.config/qday/*.env` with 0600 permissions, never in this repo. In `run`, the vendor allowlist and invoice hash are checked before signing (REFUSED BY AGENT, never signed); value and daily refusals come from the chain (REFUSED BY THE CHAIN), because `pay` deliberately has no limit check.
- `scripts/verify-demo.mjs`: read-only verifier. Fetches each demo transaction from the public testnet REST endpoint and prints code, PQCHybridSignature presence, and pqc_hybrid_verify status.

## Demo flow

Video (2:28, evidence walkthrough): https://youtu.be/hYndPuNmRVU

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
node agent/agent.mjs selftest
node scripts/verify-demo.mjs --selftest
forge test
```

The checker validates bills against the vendor allowlist, the invoice memo hash (`sha256` of `to|amountQor|memo`), the per payment limit, and the daily limit, and prints a paid or refused line per bill. It is a local simulation only. Real refusals must come from the chain. `forge test` needs Foundry and runs the vault suite against mocked precompiles; the real precompiles run on Diana testnet.

## Testnet addresses and transactions

Recorded in `docs/addresses.md` as the build progresses. No secrets are stored in this repository.

## Credits

Built during QoreChain Developer Fest. Official QoreChain kits, SDKs, and Workshop examples are credited here and in the code they inform: https://github.com/qorechain/build-before-qday

The vault contract, its first eight tests, and the deploy script are adapted from the official Workshop 2 example `01-qday-vault` (Apache-2.0) with original extensions marked in the files. The agent chain flow is adapted from the official Workshop 2 example `02-pq-agent` (Apache-2.0) with original allowlist, invoice-hash, and labelling layers marked in the file. `lib/forge-std` is the Foundry test library under its own licenses.

## License

MIT for original work in this repository. See `LICENSE`. Files adapted from the official QoreChain example keep their Apache-2.0 headers.
