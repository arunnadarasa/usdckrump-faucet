/**
 * Debug: Check if BridgeVault on Base Sepolia has attester set to the relayer wallet.
 * If mismatch, release() will revert and user won't receive Circle USDC for Story→Base lockBack.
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
  const expectedRelayer = oftDeploy.backend || "0x13F2B37958b8aaF0e963bE6752040fbD301a0a8F";

  const rpc = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
  const provider = new ethers.JsonRpcProvider(rpc);
  const vaultAbi = ["function attester() view returns (address)"];
  const vault = new ethers.Contract(baseDeploy.bridgeVault, vaultAbi, provider);
  const onChainAttester = await vault.attester();

  console.log("BridgeVault (Base Sepolia):", baseDeploy.bridgeVault);
  console.log("Vault attester (on-chain):", onChainAttester);
  console.log("Expected relayer (USDC Krump owner):", expectedRelayer);
  console.log("Match:", onChainAttester.toLowerCase() === expectedRelayer.toLowerCase() ? "YES" : "NO");
  if (onChainAttester.toLowerCase() !== expectedRelayer.toLowerCase()) {
    console.log("\n>>> release() will revert: only the vault attester can call release. Current attester is not the relayer wallet.");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
