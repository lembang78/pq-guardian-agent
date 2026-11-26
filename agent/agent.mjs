#!/usr/bin/env node
// PQ Guardian Agent CLI.
// Working today: `check` validates bills against the vendor allowlist, the
// invoice memo hash, and the demo limits locally; `selftest` runs offline
// cases for that checker. Chain signing and submission are TODO and must
// follow the official Workshop 2 agent example (02-pq-agent) in
// https://github.com/qorechain/build-before-qday
// Real payment refusals must come from the chain, not from this file. The
// local checker only mirrors the demo sequence so it can be rehearsed.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const PER_PAYMENT_LIMIT = 1.0; // QOR, demo value from the blueprint
const DAILY_LIMIT = 3.0; // QOR, demo value from the blueprint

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

/// Pure demo evaluation. Returns one result per bill plus the total paid.
/// Order of checks mirrors the demo story: allowlist first (target), then
/// invoice binding, then value limits. On chain, value and daily refusals
/// come from the SpendingRule; the allowlist and hash checks are agent-side
/// layers, with the recipient bound in the authenticator sign-bytes.
export function evaluateBills(bills, allowlist) {
  const allowed = new Set(allowlist.vendors.map((v) => v.address));
  let spent = 0;
  const results = [];
  for (const bill of bills) {
    const amount = Number(bill.amountQor);
    if (!allowed.has(bill.to)) {
      results.push({ bill, amount, paid: false, reason: "vendor not on allowlist" });
      continue;
    }
    if (!hashMatches(bill)) {
      results.push({ bill, amount, paid: false, reason: "invoice hash mismatch" });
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

function usage() {
  console.log("usage:");
  console.log("  node agent.mjs check <bills.json> <vendors.allowlist.json>");
  console.log("  node agent.mjs selftest");
  console.log("  node agent.mjs <init|whoami|rules|pay|revoke>   (TODO: chain integration)");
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
  ];
  let failed = 0;
  for (const c of cases) {
    const got = evaluateBills(c.bills, allowlist).results.map((r) => r.paid);
    const ok = JSON.stringify(got) === JSON.stringify(c.expect);
    console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}`);
    if (!ok) failed += 1;
  }
  console.log(failed === 0 ? `selftest: ${cases.length} passed` : `selftest: ${failed} FAILED`);
  process.exit(failed === 0 ? 0 : 1);
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === "check" && a && b) {
  check(a, b);
} else if (cmd === "selftest") {
  selftest();
} else if (["init", "whoami", "rules", "pay", "revoke"].includes(cmd)) {
  console.error(`TODO: '${cmd}' needs the Workshop 2 chain integration. See README.md.`);
  process.exit(1);
} else if (cmd) {
  usage();
  process.exit(1);
} else {
  usage();
}
