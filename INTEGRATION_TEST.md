# Integration Testing Guide

## Test Environment Setup

### Prerequisites
- Node.js 18+ installed
- Google OAuth credentials configured
- GOOGLE_REFRESH_TOKEN in `.env`
- Project builds successfully with `npm run build`

## Test Checklist

### Phase 1: Build & Startup ✅

- [ ] `npm run build` completes with no errors
- [ ] All TypeScript compiles to JavaScript in `dist/`
- [ ] `npm start` begins listening on stdio
- [ ] No error messages on startup
- [ ] Configuration loaded successfully

### Phase 2: Tool Discovery ✅

- [ ] All 5 tools are registered and discoverable
- [ ] Tool names match specification:
  - [ ] create-expense-sheet
  - [ ] add-expense
  - [ ] add-expenses-bulk
  - [ ] get-expenses
  - [ ] get-settlement-summary
- [ ] Each tool has proper input/output schema
- [ ] Tool descriptions are clear and helpful

### Phase 3: Tool Functionality Tests ✅

#### Test 3.1: create-expense-sheet
```
Input: {
  sheet_name: "Q1 2024 Business Trip",
  participants: ["Mike", "Christopher"]
}

Expected Output:
- Spreadsheet created successfully
- URL to Google Sheet returned
- Spreadsheet ID returned
- Sheet contains "Expenses" tab with headers
- Formulas present in settlement columns
```

**Verification:**
- [ ] Check Google Sheets directly
- [ ] Verify headers: Row, Date, Description, Amount, Paid By, Settlement Type, Category, Mike Owes, Chris Owes, Notes
- [ ] Check column widths are reasonable
- [ ] Verify data validation dropdowns exist for Paid By and Settlement Type

#### Test 3.2: add-expense
```
Input: {
  date: "2024-03-05",
  description: "Hotel stay",
  amount: 450,
  paid_by: "Chris",
  settlement_type: "split",
  category: "lodging",
  notes: "Hilton Downtown"
}

Expected Output:
- Row added successfully
- Row number confirmed
- Settlement amounts calculated (225 for each)
- Confirmation message formatted clearly
```

**Verification:**
- [ ] Expense appears in Google Sheet
- [ ] Amount stored correctly ($450.00)
- [ ] Settlement columns show correct amounts ($225 for split)
- [ ] Date formatted properly
- [ ] Description and notes preserved

#### Test 3.3: add-expenses-bulk (Natural Language)
```
Input: {
  expenses_text: "Hotel March 5-7 $450, Chris paid, split\nUber yesterday $32, Mike paid, Chris owes full\nLunch $87.50, Mike paid, split"
}

Expected Output:
- 3 expenses parsed successfully
- Summary shows: added 3, errors 0
- Settlement updated: Mike owes Chris X amount
```

**Verification:**
- [ ] All 3 expenses in Google Sheet
- [ ] Amounts correct ($450, $32, $87.50)
- [ ] Settlement calculations correct:
  - Chris paid $450, owes $225 (half)
  - Mike paid $32 + $87.50 = $119.50, owes $16 (half of $32) + $43.75 (half of $87.50) = $59.75
  - Net: Mike owes Chris $225 - $59.75 = $165.25

#### Test 3.4: get-expenses
```
Input: {
  filters: {
    paid_by: "Mike"
  },
  limit: 10
}

Expected Output:
- List of expenses paid by Mike
- Properly formatted table
- Includes: Date, Description, Amount, Category
```

**Verification:**
- [ ] Returns only Mike's expenses
- [ ] Amounts formatted with $
- [ ] Table is readable with aligned columns

#### Test 3.5: get-settlement-summary
```
Input: {} (no parameters)

Expected Output:
- Total paid by Mike
- Total paid by Chris
- Settlement breakdown:
  - Mike owes: X
  - Chris owes: Y
- Final settlement: [Person] owes [Person] $[Amount]
```

**Verification:**
- [ ] Math is correct
- [ ] Settlement is accurate
- [ ] Output is well-formatted with clear section breaks

### Phase 4: Integration Flow Testing ✅

#### Full Flow Test
```
1. Create new sheet for "Team Trip Q1 2024"
2. Add 5 expenses with mixed settlement types
3. Query expenses with filters
4. Get settlement summary
5. Verify calculations in Google Sheet directly
```

**Test Data:**
```
1. Hotel March 5-7: $450, Chris paid, split
2. Transport March 6: $75, Mike paid, split
3. Meals March 6: $120, Mike paid, Chris owns full
4. Transport March 7: $32, Chris paid, registry
5. Dinner March 7: $85, Mike paid, split
```

**Expected Settlement:**
```
Chris paid: $450 + $32 = $482
Mike paid: $75 + $120 + $85 = $280

Chris owes:
  - Hotel split: $225
  - Transport registry: $0
  Total owes: $225

Mike owes:
  - Transport split: $37.50
  - Meals (Chris owns): $120
  - Dinner split: $42.50
  Total owes: $199.99

Net settlement:
  Chris paid $482, owes $225 → Chris's net = $257
  Mike paid $280, owes $199.99 → Mike's net = $80.01

  Chris's net > Mike's net
  Mike owes Chris: $257 - $80.01 = $176.99
```

**Verification Checklist:**
- [ ] All 5 expenses added successfully
- [ ] Settlement summary shows correct totals
- [ ] Formulas in Google Sheet calculate correctly
- [ ] Final settlement matches calculation

### Phase 5: Error Handling ✅

#### Test 5.1: Invalid Input
- [ ] Missing required fields → Clear error message
- [ ] Invalid amount → "Amount must be positive number"
- [ ] Invalid date → Parser suggests correct format
- [ ] Unknown participant → "Must be Mike or Chris"

#### Test 5.2: OAuth Errors
- [ ] Missing GOOGLE_REFRESH_TOKEN → Clear setup instructions
- [ ] Expired refresh token → Helpful error to re-authorize
- [ ] Invalid credentials → Guide to check config

#### Test 5.3: Google Sheets Errors
- [ ] Spreadsheet ID invalid → Clear error message
- [ ] No permission to edit → Helpful error guidance
- [ ] Sheet quota exceeded → Graceful error handling

### Phase 6: Output Formatting ✅

- [ ] Currency always shows as $X,XXX.XX
- [ ] Dates are consistent (Mar 5, 2024 format)
- [ ] Tables are properly aligned with columns
- [ ] Settlement summaries are easy to read
- [ ] Error messages are actionable and clear

### Phase 7: Performance ✅

- [ ] create-expense-sheet completes in < 3 seconds
- [ ] add-expense completes in < 2 seconds
- [ ] add-expenses-bulk (3 items) completes in < 5 seconds
- [ ] get-expenses (100 items) completes in < 2 seconds
- [ ] get-settlement-summary completes in < 2 seconds

## Manual Testing Procedure

### Setup
```bash
# Build the project
npm run build

# Ensure .env is configured with OAuth tokens
cat .env | grep GOOGLE_REFRESH_TOKEN

# Start server (will stay running)
npm start
```

### Test via cURL or MCP Client

Example MCP request:
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "create-expense-sheet",
    "arguments": {
      "sheet_name": "Integration Test Trip",
      "participants": ["Mike", "Christopher"]
    }
  }
}
```

### Test via Claude Desktop

1. Update claude_desktop_config.json
2. Restart Claude Desktop
3. Create conversation
4. Test each tool with sample inputs
5. Verify outputs and Google Sheet updates

## Known Limitations & Edge Cases

- **Date parsing:** "today" works, but time zones may vary
- **Name variations:** Supports Mike/Michael and Chris/Christopher only
- **Spreadsheet size:** Tested up to 1000 rows (Google Sheets supports millions)
- **Floating point:** All amounts rounded to 2 decimal places
- **Concurrent requests:** Sequential processing only (no parallel sheet edits)

## Success Criteria

All tests passing when:
1. ✅ All 5 tools register and function correctly
2. ✅ Natural language parsing works for typical inputs
3. ✅ Settlement calculations match expected values
4. ✅ Google Sheets formulas calculate correctly
5. ✅ Output is properly formatted and readable
6. ✅ Error messages are helpful and actionable
7. ✅ Complete workflow executes end-to-end
8. ✅ Performance meets expectations

## Debugging

### Enable Verbose Logging
Add to src/index.ts:
```typescript
console.error('Tool called:', request.params.name);
console.error('Arguments:', request.params.arguments);
```

### Test Parser Directly
```typescript
import { parseExpenseText } from './utils/parsers';

const result = parseExpenseText("Hotel $450 Chris paid split");
console.log(result);
```

### Test Settlement Directly
```typescript
import { calculateSettlement } from './utils/settlement';

const settlement = calculateSettlement(expensesArray);
console.log(settlement);
```

### Verify Google Sheets API
```typescript
import { GoogleSheetsClient } from './google/client';

const client = new GoogleSheetsClient();
const result = await client.createExpenseSheet('Test', ['Mike', 'Chris']);
console.log(result);
```
