import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  TextContent,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { sheets_v4, google } from "googleapis";
import { getConfig, type ConfigType } from "./config.js";
import { GoogleSheetsClient, type ExpenseData, type GetExpensesFilter } from "./google/client.js";
import { getAuthenticatedClient } from "./google/auth.js";
import { parseExpenseText, parseExpensesText } from "./utils/parsers.js";
import { calculateSettlement, formatSettlementSummary } from "./utils/settlement.js";
import type { Expense } from "./types.js";

let config: ConfigType;
let sheetsClient: GoogleSheetsClient | null = null;

/**
 * Initialize the Google Sheets client
 */
async function initializeSheetsClient(): Promise<GoogleSheetsClient> {
  if (sheetsClient) {
    return sheetsClient;
  }

  try {
    const authClient = await getAuthenticatedClient();
    const sheetsApi = google.sheets({ version: "v4", auth: authClient });

    if (!config.googleSpreadsheetId) {
      throw new Error("No active spreadsheet configured. Create one with create-expense-sheet first.");
    }

    sheetsClient = new GoogleSheetsClient(sheetsApi, config.googleSpreadsheetId);
    return sheetsClient;
  } catch (error) {
    throw new Error(
      `Failed to initialize Sheets client: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

// Define tools
const tools: Tool[] = [
  {
    name: "create-expense-sheet",
    description: "Create a new expense tracking sheet with specified participants",
    inputSchema: {
      type: "object",
      properties: {
        sheet_name: {
          type: "string",
          description: "Name for the new expense sheet",
        },
        participants: {
          type: "array",
          items: { type: "string" },
          description: "List of participant names for this expense sheet",
        },
      },
      required: ["sheet_name", "participants"],
    },
  },
  {
    name: "add-expense",
    description: "Add a single expense to the tracking sheet",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Date of the expense (YYYY-MM-DD format)",
        },
        description: {
          type: "string",
          description: "Description of what was purchased",
        },
        amount: {
          type: "number",
          description: "Amount spent",
        },
        paid_by: {
          type: "string",
          description: "Name of person who paid",
        },
        settlement_type: {
          type: "string",
          enum: ["equal", "percentage", "custom"],
          description: "How to split the expense",
        },
        category: {
          type: "string",
          description: "Category of the expense (e.g., meals, accommodation, transport)",
        },
        notes: {
          type: "string",
          description: "Additional notes about the expense",
        },
      },
      required: ["date", "description", "amount", "paid_by", "settlement_type"],
    },
  },
  {
    name: "add-expenses-bulk",
    description: "Parse and add multiple expenses from text or structured data",
    inputSchema: {
      type: "object",
      properties: {
        expenses_text: {
          type: "string",
          description: "Text description of expenses to parse",
        },
        expenses_array: {
          type: "array",
          description: "Array of expense objects to add",
          items: {
            type: "object",
            properties: {
              date: { type: "string" },
              description: { type: "string" },
              amount: { type: "number" },
              paid_by: { type: "string" },
              settlement_type: { type: "string" },
              category: { type: "string" },
            },
          },
        },
      },
    },
  },
  {
    name: "get-expenses",
    description: "Query and retrieve expenses with optional filtering",
    inputSchema: {
      type: "object",
      properties: {
        filters: {
          type: "object",
          description: "Filter options (date_range, paid_by, category, etc.)",
          properties: {
            date_from: { type: "string" },
            date_to: { type: "string" },
            paid_by: { type: "string" },
            category: { type: "string" },
          },
        },
        limit: {
          type: "number",
          description: "Maximum number of expenses to return",
        },
      },
    },
  },
  {
    name: "get-settlement-summary",
    description: "Calculate and retrieve the settlement summary for all expenses",
    inputSchema: {
      type: "object",
      properties: {
        date_from: {
          type: "string",
          description: "Start date for settlement calculation (YYYY-MM-DD)",
        },
        date_to: {
          type: "string",
          description: "End date for settlement calculation (YYYY-MM-DD)",
        },
      },
    },
  },
];

/**
 * Create a new expense tracking sheet
 */
async function handleCreateExpenseSheet(input: Record<string, unknown>): Promise<string> {
  try {
    const sheetName = input.sheet_name as string;
    const participants = input.participants as string[];

    if (!sheetName || !participants || participants.length === 0) {
      throw new Error("sheet_name (string) and participants (string array) are required");
    }

    const authClient = await getAuthenticatedClient();
    const sheetsApi = google.sheets({ version: "v4", auth: authClient });
    const client = new GoogleSheetsClient(sheetsApi, "placeholder");

    const spreadsheetId = await client.createExpenseSheet(sheetName, participants);

    return `Successfully created expense sheet!\nSpreadsheet ID: ${spreadsheetId}\nName: ${sheetName}\nParticipants: ${participants.join(", ")}\n\nTo use this sheet, set GOOGLE_SPREADSHEET_ID=${spreadsheetId} in your .env file.`;
  } catch (error) {
    throw new Error(
      `Failed to create expense sheet: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Add a single expense to the sheet
 */
async function handleAddExpense(input: Record<string, unknown>): Promise<string> {
  try {
    const date = input.date as string;
    const description = input.description as string;
    const amount = input.amount as number;
    const paidBy = input.paid_by as string;
    const settlementType = input.settlement_type as string;
    const category = input.category as string;
    const notes = input.notes as string;

    if (!date || !description || !amount || !paidBy || !settlementType) {
      throw new Error("date, description, amount, paid_by, and settlement_type are required");
    }

    const client = await initializeSheetsClient();

    const expenseData: ExpenseData = {
      date,
      description,
      amount: Math.round(amount * 100), // Convert to cents
      paidBy,
      settlementType,
      category: category || "other",
      notes: notes || "",
    };

    await client.addExpense(expenseData);

    return `Successfully added expense:\n  Date: ${date}\n  Description: ${description}\n  Amount: $${amount.toFixed(2)}\n  Paid by: ${paidBy}\n  Settlement: ${settlementType}\n  Category: ${category || "other"}`;
  } catch (error) {
    throw new Error(
      `Failed to add expense: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Add multiple expenses from text or array
 */
async function handleAddExpensesBulk(input: Record<string, unknown>): Promise<string> {
  try {
    const expensesText = input.expenses_text as string;
    const expensesArray = input.expenses_array as unknown[];

    if (!expensesText && !expensesArray) {
      throw new Error("Either expenses_text (string) or expenses_array (array) is required");
    }

    const client = await initializeSheetsClient();
    let results: Array<{ success: boolean; text?: string; error?: string }> = [];

    // Parse text expenses
    if (expensesText) {
      const lines = expensesText.split("\n").filter((line) => line.trim());
      const parseResults = parseExpensesText(lines, {
        knownPeople: config.defaultParticipants,
      });

      for (const result of parseResults) {
        if (result.success && result.data) {
          try {
            await client.addExpense({
              date: result.data.date.toISOString().split("T")[0],
              description: result.data.description,
              amount: Math.round(result.data.amount * 100),
              paidBy: result.data.paidBy,
              settlementType: result.data.settlementType,
              category: result.data.category,
            });
            results.push({ success: true });
          } catch (error) {
            results.push({
              success: false,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        } else {
          results.push({
            success: false,
            error: result.errors?.map((e) => `${e.field}: ${e.reason}`).join("; "),
          });
        }
      }
    }

    // Add array expenses
    if (expensesArray) {
      for (const expense of expensesArray) {
        const exp = expense as Record<string, unknown>;
        try {
          await client.addExpense({
            date: exp.date as string,
            description: exp.description as string,
            amount: Math.round((exp.amount as number) * 100),
            paidBy: exp.paid_by as string,
            settlementType: exp.settlement_type as string,
            category: (exp.category as string) || "other",
            notes: (exp.notes as string) || "",
          });
          results.push({ success: true });
        } catch (error) {
          results.push({
            success: false,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.filter((r) => !r.success).length;

    let summary = `Bulk add complete:\n  Added: ${successCount}\n  Failed: ${failureCount}`;

    if (failureCount > 0) {
      summary += "\n\nErrors:";
      for (const result of results) {
        if (!result.success && result.error) {
          summary += `\n  - ${result.error}`;
        }
      }
    }

    return summary;
  } catch (error) {
    throw new Error(
      `Failed to add expenses: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Get and filter expenses
 */
async function handleGetExpenses(input: Record<string, unknown>): Promise<string> {
  try {
    const filters = input.filters as Record<string, string> | undefined;
    const limit = (input.limit as number) || 100;

    const client = await initializeSheetsClient();

    const getFilters: GetExpensesFilter = {};
    if (filters?.date_from) getFilters.startDate = filters.date_from;
    if (filters?.date_to) getFilters.endDate = filters.date_to;
    if (filters?.paid_by) getFilters.paidBy = filters.paid_by;
    if (filters?.category) getFilters.category = filters.category;

    const expenses = await client.getExpenses(getFilters, limit);

    if (expenses.length === 0) {
      return "No expenses found matching the criteria.";
    }

    let result = `Found ${expenses.length} expense(s):\n\n`;
    for (const expense of expenses) {
      result += `Row ${expense.rowNumber}: ${expense.date} | ${expense.description}\n`;
      result += `  Amount: $${(expense.amount / 100).toFixed(2)} | Paid by: ${expense.paidBy}\n`;
      result += `  Settlement: ${expense.settlementType} | Category: ${expense.category || "other"}`;
      if (expense.notes) {
        result += ` | Notes: ${expense.notes}`;
      }
      result += "\n\n";
    }

    return result;
  } catch (error) {
    throw new Error(
      `Failed to get expenses: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Get settlement summary
 */
async function handleGetSettlementSummary(input: Record<string, unknown>): Promise<string> {
  try {
    const dateFrom = input.date_from as string | undefined;
    const dateTo = input.date_to as string | undefined;

    const client = await initializeSheetsClient();
    const result = await client.calculateSettlement();

    // Format the settlement result
    const formatted = formatSettlementSummary(result);

    return formatted;
  } catch (error) {
    throw new Error(
      `Failed to calculate settlement: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

// Route tool calls to handlers
async function processToolCall(name: string, input: Record<string, unknown>): Promise<string> {
  switch (name) {
    case "create-expense-sheet":
      return handleCreateExpenseSheet(input);
    case "add-expense":
      return handleAddExpense(input);
    case "add-expenses-bulk":
      return handleAddExpensesBulk(input);
    case "get-expenses":
      return handleGetExpenses(input);
    case "get-settlement-summary":
      return handleGetSettlementSummary(input);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// Initialize and start the MCP server
async function main() {
  try {
    // Load configuration
    config = getConfig();

    // Create server instance
    const server = new Server(
      {
        name: config.serverName,
        version: config.serverVersion,
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    // Handle tools list request
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools,
    }));

    // Handle tool calls
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const result = await processToolCall(
          request.params.name,
          request.params.arguments as Record<string, unknown>
        );

        return {
          content: [
            {
              type: "text",
              text: result,
            } as TextContent,
          ],
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: `Error executing tool: ${errorMessage}`,
            } as TextContent,
          ],
          isError: true,
        };
      }
    });

    // Start the server with stdio transport
    const transport = new StdioServerTransport();
    console.error("[Server] Connecting to transport...");
    await server.connect(transport);

    console.error("[Server] ✅ Expense Tracker MCP server started successfully");
    console.error(`[Server] ✅ Available tools: ${tools.map((t) => t.name).join(", ")}`);
    console.error("[Server] ✅ Server is ready to accept connections from Claude");
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`[Error] Failed to start server: ${errorMessage}`);
    process.exit(1);
  }
}

// Run the server
main().catch((error) => {
  console.error("[Fatal Error]", error);
  process.exit(1);
});
