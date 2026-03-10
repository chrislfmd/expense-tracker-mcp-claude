/**
 * Output formatting utilities for expense tracker
 * Formats data structures into readable, user-friendly strings
 */

import type {
  Expense,
  SettlementResult,
  IndividualSettlement,
} from '../types.js';

/**
 * Format amount as USD currency
 * @param amount Amount in dollars (e.g., 450.5 = $450.50)
 * @returns Formatted currency string (e.g., "$1,234.56")
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format date in a human-friendly way
 * @param dateString ISO date string or Date object
 * @returns Formatted date string (e.g., "Mar 5, 2024" or "Today")
 */
export function formatDate(dateString?: string | Date): string {
  if (!dateString) {
    return 'Unknown';
  }

  let date: Date;
  if (dateString instanceof Date) {
    date = dateString;
  } else {
    date = new Date(dateString);
  }

  if (isNaN(date.getTime())) {
    return 'Invalid date';
  }

  // Check if it's today
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);

  if (checkDate.getTime() === today.getTime()) {
    return 'Today';
  }

  // Check if it's yesterday
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (checkDate.getTime() === yesterday.getTime()) {
    return 'Yesterday';
  }

  // Check if it's tomorrow
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (checkDate.getTime() === tomorrow.getTime()) {
    return 'Tomorrow';
  }

  // Format as "Mar 5, 2024"
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/**
 * Format a complete settlement result into readable summary
 * @param settlement Settlement calculation result
 * @returns Formatted settlement summary string
 */
export function formatSettlementSummary(settlement: SettlementResult): string {
  const lines: string[] = [];

  lines.push('SETTLEMENT SUMMARY');
  lines.push('─'.repeat(45));

  // Calculate and display paid amounts by person
  const paidEntries = Object.entries(settlement.individuals);
  let totalPaid = 0;

  for (const [person, data] of paidEntries) {
    const paidStr = person.padEnd(12) + ' ' + formatCurrency(data.paid).padStart(10);
    lines.push(`${paidStr}`);
    totalPaid += data.paid;
  }

  lines.push('─'.repeat(45));
  lines.push(`${'Total paid'.padEnd(12)} ${formatCurrency(totalPaid).padStart(10)}`);
  lines.push('');

  // Display breakdown of who owes what
  lines.push('Settlement breakdown:');
  for (const [person, data] of paidEntries) {
    if (data.owes > 0) {
      lines.push(`  ${person} owes: ${formatCurrency(data.owes)}`);
    }
  }

  lines.push('');

  // Display final settlement between parties
  if (settlement.settlements.length > 0) {
    lines.push('FINAL SETTLEMENT:');
    for (const settlement_item of settlement.settlements) {
      lines.push(
        `  ${settlement_item.from} owes ${settlement_item.to} ${formatCurrency(
          settlement_item.amount
        )}`
      );
    }
  } else {
    lines.push('FINAL SETTLEMENT: All settled!');
  }

  return lines.join('\n');
}

/**
 * Format an array of expenses as a readable table
 * @param expenses Array of expense objects
 * @returns Formatted expense table string
 */
export function formatExpenseList(expenses: Expense[]): string {
  if (expenses.length === 0) {
    return 'No expenses to display.';
  }

  const lines: string[] = [];

  // Header
  const headers = ['DATE', 'DESCRIPTION', 'AMOUNT', 'PAID BY', 'TYPE'];
  const columnWidths = [12, 20, 12, 12, 15];

  const headerRow = headers
    .map((h, i) => h.padEnd(columnWidths[i]))
    .join('');
  lines.push(headerRow);
  lines.push('─'.repeat(columnWidths.reduce((a, b) => a + b, 0)));

  // Data rows
  let totalAmount = 0;

  for (const expense of expenses) {
    const date = formatDate(expense.date).substring(0, columnWidths[0] - 1);
    const desc = expense.description.substring(0, columnWidths[1] - 1);
    const amount = formatCurrency(expense.amount);
    const paidBy = expense.paidBy.substring(0, columnWidths[3] - 1);
    const type = expense.settlementType.substring(0, columnWidths[4] - 1);

    const row =
      date.padEnd(columnWidths[0]) +
      desc.padEnd(columnWidths[1]) +
      amount.padStart(columnWidths[2]) +
      ' ' +
      paidBy.padEnd(columnWidths[3]) +
      type.padEnd(columnWidths[4]);

    lines.push(row);
    totalAmount += expense.amount;
  }

  // Footer with total
  lines.push('─'.repeat(columnWidths.reduce((a, b) => a + b, 0)));
  const totalRow =
    'TOTAL'.padEnd(columnWidths[0] + columnWidths[1]) +
    formatCurrency(totalAmount).padStart(columnWidths[2]);
  lines.push(totalRow);

  return lines.join('\n');
}

/**
 * Format Google Sheets API response into readable output
 * Handles extracting values from Google Sheets grid format
 * @param sheetData Google Sheets API response with values
 * @returns Formatted table string
 */
export function formatExpenseSheet(sheetData: {
  values?: (string | number)[][];
}): string {
  if (!sheetData.values || sheetData.values.length === 0) {
    return 'No data in spreadsheet.';
  }

  const lines: string[] = [];

  // Process header row (first row)
  const headerRow = sheetData.values[0];
  const columnWidths = headerRow.map((h) => Math.max(String(h).length, 12));

  // Format header
  const formattedHeader = headerRow
    .map((h, i) => String(h).padEnd(columnWidths[i]))
    .join('  ');
  lines.push(formattedHeader);
  lines.push(
    '─'.repeat(columnWidths.reduce((a, b) => a + b + 2, 0) - 2)
  );

  // Format data rows
  for (let i = 1; i < sheetData.values.length; i++) {
    const row = sheetData.values[i];
    const formattedRow = row
      .map((cell, i) => {
        const cellStr = String(cell ?? '');
        // Right-align numbers, left-align strings
        const isNumber = !isNaN(Number(cellStr)) && cellStr !== '';
        return isNumber
          ? cellStr.padStart(columnWidths[i])
          : cellStr.padEnd(columnWidths[i]);
      })
      .join('  ');
    lines.push(formattedRow);
  }

  return lines.join('\n');
}

/**
 * Format error for user display
 * Provides helpful context and actionable guidance
 * @param error Error object or error message string
 * @returns Formatted error message
 */
export function formatError(error: Error | string): string {
  const isError = error instanceof Error;
  const message = isError ? error.message : String(error);
  const stack = isError && error.stack ? error.stack : '';

  let output = 'ERROR: ' + message;

  // Add helpful guidance for common errors
  if (message.includes('No refresh token')) {
    output += '\n\nTo fix this:\n';
    output += '1. Call generateAuthUrl() to get an authorization URL\n';
    output += '2. Visit the URL and grant permissions\n';
    output += '3. Use the authorization code with exchangeCodeForToken()\n';
    output += '4. Save the refresh_token to your .env file';
  } else if (message.includes('Failed to refresh access token')) {
    output += '\n\nYour refresh token may be invalid. Try re-authorizing through OAuth.';
  } else if (message.includes('spreadsheet')) {
    output += '\n\nMake sure your Google Spreadsheet ID is set in the .env file.';
  } else if (message.includes('network') || message.includes('ENOTFOUND')) {
    output += '\n\nNetwork error: Check your internet connection and try again.';
  }

  // Include stack trace in development if available
  if (process.env.NODE_ENV === 'development' && stack && stack.length > message.length) {
    output += '\n\nStack trace:\n' + stack;
  }

  return output;
}

/**
 * Format a list of settlements for display
 * @param settlements Array of individual settlements
 * @returns Formatted settlements string
 */
export function formatSettlements(settlements: IndividualSettlement[]): string {
  if (settlements.length === 0) {
    return 'All expenses settled! No payments required.';
  }

  const lines: string[] = [];
  lines.push('PAYMENT INSTRUCTIONS:');
  lines.push('─'.repeat(40));

  for (const settlement of settlements) {
    lines.push(
      `${settlement.from} → ${settlement.to}: ${formatCurrency(settlement.amount)}`
    );
  }

  return lines.join('\n');
}

/**
 * Format a simple status message with formatting
 * @param status Status message
 * @param success Whether the operation was successful
 * @returns Formatted status string
 */
export function formatStatus(status: string, success = true): string {
  const icon = success ? '✓' : '✗';
  return `${icon} ${status}`;
}
