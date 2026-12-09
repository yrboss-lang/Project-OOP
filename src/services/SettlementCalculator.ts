import type { ParticipantBalance } from '../domain/Trip';

export interface Settlement {
  fromParticipantId: string;
  toParticipantId: string;
  amountKopecks: number;
}

/**
 * Подбирает простой набор переводов между должниками и теми, кому должны.
 * Алгоритм жадный: на каждом шаге закрывает максимально возможную часть долга.
 */
export class SettlementCalculator {
  static calculate(balances: ParticipantBalance[]): Settlement[] {
    if (balances.some((item) => !Number.isSafeInteger(item.balanceKopecks))) {
      throw new Error('Для расчёта взаиморасчётов нужны целые денежные балансы.');
    }

    const totalBalance = balances.reduce((sum, item) => sum + item.balanceKopecks, 0);
    if (totalBalance !== 0) {
      throw new Error('Сумма балансов должна быть равна нулю. Проверьте расчёт расходов.');
    }

    const debtors = balances
      .filter((item) => item.balanceKopecks < 0)
      .map((item) => ({ id: item.participant.id, remaining: -item.balanceKopecks }));

    const creditors = balances
      .filter((item) => item.balanceKopecks > 0)
      .map((item) => ({ id: item.participant.id, remaining: item.balanceKopecks }));

    const result: Settlement[] = [];
    let debtorIndex = 0;
    let creditorIndex = 0;

    while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
      const debtor = debtors[debtorIndex];
      const creditor = creditors[creditorIndex];
      const amountKopecks = Math.min(debtor.remaining, creditor.remaining);

      if (amountKopecks > 0) {
        result.push({
          fromParticipantId: debtor.id,
          toParticipantId: creditor.id,
          amountKopecks,
        });
      }

      debtor.remaining -= amountKopecks;
      creditor.remaining -= amountKopecks;

      if (debtor.remaining === 0) debtorIndex += 1;
      if (creditor.remaining === 0) creditorIndex += 1;
    }

    return result;
  }
}
