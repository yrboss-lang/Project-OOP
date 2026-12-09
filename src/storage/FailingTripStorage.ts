import type { TripSnapshot } from '../domain/Trip';
import type { TripStorage } from './TripStorage';

/** Только для демонстрации обработки отказа асинхронного источника. */
export class FailingTripStorage implements TripStorage {
  constructor(private readonly mode: 'load' | 'save' = 'load') {}

  async load(): Promise<TripSnapshot | null> {
    await Promise.resolve();
    if (this.mode === 'load') {
      throw new Error('Демонстрационная ошибка: хранилище временно недоступно.');
    }
    return null;
  }

  async save(_snapshot: TripSnapshot): Promise<void> {
    await Promise.resolve();
    throw new Error('Демонстрационная ошибка: запись в хранилище отклонена.');
  }
}
