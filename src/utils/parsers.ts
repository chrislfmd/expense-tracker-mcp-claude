/**
 * Expense text parsing utilities
 * Parses natural language expense descriptions into structured Expense objects
 */

import { parse } from 'chrono-node';
import type { ParsedExpense, ParserResult, ParserConfig, ExpenseCategory, SettlementType } from '../types.js';

/**
 * Category mapping from keywords to category types
 */
const CATEGORY_KEYWORDS: Record<string, ExpenseCategory> = {
  hotel: 'lodging',
  lodging: 'lodging',
  stay: 'lodging',
  airbnb: 'lodging',
  motel: 'lodging',
  hostel: 'lodging',

  uber: 'transport',
  taxi: 'transport',
  lyft: 'transport',
  transport: 'transport',
  flight: 'transport',
  car: 'transport',
  train: 'transport',
  bus: 'transport',
  subway: 'transport',
  metro: 'transport',

  lunch: 'meals',
  dinner: 'meals',
  breakfast: 'meals',
  meal: 'meals',
  food: 'meals',
  restaurant: 'meals',
  cafe: 'meals',
  coffee: 'meals',
  drinks: 'meals',

  activity: 'activities',
  activities: 'activities',
  tour: 'activities',
  museum: 'activities',
  ticket: 'activities',
  entry: 'activities',

  shopping: 'shopping',
  shop: 'shopping',
  store: 'shopping',
  gift: 'shopping',
  souvenir: 'shopping',
};

/**
 * Settlement type keywords mapping
 */
const SETTLEMENT_KEYWORDS: Record<string, SettlementType> = {
  split: 'split',
  equal: 'split',
  shared: 'split',
  owes: 'owes_full',
  'owes full': 'owes_full',
  owes_full: 'owes_full',
  registry: 'registry',
};

/**
 * Common name variations mapping
 */
const NAME_VARIATIONS: Record<string, string> = {
  chris: 'Chris',
  christopher: 'Chris',
  mike: 'Mike',
  michael: 'Mike',
};

/**
 * Extract amount from text using regex
 * Matches patterns like: $450, $450.99, 450, 450.99
 * Prioritizes $ prefix and larger numbers to avoid matching dates
 */
function extractAmount(text: string): number | null {
  // First try to match with $ prefix (highest priority)
  let match = text.match(/\$(\d+(?:\.\d{2})?)/);
  if (match && match[1]) {
    return parseFloat(match[1]);
  }

  // Then try to match numbers 100+ (to avoid matching dates like 3-7)
  match = text.match(/\b(\d{3,}(?:\.\d{2})?)\b/);
  if (match && match[1]) {
    return parseFloat(match[1]);
  }

  return null;
}

/**
 * Extract date from text using chrono-node
 * Handles natural language dates like "yesterday", "March 5", "3/15", etc.
 */
function extractDate(text: string): Date | null {
  try {
    const results = parse(text);
    if (results && results.length > 0) {
      const firstResult = results[0];
      if (firstResult.start) {
        return firstResult.start.date();
      }
    }
  } catch (error) {
    // If parsing fails, return null
  }
  return null;
}

/**
 * Extract who paid from text
 * Looks for name patterns like "Chris paid" or "Mike paid"
 */
function extractPaidBy(text: string, knownPeople?: string[]): string | null {
  const paidByRegex = /(\w+)\s+paid/i;
  const match = text.match(paidByRegex);

  if (match && match[1]) {
    let name = match[1].toLowerCase();
    // Normalize common name variations
    if (NAME_VARIATIONS[name]) {
      return NAME_VARIATIONS[name];
    }
    // If known people provided, try to match
    if (knownPeople && knownPeople.length > 0) {
      const normalized = knownPeople.find(
        (p) => p.toLowerCase() === name
      );
      if (normalized) {
        return normalized;
      }
    }
    // Return capitalized version
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  return null;
}

/**
 * Extract settlement type from text
 * Looks for keywords like "split", "owes full", "registry"
 */
function extractSettlementType(text: string): SettlementType {
  const lowerText = text.toLowerCase();

  for (const [keyword, type] of Object.entries(SETTLEMENT_KEYWORDS)) {
    if (lowerText.includes(keyword)) {
      return type;
    }
  }

  // Default to split if not specified
  return 'split';
}

/**
 * Extract category from text by matching keywords
 */
function extractCategory(text: string): ExpenseCategory {
  const lowerText = text.toLowerCase();

  for (const [keyword, category] of Object.entries(CATEGORY_KEYWORDS)) {
    if (lowerText.includes(keyword)) {
      return category;
    }
  }

  // Default to 'other'
  return 'other';
}

/**
 * Clean text by removing extracted values to get description
 */
function extractDescription(
  rawText: string,
  amount: number | null,
  paidBy: string | null,
  settlementType: SettlementType
): string {
  let cleaned = rawText;

  // Remove amount patterns
  cleaned = cleaned.replace(/\$?\d+(?:\.\d{2})?/g, '').trim();

  // Remove paidBy pattern
  if (paidBy) {
    cleaned = cleaned.replace(new RegExp(`\b${paidBy}\s+paid\b`, 'i'), '').trim();
  }

  // Remove settlement type keywords
  for (const keyword of Object.keys(SETTLEMENT_KEYWORDS)) {
    cleaned = cleaned.replace(new RegExp(`\b${keyword}\b`, 'i'), '').trim();
  }

  // Remove category keywords
  for (const keyword of Object.keys(CATEGORY_KEYWORDS)) {
    cleaned = cleaned.replace(new RegExp(`\b${keyword}\b`, 'i'), '').trim();
  }

  // Clean up multiple spaces
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  return cleaned || 'Expense';
}

/**
 * Parse natural language expense text into a ParsedExpense object
 *
 * Example input: "Hotel March 5-7 $450, Chris paid, split"
 * Returns: Parsed expense with amount, date, paidBy, settlementType, category
 *
 * @param text - Natural language expense description
 * @param config - Optional parser configuration
 * @returns ParserResult with parsed expense or errors
 */
export function parseExpenseText(
  text: string,
  config?: ParserConfig
): ParserResult {
  const errors: Array<{ field: keyof ParsedExpense; reason: string }> = [];

  // Extract fields
  const amount = extractAmount(text);
  const date = extractDate(text);
  const paidBy = extractPaidBy(text, config?.knownPeople);
  const settlementType = extractSettlementType(text);
  const category = extractCategory(text);
  const description = extractDescription(text, amount, paidBy, settlementType);

  // Validate required fields
  if (amount === null) {
    errors.push({
      field: 'amount',
      reason: 'Could not extract amount. Provide amount as $XX.XX or XX.XX',
    });
  }

  if (!date) {
    errors.push({
      field: 'date',
      reason: 'Could not parse date. Use natural language like "March 5", "yesterday", or "3/15"',
    });
  }

  if (!paidBy) {
    errors.push({
      field: 'paidBy',
      reason: 'Could not identify who paid. Use format "Person paid" (e.g., "Chris paid")',
    });
  }

  if (errors.length > 0) {
    return {
      success: false,
      errors,
    };
  }

  // All required fields are present
  const parsedExpense: ParsedExpense = {
    amount: amount!,
    date: date!,
    paidBy: paidBy!,
    description,
    category,
    settlementType,
    rawInput: text,
    confidence: 1.0, // Full confidence when all fields extracted
  };

  return {
    success: true,
    data: parsedExpense,
  };
}

/**
 * Parse multiple expense texts at once
 * Returns successful parses and collects errors
 *
 * @param texts - Array of natural language expense descriptions
 * @param config - Optional parser configuration
 * @returns Array of ParserResults
 */
export function parseExpensesText(
  texts: string[],
  config?: ParserConfig
): ParserResult[] {
  return texts.map((text) => parseExpenseText(text, config));
}
