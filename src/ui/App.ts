import { SettlementCalculator } from '../services/SettlementCalculator';
import { Trip } from '../domain/Trip';
import type { ParticipantBalance } from '../domain/Trip';
import type { TripStorage } from '../storage/TripStorage';
import { formatMoney, parseMoneyToKopecks } from '../utils/money';
import { escapeHtml } from '../utils/html';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** Управляет экраном и связывает действия пользователя с предметной моделью. */
export class App {
  private readonly root: HTMLElement;
  private readonly storage: TripStorage;
  private trip = new Trip();
  private status: 'loading' | 'ready' | 'error' = 'loading';
  private isSaving = false;
  private loadError = '';
  private saveError = '';

  constructor(root: HTMLElement, storage: TripStorage) {
    this.root = root;
    this.storage = storage;

    this.root.addEventListener('submit', (event) => this.handleSubmit(event));
    this.root.addEventListener('click', (event) => this.handleClick(event));
  }

  async start(): Promise<void> {
    this.status = 'loading';
    this.loadError = '';
    this.render();

    try {
      const snapshot = await this.storage.load();
      this.trip = snapshot ? Trip.fromSnapshot(snapshot) : new Trip();
      this.status = 'ready';
    } catch (error) {
      this.status = 'error';
      this.loadError = this.getErrorMessage(error, 'Не удалось загрузить сохранённые данные.');
    }

    this.render();
  }

  private async handleSubmit(event: SubmitEvent): Promise<void> {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;

    if (form.id === 'participant-form') {
      event.preventDefault();
      const formData = new FormData(form);
      const name = String(formData.get('participantName') ?? '');

      try {
        this.trip.addParticipant(name);
        this.render();
        await this.save();
      } catch (error) {
        this.showLocalError(error);
      }
      return;
    }

    if (form.id === 'expense-form') {
      event.preventDefault();
      const formData = new FormData(form);
      const checkedBoxes = form.querySelectorAll<HTMLInputElement>('input[name="splitWith"]:checked');
      const participantIds = Array.from(checkedBoxes).map((checkbox) => checkbox.value);

      try {
        this.trip.addExpense({
          title: String(formData.get('title') ?? ''),
          amountKopecks: parseMoneyToKopecks(String(formData.get('amount') ?? '')),
          payerId: String(formData.get('payerId') ?? ''),
          participantIds,
        });
        this.render();
        await this.save();
      } catch (error) {
        this.showLocalError(error);
      }
    }
  }

  private async handleClick(event: MouseEvent): Promise<void> {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const button = target.closest<HTMLButtonElement>('[data-action]');
    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id ?? '';

    if (action === 'delete-expense') {
      this.trip.removeExpense(id);
      this.render();
      await this.save();
    } else if (action === 'delete-participant') {
      try {
        this.trip.removeParticipant(id);
        this.render();
        await this.save();
      } catch (error) {
        this.showLocalError(error);
      }
    } else if (action === 'retry-load') {
      await this.start();
    } else if (action === 'retry-save') {
      await this.save();
    }
  }

  private async save(): Promise<void> {
    this.isSaving = true;
    this.saveError = '';
    this.render();

    try {
      await this.storage.save(this.trip.toSnapshot());
    } catch (error) {
      this.saveError = this.getErrorMessage(error, 'Не удалось сохранить изменения.');
    } finally {
      this.isSaving = false;
      this.render();
    }
  }

  private showLocalError(error: unknown): void {
    const message = this.getErrorMessage(error, 'Проверьте введённые данные.');
    const messageElement = this.root.querySelector<HTMLElement>('#form-message');
    if (messageElement) {
      messageElement.textContent = message;
      messageElement.hidden = false;
    } else {
      window.alert(message);
    }
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }

  private render(): void {
    if (this.status === 'loading') {
      this.root.innerHTML = this.renderLoading();
      return;
    }
    if (this.status === 'error') {
      this.root.innerHTML = this.renderLoadError();
      return;
    }
    this.root.innerHTML = this.renderDashboard();
  }

  private renderLoading(): string {
    return `
      <main class="state-screen">
        <div class="state-card">
          <span class="brand-mark">½</span>
          <div class="spinner" aria-hidden="true"></div>
          <h1>Загружаем ваши расходы</h1>
          <p>Подключаем локальное хранилище и восстанавливаем данные.</p>
        </div>
      </main>
    `;
  }

  private renderLoadError(): string {
    return `
      <main class="state-screen">
        <div class="state-card error-card">
          <span class="brand-mark">½</span>
          <div class="state-icon">!</div>
          <p class="eyebrow">ПРОБЛЕМА С ХРАНИЛИЩЕМ</p>
          <h1>Не удалось загрузить данные</h1>
          <p>${escapeHtml(this.loadError)}</p>
          <button class="button button-primary" data-action="retry-load" type="button">Повторить загрузку</button>
          <p class="state-hint">Ваши данные не были удалены. Проверьте доступ браузера к IndexedDB.</p>
        </div>
      </main>
    `;
  }

  private renderDashboard(): string {
    const balances = this.trip.getBalances();
    const settlements = SettlementCalculator.calculate(balances);
    const total = this.trip.totalSpentKopecks;
    const average = this.trip.participantCount > 0 ? Math.round(total / this.trip.participantCount) : 0;

    return `
      <div class="app-shell">
        <header class="topbar">
          <a class="brand" href="./" aria-label="Пополам — главная">
            <span class="brand-mark">½</span>
            <span class="brand-name">пополам<span>.</span></span>
          </a>
          <div class="topbar-right">
            <span class="storage-indicator"><span class="status-dot"></span> Данные сохраняются в этом браузере</span>
            <span class="avatar-mini">${this.trip.participantCount}</span>
          </div>
        </header>

        <main class="page-content">
          <section class="welcome-row">
            <div>
              <p class="eyebrow">ОБЩИЕ РАСХОДЫ БЕЗ ЛИШНИХ ПОДСЧЁТОВ</p>
              <h1>Всё честно. <span>До копейки.</span></h1>
              <p class="welcome-copy">Добавляйте покупки, делите расходы и сразу видите, кто кому сколько должен.</p>
            </div>
            <div class="welcome-decoration" aria-hidden="true">
              <span class="deco-circle deco-one"></span>
              <span class="deco-circle deco-two"></span>
              <span class="deco-symbol">½</span>
            </div>
          </section>

          ${this.renderSaveError()}

          <section class="stats-grid" aria-label="Сводка">
            <article class="stat-card stat-primary">
              <div class="stat-label">Всего потрачено <span class="stat-icon">↗</span></div>
              <div class="stat-value">${formatMoney(total)}</div>
              <div class="stat-foot">Сумма всех расходов</div>
            </article>
            <article class="stat-card">
              <div class="stat-label">Участники <span class="stat-icon stat-icon-soft">♧</span></div>
              <div class="stat-value">${this.trip.participantCount}</div>
              <div class="stat-foot">Человек в расчёте</div>
            </article>
            <article class="stat-card">
              <div class="stat-label">Расходы <span class="stat-icon stat-icon-soft">＋</span></div>
              <div class="stat-value">${this.trip.expenseCount}</div>
              <div class="stat-foot">Добавлено записей</div>
            </article>
            <article class="stat-card">
              <div class="stat-label">В среднем на человека <span class="stat-icon stat-icon-soft">◎</span></div>
              <div class="stat-value">${formatMoney(average)}</div>
              <div class="stat-foot">Общая сумма ÷ участники</div>
            </article>
          </section>

          <section class="main-grid">
            <div class="main-column">
              <section class="panel expense-panel">
                <div class="panel-heading">
                  <div>
                    <p class="eyebrow">ВАША КОМАНДА</p>
                    <h2>Добавить расход</h2>
                  </div>
                  <span class="panel-number">01</span>
                </div>
                ${this.renderExpenseForm()}
              </section>

              <section class="panel history-panel">
                <div class="panel-heading">
                  <div>
                    <p class="eyebrow">ЧТО УЖЕ ОПЛАЧЕНО</p>
                    <h2>История расходов <span class="heading-count">${this.trip.expenseCount}</span></h2>
                  </div>
                  <span class="panel-number">02</span>
                </div>
                ${this.renderExpenses()}
              </section>
            </div>

            <aside class="side-column">
              <section class="panel people-panel">
                <div class="panel-heading">
                  <div>
                    <p class="eyebrow">КТО УЧАСТВУЕТ</p>
                    <h2>Участники <span class="heading-count">${this.trip.participantCount}</span></h2>
                  </div>
                  <span class="panel-number">03</span>
                </div>
                <form id="participant-form" class="participant-form">
                  <label class="visually-hidden" for="participantName">Имя участника</label>
                  <input id="participantName" name="participantName" type="text" maxlength="30" placeholder="Например, Анна" required>
                  <button class="button button-add" type="submit" ${this.isSaving ? 'disabled' : ''} aria-label="Добавить участника">＋</button>
                </form>
                <div class="participants-list">${this.renderParticipants(balances)}</div>
              </section>

              <section class="panel settlement-panel">
                <div class="panel-heading">
                  <div>
                    <p class="eyebrow">ФИНАЛЬНЫЙ РАСЧЁТ</p>
                    <h2>Кто кому должен</h2>
                  </div>
                  <span class="settlement-sparkle">✳</span>
                </div>
                ${this.renderSettlements(settlements, balances)}
              </section>
            </aside>
          </section>

          <footer class="page-footer">
            <span>пополам<span class="footer-dot">.</span> — меньше споров, больше хороших поездок</span>
            <span>Учебный проект · ИТ-24107 · Ринат К. и Никита Т.</span>
          </footer>
        </main>
      </div>
    `;
  }

  private renderSaveError(): string {
    if (!this.saveError) return '';
    return `
      <div class="notice notice-error" role="alert">
        <div><strong>Не удалось сохранить изменения</strong><span>${escapeHtml(this.saveError)}</span></div>
        <button class="button button-small" type="button" data-action="retry-save" ${this.isSaving ? 'disabled' : ''}>Повторить</button>
      </div>
    `;
  }

  private renderExpenseForm(): string {
    const participants = this.trip.getParticipants();
    if (participants.length === 0) {
      return `<div class="empty-inline"><span class="empty-icon">＋</span><p>Сначала добавьте хотя бы одного участника — тогда можно будет записать общий расход.</p></div>`;
    }

    const payerOptions = participants
      .map((person) => `<option value="${escapeHtml(person.id)}">${escapeHtml(person.name)}</option>`)
      .join('');
    const splitOptions = participants
      .map((person) => `
        <label class="check-person">
          <input type="checkbox" name="splitWith" value="${escapeHtml(person.id)}" checked>
          <span class="check-avatar">${escapeHtml(person.initial)}</span>
          <span>${escapeHtml(person.name)}</span>
        </label>
      `)
      .join('');

    return `
      <form id="expense-form" class="expense-form">
        <div class="form-row form-row-main">
          <div class="field field-wide">
            <label for="expenseTitle">На что потратили?</label>
            <input id="expenseTitle" name="title" type="text" maxlength="60" placeholder="Например, продукты на ужин" required>
          </div>
          <div class="field field-amount">
            <label for="expenseAmount">Сумма, ₽</label>
            <div class="money-input-wrap"><input id="expenseAmount" name="amount" type="text" inputmode="decimal" placeholder="0,00" required><span>₽</span></div>
          </div>
        </div>
        <div class="form-row">
          <div class="field field-payer">
            <label for="payerId">Кто оплатил?</label>
            <select id="payerId" name="payerId" required>${payerOptions}</select>
          </div>
        </div>
        <div class="field split-field">
          <div class="split-heading"><label>Разделить между</label><span>Можно выбрать нескольких</span></div>
          <div class="split-people">${splitOptions}</div>
        </div>
        <div id="form-message" class="form-message" role="alert" hidden></div>
        <div class="form-actions">
          <span class="form-note"><span class="tiny-check">✓</span> Доли рассчитываются автоматически</span>
          <button class="button button-primary" type="submit" ${this.isSaving ? 'disabled' : ''}>Добавить расход <span>→</span></button>
        </div>
      </form>
    `;
  }

  private renderExpenses(): string {
    const participants = this.trip.getParticipants();
    const names = new Map(participants.map((person) => [person.id, person.name]));
    const expenses = [...this.trip.getExpenses()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    if (expenses.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-illustration">◌</div>
          <h3>Пока нет расходов</h3>
          <p>Добавьте первую покупку или оплату — она появится здесь.</p>
        </div>
      `;
    }

    return `
      <div class="expense-list">
        ${expenses.map((expense) => {
          const payerName = names.get(expense.payerId) ?? 'Неизвестный участник';
          const date = new Date(expense.createdAt);
          const dateText = Number.isNaN(date.getTime()) ? 'Дата не указана' : dateFormatter.format(date);
          return `
            <article class="expense-item">
              <div class="expense-symbol">${this.getExpenseSymbol(expense.title)}</div>
              <div class="expense-info">
                <strong>${escapeHtml(expense.title)}</strong>
                <span>${escapeHtml(payerName)} оплатил · ${dateText}</span>
                <small>Делится на ${expense.participantIds.length}</small>
              </div>
              <div class="expense-amount">${formatMoney(expense.amountKopecks)}</div>
              <button class="icon-button delete-button" type="button" data-action="delete-expense" data-id="${escapeHtml(expense.id)}" aria-label="Удалить расход ${escapeHtml(expense.title)}" ${this.isSaving ? 'disabled' : ''}>×</button>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderParticipants(balances: ParticipantBalance[]): string {
    if (balances.length === 0) {
      return `<div class="participants-empty">Добавленные участники появятся здесь.</div>`;
    }

    return balances.map((item, index) => {
      const balanceClass = item.balanceKopecks > 0 ? 'positive' : item.balanceKopecks < 0 ? 'negative' : 'neutral';
      const balanceLabel = item.balanceKopecks > 0
        ? `получит ${formatMoney(item.balanceKopecks)}`
        : item.balanceKopecks < 0
          ? `должен ${formatMoney(-item.balanceKopecks)}`
          : 'всё рассчитано';
      return `
        <article class="person-row">
          <div class="person-avatar avatar-color-${index % 5}">${escapeHtml(item.participant.initial)}</div>
          <div class="person-details"><strong>${escapeHtml(item.participant.name)}</strong><span>Оплатил ${formatMoney(item.paidKopecks)}</span></div>
          <div class="person-balance ${balanceClass}">${balanceLabel}</div>
          <button class="icon-button person-delete" type="button" data-action="delete-participant" data-id="${escapeHtml(item.participant.id)}" aria-label="Удалить участника ${escapeHtml(item.participant.name)}" ${this.isSaving ? 'disabled' : ''}>×</button>
        </article>
      `;
    }).join('');
  }

  private renderSettlements(
    settlements: Array<{ fromParticipantId: string; toParticipantId: string; amountKopecks: number }>,
    balances: ParticipantBalance[],
  ): string {
    if (balances.length < 2 || this.trip.expenseCount === 0) {
      return `<div class="settlement-empty"><span>↗</span><p>Когда появятся расходы, здесь будет показано, как удобно рассчитаться.</p></div>`;
    }
    if (settlements.length === 0) {
      return `<div class="settlement-done"><span>✓</span><div><strong>Все в расчёте!</strong><p>Никто никому ничего не должен.</p></div></div>`;
    }

    const names = new Map(balances.map((item) => [item.participant.id, item.participant.name]));
    return `
      <div class="settlement-list">
        ${settlements.map((item) => `
          <div class="settlement-item">
            <div class="settlement-people">
              <span class="settlement-from">${escapeHtml(names.get(item.fromParticipantId) ?? 'Участник')}</span>
              <span class="settlement-arrow">→</span>
              <span class="settlement-to">${escapeHtml(names.get(item.toParticipantId) ?? 'Участник')}</span>
            </div>
            <strong>${formatMoney(item.amountKopecks)}</strong>
          </div>
        `).join('')}
      </div>
      <p class="settlement-caption">Эти переводы полностью закрывают долги: суммы должников распределяются между участниками с положительным балансом.</p>
    `;
  }

  private getExpenseSymbol(title: string): string {
    const normalized = title.toLocaleLowerCase('ru-RU');
    if (normalized.includes('еда') || normalized.includes('продукт') || normalized.includes('ужин') || normalized.includes('коф')) return '⌁';
    if (normalized.includes('такси') || normalized.includes('бензин') || normalized.includes('дорог')) return '↗';
    if (normalized.includes('отел') || normalized.includes('жиль') || normalized.includes('кварт')) return '⌂';
    return '₽';
  }
}
