#!/usr/bin/env node
// PQ Guardian Agent CLI skeleton.
// Working today: `check` validates bills against the vendor allowlist and
// the demo limits locally. Chain signing and submission are TODO and must
// follow the official Workshop 2 agent example (02-pq-agent) in
// https://github.com/qorechain/build-before-qday
// Real payment refusals must come from the chain, not from this file.
import { readFileSync } from "node:fs";

const PER_PAYMENT_LIMIT = 1.0; // QOR, demo value from the blueprint
const DAILY_LIMIT = 3.0; // QOR, demo value from the blueprint

function usage() {
  console.log("usage:");
  console.log("  node agent.mjs check <bills.json> <vendors.allowlist.json>");
  console.log("  node agent.mjs <init|whoami|rules|pay|revoke>   (TODO: chain integration)");
}

function check(billsPath, allowlistPath) {
  const bills = JSON.parse(readFileSync(billsPath, "utf8"));
  const allowlist = JSON.parse(readFileSync(allowlistPath, "utf8"));
  const allowed = new Set(allowlist.vendors.map((v) => v.address));
  let spent = 0;
  for (const bill of bills) {
    const amount = Number(bill.amountQor);
    if (!allowed.has(bill.to)) {
      console.log(`REFUSED  ${bill.memo}  ${amount} QOR  reason: vendor not on allowlist`);
      continue;
    }
    if (amount > PER_PAYMENT_LIMIT) {
      console.log(`REFUSED  ${bill.memo}  ${amount} QOR  reason: over per-payment limit ${PER_PAYMENT_LIMIT} QOR`);
      continue;
    }
    if (spent + amount > DAILY_LIMIT) {
      console.log(`REFUSED  ${bill.memo}  ${amount} QOR  reason: over daily limit ${DAILY_LIMIT} QOR (spent ${spent.toFixed(1)})`);
      continue;
    }
    spent += amount;
    console.log(`PAID     ${bill.memo}  ${amount} QOR  to ${bill.to}`);
  }
  console.log(`total paid: ${spent.toFixed(1)} QOR of ${DAILY_LIMIT} QOR daily limit (local simulation only)`);
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === "check" && a && b) {
  check(a, b);
} else if (["init", "whoami", "rules", "pay", "revoke"].includes(cmd)) {
  console.error(`TODO: '${cmd}' needs the Workshop 2 chain integration. See README.md.`);
  process.exit(1);
} else {
  usage();
  process.exit(cmd ? 1 : 0);
}
