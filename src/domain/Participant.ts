/** Участник, между которым распределяются общие расходы. */
export class Participant {
  readonly id: string;
  readonly name: string;

  constructor(id: string, name: string) {
    const cleanId = id.trim();
    const cleanName = name.trim();

    if (!cleanId) {
      throw new Error('У участника должен быть идентификатор.');
    }
    if (!cleanName) {
      throw new Error('Введите имя участника.');
    }
    if (cleanName.length > 30) {
      throw new Error('Имя участника не должно быть длиннее 30 символов.');
    }

    this.id = cleanId;
    this.name = cleanName;
  }

  /** Возвращает первую букву имени для аватара. */
  get initial(): string {
    return this.name.charAt(0).toLocaleUpperCase('ru-RU');
  }
}
