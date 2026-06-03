import { typedDb } from "@/db/dexie";

export function generateTransactionDuplicateKey(
  amount: number,
  date: string,
  recipient: string,
  reference: string = "",
): string {
  return `${amount}_${date}_${recipient.toLowerCase().trim()}_${reference.toLowerCase().trim()}`;
}

export async function isDuplicateTransaction(
  amount: number,
  date: string,
  recipient: string,
  reference: string = "",
): Promise<boolean> {
  const key = generateTransactionDuplicateKey(
    amount,
    date,
    recipient,
    reference,
  );
  const existing = await typedDb.transactions
    .where("duplicateKey")
    .equals(key)
    .first();

  return !!existing;
}
