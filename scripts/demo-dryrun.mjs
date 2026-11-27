#!/usr/bin/env node
// Demo dry-run rehearsal. Runs the local, fund-free parts of the video
// sequence with segment banners that match docs/demo-script.md, so the
// recording can be rehearsed before any testnet account is funded.
// Never signs, never broadcasts, never reads key files.
//
// Usage: node scripts/demo-dryrun.mjs [--pause <seconds>]
import { spawnSync } from "node:child_process";

const pauseArg = process.argv.indexOf("--pause");
const pauseSeconds = pauseArg >= 0 ? Number(process.argv[pauseArg + 1]) || 0 : 0;

function banner(time, title) {
  console.log(`\n=== [${time}] ${title} ===`);
}

let skipped = [];

function run(label, command, args, { optional = false } = {}) {
  console.log(`$ ${command} ${args.join(" ")}`);
  const r = spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (r.error && optional) {
    console.log(`WARNING: ${label} skipped - '${command}' not found on PATH. This segment is NOT verified.`);
    skipped.push(label);
    return true;
  }
  if (r.status !== 0) {
    console.log(`FAILED: ${label} exited with ${r.status}`);
    return false;
  }
  return true;
}

async function pause() {
  if (pauseSeconds > 0) await new Promise((s) => setTimeout(s, pauseSeconds * 1000));
}

let ok = true;

banner("0:00-0:35", "Problem and architecture (show README, no commands)");
await pause();

banner("0:35-0:55", "Local rehearsal of the agent sequence (funded run uses the same bills)");
ok = run("agent selftest", "node", ["agent/agent.mjs", "selftest"]) && ok;
ok = run("agent check", "node", ["agent/agent.mjs", "check", "agent/bills.example.json", "agent/vendors.allowlist.json"]) && ok;
await pause();

banner("0:55-1:35", "Funded agent run on Diana (rehearsed above; live run needs faucet accounts)");
console.log("Live commands for recording day:");
console.log("  node agent/agent.mjs whoami");
console.log("  node agent/agent.mjs balance");
console.log("  node agent/agent.mjs register owner && node agent/agent.mjs register gas");
console.log("  node agent/agent.mjs link 1 3");
console.log("  node agent/agent.mjs rules");
console.log("  node agent/agent.mjs run agent/bills.example.json agent/vendors.allowlist.json");
await pause();

banner("1:35-2:05", "Vault tests (live attack/withdraw use the official Workshop 2 vault tooling)");
ok = run("forge test", "forge", ["test"], { optional: true }) && ok;
await pause();

banner("2:05-2:25", "Revoke (live only)");
console.log("Live commands for recording day:");
console.log("  node agent/agent.mjs revoke");
console.log('  node agent/agent.mjs pay <vendor-qor1> 0.1 "after revoke"   (must be refused)');
await pause();

banner("2:25-2:45", "Verification (offline parser check now, live hashes on recording day)");
ok = run("verifier selftest", "node", ["scripts/verify-demo.mjs", "--selftest"]) && ok;
console.log("Live command for recording day: node scripts/verify-demo.mjs <HASH> [<HASH> ...]");
await pause();

banner("2:45-3:00", "Close (show docs/addresses.md and the repository)");
if (!ok) {
  console.log("\nDry run finished WITH FAILURES above.");
  process.exit(1);
}
if (skipped.length > 0) {
  console.log(`\nDry run INCOMPLETE: skipped segment(s): ${skipped.join(", ")}.`);
  console.log("Install the missing tool (for forge: Foundry, https://getfoundry.sh), confirm 'forge --version' answers, then re-run. Do not record yet.");
  process.exit(1);
}
console.log("\nDry run finished: all local segments passed.");
process.exit(0);
