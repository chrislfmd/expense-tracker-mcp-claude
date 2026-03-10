/**
 * Configuration management with Zod validation
 */

import { z } from "zod";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Define the configuration schema with validation
const configSchema = z.object({
  googleClientId: z
    .string()
    .min(1, "GOOGLE_CLIENT_ID is required")
    .describe("Google OAuth Client ID"),
  googleClientSecret: z
    .string()
    .min(1, "GOOGLE_CLIENT_SECRET is required")
    .describe("Google OAuth Client Secret"),
  googleRedirectUri: z
    .string()
    .min(1, "GOOGLE_REDIRECT_URI is required")
    .url("GOOGLE_REDIRECT_URI must be a valid URL")
    .describe("Google OAuth Redirect URI"),
  googleRefreshToken: z
    .string()
    .optional()
    .describe("Google OAuth Refresh Token (optional, obtained after first auth)"),
  googleSpreadsheetId: z
    .string()
    .optional()
    .describe("Google Spreadsheet ID (optional, set after sheet creation)"),
  defaultParticipants: z
    .string()
    .min(1, "DEFAULT_PARTICIPANTS is required")
    .transform((val) => val.split(",").map((p) => p.trim()))
    .describe("Comma-separated list of participant names"),
  defaultCurrency: z
    .string()
    .default("USD")
    .describe("Default currency code"),
  serverName: z
    .string()
    .default("expense-tracker-mcp")
    .describe("MCP server name"),
  serverVersion: z
    .string()
    .default("1.0.0")
    .describe("MCP server version"),
});

type ConfigType = z.infer<typeof configSchema>;

/**
 * Loads and validates configuration from environment variables
 * Throws descriptive error if required variables are missing
 */
export function loadConfig(): ConfigType {
  try {
    const rawConfig = {
      googleClientId: process.env.GOOGLE_CLIENT_ID,
      googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
      googleRedirectUri: process.env.GOOGLE_REDIRECT_URI,
      googleRefreshToken: process.env.GOOGLE_REFRESH_TOKEN,
      googleSpreadsheetId: process.env.GOOGLE_SPREADSHEET_ID,
      defaultParticipants: process.env.DEFAULT_PARTICIPANTS,
      defaultCurrency: process.env.DEFAULT_CURRENCY,
      serverName: process.env.SERVER_NAME,
      serverVersion: process.env.SERVER_VERSION,
    };

    const config = configSchema.parse(rawConfig);
    return config;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.errors
        .map((err) => err.path.join(".").toUpperCase())
        .filter((name) => !process.env[name]);

      if (missingVars.length > 0) {
        console.error("\nMissing required environment variables:");
        missingVars.forEach((varName) => {
          console.error(`  - ${varName}`);
        });
        console.error("\nCreate a .env file with the required variables.");
        console.error("See .env.example for the template.\n");
      } else {
        console.error("\nConfiguration validation error:");
        error.errors.forEach((err) => {
          console.error(`  ${err.path.join(".")}: ${err.message}`);
        });
      }
      process.exit(1);
    }
    throw error;
  }
}

// Singleton instance
let configInstance: ConfigType | null = null;

/**
 * Get the configuration instance (lazy-loaded)
 */
export function getConfig(): ConfigType {
  if (!configInstance) {
    configInstance = loadConfig();
  }
  return configInstance;
}

export type { ConfigType };
