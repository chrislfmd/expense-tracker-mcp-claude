# Expense Tracker MCP Server - Quick Start Guide

## 5-Minute Setup

### Step 1: Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or select existing)
3. Enable "Google Sheets API"
4. Create OAuth 2.0 credentials (Web Application):
   - **Authorized JavaScript origins:** `http://localhost:3000`
   - **Authorized redirect URIs:** `http://localhost:3000/oauth/callback`
5. Download credentials (JSON file)
6. Copy `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from the file

### Step 2: Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your credentials:
```bash
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/oauth/callback
```

### Step 3: Get Refresh Token

Run the server for the first time:
```bash
npm run build
npm start
```

The server will display an authorization URL. Copy the URL and visit it in your browser:
1. Sign in with your Google account
2. Grant access to Google Sheets
3. You'll be redirected with an authorization code

Paste the authorization code into a helper (create `get-token.js`):

```javascript
const { google } = require('googleapis');

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

// Exchange authorization code for tokens
const code = process.argv[2]; // Pass code as argument
oauth2Client.getToken(code, (err, token) => {
  if (err) return console.log('Error retrieving access token', err);
  console.log('GOOGLE_REFRESH_TOKEN=' + token.refresh_token);
});
```

Run:
```bash
node get-token.js <authorization-code>
```

Add the refresh token to `.env`:
```bash
GOOGLE_REFRESH_TOKEN=your-refresh-token-here
```

### Step 4: Run the Server

```bash
npm start
```

You should see:
```
Expense Tracker MCP Server listening on stdio
Server started successfully
```

## Testing the Tools

### Via Claude Desktop

1. Add to `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "expense-tracker": {
      "command": "node",
      "args": ["C:\\path\\to\\expense-tracker-mcp\\dist\\index.js"],
      "env": {
        "GOOGLE_CLIENT_ID": "...",
        "GOOGLE_CLIENT_SECRET": "...",
        "GOOGLE_REFRESH_TOKEN": "...",
        "GOOGLE_SPREADSHEET_ID": ""
      }
    }
  }
}
```

2. Restart Claude Desktop
3. Test with:
   - "Create an expense tracker for our business trip. Participants: Mike and Christopher"
   - "Add these expenses: Hotel $450 Chris paid split, Uber $32 Mike paid Chris owes full"
   - "What's the settlement?"

### Via MCP Test Client

Use any MCP test tool or create a simple test script:

```javascript
const { spawn } = require('child_process');

const server = spawn('node', ['dist/index.js']);

// Send ListToolsRequest
server.stdin.write(JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/list'
}));

server.stdout.on('data', (data) => {
  console.log('Response:', data.toString());
});
```

## Troubleshooting

### "No refresh token found"
- You haven't completed OAuth setup
- Follow Step 3 above to get refresh token

### "GOOGLE_CLIENT_ID is required"
- Check `.env` file exists and has GOOGLE_CLIENT_ID
- Restart the server after updating `.env`

### "Failed to create spreadsheet"
- Verify OAuth credentials are correct
- Check Google Sheets API is enabled in Google Cloud Console
- Verify service account has Sheets API access

### "Parser error: could not parse amount"
- Ensure amount is in format: $XX.XX or just numbers
- Include currency sign or clear number
- Example: "Hotel $450" or "450 dollars"

## Example Expense Formats

The parser accepts natural language:

```
"Hotel March 5-7 $450, Chris paid, split"
"Uber yesterday $32, Mike paid, Chris owes full"
"Lunch $87.50, Mike paid, registry only"
"Transport $125, Chris paid, Mike owes full"
```

Parsed fields:
- **Amount:** Numbers with $ prefix (regex: `\$(\d+(?:\.\d{2})?)`)
- **Date:** Natural language (March 5, yesterday, next Friday, etc.)
- **Paid By:** Mike, Michael, Christopher, Chris
- **Settlement:** split, owes full, registry only
- **Category:** hotel → lodging, uber → transport, lunch → meals, etc.

## Next Steps

After setup:
1. Try "Create expense tracker" to make your first sheet
2. Add expenses with "Add these expenses: ..."
3. Get settlement summary with "What do we owe each other?"
4. View the Google Sheet directly to verify formulas work

## Documentation

- `README.md` - Complete architecture overview
- `IMPLEMENTATION_COMPLETE.md` - Detailed feature list
