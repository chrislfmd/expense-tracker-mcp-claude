/**
 * Google Sheets templates for expense tracking
 * Provides batch update requests for sheet setup
 */

/**
 * Build batch update requests for initializing an expense sheet
 * Sets up headers, formatting, validation, and formulas
 *
 * @param sheetId The sheet ID to configure (0 for first sheet)
 * @param participants List of participant names for dropdowns
 * @returns Array of batch update requests ready for googleapis
 */
export function buildExpenseSheetRequests(
  sheetId: number,
  participants: string[]
): Array<Record<string, unknown>> {
  const requests: Array<Record<string, unknown>> = [];

  // 1. Add header row with column titles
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

  // 2. Format header row (bold, dark background, white text, centered)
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

  // 3. Set column widths for readability
  requests.push({
    updateSheetProperties: {
      fields: "gridProperties.columnMetadata",
      properties: {
        sheetId,
        gridProperties: {
          columnMetadata: [
            { index: 0, pixelSize: 50 }, // A: Row
            { index: 1, pixelSize: 100 }, // B: Date
            { index: 2, pixelSize: 200 }, // C: Description
            { index: 3, pixelSize: 100 }, // D: Amount ($)
            { index: 4, pixelSize: 120 }, // E: Paid By
            { index: 5, pixelSize: 150 }, // F: Settlement Type
            { index: 6, pixelSize: 120 }, // G: Category
            { index: 7, pixelSize: 100 }, // H: Mike Owes
            { index: 8, pixelSize: 100 }, // I: Chris Owes
            { index: 9, pixelSize: 200 }, // J: Notes
          ],
        },
      },
    },
  });

  // 4. Data validation for Paid By (E) - dropdown with participant names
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

  // 5. Data validation for Settlement Type (F) - dropdown with settlement options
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

  // 6. Data validation for Category (G) - dropdown with common expense categories
  const categories = [
    "lodging",
    "transport",
    "meals",
    "activities",
    "shopping",
    "other",
  ];
  requests.push({
    setDataValidation: {
      range: {
        sheetId,
        startRowIndex: 1,
        endRowIndex: 1000,
        startColumnIndex: 6,
        endColumnIndex: 7,
      },
      rule: {
        type: "LIST",
        listRule: {
          allowInvalid: false,
          suggestion: categories,
        },
      },
    },
  });

  // 7. Currency formatting for Amount column (D)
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

  // 8. Currency formatting for Mike Owes column (H)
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

  // 9. Currency formatting for Chris Owes column (I)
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

  // 10. Add formulas for Row column (A) - auto-increments row numbers
  requests.push({
    repeatCell: {
      range: {
        sheetId,
        startRowIndex: 1,
        endRowIndex: 1000,
        startColumnIndex: 0,
        endColumnIndex: 1,
      },
      cell: {
        userEnteredValue: {
          formulaValue: "=ROW()-1",
        },
      },
      fields: "userEnteredValue",
    },
  });

  return requests;
}

/**
 * Build formulas for settlement calculation
 * These formulas determine how much each person owes based on settlement type
 */
export const SettlementFormulas = {
  /**
   * Formula for Mike Owes column (H)
   * Determines Mike's obligation based on settlement type
   */
  getMikeOwesFormula: (rowNumber: number): string => {
    const F = String.fromCharCode(70); // F column
    const D = String.fromCharCode(68); // D column
    return `=IF(${F}${rowNumber}="registry_only",0,IF(${F}${rowNumber}="mike_owns_full",${D}${rowNumber},IF(${F}${rowNumber}="split",${D}${rowNumber}/2,0)))`;
  },

  /**
   * Formula for Chris Owes column (I)
   * Determines Chris's obligation based on settlement type
   */
  getChrisOwesFormula: (rowNumber: number): string => {
    const F = String.fromCharCode(70); // F column
    const D = String.fromCharCode(68); // D column
    return `=IF(${F}${rowNumber}="registry_only",0,IF(${F}${rowNumber}="chris_owns_full",${D}${rowNumber},IF(${F}${rowNumber}="split",${D}${rowNumber}/2,0)))`;
  },

  /**
   * Formula for total settlement amount
   * Sums up all amounts owed by one person
   */
  getTotalOwesFormula: (columnLetter: string, startRow: number, endRow: number): string => {
    return `=SUM(${columnLetter}${startRow}:${columnLetter}${endRow})`;
  },
};

/**
 * Pre-built sheet templates for different use cases
 */
export const SheetTemplates = {
  /**
   * Basic expense tracker template
   */
  basic: {
    name: "Expense Tracker",
    description: "Track expenses and calculate settlements",
    defaultParticipants: ["Mike", "Christopher"],
    defaultCategories: ["lodging", "transport", "meals", "activities", "shopping", "other"],
  },

  /**
   * Wedding planning template
   */
  wedding: {
    name: "Wedding Budget Tracker",
    description: "Track wedding planning expenses",
    defaultParticipants: ["Bride", "Groom"],
    defaultCategories: [
      "lodging",
      "transport",
      "meals",
      "activities",
      "shopping",
      "other",
    ],
  },

  /**
   * Vacation expense tracker template
   */
  vacation: {
    name: "Vacation Expenses",
    description: "Track vacation expenses and split costs",
    defaultParticipants: ["Person A", "Person B"],
    defaultCategories: ["lodging", "transport", "meals", "activities", "shopping", "other"],
  },
};
