const fs = require("fs");
const path = require("path");

function randomPick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function main() {
  const outputDir = path.join(process.cwd(), "metadata");
  const imageCid = process.argv[2] || "CID_OF_IMAGE_FOLDER";
  const count = Number(process.argv[3] || 20);

  const backgrounds = ["Blue", "Purple", "Orange", "Green"];
  const eyes = ["Laser", "Pixel", "Neon", "Classic"];
  const accessories = ["None", "Gold Chain", "Cap", "Hoodie"];

  fs.mkdirSync(outputDir, { recursive: true });

  for (let tokenId = 1; tokenId <= count; tokenId++) {
    const metadata = {
      name: `My NFT #${tokenId}`,
      description: "A unique generative NFT.",
      image: `ipfs://${imageCid}/${tokenId}.png`,
      attributes: [
        { trait_type: "Background", value: randomPick(backgrounds) },
        { trait_type: "Eyes", value: randomPick(eyes) },
        { trait_type: "Accessory", value: randomPick(accessories) }
      ]
    };

    fs.writeFileSync(path.join(outputDir, `${tokenId}.json`), JSON.stringify(metadata, null, 2));
  }

  console.log(`Generated ${count} metadata files in ${outputDir}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}