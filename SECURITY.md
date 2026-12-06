# Security Policy

## Supported Scope

This repository contains a browser-side Testnet console. It is an MVP and is not a custodial wallet or production authorization service.

## Reporting a Vulnerability

Please report suspected vulnerabilities privately through GitHub's private vulnerability reporting for this repository. If that feature is unavailable, contact a QuantaSplit organization owner privately. Do not open a public issue for an unpatched vulnerability. Include affected versions/commit, impact, and concise reproduction steps; do not include real account secrets.

## Security Boundaries

- Every `VITE_` environment variable is public and embedded in the built client. Never place private keys, seed phrases, API secrets, or server credentials in Vite configuration.
- Wallet authorization is delegated to Freighter. Do not add code that exports or stores wallet secret material.
- The displayed wallet balances come from Horizon. The activity feed and allowance are session/client-side views and are not authoritative ledger state.
- Friendbot funding is for Testnet native XLM only. It is not a token issuer or production funding mechanism.
- The gateway must independently verify a successful payment before serving protected data; a client-provided transaction hash is not proof by itself.

Use Testnet accounts and assets only while evaluating this MVP. Report suspected security issues privately before testing against accounts or services you do not own.