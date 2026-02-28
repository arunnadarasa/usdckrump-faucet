/**
 * Set BridgeVault (Base Sepolia) attester to the relayer wallet so release() succeeds for Story→Base.
 * Must be run with the CURRENT vault attester's key (see check-vault-attester.js).
 *
 * Usage: PRIVATE_KEY=<current_attester_private_key> npx hardhat run scripts/set-vault-attester.js --network baseSepolia
 *   Or: BRIDGE_ATTESTER_KEY=<current_attester_private_key> node scripts/set-vault-attester.js
 */
require("dotenv").config();
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

async function main() {
  const basePath = path.join(__dirname, "..", "deployments", "bridge-base-sepolia-latest.json");
  const oftPath = path.join(__dirname, "..", "deployments", "usdckrump-story-aeneid-latest.json");
  const baseDeploy = JSON.parse(fs.readFileSync(basePath, "utf8"));
  const oftDeploy = JSON.parse(fs.readFileSync(oftPath, "utf8"));
  const newAttester = oftDeploy.backend || "0x13F2B37958b8aaF0e963bE6752040fbD301a0a8F";

  const rpc = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
  const provider = new ethers.JsonRpcProvider(rpc);
  let key = process.env.BRIDGE_ATTESTER_KEY || process.env.PRIVATE_KEY;
  if (!key) {
    console.error("❌ Set PRIVATE_KEY or BRIDGE_ATTESTER_KEY to the CURRENT vault attester's private key (0x35df...).");
    process.exit(1);
  }
  const keyMatch = String(key).match(/^(0x[0-9a-fA-F]{64})/);
  if (keyMatch) key = keyMatch[1];
  const wallet = new ethers.Wallet(key, provider);

  const vaultAbi = [
    "function attester() view returns (address)",
    "function setAttester(address _attester)",
  ];
  const vault = new ethers.Contract(baseDeploy.bridgeVault, vaultAbi, wallet);
  const currentAttester = await vault.attester();

  if (currentAttester.toLowerCase() !== wallet.address.toLowerCase()) {
    console.error("❌ Connected wallet", wallet.address, "is not the current vault attester", currentAttester);
    console.error("   Run this script with the private key for the current attester to update it to the relayer.");
    process.exit(1);
  }
  if (currentAttester.toLowerCase() === newAttester.toLowerCase()) {
    console.log("✅ Vault attester is already", newAttester);
    return;
  }
  console.log("Setting vault attester from", currentAttester, "to", newAttester);
  const tx = await vault.setAttester(newAttester);
  await tx.wait();
  console.log("✅ Vault attester updated. Tx:", tx.hash);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
