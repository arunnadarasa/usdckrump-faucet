# Verify USDC Krump OFT on Base Sepolia (BaseScan)

**Contract address:** `0xc8Ba909A4F9ddda2FAC65171B4A8aE433dB959C3`  
**Contract name:** `contracts/USDCKrumpOFT.sol:USDCKrumpOFT`

## Constructor arguments (in order)

1. `_endpoint`: `0x6EDCE65403992e310A62460808c4b910D972f10f`
2. `_delegate`: `0x13F2B37958b8aaF0e963bE6752040fbD301a0a8F`
3. `_backend`: `0x13F2B37958b8aaF0e963bE6752040fbD301a0a8F`

## ABI-encoded constructor arguments (single hex string)

Use this in BaseScan "Constructor Arguments ABI-encoded" field:

```
0x0000000000000000000000006edce65403992e310a62460808c4b910d972f10f00000000000000000000000013f2b37958b8aaf0e963be6752040fbd301a0a8f00000000000000000000000013f2b37958b8aaf0e963be6752040fbd301a0a8f
```

## Compiler settings (must match deployment)

- **Compiler:** v0.8.20+commit.a1b79de6 (or 0.8.20)
- **Optimization:** Yes, 200 runs
- **Via-IR:** Yes (enable IR-based codegen)

## Steps on BaseScan

1. Open: https://sepolia.basescan.org/address/0xc8Ba909A4F9ddda2FAC65171B4A8aE433dB959C3#code
2. Click **"Verify and Publish"**.
3. Choose **"Solidity (Standard-Json-Input)"** or **"Solidity (Single file)"**.
4. **Standard-Json-Input:**  
   - From `lz-bridge` run: `node scripts/export-oft-krump-standard-input.js`  
   - Upload the generated `standard-input-oft-krump.json`.  
   - Contract: `contracts/USDCKrumpOFT.sol:USDCKrumpOFT`
5. **Constructor Arguments:** Paste the ABI-encoded hex above (or enter the three addresses if the UI allows comma-separated).
6. Set compiler to **0.8.20**, optimizer **200 runs**, **Via-IR: Yes**.
7. Submit. Wait for verification to complete.
