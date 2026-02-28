# Story→Base: Why you got 18 USDC instead of 21

## What happened

You locked **3 USDC.K** on Story (lockBack). The relayer saw the event and called `BridgeVault.release()` on Base to send you **3 Circle USDC**, but the transaction **reverted** because:

- **BridgeVault (Base)** allows only its `attester` to call `release()`.
- On-chain attester is **0x35df28Db852f528282Dd26AAa0C3968aac1d3a25** (original deployer).
- The relayer runs with **0x13F2B37958b8aaF0e963bE6752040fbD301a0a8F** (your new admin/owner).
- So the vault rejected the relayer’s `release()` call and you never received the 3 USDC.

## Fix (two steps)

### 1. Set the vault attester to the relayer (one-time)

You need the **private key for the current attester** (0x35df...). If you have it:

```bash
cd lz-bridge
PRIVATE_KEY=<current_attester_private_key> npx hardhat run scripts/set-vault-attester.js --network baseSepolia
```

Or with Node:

```bash
BRIDGE_ATTESTER_KEY=<current_attester_private_key> node scripts/set-vault-attester.js
```

(Use the key that corresponds to **0x35df28Db852f528282Dd26AAa0C3968aac1d3a25**.)

After this, the relayer (0x13F2...) will be allowed to call `release()` on Base.

### 2. Release the missed 3 USDC (one-off)

The relayer only processes new blocks, so it won’t retry the old lockBack. To credit the 3 USDC for that lockBack, run:

```bash
LOCKBACK_TX=0xbb78337ec693828d86191d5284b45ef813ac99bb4981392bc4c985cd2dd15138 \
BRIDGE_ATTESTER_KEY=<your_relayer_private_key> node scripts/release-one-lockback.js
```

Use the **relayer** key (0x13F2...). After step 1, this will succeed and send 3 USDC to the recipient on Base (so you should see 21 USDC total).

## If you don’t have the current attester key

Only the current attester (0x35df...) can call `setAttester`. If you don’t have that key, you need to get it from whoever deployed the vault, or the vault cannot be updated and Story→Base release will keep failing until the attester is changed.

## Check

Run anytime:

```bash
node scripts/check-vault-attester.js
```

It prints whether the vault attester matches the relayer (expected: Match: YES after the fix).
