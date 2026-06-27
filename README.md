# Generative NFT Collection Launchpad (Merkle Allowlist)

Production-style NFT launchpad project with:

- ERC-721 + ERC-2981 smart contract
- Merkle tree allowlist mint phase
- Reveal mechanism for metadata
- Off-chain scripts for Merkle/IPFS workflows
- Next.js minting DApp
- Dockerized local blockchain + frontend stack

## Project Structure

```text
contracts/                Solidity contracts
scripts/                  Deployment + off-chain scripts
test/                     Hardhat unit tests
frontend/                 Next.js DApp
docker-compose.yml        Service orchestration
Dockerfile                Multi-stage image setup
.env.example              Environment variable template
hardhat.config.js         Hardhat configuration
```

## Core Features

### Smart Contract (`contracts/MyNFT.sol`)

- ERC-721 NFT with max supply of `10,000`
- ERC-2981 royalty support
- Sale states via enum: `Paused`, `Allowlist`, `Public`
- Merkle root allowlist verification in `allowlistMint`
- Public mint in `publicMint`
- Wallet mint limit enforcement
- Reveal mechanism with `baseURI` and `revealedURI`
- Owner-only configuration functions:
  - `setPrice(uint256)`
  - `setBaseURI(string)`
  - `setRevealedURI(string)`
  - `setMerkleRoot(bytes32)`
  - `setSaleState(SaleState)`
- Security controls:
  - `pause()` and `unpause(SaleState)`
  - `withdraw()` (owner-only)

### Off-Chain Scripts (`scripts/`)

- `generate-merkle.js`: Reads `allowlist.json` and prints Merkle root
- `generate-proof.js`: Generates proof for a specific address
- `upload-ipfs.js`: Uploads a local folder to Pinata and prints CID
- `deploy.js`: Deploys contract and exports ABI/address to frontend

### Frontend DApp (`frontend/`)

- MetaMask wallet connection
- Sale dashboard:
  - Minted count (`data-testid="mint-count"`)
  - Total supply (`data-testid="total-supply"`)
  - Sale status (`data-testid="sale-status"`)
- Mint form:
  - Quantity input (`data-testid="quantity-input"`)
  - Mint button (`data-testid="mint-button"`)
- Connect wallet UI:
  - Button (`data-testid="connect-wallet-button"`)
  - Connected address (`data-testid="connected-address"`)

## Local Setup (Non-Docker)

1. Install dependencies

```bash
npm install
cd frontend && npm install
```

2. Start local Hardhat chain

```bash
npm run node
```

3. Deploy contract (new terminal)

```bash
npm run deploy:localhost
```

4. Set frontend env in `frontend/.env.local`

```env
NEXT_PUBLIC_CONTRACT_ADDRESS=0xDEPLOYED_ADDRESS
NEXT_PUBLIC_RPC_URL=http://localhost:8545
```

5. Start frontend

```bash
cd frontend
npm run dev
```

Open: `http://localhost:3000`

## Docker Setup

Run everything with one command:

```bash
docker-compose up --build
```

Services:

- Hardhat node: `http://localhost:8545`
- Frontend: `http://localhost:3000`

## Testing

Run full contract test suite:

```bash
npm test
```

Coverage includes:

- Constructor and interface support checks
- Owner-only restrictions
- Allowlist mint proof validation
- Public mint logic + per-wallet limits
- Reveal behavior in `tokenURI`
- Pause/unpause flow
- Withdraw access control and fund transfer

## Merkle Workflow

Generate root from `allowlist.json`:

```bash
npm run merkle:root
```

Generate proof for one address:

```bash
node scripts/generate-proof.js 0xYourAddress
```

## Deployment to Sepolia

1. Copy `.env.example` to `.env` and set values.
2. Fund deployer account with Sepolia ETH.
3. Deploy:

```bash
npm run deploy:sepolia
```

4. Set `NEXT_PUBLIC_CONTRACT_ADDRESS` in frontend env.

## Metadata Standard Example

```json
{
  "name": "My NFT #1",
  "description": "A unique generative NFT.",
  "image": "ipfs://CID_OF_IMAGE_FOLDER/1.png",
  "attributes": [
    { "trait_type": "Background", "value": "Blue" },
    { "trait_type": "Eyes", "value": "Laser" }
  ]
}
```

## Notes

- `deploy.js` writes ABI and deployed address to `frontend/contracts/MyNFT.json`.
- Keep `allowlist.json` and `frontend/public/allowlist.json` in sync for local testing.