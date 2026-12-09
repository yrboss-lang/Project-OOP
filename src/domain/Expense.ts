export interface ExpenseData {
  id: string;
  title: string;
  amountKopecks: number;
  payerId: string;
  participantIds: string[];
  createdAt: string;
}

/** Один общий расход и список людей, между которыми он делится. */
export class Expense {
  readonly id: string;
  readonly title: string;
  readonly amountKopecks: number;
  readonly payerId: string;
  readonly participantIds: readonly string[];
  readonly createdAt: string;

  constructor(data: ExpenseData) {
    const id = data.id.trim();
    const title = data.title.trim();
    const payerId = data.payerId.trim();

    if (!id) {
      throw new Error('У расхода должен быть идентификатор.');
    }
    if (!title) {
      throw new Error('Укажите, на что потратили деньги.');
    }
    if (title.length > 60) {
      throw new Error('Описание расхода не должно быть длиннее 60 символов.');
    }
    if (!Number.isSafeInteger(data.amountKopecks) || data.amountKopecks <= 0) {
      throw new Error('Сумма расхода должна быть положительным числом.');
    }
    if (!payerId) {
      throw new Error('Выберите, кто оплатил расход.');
    }

    const uniqueIds = [...new Set(data.participantIds.map((id) => id.trim()).filter(Boolean))];
    if (uniqueIds.length === 0) {
      throw new Error('Выберите хотя бы одного участника для разделения расхода.');
    }

    this.id = id;
    this.title = title;
    this.amountKopecks = data.amountKopecks;
    this.payerId = payerId;
    this.participantIds = Object.freeze(uniqueIds);
    this.createdAt = data.createdAt || new Date().toISOString();
  }

  /**
   * Возвращает долю участника в копейках.
   * Остаток от деления распределяется по одной копейке первым участникам списка.
   * Благодаря этому сумма долей всегда равна исходному расходу.
   */
  getShareFor(participantId: string): number {
    const index = this.participantIds.indexOf(participantId);
    if (index === -1) return 0;

    const baseShare = Math.floor(this.amountKopecks / this.participantIds.length);
    const remainder = this.amountKopecks % this.participantIds.length;
    return baseShare + (index < remainder ? 1 : 0);
  }

  toData(): ExpenseData {
    return {
      id: this.id,
      title: this.title,
      amountKopecks: this.amountKopecks,
      payerId: this.payerId,
      participantIds: [...this.participantIds],
      createdAt: this.createdAt,
    };
  }
}
