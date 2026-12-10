import type { ReceiptPayload } from "../types/snapshot";

export const isAmountSplit = (receipt: Pick<ReceiptPayload, "splitKind">) =>
  receipt.splitKind === "amount";
