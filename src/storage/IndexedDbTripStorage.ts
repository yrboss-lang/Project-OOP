import type { TripSnapshot } from '../domain/Trip';
import type { TripStorage } from './TripStorage';

const STORE_NAME = 'trip-state';
const STATE_KEY = 'current-trip';

/** Асинхронно сохраняет состояние поездки в IndexedDB браузера. */
export class IndexedDbTripStorage implements TripStorage {
  private readonly databaseName: string;
  private databasePromise?: Promise<IDBDatabase>;

  constructor(databaseName = 'popolam-database') {
    this.databaseName = databaseName;
  }

  async load(): Promise<TripSnapshot | null> {
    const database = await this.openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).get(STATE_KEY);

      request.onsuccess = () => resolve((request.result as TripSnapshot | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error('Не удалось прочитать данные.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('Чтение было прервано.'));
    });
  }

  async save(snapshot: TripSnapshot): Promise<void> {
    const database = await this.openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(snapshot, STATE_KEY);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Не удалось сохранить данные.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('Сохранение было прервано.'));
    });
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) return this.databasePromise;

    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('Браузер не поддерживает IndexedDB. Откройте приложение через современный браузер.'));
        return;
      }

      const request = indexedDB.open(this.databaseName, 1);

      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Не удалось открыть хранилище браузера.'));
      request.onblocked = () => reject(new Error('Хранилище занято другой вкладкой. Закройте лишние вкладки и повторите попытку.'));
    }).catch((error: unknown) => {
      // Не кэшируем ошибку: пользователь сможет повторить открытие хранилища.
      this.databasePromise = undefined;
      throw error;
    });

    this.databasePromise = opening;
    return opening;
  }
}
