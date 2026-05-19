export type AuthFieldType = "text" | "password";

export type AuthField = {
  name: string;
  label: string;
  type: AuthFieldType;
  placeholder?: string;
  required?: boolean;
  helpText?: string;
  helpUrl?: string;
};

export interface ConnectorDef {
  id: string;
  name: string;
  brand: string; // short brand string used for logo color etc.
  description: string;
  category: "code" | "comms" | "docs" | "email" | "tickets";
  authType: "pat" | "oauth" | "stub";
  authFields: AuthField[];
  /** Marks a UI-only stub that doesn't actually authenticate yet. */
  stub: boolean;
}

export type ConnectorCredentials = Record<string, string>;

export interface ConnectorClient {
  /** Implementations are connector-specific; see github.ts. */
  [k: string]: unknown;
}
