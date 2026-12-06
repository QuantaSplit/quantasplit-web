import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  CircleHelp,
  CirclePlus,
  ExternalLink,
  Fingerprint,
  Gauge,
  Menu,
  Radio,
  RefreshCw,
  Wallet,
  X,
} from "lucide-react";
import { PolicyPanel } from "./components/PolicyPanel";
import { ServicePanel } from "./components/ServicePanel";
import {
  config,
  fetchBalances,
  fundTestnetAccount,
  invokeContract,
  scval,
  transactionExplorerUrl,
  type WalletBalance,
} from "./lib/stellar";

type FeedEntry = {
  serviceId: string;
  totalCost: string;
  splits: Array<{ address: string; amount: string }>;
  remaining: string;
  hash: string;
  time: string;
};

function shortAddress(address: string) {
  return `${address.slice(0, 5)}…${address.slice(-5)}`;
}

function App() {
  const [wallet, setWallet] = useState<string | null>(null);
  const [balances, setBalances] = useState<WalletBalance[]>([]);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [agentSigner, setAgentSigner] = useState(() => localStorage.getItem("quantasplit-agent-signer") || "");
  const [dailyLimit, setDailyLimit] = useState(() => localStorage.getItem("quantasplit-daily-limit") || "");
  const [spentToday, setSpentToday] = useState(() => BigInt(localStorage.getItem("quantasplit-spent-today") || "0"));
  const [serviceConfig, setServiceConfig] = useState<{ serviceId: string; price: string; recipients: Array<{ address: string; bps: number }> } | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const refreshBalances = useCallback(async (publicKey: string) => {
    const updated = await fetchBalances(publicKey);
    setBalances(updated);
  }, []);

  useEffect(() => {
    const savedWallet = localStorage.getItem("quantasplit-wallet");
    if (!savedWallet) return;
    setWallet(savedWallet);
    void refreshBalances(savedWallet).catch(() => setBalances([]));
  }, [refreshBalances]);

  async function connectWallet() {
    setNotice("");
    try {
      const { requestAccess } = await import("@stellar/freighter-api");
      const access = await requestAccess();
      if (access.error) throw new Error(access.error.message);
      if (!access.address) throw new Error("No public key was returned by Freighter.");
      setWallet(access.address);
      localStorage.setItem("quantasplit-wallet", access.address);
      await refreshBalances(access.address);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not connect wallet.");
    }
  }

  async function runAction(label: string, action: () => Promise<string>): Promise<string | null> {
    if (!wallet) return null;
    setBusy(true);
    setBusyLabel(label);
    setNotice("");
    try {
      const hash = await action();
      setNotice(`${label} submitted. Transaction ${hash.slice(0, 8)}…`);
      return hash;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The transaction could not be completed.");
      return null;
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  async function registerPolicy(values: { signer: string; maxPerCall: string; dailyLimit: string; vendors: string[] }) {
    const hash = await runAction("Policy", () => invokeContract(wallet!, "register_agent_policy", [
      scval.address(wallet!), scval.address(values.signer), scval.i128(values.maxPerCall),
      scval.i128(values.dailyLimit), scval.addresses(values.vendors),
    ]));
    if (hash) {
      setAgentSigner(values.signer);
      setDailyLimit(values.dailyLimit);
      setSpentToday(0n);
      localStorage.setItem("quantasplit-agent-signer", values.signer);
      localStorage.setItem("quantasplit-daily-limit", values.dailyLimit);
      localStorage.setItem("quantasplit-spent-today", "0");
    }
  }

  async function registerService(values: { serviceId: string; price: string; token: string; recipients: Array<{ address: string; bps: number }> }) {
    const hash = await runAction("Service", () => invokeContract(wallet!, "register_service", [
      scval.address(wallet!), scval.symbol(values.serviceId), scval.i128(values.price),
      scval.address(values.token), scval.splits(values.recipients),
    ]));
    if (hash) setServiceConfig({ serviceId: values.serviceId, price: values.price, recipients: values.recipients });
  }

  async function fundWallet() {
    if (!wallet) return;
    setBusy(true);
    setBusyLabel("Funding account");
    setNotice("");
    try {
      await fundTestnetAccount(wallet);
      await refreshBalances(wallet);
      setNotice("Testnet account funded with XLM.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not fund account.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  async function requestPaidData() {
    setBusy(true);
    setBusyLabel("Requesting service");
    setNotice("");
    try {
      const endpoint = `${config.gatewayUrl.replace(/\/$/, "")}/api/v1/alpha-signal`;
      const challenge = await fetch(endpoint);
      if (challenge.status !== 402) {
        const payload = await challenge.json().catch(() => ({}));
        setNotice(challenge.ok ? `Gateway response received: ${JSON.stringify(payload)}` : `Gateway returned HTTP ${challenge.status}.`);
        return;
      }
      const requirement = await challenge.json() as { serviceId?: string; contractId?: string; price?: string };
      if (!wallet) throw new Error("Connect a wallet to pay the gateway challenge.");
      if (requirement.contractId && requirement.contractId !== config.contractId) {
        throw new Error("Gateway contract ID does not match VITE_CONTRACT_ID.");
      }
      const serviceId = requirement.serviceId || "alpha-signal";
      const signer = agentSigner || wallet;
      const paymentHash = await invokeContract(wallet, "pay_and_split", [
        scval.address(signer), scval.address(wallet), scval.symbol(serviceId), scval.u32(1),
      ]);
      const response = await fetch(endpoint, { headers: { "X-Quanta-Tx-Hash": paymentHash } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(`Payment submitted (${paymentHash}), but the gateway returned HTTP ${response.status}.`);
      const record = payload as { totalCost?: string; splits?: Array<{ address: string; amount: string }> };
      const configuredService = serviceConfig?.serviceId === serviceId ? serviceConfig : null;
      const totalCost = record.totalCost || requirement.price || configuredService?.price || "—";
      const costValue = /^\d+$/.test(totalCost) ? BigInt(totalCost) : null;
      const splits = record.splits || (configuredService && costValue !== null
        ? configuredService.recipients.map(({ address, bps }) => ({ address, amount: ((costValue * BigInt(bps)) / 10_000n).toString() }))
        : []);
      const nextSpent = costValue === null ? spentToday : spentToday + costValue;
      if (costValue !== null) {
        setSpentToday(nextSpent);
        localStorage.setItem("quantasplit-spent-today", nextSpent.toString());
      }
      const remaining = dailyLimit && costValue !== null
        ? (BigInt(dailyLimit) > nextSpent ? (BigInt(dailyLimit) - nextSpent).toString() : "0")
        : "Unavailable";
      setFeed((entries) => [{
        serviceId,
        totalCost,
        splits,
        remaining,
        hash: paymentHash,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }, ...entries]);
      setNotice(`Premium response unlocked. Payment ${paymentHash.slice(0, 8)}…`);
      await refreshBalances(wallet).catch(() => undefined);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Paid request failed.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  const xlmBalance = balances.find((balance) => balance.asset === "XLM")?.amount ?? "0";
  const activeSection = (section: string) => {
    document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setMobileNavOpen(false);
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <a className="brand" href="#overview" onClick={(event) => { event.preventDefault(); activeSection("overview"); }}>
          <span className="brand-mark"><span /><span /><span /></span>
          <span>quanta<span className="brand-light">split</span><small>PAYMENT RAILS FOR AGENTS</small></span>
        </a>
        <button className="mobile-close icon-button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}><X size={18} /></button>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          <button className="nav-item active" onClick={() => activeSection("overview")}><Activity size={17} /> Overview <span className="nav-key">01</span></button>
          <button className="nav-item" onClick={() => activeSection("policy")}><Fingerprint size={17} /> Agent policy</button>
          <button className="nav-item" onClick={() => activeSection("services")}><Radio size={17} /> Services & splits</button>
          <button className="nav-item" onClick={() => activeSection("feed")}><Gauge size={17} /> Metering feed</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="network-chip"><span className="live-dot" /> Stellar Testnet <span className="network-tag">TEST</span></div>
          <div className="sidebar-help"><CircleHelp size={15} /><span>Contract console<br /><small>QuantaSplit · v0.1</small></span><ArrowUpRight size={14} /></div>
        </div>
      </aside>

      {mobileNavOpen && <button className="nav-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}

      <main className="main-area" id="overview">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={19} /></button>
          <div className="breadcrumb">Console <span>/</span> <strong>Overview</strong></div>
          <div className="topbar-actions">
            <div className="network-status"><span className="live-dot" /> TESTNET</div>
            {wallet ? (
              <button className="wallet-button connected" onClick={() => void refreshBalances(wallet).catch(() => undefined)} title="Refresh wallet balances"><span className="wallet-led" /><span>{shortAddress(wallet)}</span><RefreshCw size={13} /></button>
            ) : (
              <button className="wallet-button" onClick={() => void connectWallet()}><Wallet size={15} /> Connect wallet</button>
            )}
          </div>
        </header>

        <div className="content-wrap">
          <section className="welcome-row">
            <div>
              <div className="eyebrow welcome-eyebrow"><span className="eyebrow-mark" /> PAYMENT CONTROL PLANE <span className="eyebrow-rule" /></div>
              <h1>Agent economy,<br /><em>in balance.</em></h1>
              <p className="welcome-copy">A programmable settlement layer for services your agents depend on.</p>
            </div>
            <div className="welcome-art" aria-hidden="true">
              <div className="orbit orbit-one" /><div className="orbit orbit-two" />
              <div className="orbit-core"><span>Q</span><i /><i /><i /></div>
              <span className="orbit-label orbit-label-top">POLICY</span><span className="orbit-label orbit-label-bottom">SETTLEMENT</span>
            </div>
          </section>

          <section className="metrics-row" aria-label="Wallet overview">
            <article className="metric-cell wallet-metric">
              <span className="metric-label">CONNECTED WALLET <Wallet size={14} /></span>
              <strong className="metric-value address-value">{wallet ? shortAddress(wallet) : "Not connected"}</strong>
              <span className="metric-foot">{wallet ? "Freighter · Stellar Testnet" : "Connect Freighter to manage policies"}</span>
            </article>
            <article className="metric-cell balance-metric">
              <span className="metric-label">TESTNET BALANCE <span className="coin-symbol">◉</span></span>
              <strong className="metric-value">{xlmBalance} <small>XLM</small></strong>
              <span className="metric-foot">{balances.length > 1 ? `${balances.length - 1} other asset${balances.length > 2 ? "s" : ""}` : "Native Stellar balance"}</span>
            </article>
            <article className="metric-cell policy-metric">
              <span className="metric-label">NETWORK STATUS <span className="live-dot" /></span>
              <strong className="metric-value">Operational</strong>
              <span className="metric-foot">Soroban Testnet · passphrase verified</span>
            </article>
            <button className="fund-button" disabled={!wallet || busy} onClick={() => void fundWallet()}>
              <span className="fund-icon"><ArrowDownToLine size={17} /></span>
              <span>Fund test wallet<small>{busy && busyLabel === "Funding account" ? "Requesting XLM…" : "Friendbot · Testnet XLM"}</small></span>
              <ArrowUpRight className="fund-arrow" size={15} />
            </button>
          </section>

          {!config.contractId && <div className="config-banner"><CircleHelp size={16} /><span><strong>Contract not configured.</strong> Set <code>VITE_CONTRACT_ID</code> in <code>web/.env</code> to enable contract transactions.</span></div>}
          {notice && <div className="notice" role="status"><span><Check size={15} /></span>{notice}<button className="icon-button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15} /></button></div>}

          <div className="workspace-grid">
            <div className="left-column">
              <div id="policy"><PolicyPanel wallet={wallet} busy={busy} onRegister={registerPolicy} /></div>
              <div id="services"><ServicePanel wallet={wallet} busy={busy} onRegister={registerService} /></div>
            </div>
            <section className="panel feed-panel" id="feed">
              <div className="panel-heading feed-heading">
                <div><span className="eyebrow">03 / ACTIVITY</span><h2>Metering feed</h2></div>
                <span className="feed-live"><span className="live-dot" /> LIVE</span>
              </div>
              <p className="panel-copy">Verified requests and their split settlement receipts.</p>
              <button className="sample-button" disabled={busy} onClick={() => void requestPaidData()}>
                <span className="sample-icon"><CirclePlus size={17} /></span>
                <span>{busy ? (busyLabel || "Working…") : "Request sample service"}<small>GET /api/v1/alpha-signal</small></span>
                <ArrowUpRight size={15} />
              </button>
              <div className="feed-table-wrap">
                <div className="feed-table-header"><span>REQUEST / SETTLEMENT</span><span>AMOUNT</span></div>
                {feed.length === 0 ? (
                  <div className="empty-feed"><div className="empty-icon"><Activity size={19} /></div><strong>No settlements yet</strong><span>Your verified paid requests will appear here.</span></div>
                ) : feed.map((entry) => (
                  <article className="feed-entry" key={entry.hash}>
                    <div className="entry-top"><span className="entry-service"><span className="entry-dot" />{entry.serviceId}</span><span className="entry-time">{entry.time}</span></div>
                    <div className="entry-amount">{entry.totalCost} <small>stroops</small></div>
                    {entry.splits.map((split) => <div className="entry-split" key={`${entry.hash}-${split.address}`}><span>{shortAddress(split.address)}</span><strong>{split.amount}</strong></div>)}
                    <div className="entry-bottom"><span>Allowance remaining: {entry.remaining}</span><a href={transactionExplorerUrl(entry.hash)} target="_blank" rel="noreferrer">View tx <ExternalLink size={12} /></a></div>
                  </article>
                ))}
              </div>
              <div className="feed-footnote"><span className="footnote-rule" /><span>Gateway-verified transactions · allowance estimate for this session</span></div>
            </section>
          </div>
          <footer className="page-footer"><span>QUANTASPLIT <b>·</b> TESTNET CONSOLE</span><span>BUILT ON STELLAR <span className="footer-stellar">✳</span></span></footer>
        </div>
      </main>
    </div>
  );
}

export default App;