# AI Usage

## Tools and workflow

- Muse (Rotor) for research, blueprint drafting, scaffolding, documentation, and test planning.
- Human decisions: track selection, project concept, limit values, vendor list, and every signing or submission step.

## Generated versus human written

- AI generated: initial repository scaffold, README structure, threat model draft, local bill checker, vault wiring adapted from the official Workshop 2 example with original tests, read-only demo verifier.
- Human written or decided: project scope, security trade offs, limit values, vendor list, every signing, funding, and submission step, demo narration.

## Verification

- 26 Nov 2026: `forge test` 12 passed (8 adapted from the official Workshop 2 vault tests, 4 original: zero guardian, zero recipient and amount, guardian key rotation, failed transfer). `node agent/agent.mjs selftest` 7 passed. `node scripts/verify-demo.mjs --selftest` 1 passed.
- 26 Nov 2026 funded Diana testnet run with throwaway testnet accounts: PQ key registration, agent link at 1 QOR per payment and 3 QOR per day, three paid bills, two payments refused by the chain (per-payment and daily limits), one refused by the agent (vendor not on the allowlist), QDayVault deployment (`0x2566FCCD411847100C667D85D5AeBa195F722027`) with a blocked forged-signature withdrawal and a successful ML-DSA-87 guardian withdrawal, then agent revocation and a post-revoke payment refused by the chain. Every transaction hash is recorded in `docs/addresses.md`. The agent key is revoked and the link expired on 2026-11-27T07:55Z.
- 27 Nov 2026: local demo segments re-run green for the 2:28 evidence-walkthrough video (agent selftest 7 passed, bill check 3 PAID / 3 REFUSED, `forge test` 12 passed, verifier selftest 1 passed).
- Contract tests with Foundry before any testnet deployment claim.
- Live testnet demo with recorded transaction hashes for every claimed behavior.
- Manual review of every AI generated file before commit.

Update this file at each milestone so the record stays honest.
