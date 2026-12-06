import { useMemo, useState } from "react";
import { Plus, Trash2, Waypoints } from "lucide-react";

type Recipient = { address: string; bps: string };
type Props = {
  wallet: string | null;
  busy: boolean;
  onRegister: (values: {
    serviceId: string;
    price: string;
    token: string;
    recipients: Array<{ address: string; bps: number }>;
  }) => Promise<void>;
};

export function ServicePanel({ wallet, busy, onRegister }: Props) {
  const [serviceId, setServiceId] = useState("alpha-signal");
  const [price, setPrice] = useState("10000");
  const [token, setToken] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([
    { address: "", bps: "7000" },
    { address: "", bps: "2000" },
    { address: "", bps: "1000" },
  ]);
  const totalBps = useMemo(
    () => recipients.reduce((sum, item) => sum + (Number(item.bps) || 0), 0),
    [recipients],
  );
  const validSplit = totalBps === 10_000 && recipients.every((item) => item.address && Number(item.bps) > 0);

  function updateRecipient(index: number, patch: Partial<Recipient>) {
    setRecipients((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  }

  return (
    <section className="panel service-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">02 / SETTLEMENT</span>
          <h2>Service & splits</h2>
        </div>
        <span className="icon-stamp"><Waypoints size={18} /></span>
      </div>
      <p className="panel-copy">Route each paid request to its contributors in one settlement.</p>
      <form className="form-stack" onSubmit={(event) => {
        event.preventDefault();
        void onRegister({ serviceId, price, token, recipients: recipients.map((item) => ({ address: item.address, bps: Number(item.bps) })) });
      }}>
        <div className="field-row">
          <label>
            Service ID
            <input required value={serviceId} onChange={(event) => setServiceId(event.target.value)} />
          </label>
          <label>
            Price / call <span className="field-unit">stroops</span>
            <input required min="1" type="number" value={price} onChange={(event) => setPrice(event.target.value)} />
          </label>
        </div>
        <label>
          Stellar token contract
          <input required value={token} onChange={(event) => setToken(event.target.value)} placeholder="C... token contract ID" />
        </label>
        <div className="split-list">
          <div className="split-list-head"><span>Recipient</span><span>Share</span><span /></div>
          {recipients.map((recipient, index) => (
            <div className="split-row" key={index}>
              <input aria-label={`Recipient ${index + 1} address`} value={recipient.address} onChange={(event) => updateRecipient(index, { address: event.target.value })} placeholder="G... recipient" />
              <div className="bps-input"><input aria-label={`Recipient ${index + 1} basis points`} type="number" min="1" max="10000" value={recipient.bps} onChange={(event) => updateRecipient(index, { bps: event.target.value })} /><span>bps</span></div>
              <button className="icon-button remove-button" type="button" aria-label="Remove recipient" disabled={recipients.length <= 1} onClick={() => setRecipients((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={15} /></button>
            </div>
          ))}
          <div className={`split-total ${validSplit ? "is-valid" : "is-invalid"}`}>
            <button type="button" className="add-recipient" onClick={() => setRecipients((current) => [...current, { address: "", bps: "0" }])}><Plus size={14} /> Add recipient</button>
            <span>{(totalBps / 100).toFixed(2)}% <small>/ 100%</small></span>
          </div>
        </div>
        <button className="button button-dark" disabled={!wallet || busy || !validSplit} type="submit">
          <Waypoints size={16} /> {busy ? "Awaiting wallet…" : "Register service"}
        </button>
        {!validSplit && <p className="validation-note">Recipient shares must be positive and total exactly 10,000 bps.</p>}
      </form>
    </section>
  );
}