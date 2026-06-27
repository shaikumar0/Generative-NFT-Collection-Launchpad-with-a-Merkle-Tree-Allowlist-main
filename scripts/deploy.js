const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const MyNFT = await hre.ethers.getContractFactory("MyNFT");
  const contract = await MyNFT.deploy(
    "Generative Launchpad NFT",
    "GLNFT",
    "ipfs://UNREVEALED_CID/",
    "ipfs://REVEALED_CID/",
    deployer.address,
    500
  );

  await contract.waitForDeployment();
  const address = await contract.getAddress();

  console.log("MyNFT deployed to:", address);

  const interfaceChecks = {
    erc721: await contract.supportsInterface("0x80ac58cd"),
    erc2981: await contract.supportsInterface("0x2a55205a")
  };
  console.log("Interface support:", interfaceChecks);

  const artifactPath = path.join(__dirname, "..", "artifacts", "contracts", "MyNFT.sol", "MyNFT.json");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const frontendContractsDir = path.join(__dirname, "..", "frontend", "contracts");
  fs.mkdirSync(frontendContractsDir, { recursive: true });

  const frontendArtifact = {
    address,
    abi: artifact.abi
  };

  fs.writeFileSync(
    path.join(frontendContractsDir, "MyNFT.json"),
    JSON.stringify(frontendArtifact, null, 2)
  );

  console.log("Frontend ABI written to frontend/contracts/MyNFT.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});