# Testnet Addresses and Transactions

Public testnet addresses and transaction hashes only. Never record seeds, mnemonics, private keys, or recovery codes here.

Funded Diana testnet run executed 26 November 2026. All accounts are throwaway testnet accounts. Explorer: https://explore.qore.network (switch to Testnet).

- Owner qor1: qor1hvk58md7uj4au252xzye5peyxgm74x6px5j742
- Owner 0x: 0xbB2D43edBee4Abde2A8A30899A07243237ea9B41
- Agent key identifier (public only): ed25519 af3b8753c12d5577...
- Gas wallet qor1: qor1pq4ex4ngurgm647uv9zv78meukf52rvuk2cypm
- QDayVault 0x: 0x2566FCCD411847100C667D85D5AeBa195F722027
- Vendor hosting qor1: qor1f3lkp68cgpw2syl2aw82g2tdewr7y2743jf2tg
- Vendor api qor1: qor1u6dqgz3ry66azdvluzzjgsh850tus7t676zt7x
- Vendor monitoring qor1: qor1cu5hfqh38j986xlhpy69yx8h4q8s7nr0hcycdn
- Non-allowlisted vendor qor1: qor12k9tjsxp33u8lpkhdmnanrfha8gnypkyze8yuf

| Step | Transaction hash | Result |
| --- | --- | --- |
| Register PQ key (owner) | 956E8B2E6A7414A04D6629091822B6AC23FB853E58DDA61976C892BFAABB14B5 | ML-DSA-87 key registered |
| Register PQ key (gas) | 42B49869F4D675EA1F6CEE8549A6CB58047E04AA9917BBE27B051D259A2F7427 | ML-DSA-87 key registered |
| Link agent (1 QOR per payment, 3 QOR per day, 24 h) | 63E757E9193BE4C7315D4C317A462A4AA49EC834D61D6F6AC2283B126D131FE5 | Linked, hybrid ML-DSA-87 verified, expires 2026-11-27T07:55Z |
| Payment paid (hosting 0.8 QOR) | A09C96EC9DD9B8E530A7BB96D2C9762140688AD802577D7B2F49F112B519D5FC | PAID, pqc_hybrid_verify verified |
| Payment paid (api-credits 1 QOR) | DB2B161AB1F3AC70CB5587FD6C7A6A3953EB26A6B088560840A48037079ACD80 | PAID |
| Payment paid (domain 0.5 QOR) | 2B2E606115D0704CEFF08A7C38793BC0F0414E5B9A9D336D75AC177B5DD4CBE8 | PAID |
| Payment refused (per payment limit, 5 QOR invoice) | E63C126EF2A5EFA0890BFF2493EB5D312CB58FE0DC508A1FFBC1FCE248E6B372 | REFUSED BY THE CHAIN: per-tx limit 1000000uqor exceeded |
| Payment refused (daily limit, 0.9 QOR at 2.3 spent) | 4AFCD799B2EC0CCC3CDCFD1D4D7FF0F6C46937554C5246B6C90F4A6C9249E8B4 | REFUSED BY THE CHAIN: daily limit 3000000uqor exceeded |
| Payment refused (vendor not on allowlist) | (none, never signed) | REFUSED BY AGENT: vendor not on allowlist |
| Scoped EVM window open (600 blocks, 3 txs, 2 QOR) | 4B21E945C6BE7DA9696F403B015BCAA7BA49CBB410E63A24E736D59D26AF5B39 | Window opened, hybrid-signed |
| Vault deploy (1 QOR deposit, guardian = owner) | 0x02de808a0f24493c9f2c7a92a0d6dae1ba1dfe52a08faf4b0af1090ff4346209 | QDayVault 0x2566FCCD411847100C667D85D5AeBa195F722027 |
| Vault attack blocked (forged ML-DSA-87 signature, simulation) | (simulation, no transaction) | BLOCKED by the vault: BadPqcSignature |
| Vault withdraw (0.5 QOR, guardian ML-DSA-87 signature) | 0x7655fecc3fad349705473de0835ab78c9eda139279d4a58951e05b5d4607955a | WITHDRAWN, vault balance 0.5 QOR, nonce 1 |
| Revoke agent | 1AE7B1AE6C72F4D559AF23699C411C24E99127C42559B4F0672FA77FE7397D43 | Agent key REVOKED |
| Payment after revoke (0.1 QOR) | (refused, no payment) | REFUSED BY THE CHAIN: linked key is unbound or revoked |

Final balances after the run: owner 96.138124 QOR, gas wallet 99.16 QOR, vault 0.5 QOR.
