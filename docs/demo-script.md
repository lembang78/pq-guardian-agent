# Demo and Video Script: PQ Guardian Agent (max 3 minutes)

Submission video for Build Before Q-Day, Post-Quantum AI Agents track.
Target length 2:45, hard limit 3:00. Record on QoreChain Diana testnet with
throwaway accounts only. Never show environment files, recovery codes,
mnemonics, private keys, or key file contents on screen.

Rehearse the fund-free parts any time:

```bash
node scripts/demo-dryrun.mjs
```

## What the judge must see (rubric map)

| Official requirement | Video evidence | Timestamp |
| --- | --- | --- |
| Scoped EVM window | Window opened for vault deploy, window status before deploy | 1:35 |
| Transaction limit | Rules output plus payment count from `rules` | 0:45 |
| Value limit | 5 QOR bill REFUSED BY THE CHAIN, daily-limit refusal | 1:00 |
| Duration limit | Link expiry in `rules`, payment refused after revoke | 0:45, 2:10 |
| Target limit | Unknown-vendor bill REFUSED BY AGENT before signing, recipient bound in sign-bytes (say it honestly) | 1:25 |
| Smart-account spending rules | `link 1 3` transaction and `rules` read back from chain | 0:45 |
| Authenticated messaging | Agent ed25519 signature per payment, invoice hash in bills file, hybrid verified lines | 1:00, 2:30 |

## Before recording (do all of this off camera)

1. Install Node 22+, pnpm, Git, Foundry. Run `pnpm install` in the repo.
2. Create keys once: `node agent/agent.mjs init` and `node agent/agent.mjs owner-init`.
   Keys stay in `~/.config/qday/*.env` (0600), outside the repo.
3. Fund owner and gas wallet from https://dashboard.qorechain.io/faucet
   (100 QOR per 24 hours per account; gas wallet needs about 3 QOR for fees).
4. Create two vendor accounts you control (throwaway testnet) and put their
   real `qor1...` addresses in `agent/vendors.allowlist.json` and
   `agent/bills.example.json`. The placeholder `qor1vendor...` addresses will
   not work on chain. After editing any bill, recompute its invoice hash:

   ```bash
   node -e "import('./agent/agent.mjs').catch(()=>{})" 2>/dev/null || true
   node --input-type=module -e "import {invoiceHash} from './agent/agent.mjs'; import {readFileSync,writeFileSync} from 'node:fs'; const f='agent/bills.example.json'; const bills=JSON.parse(readFileSync(f,'utf8')); for (const b of bills) b.invoiceHash='sha256:'+invoiceHash(b); writeFileSync(f, JSON.stringify(bills,null,2)+'\n'); console.log('hashes updated');"
   ```

   Note: importing `agent.mjs` also runs its CLI dispatcher with no command,
   which only prints usage. That is harmless.
5. Register both PQ keys: `node agent/agent.mjs register owner` and
   `node agent/agent.mjs register gas`.
6. Link the agent: `node agent/agent.mjs link 1 3` (1 QOR per payment,
   3 QOR per day, 24 hours). Record the link hash in `docs/addresses.md`.
   Do this close to recording time so the 24-hour expiry cannot lapse mid-take.
7. Deploy the vault: open a scoped EVM window with the official Workshop 2
   vault tooling (`pnpm window:scoped` in `01-qday-vault`, wait about
   10 seconds), then `forge script contracts/script/QDayVault.s.sol
   --rpc-url qorechain_testnet --broadcast`. Record the vault address.
   Fund the vault with a small deposit (for example 2 QOR).
8. Run the full funded sequence once off camera. Fill every row of
   `docs/addresses.md`. Keep those hashes: they are the fallback evidence if
   the live take hits a slow chain.
9. Terminal: font size 18+, dark background, window wide enough that
   addresses do not wrap. Close notifications. OBS or equivalent at
   1080p, microphone check, one clean take per segment is fine; cuts between
   segments are acceptable, cuts inside a command output are not.

## Timed script

Narration is in English for the judges. Read it as written or paraphrase
tightly; keep the bold claims exact.

### 0:00-0:15 Hook

Visual: title card, then README top.

Narration: "This is PQ Guardian Agent. An AI agent that pays your team's
bills, but cannot drain your treasury, even if its server is hijacked,
because its limits live on chain, not in its own code."

### 0:15-0:35 Architecture

Visual: README architecture section, three keys.

Narration: "Three keys, three roles. The owner holds the money and signs
with both secp256k1 and ML-DSA-87. The agent holds only an ed25519 key
linked to the owner under on-chain rules. A separate gas wallet submits
requests and pays fees. It never holds owner funds. Large funds sit in a
vault that only releases with a post-quantum guardian signature."

### 0:35-0:55 Rules read from chain

Commands:

```bash
node agent/agent.mjs whoami
node agent/agent.mjs rules
```

Expected: owner, agent key prefix, gas wallet; rule "agent" on, per payment
1 QOR, per day 3 QOR, denoms uqor; agent linked, send only, expiry time,
payments made count.

Narration: "The owner linked this agent with one transaction: send only,
one QOR per payment, three QOR per day, expires in 24 hours. These rules
are read back from the chain, not from a config file."

### 0:55-1:35 Agent pays the bills

Command:

```bash
node agent/agent.mjs run agent/bills.example.json agent/vendors.allowlist.json
```

Expected sequence (amounts from the example bills):

- hosting 0.8 QOR: PAID
- foreign invoice 5 QOR: REFUSED BY THE CHAIN (over per-payment limit)
- API credits 1 QOR: PAID
- domain 0.5 QOR: PAID (total 2.3 QOR)
- monitoring 0.9 QOR: REFUSED BY THE CHAIN (over daily limit)
- unknown vendor 0.5 QOR: REFUSED BY AGENT (vendor not on allowlist, never signed)

Narration: "Watch the refusals. The five QOR invoice is refused by the
chain, because the agent code has no limit check at all. The monitoring
bill crosses the daily limit and is refused by the chain too. The unknown
vendor is refused by the agent before signing: the allowlist and the
invoice hash are checked first, and the recipient is bound inside the
signed bytes, so a relayer cannot redirect a payment. Every payment is
signed by the agent key over a replay-bound digest with a per-authenticator
nonce."

Fallback: if a payment is slow, keep recording; the explorer link prints
when it lands. If the chain refuses with a nonce error, run the same
command again once; do not edit bills mid-take.

### 1:35-2:05 Vault

Commands (tests local, attack and withdraw with the official Workshop 2
vault tooling against the deployed vault address):

```bash
forge test
pnpm vault attack <recipient-0x> 0.5
pnpm vault withdraw <recipient-0x> 0.5
```

Expected: 12 tests passed; attack BLOCKED by the vault (BadPqcSignature);
withdraw WITHDRAWN with transaction hash.

Narration: "Treasury funds live in QDayVault. Twelve Foundry tests pass,
including key rotation. An attacker with only the classical key forges a
signature and is blocked by the vault itself. The guardian signs with
ML-DSA-87, verified on chain through the pqcVerify precompile, and the
withdrawal succeeds. The vault reads the guardian key from the chain
registry on every withdrawal, so rotation needs no redeploy."

Fallback: if the EVM window expired, run `pnpm window:scoped`, wait about
10 seconds, retry once. If withdraw still fails, show the pre-recorded
withdraw hash from `docs/addresses.md` in the explorer and say so plainly.

### 2:05-2:25 Revoke

Commands:

```bash
node agent/agent.mjs revoke
node agent/agent.mjs pay <vendor-qor1> 0.1 "after revoke"
```

Expected: agent revoked with hash; payment REFUSED BY THE CHAIN (linked key
is unbound or revoked).

Narration: "One owner transaction revokes the agent. The next payment is
refused by the chain. Worst case, a leaked agent key costs at most the
daily limit, and only until expiry or revoke."

### 2:25-2:45 Verification

Commands:

```bash
node scripts/verify-demo.mjs <LINK_HASH> <PAID_HASH> <WITHDRAW_HASH>
```

Expected: code 0, pqc_hybrid_verify verified, PQCHybridSignature present.

Narration: "Anyone can verify this from the public endpoint: success code
zero, the hybrid signature extension present, and the post-quantum
verification event marked verified."

Fallback: if a hash is not final yet, wait 10 seconds and rerun; the
script prints NOT FOUND with that instruction.

### 2:45-3:00 Close

Visual: `docs/addresses.md` filled table, then repository page.

Narration: "PQ Guardian Agent: on-chain limits for autonomous agents, a
post-quantum vault for the treasury, and a maximum loss equal to the daily
limit. Built on QoreChain Diana testnet. Repository and testnet addresses
are in the submission. Thank you."

## Recording and editing checklist

- [ ] One segment per take; keep command and full output in the same take.
- [ ] No `.env`, key files, recovery codes, or mnemonics ever on screen.
- [ ] Terminal font readable at 1080p; zoom the explorer for hash pages.
- [ ] Trim dead air between segments; total runtime at most 3:00.
- [ ] Captions or burned-in subtitles for narration (judges may watch muted).
- [ ] Title card: project name, track, "QoreChain Diana testnet".
- [ ] End card: repository URL and testnet addresses.
- [ ] Export MP4 (H.264), check audio levels, watch the full video once.
- [ ] Upload where the submission form asks; paste the link in the form and README.

## Submission form text (copy, then fill the bracketed parts)

Title: PQ Guardian Agent

Tagline: A bill-paying AI agent whose spending limits are enforced by the
chain, with a post-quantum ML-DSA-87 guardian vault for the treasury.

Description: PQ Guardian Agent lets a small team or DAO delegate bill
payments to an autonomous agent without handing it a treasury key. The
agent's ed25519 key is linked to the owner account under on-chain spending
rules (send only, 1 QOR per payment, 3 QOR per day, 24-hour expiry, uqor
only). Vendor allowlist and invoice-hash checks run before signing, the
recipient is bound in the authenticator sign-bytes, and value refusals come
from the chain itself. Larger funds stay in QDayVault, which releases only
with an ML-DSA-87 guardian signature verified on chain via the pqcVerify
precompile. A leaked agent key costs at most the daily limit; the owner
revokes it in one transaction. Built during Build Before Q-Day on
QoreChain Diana testnet, based on the official Workshop 2 examples
(credited in the repo) with original allowlist, invoice-binding, rotation
tests, and verification tooling.

Repository: [public GitHub URL]
Video: https://youtu.be/hYndPuNmRVU
Testnet addresses: owner [qor1...], gas wallet [qor1...], vault [0x...]
AI-native: [yes with AI_USAGE.md / no]
