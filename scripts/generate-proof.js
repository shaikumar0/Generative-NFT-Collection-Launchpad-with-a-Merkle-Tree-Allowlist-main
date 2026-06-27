const fs = require("fs");
const path = require("path");
const { MerkleTree } = require("merkletreejs");
const keccak256 = require("keccak256");
const { ethers } = require("ethers");

function main() {
  const targetAddress = process.argv[2];
  if (!targetAddress) {
    throw new Error("Usage: node scripts/generate-proof.js <address>");
  }

  const checksummedTarget = ethers.getAddress(targetAddress);
  const allowlistPath = path.join(__dirname, "..", "allowlist.json");
  const addresses = JSON.parse(fs.readFileSync(allowlistPath, "utf8")).map((addr) => ethers.getAddress(addr));

  const leaves = addresses.map((address) => keccak256(address));
  const tree = new MerkleTree(leaves, keccak256, { sortPairs: true });
  const proof = tree.getHexProof(keccak256(checksummedTarget));

  console.log(JSON.stringify(proof, null, 2));
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}