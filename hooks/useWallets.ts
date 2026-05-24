import { useLiveQuery } from 'dexie-react-hooks';
import { walletsRepo } from '../repositories/walletsRepo';
import { Wallet } from '../lib/types/db';

export function useWallets() {
  const wallets = useLiveQuery(async () => {
    return await walletsRepo.getAll();
  });

  return {
    wallets: (wallets || []) as Wallet[],
    isLoading: wallets === undefined,
  };
}
