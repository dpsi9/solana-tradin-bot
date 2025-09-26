import axios from "axios";

const JUP_URL = "https://lite-api.jup.ag";

const SLIPPAGE = 5;

export async function swap(
  inputMint: string,
  outputMint: string,
  quantity: number,
  publicKey: string,
) {
  let quoteConfig = {
    method: "get",
    maxBodyLength: Infinity,
    url: `${JUP_URL}/swap/v1/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${quantity}&slippageBps=${SLIPPAGE}`,
    headers: {
      Accept: "application/json",
    },
  };

  let response = await axios.request(quoteConfig);

  console.log(JSON.stringify(response.data));

  let config = {
    method: "post",
    maxBodyLength: Infinity,
    url: `${JUP_URL}/swap/v1/swap`,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    data: {
      quoteResponse: response.data,
      userPublicKey: publicKey,
      payer: publicKey,
    },
  };

  let swapResponse = await axios.request(config);

  return swapResponse.data.swapTransaction;
}
