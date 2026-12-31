import { useCallback, useState } from 'react';
import { api, attempt } from '../lib/api';
import { useLoader } from './useLoader';
import type { Bank, BankTransfer, CreateBankData, UpdateBankData, CreateTransferData } from '../types/bank';

export const useBanks = () => {
  const [banks, setBanks] = useState<Bank[]>([]);
  const [transfers, setTransfers] = useState<BankTransfer[]>([]);

  const refresh = useCallback(async () => {
    const [bankRows, transferRows] = await Promise.all([api.banks.list(), api.banks.listTransfers()]);
    setBanks(bankRows);
    setTransfers(transferRows);
  }, []);

  const { loading, error, reload } = useLoader(refresh);

  const createBank = (data: CreateBankData) => attempt(() => api.banks.create(data), refresh);
  const updateBank = (id: string, data: UpdateBankData) => attempt(() => api.banks.update(id, data), refresh);
  const deleteBank = (id: string) => attempt(() => api.banks.remove(id), refresh);
  const toggleArchiveBank = (id: string, archived: boolean) => updateBank(id, { is_archived: archived });
  const createTransfer = (data: CreateTransferData) => attempt(() => api.banks.transfer(data), refresh);

  const activeBanks = banks.filter(b => !b.is_archived);
  const archivedBanks = banks.filter(b => b.is_archived);
  const totalBalance = activeBanks.reduce((sum, bank) => sum + bank.balance, 0);
  const lowBalanceAlerts = activeBanks.filter(
    b => b.min_balance_alert !== null && b.balance < b.min_balance_alert
  );

  return {
    banks,
    activeBanks,
    archivedBanks,
    transfers,
    loading,
    error,
    totalBalance,
    lowBalanceAlerts,
    createBank,
    updateBank,
    deleteBank,
    toggleArchiveBank,
    createTransfer,
    reload,
  };
};
