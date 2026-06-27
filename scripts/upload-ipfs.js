require("dotenv").config();

const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");
const mime = require("mime-types");

const PINATA_API_KEY = process.env.PINATA_API_KEY;
const PINATA_SECRET_API_KEY = process.env.PINATA_SECRET_API_KEY;

function collectFiles(directory, list = []) {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, list);
    } else {
      list.push(fullPath);
    }
  }
  return list;
}

async function main() {
  if (!PINATA_API_KEY || !PINATA_SECRET_API_KEY) {
    throw new Error("Missing PINATA_API_KEY or PINATA_SECRET_API_KEY in environment");
  }

  const targetDir = process.argv[2] || path.join(process.cwd(), "metadata");
  if (!fs.existsSync(targetDir)) {
    throw new Error(`Directory not found: ${targetDir}`);
  }

  const files = collectFiles(targetDir);
  if (files.length === 0) {
    throw new Error("No files found to upload");
  }

  const formData = new FormData();
  for (const file of files) {
    const relPath = path.relative(targetDir, file);
    formData.append("file", fs.createReadStream(file), {
      filepath: relPath,
      contentType: mime.lookup(file) || "application/octet-stream"
    });
  }

  formData.append("pinataMetadata", JSON.stringify({ name: path.basename(targetDir) }));
  formData.append("pinataOptions", JSON.stringify({ cidVersion: 1, wrapWithDirectory: true }));

  const response = await axios.post("https://api.pinata.cloud/pinning/pinFileToIPFS", formData, {
    maxBodyLength: Infinity,
    headers: {
      ...formData.getHeaders(),
      pinata_api_key: PINATA_API_KEY,
      pinata_secret_api_key: PINATA_SECRET_API_KEY
    }
  });

  console.log("Uploaded CID:", response.data.IpfsHash);
}

main().catch((error) => {
  const message = error.response?.data || error.message;
  console.error("IPFS upload failed:", message);
  process.exit(1);
});