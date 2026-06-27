// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Strings.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

contract MyNFT is ERC721, Ownable, ERC2981, ReentrancyGuard {
    using Strings for uint256;

    error SaleNotAllowlist();
    error SaleNotPublic();
    error SalePaused();
    error InvalidQuantity();
    error ExceedsMaxSupply();
    error ExceedsWalletLimit();
    error IncorrectPayment();
    error InvalidProof();
    error InvalidSaleState();
    error URIQueryForNonexistentToken();
    error WithdrawalFailed();

    enum SaleState {
        Paused,
        Allowlist,
        Public
    }

    uint256 public immutable MAX_SUPPLY;
    uint256 public price;
    uint256 public maxPerWallet;

    string public baseURI;
    string public revealedURI;
    bool public isRevealed;

    bytes32 public merkleRoot;
    SaleState public saleState;

    uint256 private _nextTokenId;

    mapping(address => uint256) public mintedByWallet;
    mapping(address => uint256) public allowlistMinted;

    constructor(
        string memory name_,
        string memory symbol_,
        string memory initialBaseURI_,
        string memory initialRevealedURI_,
        address royaltyReceiver_,
        uint96 royaltyFeeNumerator_
    ) ERC721(name_, symbol_) {
        MAX_SUPPLY = 10_000;
        price = 0.01 ether;
        maxPerWallet = 5;
        baseURI = initialBaseURI_;
        revealedURI = initialRevealedURI_;
        saleState = SaleState.Paused;
        _nextTokenId = 1;

        _setDefaultRoyalty(royaltyReceiver_, royaltyFeeNumerator_);
    }

    function setPrice(uint256 newPrice) external onlyOwner {
        price = newPrice;
    }

    function setBaseURI(string calldata newBaseURI) external onlyOwner {
        baseURI = newBaseURI;
    }

    function setRevealedURI(string calldata newRevealedURI) external onlyOwner {
        revealedURI = newRevealedURI;
    }

    function setMerkleRoot(bytes32 newMerkleRoot) external onlyOwner {
        merkleRoot = newMerkleRoot;
    }

    function setSaleState(SaleState newState) external onlyOwner {
        saleState = newState;
    }

    function pause() external onlyOwner {
        saleState = SaleState.Paused;
    }

    function unpause(SaleState targetState) external onlyOwner {
        if (targetState == SaleState.Paused) revert InvalidSaleState();
        saleState = targetState;
    }

    function reveal() external onlyOwner {
        isRevealed = true;
    }

    function allowlistMint(bytes32[] calldata merkleProof, uint256 quantity) external payable nonReentrant {
        if (saleState == SaleState.Paused) revert SalePaused();
        if (saleState != SaleState.Allowlist) revert SaleNotAllowlist();

        bytes32 leaf = keccak256(abi.encodePacked(msg.sender));
        bool isValid = MerkleProof.verify(merkleProof, merkleRoot, leaf);
        if (!isValid) revert InvalidProof();

        allowlistMinted[msg.sender] += quantity;
        _mintWithChecks(msg.sender, quantity);
    }

    function publicMint(uint256 quantity) external payable nonReentrant {
        if (saleState == SaleState.Paused) revert SalePaused();
        if (saleState != SaleState.Public) revert SaleNotPublic();
        _mintWithChecks(msg.sender, quantity);
    }

    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        (bool success, ) = payable(owner()).call{value: balance}("");
        if (!success) revert WithdrawalFailed();
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        if (!_exists(tokenId)) revert URIQueryForNonexistentToken();
        string memory activeBase = isRevealed ? revealedURI : baseURI;
        return string(abi.encodePacked(activeBase, tokenId.toString(), ".json"));
    }

    function totalSupply() public view returns (uint256) {
        return _nextTokenId - 1;
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC2981)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    function _mintWithChecks(address minter, uint256 quantity) internal {
        if (quantity == 0) revert InvalidQuantity();
        if (totalSupply() + quantity > MAX_SUPPLY) revert ExceedsMaxSupply();
        if (mintedByWallet[minter] + quantity > maxPerWallet) revert ExceedsWalletLimit();
        if (msg.value != price * quantity) revert IncorrectPayment();

        mintedByWallet[minter] += quantity;

        for (uint256 i = 0; i < quantity; i++) {
            _safeMint(minter, _nextTokenId);
            unchecked {
                _nextTokenId++;
            }
        }
    }
}