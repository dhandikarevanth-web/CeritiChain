const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

function upsertEnv(file, values) {
  let content = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    const re = new RegExp(`^${key}=.*$`, "m");
    content = re.test(content) ? content.replace(re, line) : `${content.trimEnd()}\n${line}\n`;
  }
  fs.writeFileSync(file, content.trimStart());
}

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();
  const chainIdNum = Number(network.chainId);
  console.log(`Deploying CertiChain to ${hre.network.name} (chainId ${chainIdNum}) from ${deployer.address}`);

  const Factory = await hre.ethers.getContractFactory("CertiChain");
  const certiChain = await Factory.deploy();
  await certiChain.waitForDeployment();
  const address = await certiChain.getAddress();
  const receipt = await certiChain.deploymentTransaction().wait();
  console.log(`CertiChain deployed at ${address} (block ${receipt.blockNumber})`);

  // Authorize optional extra issuer wallets listed in ISSUER_ADDRESSES (comma separated)
  const extra = (process.env.ISSUER_ADDRESSES || "")
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
  for (const issuer of extra) {
    const tx = await certiChain.authorizeInstitution(issuer, process.env.ISSUER_NAME || "CertiChain Institution");
    await tx.wait();
    console.log(`Authorized issuer ${issuer}`);
  }

  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const deployment = {
    network: hre.network.name,
    chainId: chainIdNum,
    address,
    deployer: deployer.address,
    blockNumber: receipt.blockNumber,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(outDir, `${hre.network.name}.json`), JSON.stringify(deployment, null, 2));

  // Keep local env files in sync so the backend/frontend run without manual copy-paste.
  const rootEnv = path.join(__dirname, "..", "..", ".env");
  const frontendEnv = path.join(__dirname, "..", "..", "frontend", ".env.local");
  upsertEnv(rootEnv, {
    RPC_URL: chainIdNum === 31337 ? process.env.LOCAL_RPC_URL || "http://127.0.0.1:8545" : process.env.SEPOLIA_RPC_URL || process.env.RPC_URL || "",
    CHAIN_ID: String(network.chainId),
    CONTRACT_ADDRESS: address,
  });
  if (fs.existsSync(path.dirname(frontendEnv))) {
    upsertEnv(frontendEnv, {
      VITE_CONTRACT_ADDRESS: address,
      VITE_CHAIN_ID: String(network.chainId),
      VITE_RPC_URL: chainIdNum === 31337 ? process.env.LOCAL_RPC_URL || "http://127.0.0.1:8545" : process.env.SEPOLIA_RPC_URL || process.env.RPC_URL || "",
    });
  }
  console.log("Wrote deployments/" + hre.network.name + ".json and updated .env files");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
