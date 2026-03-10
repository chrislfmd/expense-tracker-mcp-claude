# Expense Tracker MCP - Claude Desktop Setup

## Overview

The Expense Tracker MCP server is now configured in Claude Desktop and ready to use. This guide walks through the final setup steps and getting started with expense tracking in Claude.

## Status

✅ **MCP Server Registered** - expense-tracker server added to claude_desktop_config.json
⏳ **OAuth Configuration Required** - Add Google credentials
🔄 **Ready to Test** - Once OAuth is complete

## Configuration File Location

The server is configured in:
```
C:\Users\chris\AppData\Roaming\Claude\claude_desktop_config.json
```

Current configuration:
```json
{
  "mcpServers": {
    "expense-tracker": {
      "command": "node",
      "args": [
        "C:\\Users\\chris\\Documents\\ClaudeCode Learning\\expense-tracker-mcp\\dist\\index.js"
      ],
      "env": {
        "GOOGLE_CLIENT_ID": "ADD_YOUR_CLIENT_ID_HERE",
        "GOOGLE_CLIENT_SECRET": "ADD_YOUR_CLIENT_SECRET_HERE",
        "GOOGLE_REFRESH_TOKEN": "ADD_YOUR_REFRESH_TOKEN_HERE",
        "GOOGLE_SPREADSHEET_ID": ""
      }
    }
  }
}
```

## Step 1: Get Google OAuth Credentials

### Option A: Create New Credentials (Recommended)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project:
   - Click "Select a Project" dropdown
   - Click "NEW PROJECT"
   - Name: "Claude Expense Tracker" (or your preference)
   - Click "CREATE"

3. Enable Google Sheets API:
   - In the search bar, type "Google Sheets API"
   - Click the result
   - Click "ENABLE"

4. Create OAuth 2.0 Credentials:
   - Click "Create Credentials" or "Create Credentials" button
   - Choose "OAuth 2.0 Client IDs"
   - Select "Web application"
   - Add authorized redirect URIs:
     - `http://localhost:3000/oauth/callback`
     - `urn:ietf:wg:oauth:2.0:oob` (for desktop apps)
   - Click "CREATE"

5. Copy the credentials:
   - Download the JSON file or copy directly
   - You need:
     - **client_id** → GOOGLE_CLIENT_ID
     - **client_secret** → GOOGLE_CLIENT_SECRET

### Option B: Use Existing Credentials

If you already have Google OAuth credentials, just get the client_id and client_secret.

## Step 2: Get Refresh Token

### Method 1: Via Helper Script

1. Create `get-token.js` in the expense-tracker-mcp directory:

```javascript
const { google } = require('googleapis');
require('dotenv').config();

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

// Generate auth URL
const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: ['https://www.googleapis.com/auth/spreadsheets'],
});

console.log('Authorize this app by visiting this url:');
console.log(authUrl);

// Then run with: node get-token.js <authorization-code>
const code = process.argv[2];
if (code) {
  oauth2Client.getToken(code, (err, token) => {
    if (err) return console.log('Error retrieving access token', err);
    console.log('\nAdd this to your .env file:');
    console.log(`GOOGLE_REFRESH_TOKEN=${token.refresh_token}`);
  });
}
```

2. Update your .env with GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET

3. Run:
```bash
npm run build
npm start
```

4. The server will show an authorization URL. Copy it and visit in browser:
```
https://accounts.google.com/o/oauth2/v2/auth?...
```

5. Sign in and grant access. You'll be redirected to localhost.

6. Copy the authorization code from the redirect URL:
```
http://localhost:3000/oauth/callback?code=AUTHORIZATION_CODE_HERE&state=...
```

7. Run:
```bash
node get-token.js AUTHORIZATION_CODE_HERE
```

8. Copy the refresh token displayed.

### Method 2: Manual Authorization

1. Build the project:
```bash
npm run build
```

2. Update claude_desktop_config.json with:
   - GOOGLE_CLIENT_ID
   - GOOGLE_CLIENT_SECRET

3. Restart Claude Desktop

4. Try to use a tool - Claude will show you the authorization error with the URL

5. Visit the URL, sign in, and grant access

6. You'll get a code or redirect to localhost

7. Add the refresh token to the config

## Step 3: Update claude_desktop_config.json

1. Open the configuration file:
```
C:\Users\chris\AppData\Roaming\Claude\claude_desktop_config.json
```

2. Replace the placeholders in the expense-tracker section:

```json
"expense-tracker": {
  "command": "node",
  "args": [
    "C:\\Users\\chris\\Documents\\ClaudeCode Learning\\expense-tracker-mcp\\dist\\index.js"
  ],
  "env": {
    "GOOGLE_CLIENT_ID": "YOUR_CLIENT_ID.apps.googleusercontent.com",
    "GOOGLE_CLIENT_SECRET": "YOUR_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN": "YOUR_REFRESH_TOKEN",
    "GOOGLE_SPREADSHEET_ID": ""
  }
}
```

3. Save the file

4. Restart Claude Desktop (completely close and reopen)

## Step 4: Verify Setup

1. Open Claude Desktop
2. Create a new conversation
3. The expense-tracker tools should be available (check the "+" menu or @ mentions)
4. Test with a simple command:

```
Create an expense tracker for "Q1 2024 Business Trip"
Participants: Mike and Christopher
```

Claude should respond with a message that the sheet was created.

## Common Issues & Solutions

### "No refresh token found"
- You haven't completed OAuth authorization
- Follow Step 2 above to get the refresh token
- Ensure it's in the claude_desktop_config.json

### "GOOGLE_CLIENT_ID is required"
- You haven't set the environment variables in claude_desktop_config.json
- Check the file is correctly formatted (valid JSON)
- Ensure no trailing commas
- Restart Claude Desktop after editing

### "Error creating spreadsheet" / "Permission denied"
- Verify your OAuth credentials are correct
- Ensure Google Sheets API is enabled in Cloud Console
- The OAuth app may need additional permissions

### Tools not appearing in Claude
- Rebuild: `npm run build`
- Restart Claude Desktop completely
- Check the configuration file is valid JSON
- Verify the file path to dist/index.js is correct

### "Server not starting"
- Check Node.js is installed: `node --version`
- Check dependencies are installed: `npm install`
- Try manually: `npm start` (will show error messages)
- Check .env file exists with required variables

## Using the Expense Tracker

Once configured, you can use natural language to track expenses:

### Create a Sheet
```
Create an expense tracker for "Ziora Q1 2024 Business Trip"
Participants: Mike and Christopher
```

### Add Expenses
```
Add these expenses:
- Hotel March 5-7 $450, Chris paid, split
- Uber yesterday $32, Mike paid, Chris owes full
- Team lunch $87.50, Mike paid, split
```

### Query Expenses
```
Show me all expenses from Mike this month
```

### Get Settlement
```
Who owes whom? Calculate the final settlement.
```

## Advanced Usage

### Shared Spreadsheets
Once a sheet is created, you can share it directly in Google Drive:

1. Go to the spreadsheet URL
2. Click "Share"
3. Add participants' email addresses
4. Set to "Viewer" or "Editor" as needed

Others can view/edit the same sheet while Claude tracks changes.

### Manual Editing
You can edit the Google Sheet directly:
- Add rows manually
- Formulas automatically calculate settlements
- Claude can query the same sheet

### Multiple Trips
Create separate sheets for each trip:
```
Create a sheet for "Europe Trip July 2024"
Create a sheet for "Client Retreat Q2"
```

Each sheet tracks expenses independently.

## Architecture Notes

The expense tracker consists of 5 tools:

1. **create-expense-sheet** - Initialize a new tracking sheet
2. **add-expense** - Add single expenses
3. **add-expenses-bulk** - Parse and add multiple expenses (natural language)
4. **get-expenses** - Query with filters
5. **get-settlement-summary** - Calculate settlement

All tools integrate with Google Sheets and return formatted, human-readable output.

## Documentation

For more information:
- **QUICKSTART.md** - 5-minute setup
- **INTEGRATION_TEST.md** - Testing procedures
- **IMPLEMENTATION_COMPLETE.md** - Full architecture
- **README.md** - Complete documentation

## Support

If you encounter issues:

1. Check the error message - it usually explains the problem
2. Review the INTEGRATION_TEST.md checklist
3. Verify .env and claude_desktop_config.json are correct
4. Try running manually: `npm start` (shows detailed errors)
5. Check Node.js version: `node --version` (need 18+)

## Ready to Go! 🚀

Once you complete the OAuth setup, your expense tracker is ready to use in Claude Desktop. Start tracking expenses with natural language!

Try:
```
Create an expense sheet for a business trip with Mike and Christopher
```
