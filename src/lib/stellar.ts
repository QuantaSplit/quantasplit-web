import {
  Address,
  BASE_FEE,
  Contract,
  Horizon,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";

export const config = {
  gatewayUrl: import.meta.env.VITE_GATEWAY_URL || "http://localhost:3000",
  contractId: import.meta.env.VITE_CONTRACT_ID || "",
  rpcUrl:
    import.meta.env.VITE_RPC_URL || "https://soroban-testnet.stellar.org",
  networkPassphrase:
    import.meta.env.VITE_NETWORK_PASSPHRASE || Networks.TESTNET,
};

const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");

export type WalletBalance = { asset: string; amount: string };

export async function fetchBalances(publicKey: string): Promise<WalletBalance[]> {
  const account = await horizon.loadAccount(publicKey);
  return account.balances.map((balance) => ({
    asset:
      balance.asset_type === "native"
        ? "XLM"
        : balance.asset_type === "liquidity_pool_shares"
          ? "LP"
          : balance.asset_code,
    amount: Number(balance.balance).toLocaleString("en-US", {
      maximumFractionDigits: 4,
    }),
  }));
}

export async function fundTestnetAccount(publicKey: string): Promise<void> {
  const response = await fetch(
    `https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`,
  );
  if (!response.ok) throw new Error("Friendbot could not fund this account.");
}

function addressVector(addresses: string[]): xdr.ScVal {
  return xdr.ScVal.scvVec(addresses.map((address) => new Address(address).toScVal()));
}

function splitVector(recipients: Array<{ address: string; bps: number }>): xdr.ScVal {
  return xdr.ScVal.scvVec(
    recipients.map(({ address, bps }) =>
      xdr.ScVal.scvMap([
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol("address"),
          val: new Address(address).toScVal(),
        }),
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol("bps"),
          val: nativeToScVal(bps, { type: "u32" }),
        }),
      ]),
    ),
  );
}

export async function invokeContract(
  publicKey: string,
  method: string,
  args: xdr.ScVal[],
): Promise<string> {
  if (!config.contractId) throw new Error("Set VITE_CONTRACT_ID before calling the contract.");
  const server = new rpc.Server(config.rpcUrl);
  const account = await server.getAccount(publicKey);
  const transaction = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(new Contract(config.contractId).call(method, ...args))
    .setTimeout(180)
    .build();
  const prepared = await server.prepareTransaction(transaction);
  const { signTransaction } = await import("@stellar/freighter-api");
  const signedResult = await signTransaction(prepared.toXDR(), {
    networkPassphrase: config.networkPassphrase,
  });
  if (signedResult.error) throw new Error(signedResult.error.message);
  const signedXdr = "signedTxXdr" in signedResult ? signedResult.signedTxXdr : undefined;
  if (!signedXdr) throw new Error("Wallet did not return a signed transaction.");
  const signed = TransactionBuilder.fromXDR(
    signedXdr,
    config.networkPassphrase,
  ) as ReturnType<typeof TransactionBuilder.fromXDR>;
  const submitted = await server.sendTransaction(signed);
  if (submitted.status === "ERROR") throw new Error("Soroban RPC rejected the transaction.");
  const confirmed = await server.pollTransaction(submitted.hash);
  if (confirmed.status !== "SUCCESS") {
    throw new Error(`Soroban transaction finished with status ${confirmed.status}.`);
  }
  return submitted.hash;
}

export const scval = {
  address: (value: string) => new Address(value).toScVal(),
  i128: (value: string) => nativeToScVal(BigInt(value), { type: "i128" }),
  u32: (value: number) => nativeToScVal(value, { type: "u32" }),
  symbol: (value: string) => xdr.ScVal.scvSymbol(value),
  addresses: addressVector,
  splits: splitVector,
};

export function transactionExplorerUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}