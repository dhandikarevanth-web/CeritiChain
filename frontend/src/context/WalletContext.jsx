import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  CHAIN_CONFIGURED,
  EXPECTED_CHAIN_ID,
  connectWallet,
  getConnectedWallet,
  hasMetaMask,
  subscribeWallet,
  switchNetwork,
} from "../services/chain.js";

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [address, setAddress] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    getConnectedWallet()
      .then((wallet) => {
        if (!active || !wallet) return;
        setAddress(wallet.address);
        setChainId(wallet.chainId);
      })
      .catch(() => {});
    const unsubscribe = subscribeWallet((event) => {
      if (event.type === "accounts") {
        setAddress(event.accounts[0] || null);
      } else if (event.type === "chain") {
        setChainId(event.chainId);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const wallet = await connectWallet();
      setAddress(wallet.address);
      setChainId(wallet.chainId);
      return wallet;
    } catch (err) {
      setError(err.message || "Could not connect MetaMask");
      throw err;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
    setError(null);
  }, []);

  const wrongNetwork = Boolean(address && EXPECTED_CHAIN_ID && chainId !== EXPECTED_CHAIN_ID);

  const value = useMemo(
    () => ({
      address,
      chainId,
      connecting,
      error,
      connect,
      disconnect,
      wrongNetwork,
      switchNetwork,
      hasMetaMask: hasMetaMask(),
      chainConfigured: CHAIN_CONFIGURED,
      expectedChainId: EXPECTED_CHAIN_ID,
    }),
    [address, chainId, connecting, error, connect, disconnect, wrongNetwork]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside WalletProvider");
  return ctx;
}
