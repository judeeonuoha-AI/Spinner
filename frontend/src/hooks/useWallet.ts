import { useCallback, useEffect, useState } from "react";
import { BrowserProvider } from "ethers";
import { CHAIN_ID } from "../config/contracts";

const SEPOLIA_HEX_CHAIN_ID = "0x" + CHAIN_ID.toString(16);

export function useWallet() {
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshFromProvider = useCallback(async (p: BrowserProvider) => {
    const network = await p.getNetwork();
    setChainId(Number(network.chainId));
    const signer = await p.getSigner().catch(() => null);
    setAccount(signer ? await signer.getAddress() : null);
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    if (!window.ethereum) {
      setError("No wallet extension found. Install MetaMask to continue.");
      return;
    }
    try {
      await window.ethereum.request({ method: "eth_requestAccounts" });
      const p = new BrowserProvider(window.ethereum);
      await ensureSepolia(p);
      setProvider(p);
      await refreshFromProvider(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to connect wallet");
    }
  }, [refreshFromProvider]);

  const switchAccount = useCallback(async () => {
    if (!window.ethereum) return;
    try {
      await window.ethereum.request({
        method: "wallet_requestPermissions",
        params: [{ eth_accounts: {} }],
      });
      const p = new BrowserProvider(window.ethereum);
      setProvider(p);
      await refreshFromProvider(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to switch account");
    }
  }, [refreshFromProvider]);

  const disconnect = useCallback(() => {
    setProvider(null);
    setAccount(null);
    setChainId(null);
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;
    const handleAccountsChanged = () => {
      if (provider) refreshFromProvider(provider);
    };
    const handleChainChanged = () => {
      window.location.reload();
    };
    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);
    return () => {
      window.ethereum?.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum?.removeListener("chainChanged", handleChainChanged);
    };
  }, [provider, refreshFromProvider]);

  return { provider, account, chainId, error, connect, disconnect, switchAccount };
}

async function ensureSepolia(provider: BrowserProvider) {
  const network = await provider.getNetwork();
  if (Number(network.chainId) === CHAIN_ID) return;
  try {
    await window.ethereum!.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: SEPOLIA_HEX_CHAIN_ID }],
    });
  } catch (switchError) {
    const err = switchError as { code?: number };
    if (err.code === 4902) {
      await window.ethereum!.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: SEPOLIA_HEX_CHAIN_ID,
            chainName: "Sepolia",
            nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
            rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
            blockExplorerUrls: ["https://sepolia.etherscan.io"],
          },
        ],
      });
    } else {
      throw switchError;
    }
  }
}
