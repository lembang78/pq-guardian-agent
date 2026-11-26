# AI Usage

## Tools and workflow

- Muse (Rotor) for research, blueprint drafting, scaffolding, documentation, and test planning.
- Human decisions: track selection, project concept, limit values, vendor list, and every signing or submission step.

## Generated versus human written

- AI generated: initial repository scaffold, README structure, threat model draft, local bill checker, vault wiring adapted from the official Workshop 2 example with original tests, read-only demo verifier.
- Human written or decided: project scope, security trade offs, limit values, vendor list, every signing, funding, and submission step, demo narration.

## Verification

- 26 Nov 2026: `forge test` 12 passed (8 adapted from the official Workshop 2 vault tests, 4 original: zero guardian, zero recipient and amount, guardian key rotation, failed transfer). `node agent/agent.mjs selftest` 5 passed. `node scripts/verify-demo.mjs --selftest` 1 passed. No testnet deployment claimed yet.
- Contract tests with Foundry before any testnet deployment claim.
- Live testnet demo with recorded transaction hashes for every claimed behavior.
- Manual review of every AI generated file before commit.

Update this file at each milestone so the record stays honest.
