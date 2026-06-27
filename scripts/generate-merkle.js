const fs = require("fs");
const path = require("path");
const { MerkleTree } = require("merkletreejs");
const keccak256 = require("keccak256");
const { ethers } = require("ethers");

function main() {
  const allowlistPath = path.join(__dirname, "..", "allowlist.json");
  if (!fs.existsSync(allowlistPath)) {
    throw new Error("allowlist.json not found in project root");
  }

  const raw = fs.readFileSync(allowlistPath, "utf8");
  const addresses = JSON.parse(raw);

  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw new Error("allowlist.json must contain a non-empty array of Ethereum addresses");
  }

  const normalized = addresses.map((address) => ethers.getAddress(address));
  const leaves = normalized.map((address) => keccak256(address));
  const tree = new MerkleTree(leaves, keccak256, { sortPairs: true });
  const merkleRoot = tree.getHexRoot();

  console.log("Merkle Root:", merkleRoot);
}

try {
  main();
} catch (error) {
  console.error("Failed to generate Merkle root:", error.message);
  process.exit(1);
}