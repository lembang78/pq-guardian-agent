#!/usr/bin/env node
// Read-only verification helper for demo transactions.
// For each transaction hash given on the command line (or found in
// docs/addresses.md), fetch the public Diana testnet REST record and print
// the success code, whether a PQCHybridSignature extension is present, and
// the pqc_hybrid_verify event status. Never signs or broadcasts. No keys.
//
// Usage:
//   node scripts/verify-demo.mjs <HASH> [<HASH> ...]
//   node scripts/verify-demo.mjs            (reads hashes from docs/addresses.md)
//   node scripts/verify-demo.mjs --selftest (offline parser check)
import { readFileSync } from "node:fs";

const REST = process.env.QORE_REST_URL?.trim() || "https://api-testnet.qore.host";

export function summariseTx(record) {
  const resp = record?.tx_response ?? {};
  const events = Array.isArray(resp.events) ? resp.events : [];
  const hybrid = events.find((e) => e.type === "pqc_hybrid_verify");
  const statusAttr = hybrid?.attributes?.find((a) => a.key === "status");
  const extensions = record?.tx?.auth_info?.extension_options ?? [];
  const hasHybridSig = JSON.stringify(extensions).includes("PQCHybridSignature");
  return {
    code: resp.code ?? null,
    height: resp.height ?? null,
    hybridVerifyStatus: statusAttr?.value ?? null,
    hasHybridSignature: hasHybridSig,
  };
}

async function verifyHash(hash) {
  const url = `${REST}/cosmos/tx/v1beta1/txs/${hash}`;
  const res = await fetch(url);
  if (!res.ok) {
    console.log(`${hash}  NOT FOUND (HTTP ${res.status}) - wait a few seconds and retry`);
    return false;
  }
  const record = await res.json();
  const s = summariseTx(record);
  const ok = s.code === 0 && s.hybridVerifyStatus === "verified";
  console.log(
    `${hash}  code=${s.code} height=${s.height} pqc_hybrid_verify=${s.hybridVerifyStatus ?? "missing"} ` +
      `PQCHybridSignature=${s.hasHybridSignature ? "present" : "absent"} ${ok ? "VERIFIED" : "CHECK"}`,
  );
  return ok;
}

function hashesFromAddressesDoc() {
  try {
    const text = readFileSync(new URL("../docs/addresses.md", import.meta.url), "utf8");
    return [...new Set(text.match(/\b[0-9A-Fa-f]{64}\b/g) ?? [])];
  } catch {
    return [];
  }
}

function selftest() {
  const sample = {
    tx: { auth_info: { extension_options: [{ "@type": "/qorechain.pqc.v1.PQCHybridSignature" }] } },
    tx_response: {
      code: 0,
      height: "12345",
      events: [{ type: "pqc_hybrid_verify", attributes: [{ key: "status", value: "verified" }] }],
    },
  };
  const s = summariseTx(sample);
  const ok = s.code === 0 && s.hybridVerifyStatus === "verified" && s.hasHybridSignature === true;
  console.log(`${ok ? "PASS" : "FAIL"}  summariseTx reads code, hybrid event, and signature extension`);
  console.log(ok ? "selftest: 1 passed" : "selftest: 1 FAILED");
  process.exit(ok ? 0 : 1);
}

const args = process.argv.slice(2);
if (args[0] === "--selftest") {
  selftest();
} else {
  const hashes = args.length > 0 ? args : hashesFromAddressesDoc();
  if (hashes.length === 0) {
    console.log("No hashes given and none found in docs/addresses.md. Pass hashes as arguments.");
    process.exit(1);
  }
  let allOk = true;
  for (const h of hashes) {
    if (!(await verifyHash(h))) allOk = false;
  }
  process.exit(allOk ? 0 : 1);
}
