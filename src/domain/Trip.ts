import { Expense, type ExpenseData } from './Expense';
import { Participant } from './Participant';
import { createId } from '../utils/id';

export interface NewExpenseData {
  title: string;
  amountKopecks: number;
  payerId: string;
  participantIds: string[];
}

export interface ParticipantBalance {
  participant: Participant;
  paidKopecks: number;
  shareKopecks: number;
  balanceKopecks: number;
}

export interface TripSnapshot {
  participants: Array<{ id: string; name: string }>;
  expenses: ExpenseData[];
}

/**
 * Главная предметная сущность приложения.
 * Trip содержит участников и расходы, а также отвечает за основные правила учёта.
 */
export class Trip {
  private participants: Participant[];
  private expenses: Expense[];

  constructor(participants: Participant[] = [], expenses: Expense[] = []) {
    this.participants = [...participants];
    this.expenses = [...expenses];
    this.validateRelations();
  }

  getParticipants(): Participant[] {
    return [...this.participants];
  }

  getExpenses(): Expense[] {
    // Массив копируется, чтобы внешний код не мог случайно удалить расход изнутри Trip.
    return [...this.expenses];
  }

  get participantCount(): number {
    return this.participants.length;
  }

  get expenseCount(): number {
    return this.expenses.length;
  }

  get totalSpentKopecks(): number {
    return this.expenses.reduce((total, expense) => total + expense.amountKopecks, 0);
  }

  addParticipant(name: string): Participant {
    const cleanName = name.trim();
    const duplicate = this.participants.some(
      (participant) => participant.name.toLocaleLowerCase('ru-RU') === cleanName.toLocaleLowerCase('ru-RU'),
    );

    if (duplicate) {
      throw new Error('Участник с таким именем уже есть в списке.');
    }

    const participant = new Participant(createId(), cleanName);
    this.participants = [...this.participants, participant];
    return participant;
  }

  removeParticipant(participantId: string): void {
    const isUsed = this.expenses.some(
      (expense) => expense.payerId === participantId || expense.participantIds.includes(participantId),
    );

    if (isUsed) {
      throw new Error('Нельзя удалить участника, который уже участвует в расходах. Сначала удалите связанные расходы.');
    }

    this.participants = this.participants.filter((participant) => participant.id !== participantId);
  }

  addExpense(data: NewExpenseData): Expense {
    const participantIds = [...new Set(data.participantIds)];
    const expense = new Expense({
      id: createId(),
      title: data.title,
      amountKopecks: data.amountKopecks,
      payerId: data.payerId,
      participantIds,
      createdAt: new Date().toISOString(),
    });

    const participantIdSet = new Set(this.participants.map((participant) => participant.id));
    if (!participantIdSet.has(expense.payerId)) {
      throw new Error('Плательщик должен быть добавлен в список участников.');
    }
    if (expense.participantIds.some((id) => !participantIdSet.has(id))) {
      throw new Error('В расходе указан неизвестный участник.');
    }

    this.expenses = [...this.expenses, expense];
    return expense;
  }

  removeExpense(expenseId: string): void {
    this.expenses = this.expenses.filter((expense) => expense.id !== expenseId);
  }

  /** Считает, сколько каждый человек оплатил и сколько должен был внести. */
  getBalances(): ParticipantBalance[] {
    return this.participants.map((participant) => {
      const paidKopecks = this.expenses
        .filter((expense) => expense.payerId === participant.id)
        .reduce((sum, expense) => sum + expense.amountKopecks, 0);

      const shareKopecks = this.expenses.reduce(
        (sum, expense) => sum + expense.getShareFor(participant.id),
        0,
      );

      return {
        participant,
        paidKopecks,
        shareKopecks,
        // Положительный баланс означает, что человеку должны вернуть деньги.
        // Отрицательный — что он должен другим участникам.
        balanceKopecks: paidKopecks - shareKopecks,
      };
    });
  }

  toSnapshot(): TripSnapshot {
    return {
      participants: this.participants.map((participant) => ({
        id: participant.id,
        name: participant.name,
      })),
      expenses: this.expenses.map((expense) => expense.toData()),
    };
  }

  /** Восстанавливает Trip из данных хранилища и повторно проверяет связи. */
  static fromSnapshot(value: unknown): Trip {
    if (!value || typeof value !== 'object') {
      throw new Error('Сохранённые данные имеют неверный формат.');
    }

    const snapshot = value as Partial<TripSnapshot>;
    if (!Array.isArray(snapshot.participants) || !Array.isArray(snapshot.expenses)) {
      throw new Error('В сохранённых данных не найдены списки участников или расходов.');
    }

    const participants = snapshot.participants.map((item) => {
      if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') {
        throw new Error('Не удалось прочитать одного из участников.');
      }
      return new Participant(item.id, item.name);
    });

    const expenses = snapshot.expenses.map((item) => {
      if (
        !item ||
        typeof item.id !== 'string' ||
        typeof item.title !== 'string' ||
        typeof item.amountKopecks !== 'number' ||
        typeof item.payerId !== 'string' ||
        !Array.isArray(item.participantIds) ||
        !item.participantIds.every((id) => typeof id === 'string') ||
        typeof item.createdAt !== 'string'
      ) {
        throw new Error('Не удалось прочитать один из расходов.');
      }
      return new Expense(item);
    });

    return new Trip(participants, expenses);
  }

  private validateRelations(): void {
    const ids = this.participants.map((participant) => participant.id);
    if (new Set(ids).size !== ids.length) {
      throw new Error('В списке участников обнаружены повторяющиеся идентификаторы.');
    }

    const names = this.participants.map((participant) => participant.name.toLocaleLowerCase('ru-RU'));
    if (new Set(names).size !== names.length) {
      throw new Error('В списке участников обнаружены повторяющиеся имена.');
    }

    const participantIdSet = new Set(ids);
    const expenseIds = this.expenses.map((expense) => expense.id);
    if (new Set(expenseIds).size !== expenseIds.length) {
      throw new Error('В списке расходов обнаружены повторяющиеся идентификаторы.');
    }

    for (const expense of this.expenses) {
      if (!participantIdSet.has(expense.payerId)) {
        throw new Error('В сохранённых расходах найден неизвестный плательщик.');
      }
      if (expense.participantIds.some((id) => !participantIdSet.has(id))) {
        throw new Error('В сохранённых расходах найден неизвестный участник.');
      }
    }
  }
}
