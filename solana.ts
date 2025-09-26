import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

const connection = new Connection(process.env.HELIUS_RPC!);

export async function getBalanceMessage(publickey: string): Promise<{
  empty: boolean;
  message: string;
}> {
  const balance = await connection.getBalance(new PublicKey(publickey));
  if (balance) {
    return {
      empty: false,
      message: `Your balance is ${balance / LAMPORTS_PER_SOL} SOL`,
    };
  } else {
    return {
      empty: true,
      message: "",
    };
  }
}
