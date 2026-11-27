# Video Recording Plan (evidence walkthrough, max 3 minutes)

The funded Diana run is already complete (26 November 2026, hashes in
`docs/addresses.md`), so this video is an honest evidence walkthrough:
local tests run live on camera, and every on-chain claim is shown from the
real transaction hashes on the public explorer and the public REST
endpoint. Do not present the local `check` simulation as a live payment;
label it as the local rehearsal of the same sequence.

Target 2:45, hard limit 3:00. Narration in English, read as written.
Never show `.env`, key files, mnemonics, or recovery codes on screen.
Terminal font 18+, dark background, notifications off, OBS 1080p, one
take per segment, cuts between segments only.

## Setup on the recording machine (off camera)

```powershell
node -v          # must be v22+
pnpm -v
git --version
forge --version  # must answer; dry-run now fails loudly if forge is missing
git clone https://github.com/lembang78/pq-guardian-agent.git
cd pq-guardian-agent
pnpm install
node scripts/demo-dryrun.mjs   # rehearsal, must finish green
```

Open these explorer tabs in advance (switch network to Testnet):
- Link: https://explore.qore.network/tx/63E757E9193BE4C7315D4C317A462A4AA49EC834D61D6F6AC2283B126D131FE5
- Paid: https://explore.qore.network/tx/A09C96EC9DD9B8E530A7BB96D2C9762140688AD802577D7B2F49F112B519D5FC
- Refused per-tx: https://explore.qore.network/tx/E63C126EF2A5EFA0890BFF2493EB5D312CB58FE0DC508A1FFBC1FCE248E6B372
- Refused daily: https://explore.qore.network/tx/4AFCD799B2EC0CCC3CDCFD1D4D7FF0F6C46937554C5246B6C90F4A6C9249E8B4
- Vault withdraw: https://explore.qore.network/tx/0x7655fecc3fad349705473de0835ab78c9eda139279d4a58951e05b5d4607955a
- Revoke: https://explore.qore.network/tx/1AE7B1AE6C72F4D559AF23699C411C24E99127C42559B4F0672FA77FE7397D43

## Segments

### 0:00-0:15 Hook
Visual: cover image, then README top.
Narration: "This is PQ Guardian Agent. An AI agent that pays your team's
bills, but cannot drain your treasury, even if its server is hijacked,
because its limits live on chain, not in its own code."

### 0:15-0:35 Architecture
Visual: README architecture section.
Narration: "Three keys, three roles. The owner holds the money and signs
with both secp256k1 and ML-DSA-87. The agent holds only an ed25519 key
linked to the owner under on-chain rules. A separate gas wallet submits
requests and pays fees. Large funds sit in a vault that only releases with
a post-quantum guardian signature."

### 0:35-1:10 Local tests, live on camera
Commands:
```powershell
node agent/agent.mjs selftest
node agent/agent.mjs check agent/bills.example.json agent/vendors.allowlist.json
forge test
```
Expected: selftest 7 passed; check shows 3 PAID and 3 REFUSED with
reasons; forge 12 passed.
Narration: "First, the local checks. Seven agent selftests pass. The bill
checker rehearses the exact sequence: three payments inside the limits,
a five QOR invoice over the per-payment limit, a bill over the daily
limit, and an unknown vendor refused before signing. And twelve Foundry
tests pass for the vault, including guardian key rotation. Now the same
sequence, for real, on the Diana testnet."

### 1:10-1:55 On-chain evidence
Visual: explorer tabs in order: link, paid, refused per-tx, refused
daily. Zoom each page.
Narration: "This is the link transaction: send only, one QOR per payment,
three QOR per day, twenty-four hours, hybrid-signed and verified. This
payment went through. This five QOR invoice was refused by the chain
itself, because the agent code has no limit check at all. And this bill
crossed the daily limit after two point three QOR spent, and was refused
by the chain too. The unknown vendor never reached the chain: the agent
refused it before signing, because the recipient is checked against the
allowlist and bound inside the signed bytes."

### 1:55-2:25 Vault
Visual: explorer withdraw tab, then `docs/addresses.md` vault rows.
Narration: "Treasury funds live in QDayVault at this address. An attacker
with only the classical key forged a signature and was blocked by the
vault itself: BadPqcSignature. The guardian then signed with ML-DSA-87,
verified on chain through the pqcVerify precompile, and zero point five
QOR was withdrawn. The vault reads the guardian key from the chain
registry on every withdrawal, so key rotation needs no redeploy."

### 2:25-2:45 Revoke and verification
Commands:
```powershell
node scripts/verify-demo.mjs 63E757E9193BE4C7315D4C317A462A4AA49EC834D61D6F6AC2283B126D131FE5 A09C96EC9DD9B8E530A7BB96D2C9762140688AD802577D7B2F49F112B519D5FC
```
Visual: verifier output, then revoke explorer tab.
Narration: "One owner transaction revoked the agent, and the next payment
was refused by the chain. Anyone can verify all of this from the public
endpoint: success code zero, and the post-quantum verification event
marked verified. Worst case, a leaked agent key costs at most the daily
limit, and only until expiry or revoke."

### 2:45-3:00 Close
Visual: `docs/addresses.md` table, then the GitHub repository page.
Narration: "PQ Guardian Agent: on-chain limits for autonomous agents, a
post-quantum vault for the treasury, built on QoreChain Diana testnet.
Repository and testnet addresses are in the submission. Thank you."

## After recording

- [ ] Total runtime at most 3:00, watch the full video once
- [ ] Captions or burned-in subtitles (judges may watch muted)
- [ ] Export MP4 H.264, upload, paste the link into the submission form
- [ ] Add the video link to README and docs/submission-text.md, push
