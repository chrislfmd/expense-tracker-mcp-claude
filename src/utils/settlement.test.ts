import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { calculateSettlement, formatSettlementSummary } from './settlement.js';
import type { Expense } from '../types.js';

test('simple two-person split', () => {
  const expenses: Expense[] = [{
    amount: 100, date: new Date(), paidBy: 'Chris', description: 'Hotel',
    category: 'lodging', settlementType: 'split', owesFrom: { Mike: 50 }
  }];
  const result = calculateSettlement(expenses);
  assert.equal(result.individuals.Chris.paid, 100);
  assert.equal(result.individuals.Chris.owes, 0);
  assert.equal(result.individuals.Chris.net, 100);
  assert.equal(result.individuals.Mike.paid, 0);
  assert.equal(result.individuals.Mike.owes, 50);
  assert.equal(result.individuals.Mike.net, -50);
  assert.equal(result.settlements.length, 1);
  assert.equal(result.settlements[0].from, 'Mike');
  assert.equal(result.settlements[0].to, 'Chris');
  assert.equal(result.settlements[0].amount, 50);
});

test('multiple expenses with back and forth payments', () => {
  const expenses: Expense[] = [
    {
      amount: 100, date: new Date(), paidBy: 'Chris', description: 'Hotel',
      category: 'lodging', settlementType: 'split', owesFrom: { Mike: 50 }
    },
    {
      amount: 80, date: new Date(), paidBy: 'Mike', description: 'Dinner',
      category: 'meals', settlementType: 'split', owesFrom: { Chris: 40 }
    }
  ];
  const result = calculateSettlement(expenses);
  assert.equal(result.individuals.Chris.paid, 100);
  assert.equal(result.individuals.Chris.owes, 40);
  assert.equal(result.individuals.Chris.net, 60);
  assert.equal(result.individuals.Mike.paid, 80);
  assert.equal(result.individuals.Mike.owes, 50);
  assert.equal(result.individuals.Mike.net, 30);
  // Both are creditors (positive net), so no settlements needed
  assert.equal(result.settlements.length, 0);
});

test('everyone settled up - zero net', () => {
  const expenses: Expense[] = [
    {
      amount: 150, date: new Date(), paidBy: 'Chris', description: 'Hotel',
      category: 'lodging', settlementType: 'split',
      owesFrom: { Mike: 75, Sarah: 75 }
    },
    {
      amount: 150, date: new Date(), paidBy: 'Mike', description: 'Dinner',
      category: 'meals', settlementType: 'split',
      owesFrom: { Chris: 75, Sarah: 75 }
    },
    {
      amount: 150, date: new Date(), paidBy: 'Sarah', description: 'Activities',
      category: 'activities', settlementType: 'split',
      owesFrom: { Chris: 75, Mike: 75 }
    }
  ];
  const result = calculateSettlement(expenses);
  assert.equal(result.individuals.Chris.net, 0);
  assert.equal(result.individuals.Mike.net, 0);
  assert.equal(result.individuals.Sarah.net, 0);
  assert.equal(result.settlements.length, 0);
});

test('three-person complex settlement', () => {
  const expenses: Expense[] = [
    {
      amount: 300, date: new Date(), paidBy: 'Chris', description: 'Hotel',
      category: 'lodging', settlementType: 'split',
      owesFrom: { Mike: 100, Sarah: 100 }
    },
    {
      amount: 120, date: new Date(), paidBy: 'Mike', description: 'Rental car',
      category: 'transport', settlementType: 'split',
      owesFrom: { Chris: 60, Sarah: 60 }
    },
    {
      amount: 90, date: new Date(), paidBy: 'Sarah', description: 'Meals',
      category: 'meals', settlementType: 'split',
      owesFrom: { Chris: 45, Mike: 45 }
    }
  ];
  const result = calculateSettlement(expenses);
  assert.equal(result.individuals.Chris.paid, 300);
  assert.equal(result.individuals.Chris.owes, 105);
  assert.equal(result.individuals.Chris.net, 195);
  assert.equal(result.individuals.Mike.paid, 120);
  assert.equal(result.individuals.Mike.owes, 145);
  assert.equal(result.individuals.Mike.net, -25);
  assert.equal(result.individuals.Sarah.paid, 90);
  assert.equal(result.individuals.Sarah.owes, 160);
  assert.equal(result.individuals.Sarah.net, -70);
  assert.equal(result.settlements.length, 2);
});

test('total expenses sum correct', () => {
  const expenses: Expense[] = [
    {
      amount: 100, date: new Date(), paidBy: 'Chris', description: 'Expense 1',
      category: 'other', settlementType: 'split', owesFrom: { Mike: 50 }
    },
    {
      amount: 80, date: new Date(), paidBy: 'Mike', description: 'Expense 2',
      category: 'other', settlementType: 'split', owesFrom: { Chris: 40 }
    }
  ];
  const result = calculateSettlement(expenses);
  assert.equal(result.summary.totalExpenses, 180);
  assert.equal(result.summary.peopleInvolved.length, 2);
  assert.ok(result.summary.peopleInvolved.includes('Chris'));
  assert.ok(result.summary.peopleInvolved.includes('Mike'));
});

test('format settlement summary produces readable output', () => {
  const expenses: Expense[] = [{
    amount: 100, date: new Date(), paidBy: 'Chris', description: 'Hotel',
    category: 'lodging', settlementType: 'split', owesFrom: { Mike: 50 }
  }];
  const result = calculateSettlement(expenses);
  const summary = formatSettlementSummary(result);
  assert.ok(summary.includes('Settlement Summary'));
  assert.ok(summary.includes('Chris'));
  assert.ok(summary.includes('Mike'));
  assert.ok(summary.includes('100.00'));
  assert.ok(summary.includes('pays'));
});

test('handles floating point precision correctly', () => {
  const expenses: Expense[] = [{
    amount: 33.33, date: new Date(), paidBy: 'Chris', description: 'Split',
    category: 'meals', settlementType: 'split',
    owesFrom: { Mike: 11.11, Sarah: 11.11 }
  }];
  const result = calculateSettlement(expenses);
  assert.equal(result.individuals.Chris.paid, 33.33);
  assert.equal(result.individuals.Mike.owes, 11.11);
  assert.equal(result.individuals.Sarah.owes, 11.11);
  for (const settlement of result.settlements) {
    const str = settlement.amount.toFixed(2);
    assert.ok(str.match(/^\d+\.\d{2}$/));
  }
});
