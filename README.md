# QuantaSplit Web

React + TypeScript dashboard for configuring QuantaSplit agent policies, paid services, and split settlements on Stellar Testnet.

![QuantaSplit dashboard](quantasplit-dashboard.png)

## Run locally

Requirements: Node.js 20+, npm, and Freighter configured for Stellar Testnet.

```sh
cp .env.example .env
npm install
npm run dev
```

Set `VITE_CONTRACT_ID` in `.env` to enable contract transactions. Configure `VITE_GATEWAY_URL` to point to a compatible metering gateway. Vite serves the dashboard at `http://localhost:5173` by default.

Build for production with `npm run build`.

## Configuration

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_GATEWAY_URL` | Metering gateway base URL | `http://localhost:3000` |
| `VITE_CONTRACT_ID` | Deployed QuantaSplit Soroban contract ID | Unset |
| `VITE_RPC_URL` | Soroban RPC endpoint | Stellar Testnet |
| `VITE_NETWORK_PASSPHRASE` | Transaction signing network | Stellar Testnet |

## Integration requirements

The dashboard builds calls for `register_agent_policy`, `register_service`, and `pay_and_split` using the Soroban contract argument order described in the project documentation. Contract calls require Freighter authorization and a funded Testnet account. Friendbot provides native XLM only; it does not mint token assets.

The sample paid request uses `GET /api/v1/alpha-signal`. The gateway must return HTTP 402 with a service ID when payment is required and verify `X-Quanta-Tx-Hash` before releasing the protected response. The dashboard feed is a session view; it does not index Soroban events, and its displayed allowance is an estimate rather than authoritative chain state.