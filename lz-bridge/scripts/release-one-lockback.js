/**
 * One-off: call BridgeVault.release() for a specific LockRequestBack (e.g. after fixing vault attester).
 * Usage: LOCKBACK_TX=0xbb78337ec693828d86191d5284b45ef813ac99bb4981392bc4c985cd2dd15138 \
 *        BRIDGE_ATTESTER_KEY=<relayer_key> node scripts/release-one-lockback.js
 */
require("dotenv").config();
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const STORY_AENEID_CHAIN_ID = 1315;

async function main() {
  const txHash = process.env.LOCKBACK_TX;
  if (!txHash) {
    console.error("❌ Set LOCKBACK_TX to the Story Aeneid lockBack transaction hash.");
    process.exit(1);
  }
  const basePath = path.join(__dirname, "..", "deployments", "bridge-base-sepolia-latest.json");
  const storyPath = path.join(__dirname, "..", "deployments", "bridge-story-aeneid-latest.json");
  const baseDeploy = JSON.parse(fs.readFileSync(basePath, "utf8"));
  const storyDeploy = JSON.parse(fs.readFileSync(storyPath, "utf8"));
  const receiverAddress = storyDeploy.usdcKrumpReceiver || storyDeploy.bridgeReceiver;

  const baseRpc = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
  const storyRpc = process.env.STORY_AENEID_RPC || "https://aeneid.storyrpc.io";
  const baseProvider = new ethers.JsonRpcProvider(baseRpc);
  const storyProvider = new ethers.JsonRpcProvider(storyRpc);

  let key = process.env.BRIDGE_ATTESTER_KEY || process.env.PRIVATE_KEY;
  if (!key) {
    console.error("❌ Set BRIDGE_ATTESTER_KEY or PRIVATE_KEY (relayer = vault attester on Base).");
    process.exit(1);
  }
  const keyMatch = String(key).match(/^(0x[0-9a-fA-F]{64})/);
  if (keyMatch) key = keyMatch[1];
  const baseWallet = new ethers.Wallet(key, baseProvider);

  const iface = new ethers.Interface([
    "event LockRequestBack(uint64 indexed destinationChainId, address indexed sender, address indexed destinationRecipient, uint256 amount, uint256 nonce)",
  ]);
  const receipt = await storyProvider.getTransactionReceipt(txHash);
  if (!receipt) {
    console.error("❌ Transaction not found.");
    process.exit(1);
  }
  const log = receipt.logs.find((l) => l.address.toLowerCase() === receiverAddress.toLowerCase() && l.topics[0] === iface.getEvent("LockRequestBack").topicHash);
  if (!log) {
    console.error("❌ LockRequestBack log not found in tx (receiver:", receiverAddress, ")");
    process.exit(1);
  }
  const parsed = iface.parseLog({ topics: log.topics, data: log.data });
  const { destinationRecipient, amount, nonce } = parsed.args;

  const vaultAbi = [
    "function release(address recipient, uint256 amount, uint64 sourceChainId, uint256 nonce)",
    "function usedReleaseNonce(uint64,uint256) view returns (bool)",
  ];
  const vault = new ethers.Contract(baseDeploy.bridgeVault, vaultAbi, baseWallet);
  const already = await vault.usedReleaseNonce(BigInt(STORY_AENEID_CHAIN_ID), nonce);
  if (already) {
    console.log("Already released for nonce", nonce);
    return;
  }
  console.log("Releasing to", destinationRecipient, ethers.formatUnits(amount, 6), "USDC, nonce", nonce);
  const tx = await vault.release(destinationRecipient, amount, STORY_AENEID_CHAIN_ID, nonce);
  await tx.wait();
  console.log("✅ Released. Tx:", tx.hash);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
