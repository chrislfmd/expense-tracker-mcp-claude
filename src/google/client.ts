/**
 * Google Sheets API client for expense tracking
 */

import { sheets_v4 } from "googleapis";
import { Expense, SettlementResult } from "../types.js";

export interface ExpenseData {
  date: string;
  description: string;
  amount: number;
  paidBy: string;
  settlementType: string;
  category?: string;
  notes?: string;
}

export interface GetExpensesFilter {
  startDate?: string;
  endDate?: string;
  paidBy?: string;
  category?: string;
}

export interface ExpenseEntry {
  id: string;
  rowNumber: number;
  date: string;
  description: string;
  amount: number;
  paidBy: string;
  settlementType: string;
  category?: string;
  notes?: string;
}

/**
 * Google Sheets API client wrapper
 * Handles sheet operations with response transformation to flat structures
 */
export class GoogleSheetsClient {
  constructor(
    private sheetsApi: sheets_v4.Sheets,
    private spreadsheetId: string
  ) {}

  /**
   * Create a new expense tracking sheet
   * @param name Sheet name
   * @param participants List of participant names
   * @returns Sheet ID
   */
  async createExpenseSheet(name: string, participants: string[]): Promise<string> {
    try {
      // First, create the spreadsheet
      const spreadsheet = await this.sheetsApi.spreadsheets.create({
        requestBody: {
          properties: {
            title: name,
          },
          sheets: [
            {
              properties: {
                sheetId: 0,
                title: "Expenses",
                gridProperties: {
                  rowCount: 1000,
                  columnCount: 10,
                },
              },
            },
          ],
        },
      });

      if (!spreadsheet.data.spreadsheetId) {
        throw new Error("Failed to create spreadsheet");
      }

      const sheetId = spreadsheet.data.spreadsheetId;

      // Apply the sheet template (headers, formatting, validation)
      const requests = this.buildExpenseSheetRequests(0, participants);
      await this.sheetsApi.spreadsheets.batchUpdate({
        spreadsheetId: sheetId,
        requestBody: {
          requests,
        },
      });

      return sheetId;
    } catch (error) {
      throw new Error(
        `Failed to create expense sheet: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Build batch update requests for sheet setup
   * @param sheetId Sheet ID (0 for first sheet)
   * @param participants List of participant names
   * @returns Array of update requests
   */
  buildExpenseSheetRequests(
    sheetId: number,
    participants: string[]
  ): Array<Record<string, unknown>> {
    const requests: Array<Record<string, unknown>> = [];

    // Add headers
    requests.push({
      updateCells: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: 10,
        },
        rows: [
          {
            values: [
              { userEnteredValue: { stringValue: "Row" } },
              { userEnteredValue: { stringValue: "Date" } },
              { userEnteredValue: { stringValue: "Description" } },
              { userEnteredValue: { stringValue: "Amount ($)" } },
              { userEnteredValue: { stringValue: "Paid By" } },
              { userEnteredValue: { stringValue: "Settlement Type" } },
              { userEnteredValue: { stringValue: "Category" } },
              { userEnteredValue: { stringValue: "Mike Owes" } },
              { userEnteredValue: { stringValue: "Chris Owes" } },
              { userEnteredValue: { stringValue: "Notes" } },
            ],
          },
        ],
        fields: "userEnteredValue",
      },
    });

    // Format headers (bold, background color)
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: 1,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: {
              red: 0.2,
              green: 0.2,
              blue: 0.2,
            },
            textFormat: {
              bold: true,
              foregroundColor: {
                red: 1,
                green: 1,
                blue: 1,
              },
            },
            horizontalAlignment: "CENTER",
          },
        },
        fields: "userEnteredFormat",
      },
    });

    // Set column widths
    requests.push({
      updateSheetProperties: {
        fields: "gridProperties.columnMetadata",
        properties: {
          sheetId,
          gridProperties: {
            columnMetadata: [
              { index: 0, pixelSize: 50 }, // Row
              { index: 1, pixelSize: 100 }, // Date
              { index: 2, pixelSize: 200 }, // Description
              { index: 3, pixelSize: 100 }, // Amount
              { index: 4, pixelSize: 120 }, // Paid By
              { index: 5, pixelSize: 150 }, // Settlement Type
              { index: 6, pixelSize: 120 }, // Category
              { index: 7, pixelSize: 100 }, // Mike Owes
              { index: 8, pixelSize: 100 }, // Chris Owes
              { index: 9, pixelSize: 200 }, // Notes
            ],
          },
        },
      },
    });

    // Add data validation for Paid By dropdown (participants)
    requests.push({
      setDataValidation: {
        range: {
          sheetId,
          startRowIndex: 1,
          endRowIndex: 1000,
          startColumnIndex: 4,
          endColumnIndex: 5,
        },
        rule: {
          type: "LIST",
          listRule: {
            allowInvalid: false,
            suggestion: participants,
          },
        },
      },
    });

    // Add data validation for Settlement Type dropdown
    const settlementTypes = ["split", "owes_full", "registry"];
    requests.push({
      setDataValidation: {
        range: {
          sheetId,
          startRowIndex: 1,
          endRowIndex: 1000,
          startColumnIndex: 5,
          endColumnIndex: 6,
        },
        rule: {
          type: "LIST",
          listRule: {
            allowInvalid: false,
            suggestion: settlementTypes,
          },
        },
      },
    });

    // Add currency formatting for Amount column (D)
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 1,
          endRowIndex: 1000,
          startColumnIndex: 3,
          endColumnIndex: 4,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: {
              type: "CURRENCY",
              pattern: "$#,##0.00",
            },
          },
        },
        fields: "userEnteredFormat.numberFormat",
      },
    });

    // Add currency formatting for Mike Owes column (H)
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 1,
          endRowIndex: 1000,
          startColumnIndex: 7,
          endColumnIndex: 8,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: {
              type: "CURRENCY",
              pattern: "$#,##0.00",
            },
          },
        },
        fields: "userEnteredFormat.numberFormat",
      },
    });

    // Add currency formatting for Chris Owes column (I)
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 1,
          endRowIndex: 1000,
          startColumnIndex: 8,
          endColumnIndex: 9,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: {
              type: "CURRENCY",
              pattern: "$#,##0.00",
            },
          },
        },
        fields: "userEnteredFormat.numberFormat",
      },
    });

    return requests;
  }

  /**
   * Add an expense to the sheet
   * @param expenseData Expense data to add
   */
  async addExpense(expenseData: ExpenseData): Promise<void> {
    try {
      const values = [
        [
          `=ROW()-1`, // Row formula
          expenseData.date,
          expenseData.description,
          expenseData.amount / 100, // Convert cents to dollars
          expenseData.paidBy,
          expenseData.settlementType,
          expenseData.category || "",
          this.getMikeOwesFormula(),
          this.getChrisOwesFormula(),
          expenseData.notes || "",
        ],
      ];

      await this.sheetsApi.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: "Expenses!A:J",
        valueInputOption: "USER_ENTERED",
        requestBody: {
          values,
        },
      });
    } catch (error) {
      throw new Error(
        `Failed to add expense: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get expenses from the sheet
   * @param filters Optional filter criteria
   * @param limit Maximum number of results
   * @returns Array of expense entries
   */
  async getExpenses(
    filters?: GetExpensesFilter,
    limit: number = 100
  ): Promise<ExpenseEntry[]> {
    try {
      const result = await this.sheetsApi.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: "Expenses!A:J",
      });

      const rows = result.data.values || [];
      if (rows.length === 0) {
        return [];
      }

      // Skip header row
      const entries: ExpenseEntry[] = rows.slice(1).map((row, index) => ({
        id: `row_${index + 2}`,
        rowNumber: index + 2,
        date: String(row[1] || ""),
        description: String(row[2] || ""),
        amount: parseFloat(String(row[3] || "0")) * 100, // Convert to cents
        paidBy: String(row[4] || ""),
        settlementType: String(row[5] || ""),
        category: String(row[6] || ""),
        notes: String(row[9] || ""),
      }));

      // Apply filters
      let filtered = entries;

      if (filters?.startDate) {
        filtered = filtered.filter((e) => e.date >= filters.startDate!);
      }

      if (filters?.endDate) {
        filtered = filtered.filter((e) => e.date <= filters.endDate!);
      }

      if (filters?.paidBy) {
        filtered = filtered.filter((e) => e.paidBy === filters.paidBy);
      }

      if (filters?.category) {
        filtered = filtered.filter((e) => e.category === filters.category);
      }

      return filtered.slice(0, limit);
    } catch (error) {
      throw new Error(
        `Failed to get expenses: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Calculate settlement from sheet data
   * @returns Settlement result
   */
  async calculateSettlement(): Promise<SettlementResult> {
    try {
      const result = await this.sheetsApi.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: "Expenses!A:J",
      });

      const rows = result.data.values || [];
      if (rows.length === 0) {
        return {
          individuals: {},
          settlements: [],
          summary: {
            totalExpenses: 0,
            peopleInvolved: [],
          },
        };
      }

      const individuals: Record<
        string,
        { paid: number; owes: number; net: number }
      > = {};
      const totalExpenses = 0;
      const peopleInvolved = new Set<string>();

      // Skip header, process data rows
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row[0]) continue; // Skip empty rows

        const amount = parseFloat(String(row[3] || 0)) * 100; // Column D (amount)
        const paidBy = String(row[4] || ""); // Column E (paid by)

        peopleInvolved.add(paidBy);

        // Initialize person if not exists
        if (!individuals[paidBy]) {
          individuals[paidBy] = { paid: 0, owes: 0, net: 0 };
        }

        individuals[paidBy].paid += amount;

        // Owes calculations from columns H and I (Mike and Chris)
        const mikeOwes = parseFloat(String(row[7] || 0)) * 100;
        const chrisOwes = parseFloat(String(row[8] || 0)) * 100;

        if (mikeOwes > 0) {
          if (!individuals["Mike"]) {
            individuals["Mike"] = { paid: 0, owes: 0, net: 0 };
          }
          individuals["Mike"].owes += mikeOwes;
          peopleInvolved.add("Mike");
        }

        if (chrisOwes > 0) {
          if (!individuals["Christopher"]) {
            individuals["Christopher"] = { paid: 0, owes: 0, net: 0 };
          }
          individuals["Christopher"].owes += chrisOwes;
          peopleInvolved.add("Christopher");
        }
      }

      // Calculate net amounts
      for (const person of Object.keys(individuals)) {
        individuals[person].net = individuals[person].paid - individuals[person].owes;
      }

      // Build settlements
      const settlements = [];
      const people = Object.keys(individuals);
      for (let i = 0; i < people.length; i++) {
        for (let j = i + 1; j < people.length; j++) {
          const person1 = people[i];
          const person2 = people[j];
          const net1 = individuals[person1].net;
          const net2 = individuals[person2].net;

          if (net1 < 0 && net2 > 0) {
            settlements.push({
              from: person1,
              to: person2,
              amount: Math.min(Math.abs(net1), net2),
            });
          } else if (net1 > 0 && net2 < 0) {
            settlements.push({
              from: person2,
              to: person1,
              amount: Math.min(net1, Math.abs(net2)),
            });
          }
        }
      }

      return {
        individuals,
        settlements,
        summary: {
          totalExpenses,
          peopleInvolved: Array.from(peopleInvolved),
        },
      };
    } catch (error) {
      throw new Error(
        `Failed to calculate settlement: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Get formula for Mike owes column
   */
  private getMikeOwesFormula(): string {
    return '=IF(F2="registry_only",0,IF(F2="mike_owns_full",D2,IF(F2="split",D2/2,0)))';
  }

  /**
   * Get formula for Chris owes column
   */
  private getChrisOwesFormula(): string {
    return '=IF(F2="registry_only",0,IF(F2="chris_owns_full",D2,IF(F2="split",D2/2,0)))';
  }
}
