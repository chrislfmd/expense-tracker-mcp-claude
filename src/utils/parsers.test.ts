/**
 * Tests for expense parsing utilities
 */

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { parseExpenseText, parseExpensesText } from './parsers.js';
import type { ExpenseCategory, SettlementType } from '../types.js';

test('parseExpenseText - basic hotel expense', () => {
  const result = parseExpenseText('Hotel March 5 $450 Chris paid split');

  assert.equal(result.success, true);
  assert.ok(result.data);

  if (result.data) {
    assert.equal(result.data.amount, 450);
    assert.equal(result.data.paidBy, 'Chris');
    assert.equal(result.data.category, 'lodging');
    assert.equal(result.data.settlementType, 'split');
    assert.equal(result.data.description.length > 0, true);
  }
});

test('parseExpenseText - with amount format $XX.XX', () => {
  const result = parseExpenseText('Dinner March 8 $42.50 Mike paid split');

  assert.equal(result.success, true);
  assert.ok(result.data);

  if (result.data) {
    assert.equal(result.data.amount, 42.5);
    assert.equal(result.data.paidBy, 'Mike');
    assert.equal(result.data.category, 'meals');
  }
});

test('parseExpenseText - Uber transport', () => {
  const result = parseExpenseText('Uber to airport March 9 $35 Chris paid split');

  assert.equal(result.success, true);
  assert.ok(result.data);

  if (result.data) {
    assert.equal(result.data.amount, 35);
    assert.equal(result.data.category, 'transport');
  }
});

test('parseExpenseText - missing amount', () => {
  const result = parseExpenseText('Chris paid some money for hotel split');

  assert.equal(result.success, false);
  assert.ok(result.errors);
  assert.ok(result.errors.some((e) => e.field === 'amount'));
});

test('parseExpenseText - missing paidBy', () => {
  const result = parseExpenseText('Hotel $450 split');

  assert.equal(result.success, false);
  assert.ok(result.errors);
  assert.ok(result.errors.some((e) => e.field === 'paidBy'));
});

test('parseExpenseText - settlement type owes_full', () => {
  const result = parseExpenseText('Chris paid March 10 $100 for Mike owes full');

  assert.equal(result.success, true);
  assert.ok(result.data);

  if (result.data) {
    assert.equal(result.data.settlementType, 'owes_full');
  }
});

test('parseExpenseText - category defaulting to other', () => {
  const result = parseExpenseText('Random expense March 11 $99 Chris paid split');

  assert.equal(result.success, true);
  assert.ok(result.data);

  if (result.data) {
    assert.equal(result.data.category, 'other');
  }
});

test('parseExpenseText - with known people config', () => {
  const result = parseExpenseText('christopher paid March 12 $50 for lunch split', {
    knownPeople: ['Chris', 'Mike'],
  });

  assert.equal(result.success, true);
  assert.ok(result.data);

  if (result.data) {
    assert.equal(result.data.paidBy, 'Chris');
  }
});

test('parseExpensesText - multiple expenses', () => {
  const texts = [
    'Hotel March 5 $450 Chris paid split',
    'Dinner March 6 $50 Mike paid split',
    'Uber March 7 $30 Chris paid split',
  ];

  const results = parseExpensesText(texts);

  assert.equal(results.length, 3);
  assert.equal(results[0].success, true);
  assert.equal(results[1].success, true);
  assert.equal(results[2].success, true);
});

test('parseExpenseText - date parsing March 5', () => {
  const result = parseExpenseText('Hotel March 5 $450 Chris paid split');

  assert.equal(result.success, true);
  assert.ok(result.data);

  if (result.data) {
    assert.ok(result.data.date instanceof Date);
    assert.equal(result.data.date.getMonth(), 2); // March is month 2 (0-indexed)
    assert.equal(result.data.date.getDate(), 5);
  }
});

test('parseExpenseText - complex scenario from spec', () => {
  const result = parseExpenseText(
    'Hotel March 5-7 $450, Chris paid, split'
  );

  assert.equal(result.success, true);
  assert.ok(result.data);

  if (result.data) {
    assert.equal(result.data.amount, 450);
    assert.equal(result.data.paidBy, 'Chris');
    assert.equal(result.data.category, 'lodging');
    assert.equal(result.data.settlementType, 'split');
  }
});
