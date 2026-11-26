# Threat Model

Scope: PQ Guardian Agent on QoreChain Diana testnet. Throwaway testnet accounts only.

| Threat | What the attacker gets | Maximum loss | Mitigation |
| --- | --- | --- | --- |
| Classical owner key leaked | Can attempt EVM lane actions inside an open window | Window transaction and value limits | Scoped EVM window, vault requires ML-DSA-87 guardian signature |
| Agent server compromised | Can request spends with the agent ed25519 key | Daily limit per day until revoke | On chain per payment and daily limits, agent side vendor allowlist check before signing, recipient bound in signed bytes, one transaction revoke |
| Prompt injection against the agent | Can craft payment requests | Daily limit per day | Value and daily limits enforced on chain, vendor allowlist checked before signing, memo hash binds payment to invoice |
| Gas wallet leaked | Can submit requests and pay fees | Gas balance only | Gas wallet never holds owner funds |
| Scoped window left open | Wider EVM lane surface while open | Window transaction and value limits | Short scoped windows, check window status before and after use |
| Guardian key rotation missed | Vault follows a stale guardian | Vault funds until rotation is proven | Guardian key read from chain state on every withdrawal; rotation covered by `test_guardianKeyRotationIsFollowed` (old signature fails, new signature succeeds) |

Open questions to confirm at Workshop 4: native on chain target limits, the official definition of authenticated messaging, and rules for work built during the fest.
