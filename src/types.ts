/**
 * Core type definitions for the expense tracker
 */

/**
 * Supported settlement types
 */
export type SettlementType = 'split' | 'owes_full' | 'registry';

/**
 * Supported expense categories
 */
export type ExpenseCategory =
  | 'lodging'
  | 'transport'
  | 'meals'
  | 'activities'
  | 'shopping'
  | 'other';

/**
 * Represents a single expense entry
 */
export interface Expense {
  amount: number;
  date: Date;
  paidBy: string;
  description: string;
  category: ExpenseCategory;
  settlementType: SettlementType;
  owesFrom?: {
    [person: string]: number; // person -> amount they owe
  };
}

/**
 * Result of parsing natural language text into an expense
 */
export interface ParsedExpense extends Expense {
  rawInput: string;
  confidence: number; // 0-1 indicating parsing confidence
}

/**
 * Individual settlement between two people
 */
export interface IndividualSettlement {
  from: string;
  to: string;
  amount: number;
}

/**
 * Complete settlement calculation result
 */
export interface SettlementResult {
  individuals: {
    [person: string]: {
      paid: number;
      owes: number;
      net: number; // paid - owes, positive means they should receive
    };
  };
  settlements: IndividualSettlement[];
  summary: {
    totalExpenses: number;
    peopleInvolved: string[];
  };
}

/**
 * Parser input and output types
 */
export interface ParserConfig {
  knownPeople?: string[];
  fallbackCurrency?: string;
}

/**
 * Parser error type
 */
export interface ParserError {
  field: keyof ParsedExpense;
  reason: string;
}

export interface ParserResult {
  success: boolean;
  data?: ParsedExpense;
  errors?: ParserError[];
}
