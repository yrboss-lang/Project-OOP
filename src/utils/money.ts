const moneyFormatter = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Преобразует количество копеек в строку с рублями. */
export function formatMoney(kopecks: number): string {
  return moneyFormatter.format(kopecks / 100);
}

/** Преобразует пользовательский ввод (например, "125,50") в копейки. */
export function parseMoneyToKopecks(value: string): number {
  const input = value.trim();
  if (!input) {
    throw new Error('Введите сумму расхода.');
  }

  // Принимаем только обычную запись суммы с точкой или запятой и максимум двумя знаками.
  // Так пользователь не теряет копейки из-за незаметного округления лишних знаков.
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(input)) {
    throw new Error('Введите сумму числом, используя не более двух знаков после запятой.');
  }

  const amount = Number(input.replace(',', '.'));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Сумма должна быть больше нуля.');
  }
  if (amount > 1_000_000_000) {
    throw new Error('Сумма слишком большая.');
  }

  const kopecks = Math.round(amount * 100);
  if (!Number.isSafeInteger(kopecks) || kopecks <= 0) {
    throw new Error('Укажите сумму не меньше одной копейки.');
  }
  return kopecks;
}
