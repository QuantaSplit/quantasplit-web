# Contributing to QuantaSplit Web

Thanks for contributing. Keep changes focused on the browser dashboard and preserve the contract and gateway interfaces documented in the README.

## Development

1. Use Node.js 20 or newer.
2. Install locked dependencies with `npm ci`.
3. Create `.env` from `.env.example`; use Testnet values only. Never commit `.env`.
4. Run `npm run build` before opening a pull request. Include steps to reproduce any user-visible change.

## Pull Requests

- Describe the user workflow changed and list any configuration or contract-interface impact.
- Include before/after screenshots for visual changes, including mobile layout where relevant.
- Add or update tests when behavior can be tested independently. Do not claim local allowance or feed estimates are authoritative chain data.
- Keep wallet signing in the wallet integration; do not add private keys or signing secrets to browser code.
- Avoid unrelated formatting changes and generated dependency/build output.

## Reporting Issues

Use GitHub issues for reproducible bugs and feature requests. Do not include seed phrases, private keys, signed transaction secrets, or personal data in issue reports; use the private process in `SECURITY.md` for security vulnerabilities.