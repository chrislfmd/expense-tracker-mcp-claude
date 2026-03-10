/**
 * Settlement calculation utilities
 * Calculates who owes whom and how much based on expenses
 */

import type { Expense, SettlementResult, IndividualSettlement } from '../types.js';

/**
 * Calculate settlement amounts from an array of expenses
 *
 * Logic:
 * - For each person: calculate total paid and total owed
 * - Calculate net: paid - owed (positive means they should receive)
 * - Generate settlement transactions from creditors to debtors
 *
 * @param expenses - Array of expenses with paidBy and owesFrom amounts
 * @returns SettlementResult with individual breakdowns and settlement transactions
 */
export function calculateSettlement(expenses: Expense[]): SettlementResult {
  // Track who paid what and who owes what
  const accounts: Record<
    string,
    {
      paid: number;
      owes: number;
    }
  > = {};

  // Initialize accounts from expenses
  for (const expense of expenses) {
    // Initialize if not present
    if (!accounts[expense.paidBy]) {
      accounts[expense.paidBy] = { paid: 0, owes: 0 };
    }

    // Add to paid amount
    accounts[expense.paidBy].paid += expense.amount;

    // Handle owesFrom amounts
    if (expense.owesFrom) {
      for (const [person, amount] of Object.entries(expense.owesFrom)) {
        if (!accounts[person]) {
          accounts[person] = { paid: 0, owes: 0 };
        }
        accounts[person].owes += amount;
      }
    } else if (expense.settlementType === 'split' && expenses.length > 1) {
      // If split but no owesFrom specified, estimate split
      const peopleInvolved = new Set<string>();
      peopleInvolved.add(expense.paidBy);

      // Get all unique people from other expenses to estimate split
      for (const otherExpense of expenses) {
        if (otherExpense.owesFrom) {
          for (const person of Object.keys(otherExpense.owesFrom)) {
            peopleInvolved.add(person);
          }
        }
        peopleInvolved.add(otherExpense.paidBy);
      }

      // Split evenly among people involved
      const splitAmount = expense.amount / peopleInvolved.size;
      for (const person of peopleInvolved) {
        if (person !== expense.paidBy) {
          if (!accounts[person]) {
            accounts[person] = { paid: 0, owes: 0 };
          }
          accounts[person].owes += splitAmount;
        }
      }
    }
  }

  // Calculate net for each person
  const individuals: SettlementResult['individuals'] = {};
  for (const [person, account] of Object.entries(accounts)) {
    individuals[person] = {
      paid: parseFloat(account.paid.toFixed(2)),
      owes: parseFloat(account.owes.toFixed(2)),
      net: parseFloat((account.paid - account.owes).toFixed(2)),
    };
  }

  // Generate settlement transactions
  const settlements = generateSettlements(individuals);

  // Collect all people involved
  const peopleInvolved = Object.keys(individuals).sort();

  // Calculate total expenses
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  return {
    individuals,
    settlements,
    summary: {
      totalExpenses: parseFloat(totalExpenses.toFixed(2)),
      peopleInvolved,
    },
  };
}

/**
 * Generate settlement transactions from individual net amounts
 * Uses a simple algorithm: creditors (positive net) pay debtors (negative net)
 *
 * @param individuals - Map of person to their paid/owes/net amounts
 * @returns Array of settlement transactions
 */
function generateSettlements(
  individuals: SettlementResult['individuals']
): IndividualSettlement[] {
  const settlements: IndividualSettlement[] = [];

  // Separate creditors (positive net) and debtors (negative net)
  const creditors = Object.entries(individuals)
    .filter(([_, account]) => account.net > 0.01) // Account for floating point errors
    .map(([name, account]) => ({
      name,
      amount: account.net,
    }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = Object.entries(individuals)
    .filter(([_, account]) => account.net < -0.01) // Account for floating point errors
    .map(([name, account]) => ({
      name,
      amount: -account.net, // Convert to positive for easier calculation
    }))
    .sort((a, b) => b.amount - a.amount);

  // Match creditors with debtors
  let creditorIdx = 0;
  let debtorIdx = 0;

  while (creditorIdx < creditors.length && debtorIdx < debtors.length) {
    const creditor = creditors[creditorIdx];
    const debtor = debtors[debtorIdx];

    const settleAmount = Math.min(creditor.amount, debtor.amount);

    settlements.push({
      from: debtor.name,
      to: creditor.name,
      amount: parseFloat(settleAmount.toFixed(2)),
    });

    creditor.amount -= settleAmount;
    debtor.amount -= settleAmount;

    if (creditor.amount < 0.01) {
      creditorIdx++;
    }
    if (debtor.amount < 0.01) {
      debtorIdx++;
    }
  }

  return settlements;
}

/**
 * Get settlement summary as human-readable string
 * Useful for reporting and verification
 *
 * @param result - SettlementResult from calculateSettlement
 * @returns Formatted string summary
 */
export function formatSettlementSummary(result: SettlementResult): string {
  const lines: string[] = [];

  lines.push(`Settlement Summary`);
  lines.push(`==================`);
  lines.push(`Total Expenses: $${result.summary.totalExpenses.toFixed(2)}`);
  lines.push('');

  lines.push('Individual Breakdown:');
  for (const person of result.summary.peopleInvolved) {
    const account = result.individuals[person];
    lines.push(
      `  ${person}: Paid $${account.paid.toFixed(2)}, Owes $${account.owes.toFixed(2)}, Net: $${account.net > 0 ? '+' : ''}${account.net.toFixed(2)}`
    );
  }

  lines.push('');
  lines.push('Settlements:');
  if (result.settlements.length === 0) {
    lines.push('  No settlements needed (everyone is settled up)');
  } else {
    for (const settlement of result.settlements) {
      lines.push(
        `  ${settlement.from} pays ${settlement.to} $${settlement.amount.toFixed(2)}`
      );
    }
  }

  return lines.join('\n');
}
