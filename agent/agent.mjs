#!/usr/bin/env node
// PQ Guardian Agent CLI. QoreChain diana testnet only. Never prints key material.
//
// Three keys, three roles:
//   owner   your account (hybrid secp256k1 + ML-DSA-87). Holds the money, sets the rules.
//   agent   an ed25519 key the agent holds. It can ask to spend from the owner's
//           account, but only inside the rules the owner wrote on chain.
//   gas     the agent's small fee wallet (hybrid). It submits the agent's requests
//           and pays the fees. It never holds the owner's money.
//
// Local commands (no chain, no dependencies):
//   node agent.mjs check <bills.json> <vendors.allowlist.json>
//   node agent.mjs selftest
//
// Chain commands (need `pnpm install` and funded throwaway testnet accounts):
//   node agent.mjs init                          create the agent key and its gas wallet
//   node agent.mjs owner-init                    create a throwaway owner account (testnet)
//   node agent.mjs whoami                        addresses of owner, agent and gas wallet
//   node agent.mjs balance                       balances of owner and gas wallet
//   node agent.mjs register owner|gas            register the account's ML-DSA-87 key (once)
//   node agent.mjs link <perTxQOR> <dailyQOR> [hours]   owner links the agent with limits
//   node agent.mjs rules                         what the chain enforces for this agent
//   node agent.mjs pay <to> <QOR> [memo]         the agent pays one bill
//   node agent.mjs run <bills.json> [allowlist]  the agent pays a list of bills
//   node agent.mjs revoke                        owner revokes the agent
//
// Chain flow adapted from the official Workshop 2 agent example (02-pq-agent,
// Apache-2.0) in https://github.com/qorechain/build-before-qday credited here.
// Original layers in this project: vendor allowlist and invoice memo hash
// checks before signing in `run`, dynamic SDK loading so local commands work
// without dependencies, and honest REFUSED BY AGENT vs REFUSED BY THE CHAIN
// labelling. Value and daily refusals always come from the chain: `pay` has
// no limit check, exactly like the official example.
import { readFileSync, writeFileSync, existsSync, mkdirSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes, createHash } from "node:crypto";

const PER_PAYMENT_LIMIT = 1.0; // QOR, demo value from the blueprint (local checker only)
const DAILY_LIMIT = 3.0; // QOR, demo value from the blueprint (local checker only)

const CHAIN_ID = "qorechain-diana";
const REST = process.env.QORE_REST ?? "https://api-testnet.qore.host";
const RPC = process.env.QORE_RPC ?? "https://rpc-testnet.qore.host";
const EXPLORER = "https://explore.qore.network/tx/";
const DIR = process.env.QDAY_DIR ?? join(homedir(), ".config", "qday");
const OWNER_ENV = process.env.OWNER_ENV ?? join(DIR, "owner.env");
const AGENT_ENV = process.env.AGENT_ENV ?? join(DIR, "agent.env");

// ---------------------------------------------------------------------------
// Local checker (pure, dependency-free)
// ---------------------------------------------------------------------------

/// Invoice binding used by this project: sha256 of "to|amountQor|memo".
/// A bill that carries an invoiceHash must match this digest, so a payment
/// cannot be silently re-pointed at a different invoice after approval.
export function invoiceHash(bill) {
  return createHash("sha256").update(`${bill.to}|${bill.amountQor}|${bill.memo}`).digest("hex");
}

function hashMatches(bill) {
  if (!bill.invoiceHash) return true;
  const given = String(bill.invoiceHash).replace(/^sha256:/, "").toLowerCase();
  return given === invoiceHash(bill);
}

/// Accept both bill shapes: ours {memo,to,amountQor,invoiceHash} and the
/// official example {name,to,qor}.
export function normalizeBill(b) {
  return {
    memo: b.memo ?? b.name ?? "agent payment",
    to: b.to,
    amountQor: b.amountQor ?? b.qor,
    invoiceHash: b.invoiceHash,
  };
}

/// Agent-side target layer: allowlist and invoice binding, checked before
/// signing. Returns a refusal reason, or "" when the bill may be signed.
/// This never checks value limits; those refusals must come from the chain.
export function agentSideRefusal(bill, allowlist) {
  if (allowlist) {
    const allowed = new Set(allowlist.vendors.map((v) => v.address));
    if (!allowed.has(bill.to)) return "vendor not on allowlist";
  }
  if (!hashMatches(bill)) return "invoice hash mismatch";
  return "";
}

/// Pure demo evaluation for the local `check` command. Mirrors the demo
/// sequence including value limits, for rehearsal only.
export function evaluateBills(bills, allowlist) {
  let spent = 0;
  const results = [];
  for (const raw of bills) {
    const bill = normalizeBill(raw);
    const amount = Number(bill.amountQor);
    const refusal = agentSideRefusal(bill, allowlist);
    if (refusal) {
      results.push({ bill, amount, paid: false, reason: refusal });
      continue;
    }
    if (amount > PER_PAYMENT_LIMIT) {
      results.push({ bill, amount, paid: false, reason: `over per-payment limit ${PER_PAYMENT_LIMIT} QOR` });
      continue;
    }
    if (spent + amount > DAILY_LIMIT) {
      results.push({
        bill,
        amount,
        paid: false,
        reason: `over daily limit ${DAILY_LIMIT} QOR (spent ${spent.toFixed(1)})`,
      });
      continue;
    }
    spent += amount;
    results.push({ bill, amount, paid: true, reason: "" });
  }
  return { results, spent };
}

function check(billsPath, allowlistPath) {
  const bills = JSON.parse(readFileSync(billsPath, "utf8"));
  const allowlist = JSON.parse(readFileSync(allowlistPath, "utf8"));
  const { results, spent } = evaluateBills(bills, allowlist);
  for (const r of results) {
    if (r.paid) {
      console.log(`PAID     ${r.bill.memo}  ${r.amount} QOR  to ${r.bill.to}`);
    } else {
      console.log(`REFUSED  ${r.bill.memo}  ${r.amount} QOR  reason: ${r.reason}`);
    }
  }
  console.log(`total paid: ${spent.toFixed(1)} QOR of ${DAILY_LIMIT} QOR daily limit (local simulation only)`);
}

function selftest() {
  const allowlist = { vendors: [{ address: "qor1vendor" }] };
  const good = { memo: "hosting", to: "qor1vendor", amountQor: 0.8 };
  good.invoiceHash = `sha256:${invoiceHash(good)}`;
  const tampered = { ...good, memo: "hosting-edited" }; // hash no longer matches
  const cases = [
    { name: "allowlisted bill with matching hash pays", bills: [good], expect: [true] },
    { name: "tampered invoice hash is refused", bills: [tampered], expect: [false] },
    {
      name: "unknown vendor is refused",
      bills: [{ memo: "x", to: "qor1stranger", amountQor: 0.5 }],
      expect: [false],
    },
    {
      name: "over per-payment limit is refused",
      bills: [{ memo: "big", to: "qor1vendor", amountQor: 5 }],
      expect: [false],
    },
    {
      name: "daily limit refuses the bill that crosses it",
      bills: [
        { memo: "a", to: "qor1vendor", amountQor: 1 },
        { memo: "b", to: "qor1vendor", amountQor: 1 },
        { memo: "c", to: "qor1vendor", amountQor: 1 },
        { memo: "d", to: "qor1vendor", amountQor: 0.5 },
      ],
      expect: [true, true, true, false],
    },
    {
      name: "official bill shape is normalised",
      bills: [{ name: "official", to: "qor1vendor", qor: 0.5 }],
      expect: [true],
    },
    {
      name: "agent-side layer never refuses on value",
      bills: [{ memo: "big", to: "qor1vendor", amountQor: 99 }],
      expect: [true],
      agentSideOnly: true,
    },
  ];
  let failed = 0;
  for (const c of cases) {
    const got = c.agentSideOnly
      ? c.bills.map((b) => agentSideRefusal(normalizeBill(b), allowlist) === "")
      : evaluateBills(c.bills, allowlist).results.map((r) => r.paid);
    const ok = JSON.stringify(got) === JSON.stringify(c.expect);
    console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}`);
    if (!ok) failed += 1;
  }
  console.log(failed === 0 ? `selftest: ${cases.length} passed` : `selftest: ${failed} FAILED`);
  process.exit(failed === 0 ? 0 : 1);
}

// ---------------------------------------------------------------------------
// Chain integration (SDK loaded lazily so local commands need no install)
// ---------------------------------------------------------------------------

let sdk = null;
async function loadSdk() {
  if (sdk) return sdk;
  // Sequential imports: parallel dynamic imports race on shared ESM
  // dependencies (@scure/base) under Node 24.
  const { StargateClient } = await import("@cosmjs/stargate");
  const { ed25519 } = await import("@noble/curves/ed25519");
  const qore = await import("@qorechain/sdk");
  sdk = { StargateClient, ed25519, ...qore };
  return sdk;
}

const readEnv = (file) => {
  if (!existsSync(file)) {
    throw new Error(`missing ${file}: run "node agent.mjs ${file === AGENT_ENV ? "init" : "owner-init"}" first`);
  }
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"(.*)"$/, "$1")]),
  );
};
const writeSecret = (file, lines) => {
  mkdirSync(DIR, { recursive: true, mode: 0o700 });
  if (existsSync(file)) throw new Error(`${file} already exists; not overwriting`);
  writeFileSync(file, lines.join("\n") + "\n", { mode: 0o600 });
  chmodSync(file, 0o600);
};
const toUqor = (qor) => {
  if (!/^\d+(\.\d{1,6})?$/.test(String(qor))) throw new Error(`amount in QOR, e.g. 1 or 0.5 (got "${qor}")`);
  const [i, f = ""] = String(qor).split(".");
  return (BigInt(i) * 1000000n + BigInt((f + "000000").slice(0, 6))).toString();
};
const fmt = (uqor) => `${(Number(uqor) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 6 })} QOR`;
const hex = (b) => Buffer.from(b).toString("hex");

async function owner() {
  const { deriveUnifiedAccount } = await loadSdk();
  return deriveUnifiedAccount(readEnv(OWNER_ENV).QORE_MNEMONIC, 0);
}
async function gas() {
  const { deriveUnifiedAccount } = await loadSdk();
  return deriveUnifiedAccount(readEnv(AGENT_ENV).GAS_MNEMONIC, 0);
}
async function agentKey() {
  const { ed25519 } = await loadSdk();
  const sk = Uint8Array.from(Buffer.from(readEnv(AGENT_ENV).AGENT_ED25519_KEY, "hex"));
  const pk = ed25519.getPublicKey(sk);
  return { sk, pk, wallet: { publicKey: pk, async signMessage(m) { return { signature: ed25519.sign(m, sk) }; } } };
}

async function getJson(path) {
  const r = await fetch(`${REST}${path}`);
  return r.status === 200 ? r.json() : null;
}
async function balanceOf(addr) {
  const b = await getJson(`/cosmos/bank/v1beta1/balances/${addr}`);
  return b?.balances?.find((x) => x.denom === "uqor")?.amount ?? "0";
}

// Sign with the account's keys and broadcast. mode: "hybrid" (normal) or
// "classical" (only for the one-time ML-DSA key registration).
async function broadcast(acc, messages, memo, mode = "hybrid") {
  const { EthNativeSigner, StargateClient } = await loadSdk();
  const a = await getJson(`/cosmos/auth/v1beta1/accounts/${acc.cosmos}`);
  if (!a) throw new Error(`account ${acc.cosmos} does not exist on chain yet: fund it from the faucet first`);
  const base = a?.account?.base_account ?? a?.account ?? {};
  const signer = new EthNativeSigner(acc, { signMode: mode, rest: REST });
  const transport = await StargateClient.connect(RPC);
  const req = {
    chainId: CHAIN_ID,
    accountNumber: BigInt(base.account_number ?? 0),
    sequence: BigInt(base.sequence ?? 0),
    memo,
    messages,
  };
  try {
    let gasLimit = 800000;
    try {
      const sim = await signer.simulate?.(transport, req);
      if (sim) gasLimit = Math.ceil(Number(sim) * 1.4);
    } catch {
      /* keep the generous default */
    }
    const fee = { amount: [{ denom: "uqor", amount: String(Math.ceil(gasLimit * 0.15)) }], gas: String(gasLimit) };
    return await signer.signAndBroadcast(transport, { ...req, fee });
  } finally {
    transport.disconnect();
  }
}

// The chain's own record of the transaction: code and the hybrid check.
async function onChain(hash) {
  for (let i = 0; i < 20; i++) {
    const t = await getJson(`/cosmos/tx/v1beta1/txs/${hash}`);
    if (t) {
      const ev = t.tx_response.events
        .filter((e) => e.type === "pqc_hybrid_verify")
        .map((e) => Object.fromEntries(e.attributes.map((x) => [x.key, x.value])));
      return { code: t.tx_response.code, events: t.tx_response.events, hybrid: ev.some((e) => e.status === "verified") };
    }
    await new Promise((s) => setTimeout(s, 3000));
  }
  return null;
}

const cmds = {
  async init() {
    const { generateMnemonic, deriveUnifiedAccount, ed25519 } = await loadSdk();
    const sk = randomBytes(32);
    const gasMnemonic = generateMnemonic(256);
    writeSecret(AGENT_ENV, [
      "# PQ Guardian Agent keys. QoreChain diana TESTNET only. Never fund on mainnet.",
      `AGENT_ED25519_KEY=${sk.toString("hex")}`,
      `GAS_MNEMONIC="${gasMnemonic}"`,
    ]);
    const g = await deriveUnifiedAccount(gasMnemonic, 0);
    console.log(`agent key   ed25519 ${hex(ed25519.getPublicKey(sk)).slice(0, 16)}...  (saved in ${AGENT_ENV})`);
    console.log(`gas wallet  ${g.cosmos}`);
    console.log(`\nNext: send ~3 testnet QOR to the gas wallet, then: node agent.mjs register gas`);
  },
  async "owner-init"() {
    const { generateMnemonic, deriveUnifiedAccount } = await loadSdk();
    const m = generateMnemonic(256);
    writeSecret(OWNER_ENV, ["# PQ Guardian owner account. QoreChain diana TESTNET only.", `QORE_MNEMONIC="${m}"`]);
    console.log(`owner       ${(await deriveUnifiedAccount(m, 0)).cosmos}  (saved in ${OWNER_ENV})`);
  },
  async whoami() {
    const o = existsSync(OWNER_ENV) ? (await owner()).cosmos : "(no owner yet)";
    console.log(`owner       ${o}`);
    if (existsSync(AGENT_ENV)) {
      console.log(`agent key   ed25519 ${hex((await agentKey()).pk).slice(0, 16)}...`);
      console.log(`gas wallet  ${(await gas()).cosmos}`);
    }
  },
  async register(who) {
    const { fetchPqcStatus, signProofOfPossession, buildRegisterPqcKeyMsg } = await loadSdk();
    const acc = who === "gas" ? await gas() : await owner();
    const st = await fetchPqcStatus({ rest: REST, address: acc.cosmos });
    if (st.registered) {
      console.log(`${acc.cosmos}: ML-DSA-87 key already registered`);
      return;
    }
    const pop = signProofOfPossession({ chainId: CHAIN_ID, account: acc.cosmos, keypair: acc.pqc });
    const msg = buildRegisterPqcKeyMsg(acc.cosmos, { pqcKeypair: acc.pqc, proofOfPossession: pop });
    const res = await broadcast(acc, [msg], "register ML-DSA-87 key", "classical");
    console.log(
      res.code === 0
        ? `${acc.cosmos}: ML-DSA-87 key registered  ${res.transactionHash}`
        : `REFUSED code ${res.code}: ${res.rawLog}`,
    );
    if (res.code) process.exitCode = 1;
  },
  async link(perTx, daily, hours = "24") {
    if (!perTx || !daily) throw new Error("usage: node agent.mjs link <perTxQOR> <dailyQOR> [hours]");
    const { signAuthenticatorLinkEd25519, linkAuthenticatorMsgs } = await loadSdk();
    const o = await owner();
    const k = await agentKey();
    const proof = signAuthenticatorLinkEd25519({ chainId: CHAIN_ID, account: o.cosmos, privateKey: k.sk });
    const msgs = linkAuthenticatorMsgs({
      owner: o.cosmos,
      chainId: CHAIN_ID,
      ...proof,
      permissions: ["send"],
      expiryUnix: Math.floor(Date.now() / 1000) + Number(hours) * 3600,
      label: "pq-guardian agent",
      spendingRule: {
        id: "agent",
        enabled: true,
        perTxLimit: toUqor(perTx),
        dailyLimit: toUqor(daily),
        allowedDenoms: ["uqor"],
      },
    });
    const res = await broadcast(o, msgs, "link pq-guardian agent");
    if (res.code) {
      console.log(`REFUSED code ${res.code}: ${res.rawLog}`);
      process.exitCode = 1;
      return;
    }
    const c = await onChain(res.transactionHash);
    console.log(`agent linked to ${o.cosmos}`);
    console.log(`  may do      send QOR only`);
    console.log(`  per payment ${perTx} QOR   per day ${daily} QOR   expires in ${hours} h`);
    console.log(`  owner tx    ${res.transactionHash}  ${c?.hybrid ? "hybrid ML-DSA-87: verified" : ""}`);
  },
  async rules() {
    const { fetchSpendingRules, fetchAuthenticators, fetchAuthNonce } = await loadSdk();
    const o = await owner();
    const k = await agentKey();
    const [r, auths, n] = await Promise.all([
      fetchSpendingRules({ rest: REST, address: o.cosmos }),
      fetchAuthenticators({ rest: REST, address: o.cosmos }),
      fetchAuthNonce({ rest: REST, address: o.cosmos, pubkey: k.pk }),
    ]);
    const me = auths.find((a) => a.pubkeyHex.toLowerCase() === hex(k.pk));
    console.log(`account ${o.cosmos}  balance ${fmt(await balanceOf(o.cosmos))}`);
    for (const x of r.rules) {
      console.log(
        `  rule "${x.id}" ${x.enabled ? "on" : "off"}: per payment ${fmt(x.perTxLimit)}, per day ${fmt(x.dailyLimit)}, denoms ${x.allowedDenoms.join(",") || "any"}`,
      );
    }
    if (!me) {
      console.log("  agent key: not linked");
      return;
    }
    console.log(
      `  agent key: ${me.revoked ? "REVOKED" : "linked"}, may: ${me.permissions.join(",")}, expires ${new Date(Number(me.expiryUnix) * 1000).toISOString().slice(0, 16)}Z, payments made: ${n.nonce}`,
    );
  },
  async pay(to, qor, memo = "agent payment") {
    if (!to || !qor) throw new Error("usage: node agent.mjs pay <to> <QOR> [memo]");
    const { fetchAuthNonce, buildPhantomExecuteCosmos, decodeAuthenticatorExecutions } = await loadSdk();
    const o = await owner();
    const g = await gas();
    const k = await agentKey();
    const { nonce } = await fetchAuthNonce({ rest: REST, address: o.cosmos, pubkey: k.pk });
    const msg = await buildPhantomExecuteCosmos({
      wallet: k.wallet,
      relayer: g.cosmos,
      chainId: CHAIN_ID,
      account: o.cosmos,
      to,
      amount: `${toUqor(qor)}uqor`,
      nonce,
    });
    let res;
    try {
      res = await broadcast(g, [msg], memo);
    } catch (e) {
      const why =
        String(e?.message ?? e).match(/: ([^:()]*(revoked|expired|not permitted)[^()]*)\)/)?.[1] ??
        String(e?.message ?? e);
      console.log(`  ${qor} QOR -> ${to.slice(0, 14)}...  REFUSED BY THE CHAIN: ${why}`);
      process.exitCode = 1;
      return false;
    }
    if (res.code) {
      console.log(`  ${qor} QOR -> ${to}: REFUSED code ${res.code}: ${res.rawLog}`);
      process.exitCode = 1;
      return false;
    }
    const c = await onChain(res.transactionHash);
    const [x] = decodeAuthenticatorExecutions(
      { msgResponses: res.msgResponses ?? [], events: c?.events ?? res.events ?? [] },
      [msg],
    );
    if (x && !x.success) {
      console.log(`  ${qor} QOR -> ${to.slice(0, 14)}...  REFUSED BY THE CHAIN: ${x.reason || x.vmError || "execution failed"}`);
      console.log(`      ${EXPLORER}${res.transactionHash}`);
      return false;
    }
    console.log(`  ${qor} QOR -> ${to.slice(0, 14)}...  PAID  (${memo})${c?.hybrid ? "  hybrid ML-DSA-87: verified" : ""}`);
    console.log(`      ${EXPLORER}${res.transactionHash}`);
    return true;
  },
  async run(file, allowlistFile) {
    if (!file) throw new Error("usage: node agent.mjs run <bills.json> [vendors.allowlist.json]");
    const bills = JSON.parse(readFileSync(file, "utf8")).map(normalizeBill);
    const allowlistPath = allowlistFile ?? "agent/vendors.allowlist.json";
    const allowlist = existsSync(allowlistPath) ? JSON.parse(readFileSync(allowlistPath, "utf8")) : null;
    console.log(`agent: ${bills.length} bills to pay from ${(await owner()).cosmos}\n`);
    let paid = 0;
    let refusedByAgent = 0;
    let refusedByChain = 0;
    for (const b of bills) {
      console.log(`- ${b.memo}: ${b.amountQor} QOR`);
      const refusal = agentSideRefusal(b, allowlist);
      if (refusal) {
        console.log(`  REFUSED BY AGENT: ${refusal} (never signed)`);
        refusedByAgent += 1;
        continue;
      }
      if (await cmds.pay(b.to, String(b.amountQor), b.memo)) paid += 1;
      else refusedByChain += 1;
    }
    console.log(
      `\nagent: ${paid} paid, ${refusedByAgent} refused by agent (allowlist/hash), ${refusedByChain} refused by the chain (limits)`,
    );
    process.exitCode = 0;
  },
  async revoke() {
    const { revokeAuthenticatorMsg } = await loadSdk();
    const o = await owner();
    const k = await agentKey();
    const res = await broadcast(
      o,
      [revokeAuthenticatorMsg({ owner: o.cosmos, scheme: "ed25519", pubkey: k.pk })],
      "revoke agent",
    );
    console.log(res.code === 0 ? `agent revoked  ${res.transactionHash}` : `REFUSED code ${res.code}: ${res.rawLog}`);
    if (res.code) process.exitCode = 1;
  },
  async balance() {
    const o = await owner();
    const g = await gas();
    console.log(`owner       ${o.cosmos}  ${fmt(await balanceOf(o.cosmos))}`);
    console.log(`gas wallet  ${g.cosmos}  ${fmt(await balanceOf(g.cosmos))}`);
  },
};

function usage() {
  console.log("PQ Guardian Agent (QoreChain diana testnet only)");
  console.log("  node agent.mjs check <bills.json> <vendors.allowlist.json>   local rehearsal");
  console.log("  node agent.mjs selftest                                      offline checker tests");
  console.log("  node agent.mjs init | owner-init | whoami | balance          keys and addresses");
  console.log("  node agent.mjs register owner|gas                            register ML-DSA-87 key (once)");
  console.log("  node agent.mjs link <perTxQOR> <dailyQOR> [hours]            link agent with on-chain limits");
  console.log("  node agent.mjs rules                                         what the chain enforces");
  console.log("  node agent.mjs pay <to> <QOR> [memo]                         pay one bill via the chain");
  console.log("  node agent.mjs run <bills.json> [allowlist]                  pay a bill list via the chain");
  console.log("  node agent.mjs revoke                                        revoke the agent");
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "check" && args[0] && args[1]) {
  check(args[0], args[1]);
} else if (cmd === "selftest") {
  selftest();
} else if (cmd && cmds[cmd]) {
  cmds[cmd](...args).catch((e) => {
    console.error(`error: ${e?.message ?? e}`);
    process.exitCode = 1;
  });
} else {
  usage();
  process.exit(cmd ? 1 : 0);
}
