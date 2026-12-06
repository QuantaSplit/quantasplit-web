import { useState } from "react";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

type Props = {
  wallet: string | null;
  busy: boolean;
  onRegister: (values: {
    signer: string;
    maxPerCall: string;
    dailyLimit: string;
    vendors: string[];
  }) => Promise<void>;
};

export function PolicyPanel({ wallet, busy, onRegister }: Props) {
  const [signer, setSigner] = useState("");
  const [maxPerCall, setMaxPerCall] = useState("1000000");
  const [dailyLimit, setDailyLimit] = useState("10000000");
  const [vendors, setVendors] = useState("");

  return (
    <section className="panel policy-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">01 / GUARDRAILS</span>
          <h2>Agent policy</h2>
        </div>
        <span className="icon-stamp"><ShieldCheck size={18} /></span>
      </div>
      <p className="panel-copy">Set the signer and hard spending boundaries for this agent wallet.</p>
      <form className="form-stack" onSubmit={(event) => {
        event.preventDefault();
        void onRegister({
          signer,
          maxPerCall,
          dailyLimit,
          vendors: vendors.split(/[\s,]+/).filter(Boolean),
        });
      }}>
        <label>
          Agent signer
          <input required value={signer} onChange={(event) => setSigner(event.target.value)} placeholder="G... public key" />
        </label>
        <div className="field-row">
          <label>
            Max per call <span className="field-unit">stroops</span>
            <input required min="1" type="number" value={maxPerCall} onChange={(event) => setMaxPerCall(event.target.value)} />
          </label>
          <label>
            Daily limit <span className="field-unit">stroops</span>
            <input required min="1" type="number" value={dailyLimit} onChange={(event) => setDailyLimit(event.target.value)} />
          </label>
        </div>
        <label>
          Approved vendor addresses
          <textarea value={vendors} onChange={(event) => setVendors(event.target.value)} placeholder="G... one address per line" rows={2} />
        </label>
        <button className="button button-dark" disabled={!wallet || busy} type="submit">
          <ShieldCheck size={16} /> {busy ? "Awaiting wallet…" : "Register policy"} <ArrowUpRight size={15} />
        </button>
      </form>
    </section>
  );
}