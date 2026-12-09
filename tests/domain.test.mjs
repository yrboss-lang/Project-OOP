import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Participant } from '../.test-build/src/domain/Participant.js';
import { Trip } from '../.test-build/src/domain/Trip.js';
import { SettlementCalculator } from '../.test-build/src/services/SettlementCalculator.js';
import { parseMoneyToKopecks, formatMoney } from '../.test-build/src/utils/money.js';
import { FailingTripStorage } from '../.test-build/src/storage/FailingTripStorage.js';

describe('Participant', () => {
  it('обрезает пробелы в имени и возвращает первую букву', () => {
    const person = new Participant('p-1', '  Анна  ');
    assert.equal(person.name, 'Анна');
    assert.equal(person.initial, 'А');
  });

  it('не принимает пустое или слишком длинное имя', () => {
    assert.throws(() => new Participant('p-1', '   '), /Введите имя/);
    assert.throws(() => new Participant('p-1', 'А'.repeat(31)), /30 символов/);
  });
});

describe('Trip — учёт участников и расходов', () => {
  it('добавляет участника и не допускает одинаковые имена', () => {
    const trip = new Trip();
    const anna = trip.addParticipant('Анна');
    assert.equal(anna.name, 'Анна');
    assert.equal(trip.participantCount, 1);
    assert.throws(() => trip.addParticipant(' анна '), /уже есть/);
  });

  it('считает, сколько каждый человек оплатил и сколько должен внести', () => {
    const trip = new Trip();
    const anna = trip.addParticipant('Анна');
    const boris = trip.addParticipant('Борис');
    const vera = trip.addParticipant('Вера');

    trip.addExpense({ title: 'Общий ужин', amountKopecks: 30000, payerId: anna.id, participantIds: [anna.id, boris.id, vera.id] });

    const balances = trip.getBalances();
    assert.deepEqual(balances.map((item) => item.paidKopecks), [30000, 0, 0]);
    assert.deepEqual(balances.map((item) => item.shareKopecks), [10000, 10000, 10000]);
    assert.deepEqual(balances.map((item) => item.balanceKopecks), [20000, -10000, -10000]);
  });

  it('распределяет остаток в копейках без потери суммы', () => {
    const trip = new Trip();
    const first = trip.addParticipant('Первый');
    const second = trip.addParticipant('Второй');
    const third = trip.addParticipant('Третий');
    trip.addExpense({ title: 'Покупка', amountKopecks: 1001, payerId: first.id, participantIds: [first.id, second.id, third.id] });

    const shares = trip.getBalances().map((item) => item.shareKopecks);
    assert.deepEqual(shares, [334, 334, 333]);
    assert.equal(shares.reduce((sum, value) => sum + value, 0), 1001);
  });

  it('поддерживает плательщика, который не делит этот расход', () => {
    const trip = new Trip();
    const anna = trip.addParticipant('Анна');
    const boris = trip.addParticipant('Борис');
    const vera = trip.addParticipant('Вера');
    trip.addExpense({ title: 'Такси', amountKopecks: 90000, payerId: boris.id, participantIds: [anna.id, vera.id] });

    const balances = trip.getBalances();
    assert.deepEqual(balances.map((item) => item.balanceKopecks), [-45000, 90000, -45000]);
    assert.equal(balances.reduce((sum, item) => sum + item.balanceKopecks, 0), 0);
  });

  it('не позволяет удалить участника, пока он связан с расходом', () => {
    const trip = new Trip();
    const anna = trip.addParticipant('Анна');
    const boris = trip.addParticipant('Борис');
    trip.addExpense({ title: 'Такси', amountKopecks: 15000, payerId: anna.id, participantIds: [anna.id, boris.id] });

    assert.throws(() => trip.removeParticipant(anna.id), /Сначала удалите связанные расходы/);
    trip.removeExpense(trip.getExpenses()[0].id);
    assert.doesNotThrow(() => trip.removeParticipant(anna.id));
    assert.equal(trip.participantCount, 1);
  });

  it('возвращает копии списков, а не внутренние массивы', () => {
    const trip = new Trip();
    trip.addParticipant('Анна');
    const copy = trip.getParticipants();
    copy.pop();
    assert.equal(trip.participantCount, 1);
  });

  it('восстанавливает поездку из сохранённого снимка', () => {
    const original = new Trip();
    const anna = original.addParticipant('Анна');
    const boris = original.addParticipant('Борис');
    original.addExpense({ title: 'Билеты', amountKopecks: 24000, payerId: anna.id, participantIds: [anna.id, boris.id] });

    const restored = Trip.fromSnapshot(original.toSnapshot());
    assert.equal(restored.participantCount, 2);
    assert.equal(restored.expenseCount, 1);
    assert.equal(restored.totalSpentKopecks, 24000);
  });

  it('отклоняет снимок с неизвестным плательщиком', () => {
    const invalidSnapshot = {
      participants: [{ id: 'p-1', name: 'Анна' }],
      expenses: [{ id: 'e-1', title: 'Такси', amountKopecks: 1000, payerId: 'missing', participantIds: ['p-1'], createdAt: new Date().toISOString() }],
    };
    assert.throws(() => Trip.fromSnapshot(invalidSnapshot), /неизвестный плательщик/);
  });

  it('отклоняет снимок с повторяющимися именами участников', () => {
    const invalidSnapshot = { participants: [{ id: 'p-1', name: 'Анна' }, { id: 'p-2', name: 'анна' }], expenses: [] };
    assert.throws(() => Trip.fromSnapshot(invalidSnapshot), /повторяющиеся имена/);
  });

  it('отклоняет снимок с повторяющимися идентификаторами расходов', () => {
    const invalidSnapshot = {
      participants: [{ id: 'p-1', name: 'Анна' }],
      expenses: [
        { id: 'e-1', title: 'Покупка 1', amountKopecks: 1000, payerId: 'p-1', participantIds: ['p-1'], createdAt: new Date().toISOString() },
        { id: 'e-1', title: 'Покупка 2', amountKopecks: 2000, payerId: 'p-1', participantIds: ['p-1'], createdAt: new Date().toISOString() },
      ],
    };
    assert.throws(() => Trip.fromSnapshot(invalidSnapshot), /повторяющиеся идентификаторы/);
  });
});

describe('SettlementCalculator', () => {
  it('предлагает переводы от должников тем, кому должны', () => {
    const trip = new Trip();
    const anna = trip.addParticipant('Анна');
    const boris = trip.addParticipant('Борис');
    const vera = trip.addParticipant('Вера');
    trip.addExpense({ title: 'Ужин', amountKopecks: 30000, payerId: anna.id, participantIds: [anna.id, boris.id, vera.id] });

    assert.deepEqual(SettlementCalculator.calculate(trip.getBalances()), [
      { fromParticipantId: boris.id, toParticipantId: anna.id, amountKopecks: 10000 },
      { fromParticipantId: vera.id, toParticipantId: anna.id, amountKopecks: 10000 },
    ]);
  });

  it('не создаёт переводов, если балансы равны нулю', () => {
    const trip = new Trip();
    const anna = trip.addParticipant('Анна');
    const boris = trip.addParticipant('Борис');
    trip.addExpense({ title: 'Кофе', amountKopecks: 2000, payerId: anna.id, participantIds: [anna.id, boris.id] });
    trip.addExpense({ title: 'Десерт', amountKopecks: 2000, payerId: boris.id, participantIds: [anna.id, boris.id] });

    assert.deepEqual(SettlementCalculator.calculate(trip.getBalances()), []);
  });

  it('отклоняет некорректный набор балансов с ненулевой суммой', () => {
    assert.throws(
      () => SettlementCalculator.calculate([{ participant: new Participant('p-1', 'Анна'), paidKopecks: 100, shareKopecks: 0, balanceKopecks: 100 }]),
      /должна быть равна нулю/,
    );
  });

  it('сохраняет общую сумму долгов в списке переводов', () => {
    const trip = new Trip();
    const anna = trip.addParticipant('Анна');
    const boris = trip.addParticipant('Борис');
    const vera = trip.addParticipant('Вера');
    const gleb = trip.addParticipant('Глеб');
    trip.addExpense({ title: 'Расход А', amountKopecks: 10000, payerId: anna.id, participantIds: [anna.id, boris.id, vera.id, gleb.id] });
    trip.addExpense({ title: 'Расход Б', amountKopecks: 8000, payerId: vera.id, participantIds: [anna.id, boris.id, vera.id, gleb.id] });

    const settlements = SettlementCalculator.calculate(trip.getBalances());
    const totalTransfers = settlements.reduce((sum, item) => sum + item.amountKopecks, 0);
    const totalDebt = trip.getBalances().filter((item) => item.balanceKopecks < 0).reduce((sum, item) => sum - item.balanceKopecks, 0);
    assert.equal(totalTransfers, totalDebt);
  });
});

describe('работа с денежными значениями', () => {
  it('преобразует десятичную сумму в копейки', () => {
    assert.equal(parseMoneyToKopecks('125,50'), 12550);
    assert.equal(parseMoneyToKopecks('19.99'), 1999);
  });

  it('отклоняет некорректную сумму', () => {
    assert.throws(() => parseMoneyToKopecks(''), /Введите сумму/);
    assert.throws(() => parseMoneyToKopecks('0'), /больше нуля/);
    assert.throws(() => parseMoneyToKopecks('abc'), /не более двух знаков/);
  });

  it('не округляет молча сумму с тремя знаками после запятой', () => {
    assert.throws(() => parseMoneyToKopecks('10,999'), /не более двух знаков/);
    assert.throws(() => parseMoneyToKopecks('0.001'), /не более двух знаков/);
  });

  it('не принимает экспоненциальную запись и разделители тысяч', () => {
    assert.throws(() => parseMoneyToKopecks('1e3'), /не более двух знаков/);
    assert.throws(() => parseMoneyToKopecks('1 000'), /не более двух знаков/);
  });

  it('форматирует рубли с копейками', () => {
    assert.match(formatMoney(12550), /125/);
    assert.match(formatMoney(12550), /50/);
  });
});

describe('проверка отказа асинхронного источника', () => {
  it('отклоняет загрузку в демонстрационном режиме', async () => {
    const storage = new FailingTripStorage('load');
    await assert.rejects(storage.load(), /хранилище временно недоступно/);
  });

  it('возвращает пустое состояние, но отклоняет сохранение в режиме save', async () => {
    const storage = new FailingTripStorage('save');
    assert.equal(await storage.load(), null);
    await assert.rejects(storage.save({ participants: [], expenses: [] }), /запись в хранилище отклонена/);
  });
});
