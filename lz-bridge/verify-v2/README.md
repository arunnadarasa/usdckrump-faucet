# Verify-v2 — BaseScan / Etherscan API v2

This folder holds **Etherscan API v2** verification for contracts on Base Sepolia. BaseScan has moved to API v2; the standard Hardhat `verify` plugin still uses v1, so use the scripts and docs here for verification.

## Contents

- **README.md** (this file) — overview
- **VERIFY_BASE_USDCKRUMP.md** — manual verification steps for USDC Krump OFT on Base Sepolia
- **verify-usdckrump-base-v2.js** — script to verify USDC Krump OFT via Etherscan API v2 (requires `ETHERSCAN_API_KEY` or `BASESCAN_API_KEY` in `.env` at repo root)

## Quick start

From the **lz-bridge** root (parent of `verify-v2`):

```bash
# Optional: verify USDC Krump OFT on Base Sepolia via API v2 (needs API key in .env)
node verify-v2/verify-usdckrump-base-v2.js
```

If you don’t have an API key or the script fails, follow **VERIFY_BASE_USDCKRUMP.md** to verify manually on BaseScan.
