/**
 * Verify USDC Krump OFT on Base Sepolia using Etherscan API v2.
 * Run from lz-bridge root: node verify-v2/verify-usdckrump-base-v2.js
 * Requires ETHERSCAN_API_KEY or BASESCAN_API_KEY in .env
 */
const fs = require("fs");
const path = require("path");
const https = require("https");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const DEPLOYMENT_PATH = path.join(__dirname, "../deployments/usdckrump-base-sepolia-latest.json");
const BUILD_INFO_DIR = path.join(__dirname, "../artifacts/build-info");
const CHAIN_ID = 84532;

function loadStandardJsonInput() {
  if (!fs.existsSync(BUILD_INFO_DIR)) {
    throw new Error("artifacts/build-info not found. Run: npx hardhat compile");
  }
  const files = fs.readdirSync(BUILD_INFO_DIR).filter((f) => f.endsWith(".json"));
  for (const file of files) {
    const content = fs.readFileSync(path.join(BUILD_INFO_DIR, file), "utf8");
    if (content.includes("USDCKrumpOFT")) {
      const buildInfo = JSON.parse(content);
      if (buildInfo.input) return buildInfo.input;
    }
  }
  throw new Error("No build-info for USDCKrumpOFT. Run: npx hardhat compile");
}

function checkVerificationStatus(apiKey, guid, address, attempts) {
  const maxAttempts = 30;
  const delay = 5000;

  if (attempts >= maxAttempts) {
    console.log("\n⚠️  Verification check timeout");
    console.log("   Check manually: https://sepolia.basescan.org/address/" + address + "#code");
    return;
  }

  setTimeout(() => {
    const options = {
      hostname: "api.etherscan.io",
      path: `/v2/api?chainid=${CHAIN_ID}&module=contract&action=checkverifystatus&apikey=${apiKey}&guid=${guid}`,
      method: "GET",
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          const result = JSON.parse(data);
          if (result.status === "1") {
            const msg = result.result || "";
            if (msg.includes("Pending") || msg === "Pending in queue") {
              process.stdout.write(".");
              checkVerificationStatus(apiKey, guid, address, attempts + 1);
            } else if (msg.includes("Successfully") || msg.includes("Pass") || msg.includes("already verified")) {
              console.log("\n   ✅ Contract verified successfully!");
              console.log("   https://sepolia.basescan.org/address/" + address + "#code");
            } else {
              console.log("\n   📋 Status:", msg);
              if (msg.includes("Fail") || msg.includes("Error")) {
                console.log("   https://sepolia.basescan.org/address/" + address + "#code");
              } else {
                checkVerificationStatus(apiKey, guid, address, attempts + 1);
              }
            }
          } else {
            console.log("\n   ❌", result.message || result.result || "Unknown");
            console.log("   https://sepolia.basescan.org/address/" + address + "#code");
          }
        } catch (e) {
          console.log("\n   ❌ Parse error:", e.message);
        }
      });
    });
    req.on("error", (e) => console.log("\n   ❌ Request error:", e.message));
    req.end();
  }, delay);
}

async function main() {
  const apiKey = process.env.ETHERSCAN_API_KEY || process.env.BASESCAN_API_KEY;
  if (!apiKey) {
    console.error("❌ ETHERSCAN_API_KEY or BASESCAN_API_KEY required in .env");
    process.exit(1);
  }

  if (!fs.existsSync(DEPLOYMENT_PATH)) {
    console.error("❌ Deployment not found:", DEPLOYMENT_PATH);
    process.exit(1);
  }

  const deployment = JSON.parse(fs.readFileSync(DEPLOYMENT_PATH, "utf8"));
  const address = deployment.address;
  const constructorArgs = [deployment.endpoint, deployment.backend, deployment.backend];

  console.log("🔍 Verifying USDC Krump OFT on BaseScan (Etherscan API v2)");
  console.log("   Address:", address);
  console.log("   Chain ID:", CHAIN_ID);

  const standardJsonInput = loadStandardJsonInput();
  const compressedInput = {
    language: standardJsonInput.language,
    sources: standardJsonInput.sources,
    settings: standardJsonInput.settings,
  };

  const { ethers } = require("ethers");
  const encodedConstructor = ethers.AbiCoder.defaultAbiCoder()
    .encode(["address", "address", "address"], constructorArgs)
    .slice(2);

  const verificationData = {
    apikey: apiKey,
    module: "contract",
    action: "verifysourcecode",
    contractaddress: address,
    compilerversion: "v0.8.20+commit.a1b79de6",
    optimizationUsed: 1,
    runs: 200,
    constructorArguements: encodedConstructor,
    codeformat: "solidity-standard-json-input",
    sourceCode: JSON.stringify(compressedInput),
    contractname: "contracts/USDCKrumpOFT.sol:USDCKrumpOFT",
  };

  const postData = Object.entries(verificationData)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  console.log("\n📤 Submitting verification request...");

  return new Promise((resolve, reject) => {
    const options = {
      hostname: "api.etherscan.io",
      path: `/v2/api?chainid=${CHAIN_ID}`,
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(postData),
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          const result = JSON.parse(data);
          if (result.status === "1" && result.result) {
            console.log("   ✅ Verification submitted! GUID:", result.result);
            console.log("\n⏳ Checking verification status...");
            checkVerificationStatus(apiKey, result.result, address, 0);
            resolve();
          } else {
            console.error("   ❌ Verification failed:", result.message || result.result);
            reject(new Error(result.message || "Verification failed"));
          }
        } catch (e) {
          console.error("   ❌ Response error:", data);
          reject(e);
        }
      });
    });

    req.on("error", reject);
    req.write(postData);
    req.end();
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
