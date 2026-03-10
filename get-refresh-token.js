import { generateAuthUrl, exchangeCodeForToken } from './dist/google/auth.js';
import readline from 'readline';
import dotenv from 'dotenv';

dotenv.config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function main() {
  console.log('\n🔐 Google OAuth Authorization\n');
  console.log('Step 1: Getting authorization URL...\n');

  const authUrl = generateAuthUrl();
  console.log('📱 Please visit this URL in your browser:\n');
  console.log(authUrl);
  console.log('\n');

  rl.question('After granting permission, paste the authorization code here: ', async (code) => {
    try {
      console.log('\nStep 2: Exchanging code for refresh token...\n');
      const credentials = await exchangeCodeForToken(code);

      if (credentials.refresh_token) {
        console.log('✅ Success! Refresh token obtained:\n');
        console.log(`GOOGLE_REFRESH_TOKEN=${credentials.refresh_token}\n`);
        console.log('Add this to your .env file and restart the server.\n');
      } else {
        console.log('⚠️  Warning: No refresh token received.');
        console.log('This may happen if you previously authorized this app.');
        console.log('\nTo fix:');
        console.log('1. Go to https://myaccount.google.com/permissions');
        console.log('2. Find and remove this app');
        console.log('3. Run this script again\n');
      }
    } catch (error) {
      console.error('❌ Error:', error.message);
    }
    rl.close();
  });
}

main().catch(console.error);
