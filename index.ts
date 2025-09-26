import { Telegraf, Markup } from "telegraf";
import { PrismaClient } from "./generated/prisma";
import { Connection, Keypair, LAMPORTS_PER_SOL, VersionedTransaction } from "@solana/web3.js";
import { getBalanceMessage } from "./solana";
import { swap } from "./jup";

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN!);

const prisma = new PrismaClient();

const connection = new Connection(process.env.HELIUS_RPC!);

const PENDING_USER_BUYS: Record<
  string,
  {
    isPending: boolean;
    mint?: string;
  }
> = {};

const keyboard = Markup.inlineKeyboard([
  [
    Markup.button.callback("Show PublicKey", "getPublicKey"),
    Markup.button.callback("Show PrivateKey", "getPublicKey"),
  ],
  [Markup.button.callback("Buy", "buy")],
]);

bot.start(async (ctx) => {
  let existingUser = await prisma.users.findFirst({
    where: {
      tgUserId: ctx.chat.id.toString(),
    },
  });

  if (!existingUser) {
    const keyPair = new Keypair();

    const user = await prisma.users.create({
      data: {
        tgUserId: ctx.chat.id.toString(),
        publicKey: keyPair.publicKey.toBase58(),
        secretKey: keyPair.secretKey.toBase64(),
      },
    });

    ctx.reply(
      `Welcom to DPBot - the fastest and most secure bot for trading any token on Solana!\n \nYou currently have no SOL in your wallet. To start trading, deposit SOL to your DPBot wallet address:\n \n ${user.publicKey}
      `,
      {
        ...keyboard,
      },
    );
  } else {
    const { empty, message } = await getBalanceMessage(existingUser.publicKey.toString());
    ctx.reply(
      `Welcome to the DPBot. Here is your publicKey: ${existingUser.publicKey.toString()} \n
    ${empty ? "Your wallet is empty, please fund it to trade SOL" : message}
    `,
      {
        ...keyboard,
      },
    );
  }
});

bot.action("getPublicKey", async (ctx) => {
  const existingUser = await prisma.users.findFirst({
    where: { tgUserId: ctx.chat?.id.toString() },
  });

  const { empty, message } = await getBalanceMessage(existingUser?.publicKey!);

  ctx.reply(
    `Your public key is ${existingUser?.publicKey}. ${empty ? "Fund your wallet" : message}`,
    {
      ...keyboard,
    },
  );
});

bot.action("buy", (ctx) => {
  PENDING_USER_BUYS[ctx.chat!.id] = {
    isPending: true,
  };
  ctx.reply("What token do you want to buy");
});

bot.on("text", async (ctx, next) => {
  try {
    const message = ctx.message.text;
    const existingUser = await prisma.users.findFirst({
      where: {
        tgUserId: ctx.chat?.id.toString(),
      },
    });

    const userKeypair = Keypair.fromSecretKey(
      Uint8Array.from(atob(existingUser!.secretKey), (c) => c.charCodeAt(0)),
    );

    if (PENDING_USER_BUYS[ctx.chat.id]?.isPending && !PENDING_USER_BUYS[ctx.chat.id]?.mint) {
      PENDING_USER_BUYS[ctx.chat.id]!.mint = message;
      ctx.reply("What quantity do you want to buy");
    } else if (PENDING_USER_BUYS[ctx.chat.id]?.isPending && PENDING_USER_BUYS[ctx.chat.id]?.mint) {
      const swapTx = await swap(
        "So11111111111111111111111111111111111111112",
        PENDING_USER_BUYS[ctx.chat.id]?.mint!,
        Number(message) * LAMPORTS_PER_SOL,
        existingUser?.publicKey!,
      );

      const tx = VersionedTransaction.deserialize(
        Uint8Array.from(atob(swapTx), (c) => c.charCodeAt(0)),
      );

      tx.sign([userKeypair]);
      const sign = await connection.sendTransaction(tx);
      delete PENDING_USER_BUYS[ctx.chat.id!];

      ctx.reply(`Swap successful, you can track it here https://solscan.io/tx/${sign}`);
    }
  } catch (e) {
    console.log(e);
    ctx.reply("Error while doing a swap");
  }
});

bot.launch(() => console.log("bot running"));
