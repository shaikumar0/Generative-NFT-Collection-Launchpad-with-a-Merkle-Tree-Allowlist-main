const { expect } = require("chai");
const { ethers } = require("hardhat");
const { MerkleTree } = require("merkletreejs");
const keccak256 = require("keccak256");

describe("MyNFT", function () {
  async function deployFixture() {
    const [owner, allow1, allow2, user, receiver] = await ethers.getSigners();

    const MyNFT = await ethers.getContractFactory("MyNFT");
    const contract = await MyNFT.deploy(
      "Generative Launchpad NFT",
      "GLNFT",
      "ipfs://UNREVEALED_CID/",
      "ipfs://REVEALED_CID/",
      receiver.address,
      500
    );
    await contract.waitForDeployment();

    const allowlistAddresses = [allow1.address, allow2.address].map((address) => ethers.getAddress(address));
    const leaves = allowlistAddresses.map((address) => keccak256(address));
    const tree = new MerkleTree(leaves, keccak256, { sortPairs: true });
    const root = tree.getHexRoot();

    await contract.setMerkleRoot(root);

    const allow1Proof = tree.getHexProof(keccak256(allow1.address));
    const allow2Proof = tree.getHexProof(keccak256(allow2.address));

    return {
      contract,
      owner,
      allow1,
      allow2,
      user,
      receiver,
      allow1Proof,
      allow2Proof,
      root
    };
  }

  describe("Deployment and interfaces", function () {
    it("sets constructor values correctly", async function () {
      const { contract } = await deployFixture();

      expect(await contract.name()).to.equal("Generative Launchpad NFT");
      expect(await contract.symbol()).to.equal("GLNFT");
      expect(await contract.MAX_SUPPLY()).to.equal(10_000n);
      expect(await contract.totalSupply()).to.equal(0n);
    });

    it("supports ERC721 and ERC2981", async function () {
      const { contract } = await deployFixture();

      expect(await contract.supportsInterface("0x80ac58cd")).to.equal(true);
      expect(await contract.supportsInterface("0x2a55205a")).to.equal(true);
    });
  });

  describe("Owner-only configuration", function () {
    it("rejects non-owner calls and allows owner updates", async function () {
      const { contract, owner, user, root } = await deployFixture();

      await expect(contract.connect(user).setPrice(ethers.parseEther("0.02"))).to.be.revertedWith(
        "Ownable: caller is not the owner"
      );
      await expect(contract.connect(user).setBaseURI("ipfs://A/")).to.be.revertedWith(
        "Ownable: caller is not the owner"
      );
      await expect(contract.connect(user).setRevealedURI("ipfs://B/")).to.be.revertedWith(
        "Ownable: caller is not the owner"
      );
      await expect(contract.connect(user).setMerkleRoot(root)).to.be.revertedWith(
        "Ownable: caller is not the owner"
      );
      await expect(contract.connect(user).setSaleState(2)).to.be.revertedWith("Ownable: caller is not the owner");

      await contract.connect(owner).setPrice(ethers.parseEther("0.02"));
      await contract.connect(owner).setBaseURI("ipfs://NEW_BASE/");
      await contract.connect(owner).setRevealedURI("ipfs://NEW_REVEAL/");
      await contract.connect(owner).setMerkleRoot(root);
      await contract.connect(owner).setSaleState(1);

      expect(await contract.price()).to.equal(ethers.parseEther("0.02"));
      expect(await contract.baseURI()).to.equal("ipfs://NEW_BASE/");
      expect(await contract.revealedURI()).to.equal("ipfs://NEW_REVEAL/");
      expect(await contract.merkleRoot()).to.equal(root);
      expect(await contract.saleState()).to.equal(1n);
    });
  });

  describe("Allowlist mint", function () {
    it("mints with valid proof during allowlist sale", async function () {
      const { contract, allow1, allow1Proof } = await deployFixture();
      await contract.setSaleState(1);

      await expect(
        contract.connect(allow1).allowlistMint(allow1Proof, 1, {
          value: ethers.parseEther("0.01")
        })
      ).to.not.be.reverted;

      expect(await contract.totalSupply()).to.equal(1n);
      expect(await contract.ownerOf(1)).to.equal(allow1.address);
    });

    it("reverts for invalid proof, non-allowlisted address, wrong sale state, wrong value", async function () {
      const { contract, allow1, allow2, user, allow1Proof } = await deployFixture();

      await expect(
        contract.connect(allow1).allowlistMint(allow1Proof, 1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await contract.setSaleState(1);

      await expect(
        contract.connect(allow1).allowlistMint([], 1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await expect(
        contract.connect(user).allowlistMint(allow1Proof, 1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await expect(
        contract.connect(allow2).allowlistMint([], 1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await contract.setSaleState(0);
      await expect(
        contract.connect(allow1).allowlistMint(allow1Proof, 1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await contract.setSaleState(2);
      await expect(
        contract.connect(allow1).allowlistMint(allow1Proof, 1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await contract.setSaleState(1);
      await expect(
        contract.connect(allow1).allowlistMint(allow1Proof, 1, {
          value: ethers.parseEther("0.001")
        })
      ).to.be.reverted;
    });
  });

  describe("Public mint", function () {
    it("mints for any user during public sale", async function () {
      const { contract, user } = await deployFixture();
      await contract.setSaleState(2);

      await expect(
        contract.connect(user).publicMint(2, {
          value: ethers.parseEther("0.02")
        })
      ).to.not.be.reverted;

      expect(await contract.totalSupply()).to.equal(2n);
    });

    it("reverts for wallet limit and wrong sale states", async function () {
      const { contract, user } = await deployFixture();

      await expect(
        contract.connect(user).publicMint(1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await contract.setSaleState(1);
      await expect(
        contract.connect(user).publicMint(1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await contract.setSaleState(2);
      await expect(
        contract.connect(user).publicMint(6, {
          value: ethers.parseEther("0.06")
        })
      ).to.be.reverted;
    });
  });

  describe("Reveal mechanism", function () {
    it("switches tokenURI from baseURI to revealedURI", async function () {
      const { contract, owner, user } = await deployFixture();
      await contract.setSaleState(2);
      await contract.connect(user).publicMint(1, { value: ethers.parseEther("0.01") });

      expect(await contract.tokenURI(1)).to.equal("ipfs://UNREVEALED_CID/1.json");

      await contract.connect(owner).reveal();
      expect(await contract.tokenURI(1)).to.equal("ipfs://REVEALED_CID/1.json");
    });

    it("reverts reveal for non-owner", async function () {
      const { contract, user } = await deployFixture();
      await expect(contract.connect(user).reveal()).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });

  describe("Pause and withdraw", function () {
    it("pauses and unpauses minting", async function () {
      const { contract, owner, allow1, allow1Proof, user } = await deployFixture();

      await contract.connect(owner).setSaleState(2);
      await contract.connect(owner).pause();

      await expect(
        contract.connect(user).publicMint(1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await expect(
        contract.connect(allow1).allowlistMint(allow1Proof, 1, {
          value: ethers.parseEther("0.01")
        })
      ).to.be.reverted;

      await contract.connect(owner).unpause(2);
      await expect(
        contract.connect(user).publicMint(1, {
          value: ethers.parseEther("0.01")
        })
      ).to.not.be.reverted;
    });

    it("withdraws contract balance to owner only", async function () {
      const { contract, owner, user } = await deployFixture();

      await contract.setSaleState(2);
      await contract.connect(user).publicMint(2, { value: ethers.parseEther("0.02") });

      const ownerBalanceBefore = await ethers.provider.getBalance(owner.address);
      const tx = await contract.connect(owner).withdraw();
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      const ownerBalanceAfter = await ethers.provider.getBalance(owner.address);
      const contractBalance = await ethers.provider.getBalance(await contract.getAddress());

      expect(contractBalance).to.equal(0n);
      expect(ownerBalanceAfter).to.equal(ownerBalanceBefore + ethers.parseEther("0.02") - gasUsed);

      await expect(contract.connect(user).withdraw()).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });
});