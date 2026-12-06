# QuantaSplit Web

Wallet dashboard for configuring QuantaSplit agent policies, paid services, and revenue splits on Stellar Testnet. Built with React, TypeScript, Vite, Tailwind CSS, Freighter, and the Stellar SDK.

![QuantaSplit dashboard](quantasplit-dashboard.png)

## What It Does

- Connects a Freighter account and displays Horizon balances.
- Requests native Testnet XLM through Friendbot.
- Builds `register_agent_policy` and `register_service` contract calls, including live validation that splits total 10,000 basis points.
- Requests `GET /api/v1/alpha-signal`, handles a 402 challenge, submits `pay_and_split`, waits for Soroban RPC confirmation, and retries with `X-Quanta-Tx-Hash`.
- Displays paid-request activity and transaction links in the current page session.

## Requirements

- Node.js 20 or newer and npm.
- Freighter installed and set to Stellar Testnet.
- A deployed QuantaSplit contract ID and a running compatible gateway for live payment flows.

## Run Locally

```sh
cp .env.example .env
npm ci
npm run dev
```

Vite serves the dashboard at `http://localhost:5173` by default. Run the gateway separately; its default URL is `http://localhost:3000`.

Create and inspect a production build with:

```sh
npm run build
npm run preview
```

## Configuration

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_GATEWAY_URL` | Metering gateway origin | `http://localhost:3000` |
| `VITE_CONTRACT_ID` | Deployed QuantaSplit Soroban contract ID | Empty; contract calls are disabled |
| `VITE_RPC_URL` | Soroban RPC endpoint | Stellar Testnet RPC |
| `VITE_NETWORK_PASSPHRASE` | Network passphrase used to prepare and sign transactions | Stellar Testnet |

All `VITE_` variables are embedded in the browser bundle and are public configuration. Do not put secret keys, access tokens, or server credentials in this file.

## Payment Integration

The dashboard expects these contract calls:

```text
register_agent_policy(owner, agent_signer, max_per_call, daily_limit, allowed_vendors)
register_service(vendor, service_id, price_per_call, token, splits)
pay_and_split(agent_signer, owner, service_id, call_units)
```

Amounts are provided in the token's smallest unit. Contract calls must be authorized by the relevant Stellar account. If the agent signer differs from the connected wallet, that signer must separately authorize the transaction; entering an address in the form does not provide its signature.

The contract supports owner-scoped `deposit` and `withdraw` methods, but the dashboard's funding button only uses Friendbot for native XLM. Friendbot does not create token balances or fund a contract vault; deposit tokens with an authorized Soroban transaction before testing payments.

## Known MVP Boundaries

- The metering feed is in-memory UI state and does not subscribe to contract events.
- Split rows may be calculated locally if the gateway response omits them.
- Remaining daily allowance is a browser-side estimate, not authoritative contract state.
- The sample route returns demo data; replace it with the intended service implementation before production use.

See [CONTRIBUTING.md](CONTRIBUTING.md) for development checks and [SECURITY.md](SECURITY.md) for security boundaries and reporting.