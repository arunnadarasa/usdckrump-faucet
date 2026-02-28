/**
 * Deploy a BridgeReceiver that accepts the new USDC Krump OFT (0x41c1...).
 * Story → Base: users lock USDC Krump here; relayer releases Circle USDC from vault on Base.
 *
 * Usage: BRIDGE_ATTESTER=<address> npx hardhat run scripts/deploy-usdc-krump-receiver.js --network storyAeneid
 *   Attester should be the relayer/owner address (same key as BRIDGE_ATTESTER_KEY when running relayer).
 */
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

const STORY_AENEID_CHAIN_ID = 1315;

async function main() {
  const network = await hre.ethers.provider.getNetwork();
  if (Number(network.chainId) !== STORY_AENEID_CHAIN_ID) {
    console.error("❌ Run on Story Aeneid (chainId 1315)");
    process.exit(1);
  }

  const oftPath = path.join(__dirname, "..", "deployments", "usdckrump-story-aeneid-latest.json");
  if (!fs.existsSync(oftPath)) {
    console.error("❌ Missing deployments/usdckrump-story-aeneid-latest.json");
    process.exit(1);
  }
  const oftDeploy = JSON.parse(fs.readFileSync(oftPath, "utf8"));
  const usdcKrumpOftAddress = oftDeploy.address;

  const [deployer] = await hre.ethers.getSigners();
  const attester = process.env.BRIDGE_ATTESTER || deployer.address;
  console.log("🌉 Deploying BridgeReceiver for USDC Krump OFT (Story → Base → Circle USDC)");
  console.log("   Deployer:", deployer.address);
  console.log("   Attester (relayer):", attester);
  console.log("   USDC Krump OFT:", usdcKrumpOftAddress, "\n");

  const BridgeReceiver = await hre.ethers.getContractFactory("BridgeReceiver");
  const receiver = await BridgeReceiver.deploy(usdcKrumpOftAddress, attester);
  await receiver.waitForDeployment();
  const receiverAddress = await receiver.getAddress();
  console.log("   USDC Krump BridgeReceiver:", receiverAddress);

  const storyPath = path.join(__dirname, "..", "deployments", "bridge-story-aeneid-latest.json");
  let storyDeploy = {};
  if (fs.existsSync(storyPath)) {
    storyDeploy = JSON.parse(fs.readFileSync(storyPath, "utf8"));
  }
  storyDeploy.usdcKrumpReceiver = receiverAddress;
  storyDeploy.chain = storyDeploy.chain || "story-aeneid";
  storyDeploy.chainId = storyDeploy.chainId ?? STORY_AENEID_CHAIN_ID;
  fs.writeFileSync(storyPath, JSON.stringify(storyDeploy, null, 2));
  console.log("   Updated deployments/bridge-story-aeneid-latest.json\n");

  const configPath = path.join(__dirname, "..", "..", "bridge-ui", "src", "config.ts");
  if (fs.existsSync(configPath)) {
    let config = fs.readFileSync(configPath, "utf8");
    const placeholder = /usdcKrumpReceiver:\s*'0x[a-fA-F0-9]{40}'/;
    if (placeholder.test(config)) {
      config = config.replace(placeholder, `usdcKrumpReceiver: '${receiverAddress}'`);
      fs.writeFileSync(configPath, config);
      console.log("   Updated bridge-ui/src/config.ts with usdcKrumpReceiver\n");
    }
  }

  console.log("✅ USDC Krump BridgeReceiver deployed");
  console.log("   Story → Base: users approve USDC Krump to this receiver and call lockBack(amount, recipient); relayer releases Circle USDC on Base.\n");
  console.log("📝 Ensure bridge-ui config has usdcKrumpReceiver and redeploy relayer so it watches this receiver for LockRequestBack.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
