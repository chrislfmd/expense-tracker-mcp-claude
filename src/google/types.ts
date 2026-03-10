/**
 * Google Sheets API specific types and interfaces
 */

import { OAuth2Client, Credentials } from "google-auth-library";

export interface OAuth2ClientConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface StoredCredentials extends Credentials {
  refresh_token?: string;
  expiry_date?: number;
  access_token: string;
  token_type: string;
  scope?: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  properties: {
    title: string;
    locale: string;
    autoRecalc: string;
    timeZone: string;
    defaultFormat: Record<string, unknown>;
  };
  sheets: SheetProperties[];
}

export interface SheetProperties {
  sheetId: number;
  title: string;
  index: number;
  sheetType: string;
  gridProperties: {
    rowCount: number;
    columnCount: number;
  };
}

export interface BatchUpdateRequest {
  spreadsheetId: string;
  requests: Request[];
}

export interface Request {
  updateCells?: {
    range: GridRange;
    rows: RowData[];
    fields: string;
  };
  appendCells?: {
    sheetId: number;
    rows: RowData[];
    fields: string;
  };
  updateSheetProperties?: {
    properties: SheetUpdateProperties;
    fields: string;
  };
}

export interface GridRange {
  sheetId: number;
  startRowIndex?: number;
  endRowIndex?: number;
  startColumnIndex?: number;
  endColumnIndex?: number;
}

export interface RowData {
  values?: CellData[];
}

export interface CellData {
  userEnteredValue?: CellValue;
  userEnteredFormat?: CellFormat;
}

export interface CellValue {
  stringValue?: string;
  numberValue?: number;
  boolValue?: boolean;
  formulaValue?: string;
}

export interface CellFormat {
  numberFormat?: {
    type: string;
    pattern: string;
  };
  textFormat?: {
    bold?: boolean;
    italic?: boolean;
    fontSize?: number;
    foregroundColor?: Color;
  };
}

export interface Color {
  red?: number;
  green?: number;
  blue?: number;
  alpha?: number;
}

export interface SheetUpdateProperties {
  sheetId: number;
  title?: string;
  index?: number;
  gridProperties?: {
    rowCount?: number;
    columnCount?: number;
  };
}

export type AuthenticatedClient = OAuth2Client;
