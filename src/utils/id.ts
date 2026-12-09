/** Создаёт уникальный идентификатор для участника или расхода. */
export function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  // Запасной вариант для старых браузеров.
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
