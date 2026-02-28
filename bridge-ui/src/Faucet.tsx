import { useState, useEffect, useCallback } from 'react';
import { BrowserProvider, JsonRpcProvider, Contract, parseUnits, formatUnits } from 'ethers';
import { STORY_AENEID, CONTRACTS, USDC_DECIMALS, FAUCET_MAX_PER_24H, STREETKODE_LINK } from './config';
import { FAUCET_TOKEN_ABI } from './abis';
import { getMintedInLast24h, recordMint } from './faucet-storage';

interface FaucetProps {
  onGoToBridge?: () => void;
}

declare global {
  interface Window {
    ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
  }
}

const AMOUNT_OPTIONS = [10, 50, 100, 250, 500, 1000];

function Faucet({ onGoToBridge }: FaucetProps) {
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('10');
  const [status, setStatus] = useState<'idle' | 'minting' | 'success' | 'error'>('idle');
  const [txHash, setTxHash] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requestMessage, setRequestMessage] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [adminAddress, setAdminAddress] = useState<string | null>(null);

  const storyProvider = new JsonRpcProvider(STORY_AENEID.rpcUrl);
  const faucetTokenAddress = CONTRACTS.storyAeneid.usdcKrumpOft;

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setErrorMessage('No wallet found. Install MetaMask or another Web3 wallet.');
      return;
    }
    try {
      const accounts = (await window.ethereum.request({ method: 'eth_requestAccounts' })) as string[];
      const chainIdHex = (await window.ethereum.request({ method: 'eth_chainId' })) as string;
      setAccount(accounts[0] ?? null);
      setChainId(chainIdHex ? parseInt(chainIdHex, 16) : null);
      setErrorMessage(null);
      setRequestMessage(null);
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'Failed to connect');
    }
  }, []);

  const switchToStoryAeneid = useCallback(async () => {
    if (!window.ethereum) return;
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: STORY_AENEID.chainIdHex }],
      });
    } catch (e: unknown) {
      const err = e as { code?: number };
      if (err?.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: STORY_AENEID.chainIdHex,
            chainName: STORY_AENEID.name,
            rpcUrls: [STORY_AENEID.rpcUrl],
            blockExplorerUrls: [STORY_AENEID.blockExplorer],
          }],
        });
      }
    }
  }, []);

  // Fetch faucet admin (owner) address once so users know who to ask
  useEffect(() => {
    let cancelled = false;
    const contract = new Contract(faucetTokenAddress, FAUCET_TOKEN_ABI, storyProvider);
    contract.owner().then((owner: string) => {
      if (!cancelled) setAdminAddress(owner);
    }).catch(() => {
      if (!cancelled) setAdminAddress(null);
    });
    return () => { cancelled = true; };
  }, [faucetTokenAddress]);

  // Check if connected wallet is token owner
  useEffect(() => {
    if (!account || chainId !== STORY_AENEID.chainId) {
      setIsOwner(null);
      setBalance(null);
      return;
    }
    let cancelled = false;
    const contract = new Contract(faucetTokenAddress, FAUCET_TOKEN_ABI, storyProvider);
    Promise.all([
      contract.owner(),
      contract.balanceOf(account),
    ]).then(([owner, bal]) => {
      if (!cancelled) {
        setIsOwner(owner.toLowerCase() === account.toLowerCase());
        setBalance(formatUnits(bal, USDC_DECIMALS));
      }
    }).catch(() => {
      if (!cancelled) setIsOwner(null);
    });
    return () => { cancelled = true; };
  }, [account, chainId, faucetTokenAddress]);

  useEffect(() => {
    if (!window.ethereum) return;
    const onAccounts = (p: unknown) => setAccount(Array.isArray(p) ? (p as string[])[0] ?? null : null);
    const onChain = (p: unknown) => setChainId(typeof p === 'string' ? parseInt(p, 16) : null);
    window.ethereum.request({ method: 'eth_accounts' }).then((accounts) => {
      const a = (accounts as string[])[0];
      if (a) setAccount(a);
    });
    window.ethereum.request({ method: 'eth_chainId' }).then((id) => setChainId(parseInt(id as string, 16)));
    (window.ethereum as { on?: (e: string, h: (p: unknown) => void) => void }).on?.('accountsChanged', onAccounts);
    (window.ethereum as { on?: (e: string, h: (p: unknown) => void) => void }).on?.('chainChanged', onChain);
    return () => {
      (window.ethereum as { removeListener?: (e: string, h: (p: unknown) => void) => void })?.removeListener?.('accountsChanged', onAccounts);
      (window.ethereum as { removeListener?: (e: string, h: (p: unknown) => void) => void })?.removeListener?.('chainChanged', onChain);
    };
  }, []);

  const isWrongChain = chainId != null && chainId !== STORY_AENEID.chainId;
  const requestAddress = recipient.trim() || account || '';

  const handleRequest = useCallback(() => {
    const addr = recipient.trim() || account;
    if (!addr || addr.length !== 42 || !addr.startsWith('0x')) {
      setErrorMessage('Enter a valid Story Aeneid address or connect your wallet.');
      return;
    }
    const amt = amount.trim();
    const num = parseFloat(amt);
    if (Number.isNaN(num) || num <= 0 || num > FAUCET_MAX_PER_24H) {
      setErrorMessage(`Amount must be between 1 and ${FAUCET_MAX_PER_24H} USDC.k.`);
      return;
    }
    const text = `${addr}\n${amt} USDC.k`;
    navigator.clipboard.writeText(text).then(() => {
      setRequestMessage(`Request copied: ${amt} USDC.k to ${addr.slice(0, 10)}…${addr.slice(-8)}. Admin will fulfill (max ${FAUCET_MAX_PER_24H} USDC.k per address per 24h).`);
      setErrorMessage(null);
    }).catch(() => {
      setRequestMessage(`Request: ${amt} USDC.k to ${addr}. Max ${FAUCET_MAX_PER_24H} USDC.k per address per 24h.`);
    });
  }, [account, recipient, amount]);

  const handleMint = useCallback(async () => {
    if (!window.ethereum || !account) {
      setErrorMessage('Connect your wallet.');
      return;
    }
    const addr = recipient.trim();
    if (!addr || addr.length !== 42 || !addr.startsWith('0x')) {
      setErrorMessage('Enter a valid recipient address.');
      return;
    }
    const amt = amount.trim();
    const num = parseFloat(amt);
    if (Number.isNaN(num) || num <= 0 || num > FAUCET_MAX_PER_24H) {
      setErrorMessage(`Amount must be between 1 and ${FAUCET_MAX_PER_24H} USDC.k.`);
      return;
    }
    const minted24h = getMintedInLast24h(addr);
    if (minted24h + num > FAUCET_MAX_PER_24H) {
      setErrorMessage(`This address already received ${minted24h} USDC.k in the last 24h. Max ${FAUCET_MAX_PER_24H} per 24h. Remaining: ${Math.max(0, FAUCET_MAX_PER_24H - minted24h)}.`);
      return;
    }
    setStatus('idle');
    setErrorMessage(null);
    setTxHash(null);
    try {
      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new Contract(faucetTokenAddress, FAUCET_TOKEN_ABI, signer);
      setStatus('minting');
      // Use higher gas so replacement isn't "underpriced" when there's a stuck/pending tx (nonce issue)
      const feeData = await provider.getFeeData();
      const overrides: { gasLimit?: bigint; maxFeePerGas?: bigint; maxPriorityFeePerGas?: bigint; gasPrice?: bigint } = { gasLimit: 100_000n };
      if (feeData.maxFeePerGas != null && feeData.maxFeePerGas > 0n) {
        const bump = 150; // 1.5x
        overrides.maxFeePerGas = (feeData.maxFeePerGas * BigInt(bump)) / 100n;
        overrides.maxPriorityFeePerGas = feeData.maxPriorityFeePerGas != null && feeData.maxPriorityFeePerGas > 0n
          ? (feeData.maxPriorityFeePerGas * BigInt(bump)) / 100n
          : overrides.maxFeePerGas / 2n;
      } else if (feeData.gasPrice != null && feeData.gasPrice > 0n) {
        overrides.gasPrice = (feeData.gasPrice * 150n) / 100n; // 1.5x legacy
      } else {
        overrides.gasPrice = 15_000_000_000n; // 15 gwei fallback (e.g. Story Aeneid)
      }
      const tx = await contract.mint(addr, parseUnits(amt, USDC_DECIMALS), overrides);
      await tx.wait();
      recordMint(addr, num);
      setTxHash(tx.hash);
      setStatus('success');
      setRecipient('');
      setAmount('10');
    } catch (e) {
      setStatus('error');
      setErrorMessage(e instanceof Error ? e.message : 'Mint failed');
    }
  }, [account, recipient, amount, faucetTokenAddress]);

  const remaining24h = requestAddress ? Math.max(0, FAUCET_MAX_PER_24H - getMintedInLast24h(requestAddress)) : FAUCET_MAX_PER_24H;

  return (
    <div className="app">
      <header className="header">
        <div className="app-tabs">
          <button type="button" onClick={onGoToBridge}>
            Bridge
          </button>
          <button type="button" className="active">
            Faucet
          </button>
        </div>
        <h1>USDC.k Faucet</h1>
        <p className="subtitle">Request test USDC Krump on Story Aeneid · Max {FAUCET_MAX_PER_24H} per address per 24h</p>
        {adminAddress && (
          <p className="admin-address">
            Faucet admin: <code className="admin-address-code">{adminAddress}</code>
            <button
              type="button"
              className="copy-admin-btn"
              onClick={() => navigator.clipboard.writeText(adminAddress)}
              title="Copy address"
            >
              Copy
            </button>
          </p>
        )}
      </header>

      <main className="bridge-card">
        {!account && (
          <button type="button" className="btn primary" onClick={connect}>
            Connect Wallet
          </button>
        )}

        {account && isWrongChain && (
          <button type="button" className="btn primary switch-chain" onClick={switchToStoryAeneid}>
            Switch to {STORY_AENEID.name}
          </button>
        )}

        {account && !isWrongChain && (
          <>
            <div className="card">
              <span className="label">Recipient (Story Aeneid)</span>
              <input
                type="text"
                placeholder={account}
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="recipient-input"
                style={{ marginTop: 8 }}
              />
              {requestAddress && (
                <div className="balance" style={{ marginTop: 6 }}>
                  Remaining for this address (24h): {remaining24h} USDC.k
                </div>
              )}
            </div>

            <div className="card">
              <span className="label">Amount (USDC.k)</span>
              <div className="input-row" style={{ marginTop: 8 }}>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="10"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  maxLength={6}
                />
              </div>
              <div className="faucet-amount-buttons">
                {AMOUNT_OPTIONS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="max-btn"
                    onClick={() => setAmount(String(n))}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="balance" style={{ marginTop: 6 }}>Max {FAUCET_MAX_PER_24H} USDC.k per 24h per address</div>
            </div>

            {isOwner === true && (
              <>
                <button
                  type="button"
                  className="btn primary"
                  onClick={handleMint}
                  disabled={status === 'minting'}
                >
                  {status === 'minting' ? 'Minting…' : 'Mint USDC.k'}
                </button>
                {balance !== null && (
                  <p className="balance">Your USDC.k balance: {balance}</p>
                )}
              </>
            )}

            {isOwner === false && (
              <>
                <button type="button" className="btn primary" onClick={handleRequest}>
                  Request USDC.k
                </button>
                <p className="subtitle" style={{ margin: 0, fontSize: '0.85rem' }}>
                  Your request will be sent to the admin. Connect with the faucet owner wallet to mint.
                </p>
              </>
            )}

            {requestMessage && <p className="success-msg">{requestMessage}</p>}
            {errorMessage && <p className="error">{errorMessage}</p>}
            {status === 'success' && txHash && (
              <p className="success-msg">
                Minted successfully.{' '}
                <a href={`${STORY_AENEID.blockExplorer}/tx/${txHash}`} target="_blank" rel="noopener noreferrer">
                  View on explorer
                </a>
              </p>
            )}
          </>
        )}
      </main>

      <footer className="footer">
        Powered by{' '}
        <a href={STREETKODE_LINK} target="_blank" rel="noopener noreferrer">
          StreetKode Fam
        </a>
      </footer>
    </div>
  );
}

export default Faucet;
