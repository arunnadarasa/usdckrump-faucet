# Faucet: New Owner (Clean Redeploy)

Use a **new wallet** as faucet admin to avoid the stuck nonce on the previous owner.

## 1. New wallet

- Create a new MetaMask account (or new key).
- Fund it with **Story Aeneid IP** (for gas). Get testnet IP from the Story Aeneid faucet.

## 2. Redeploy USDC Krump OFT on Story Aeneid

From the **lz-bridge** project, using the **new** wallet’s private key:

```bash
cd lz-bridge
# Use the NEW wallet's private key (e.g. in .env or inline)
PRIVATE_KEY=0x<new_wallet_private_key> npx hardhat run scripts/deploy-oft-krump.js --network storyAeneid
```

- The deployer becomes the **owner** of the new contract (only they can mint).
- Note the printed contract address, e.g. `0x...`.

## 3. Update faucet config

In **bridge-ui**, set the new token address:

- Edit `bridge-ui/src/config.ts`.
- Set `CONTRACTS.storyAeneid.usdcKrumpOft` to the **new** USDCKrumpOFT address from step 2.

Example:

```ts
storyAeneid: {
  // ...
  usdcKrumpOft: '0xNEW_CONTRACT_ADDRESS' as const,  // new faucet token (new owner)
  // ...
},
```

## 4. Optional: other configs

If you use this token elsewhere, update those too:

- **LayerZero linking** (Base ↔ Story): re-run link scripts with the new Story token if you want cross-chain with the new contract.
- **EVVM / x402**: if any adapter or skill points at the old token, point it at the new address.

## 5. Use the faucet

- Open the Faucet tab at `localhost:5173`.
- Connect the **new** wallet (Story Aeneid).
- The UI will show “Mint USDC.k” (you are the new admin). Mint as needed.

The old contract and old owner are unchanged; the faucet UI now uses the new contract and new owner.
