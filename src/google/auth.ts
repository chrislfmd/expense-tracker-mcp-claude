/**
 * Google OAuth 2.0 authentication handler
 */

import { OAuth2Client } from "google-auth-library";
import { getConfig } from "../config.js";
import { OAuth2ClientConfig, StoredCredentials, AuthenticatedClient } from "./types.js";

const SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive.file",
];

/**
 * Creates an OAuth2Client instance with configured credentials
 */
export function createOAuth2Client(): OAuth2Client {
  const config = getConfig();
  const clientConfig: OAuth2ClientConfig = {
    clientId: config.googleClientId,
    clientSecret: config.googleClientSecret,
    redirectUri: config.googleRedirectUri,
  };

  return new OAuth2Client(
    clientConfig.clientId,
    clientConfig.clientSecret,
    clientConfig.redirectUri
  );
}

/**
 * Gets an authenticated client with valid credentials
 * If refresh token is available, uses it to obtain a fresh access token
 * @throws Error if credentials are not configured or refresh fails
 */
export async function getAuthenticatedClient(): Promise<AuthenticatedClient> {
  const config = getConfig();

  if (!config.googleRefreshToken) {
    throw new Error(
      "No refresh token found. Complete OAuth authorization first:\n" +
        "1. Call generateAuthUrl() to get authorization URL\n" +
        "2. User visits URL and grants permission\n" +
        "3. Call exchangeCodeForToken() with the authorization code\n" +
        "4. Save the returned refresh_token to GOOGLE_REFRESH_TOKEN in .env"
    );
  }

  const client = createOAuth2Client();
  client.setCredentials({
    refresh_token: config.googleRefreshToken,
  });

  try {
    // Refresh the access token
    const { credentials } = await client.refreshAccessToken();
    client.setCredentials(credentials);
    return client;
  } catch (error) {
    throw new Error(
      `Failed to refresh access token: ${
        error instanceof Error ? error.message : String(error)
      }\n` +
        "The refresh token may be invalid or revoked. " +
        "Complete OAuth authorization again using generateAuthUrl()."
    );
  }
}

/**
 * Generates an authorization URL for new users
 * User should visit this URL to grant permission
 * @returns Authorization URL string
 */
export function generateAuthUrl(): string {
  const client = createOAuth2Client();

  const authUrl = client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent", // Force re-consent to ensure refresh token is returned
  });

  return authUrl;
}

/**
 * Exchanges an authorization code for tokens
 * @param authCode - Authorization code from OAuth callback
 * @returns Credentials object with access_token and refresh_token
 * @throws Error if exchange fails
 */
export async function exchangeCodeForToken(authCode: string): Promise<StoredCredentials> {
  const client = createOAuth2Client();

  try {
    const { tokens } = await client.getToken(authCode);

    if (!tokens.access_token) {
      throw new Error("No access token in response");
    }

    const credentials: StoredCredentials = {
      access_token: tokens.access_token,
      token_type: tokens.token_type || "Bearer",
      scope: tokens.scope ?? undefined,
      expiry_date: tokens.expiry_date ?? undefined,
      refresh_token: tokens.refresh_token ?? undefined,
    };

    if (!credentials.refresh_token) {
      console.warn(
        "Warning: No refresh token received. " +
          "This may happen if:\n" +
          "  - User previously granted permission (no new consent)\n" +
          "  - access_type was not set to 'offline'\n\n" +
          "To fix: Delete your Google account's app permissions and try again:\n" +
          "  1. Go to https://myaccount.google.com/permissions\n" +
          "  2. Find and remove this app\n" +
          "  3. Call generateAuthUrl() again to re-authorize"
      );
    }

    return credentials;
  } catch (error) {
    throw new Error(
      `Failed to exchange authorization code: ${
        error instanceof Error ? error.message : String(error)
      }\n` +
        "Check that the code is valid and hasn't expired (codes are valid for 10 minutes)."
    );
  }
}

/**
 * Validates that a refresh token is valid by attempting to refresh it
 * Useful for checking configuration on startup
 * @param refreshToken - Token to validate
 * @returns true if token is valid, false otherwise
 */
export async function validateRefreshToken(refreshToken: string): Promise<boolean> {
  const client = createOAuth2Client();
  client.setCredentials({
    refresh_token: refreshToken,
  });

  try {
    await client.refreshAccessToken();
    return true;
  } catch {
    return false;
  }
}
