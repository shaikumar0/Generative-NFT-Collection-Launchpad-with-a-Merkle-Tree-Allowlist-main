import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { ethers } from "ethers";
import { MerkleTree } from "merkletreejs";
import keccak256 from "keccak256";
import contractData from "../contracts/MyNFT.json";

const SALE_STATE_LABELS = ["Paused", "Allowlist", "Public"];
const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || contractData.address || "";
const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "http://localhost:8545";

const fetcher = async ([_key, address]) => {
  if (!address) {
    return {
      mintCount: 0,
      totalSupplyCap: 10000,
      saleState: 0,
      price: "0"
    };
  }

  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const contract = new ethers.Contract(address, contractData.abi, provider);

  const [mintCount, totalSupplyCap, saleState, price] = await Promise.all([
    contract.totalSupply(),
    contract.MAX_SUPPLY(),
    contract.saleState(),
    contract.price()
  ]);

  return {
    mintCount: Number(mintCount),
    totalSupplyCap: Number(totalSupplyCap),
    saleState: Number(saleState),
    price: price.toString()
  };
};

export default function HomePage() {
  const [account, setAccount] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [allowlist, setAllowlist] = useState([]);
  const [txStatus, setTxStatus] = useState("Idle");

  const { data, mutate } = useSWR(["contract-state", CONTRACT_ADDRESS], fetcher, {
    refreshInterval: 7000
  });

  useEffect(() => {
    fetch("/allowlist.json")
      .then((response) => response.json())
      .then((json) => setAllowlist(Array.isArray(json) ? json : []))
      .catch(() => setAllowlist([]));
  }, []);

  useEffect(() => {
    if (!window.ethereum) {
      return;
    }

    const onAccountsChanged = (accounts) => {
      setAccount(accounts[0] ? ethers.getAddress(accounts[0]) : "");
    };

    window.ethereum.request({ method: "eth_accounts" }).then(onAccountsChanged).catch(() => {});
    window.ethereum.on("accountsChanged", onAccountsChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", onAccountsChanged);
    };
  }, []);

  const merkleProof = useMemo(() => {
    if (!account || allowlist.length === 0) {
      return [];
    }

    const normalized = allowlist
      .map((address) => {
        try {
          return ethers.getAddress(address);
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    const leaves = normalized.map((address) => keccak256(address));
    const tree = new MerkleTree(leaves, keccak256, { sortPairs: true });
    return tree.getHexProof(keccak256(account));
  }, [account, allowlist]);

  const connectWallet = async () => {
    if (!window.ethereum) {
      setTxStatus("MetaMask not detected");
      return;
    }

    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    if (accounts[0]) {
      setAccount(ethers.getAddress(accounts[0]));
    }
  };

  const mint = async () => {
    if (!window.ethereum || !CONTRACT_ADDRESS || !data) {
      return;
    }

    try {
      setTxStatus("Pending transaction...");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, contractData.abi, signer);

      const value = BigInt(data.price) * BigInt(quantity);
      let tx;

      if (data.saleState === 1) {
        tx = await contract.allowlistMint(merkleProof, quantity, { value });
      } else {
        tx = await contract.publicMint(quantity, { value });
      }

      await tx.wait();
      setTxStatus("Mint successful");
      mutate();
    } catch (error) {
      setTxStatus(error?.shortMessage || error?.message || "Mint failed");
    }
  };

  const saleState = data?.saleState ?? 0;
  const mintCount = data?.mintCount ?? 0;
  const totalSupplyCap = data?.totalSupplyCap ?? 10000;
  const isSoldOut = mintCount >= totalSupplyCap;
  const isMintDisabled = !account || saleState === 0 || isSoldOut || !CONTRACT_ADDRESS;
  const saleStatusText = isSoldOut ? "Sold Out" : SALE_STATE_LABELS[saleState];

  return (
    <main className="container">
      <h1>Generative NFT Launchpad</h1>

      {!account ? (
        <button data-testid="connect-wallet-button" onClick={connectWallet}>
          Connect Wallet
        </button>
      ) : (
        <p data-testid="connected-address">{account}</p>
      )}

      <section className="card">
        <p>
          Minted: <span data-testid="mint-count">{mintCount}</span>
        </p>
        <p>
          Total Supply: <span data-testid="total-supply">{totalSupplyCap}</span>
        </p>
        <p>
          Sale Status: <span data-testid="sale-status">{saleStatusText}</span>
        </p>
      </section>

      <section className="card">
        <label htmlFor="quantity">Quantity</label>
        <input
          id="quantity"
          data-testid="quantity-input"
          type="number"
          min={1}
          max={5}
          value={quantity}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            if (Number.isNaN(parsed)) return;
            setQuantity(Math.min(5, Math.max(1, parsed)));
          }}
        />
        <button data-testid="mint-button" disabled={isMintDisabled} onClick={mint}>
          Mint
        </button>
      </section>

      <p>{txStatus}</p>
      {!CONTRACT_ADDRESS && <p>Set NEXT_PUBLIC_CONTRACT_ADDRESS to enable minting.</p>}
    </main>
  );
}