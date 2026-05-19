import type { ConnectorCredentials } from "../connectors/types";

export type SkillParamSchema = {
  /** OpenAPI-ish JSON schema fragment. Gemini wants type+properties+required. */
  type: "object";
  properties: Record<
    string,
    {
      type: "string" | "number" | "boolean" | "array";
      description: string;
      items?: { type: "string" | "number" };
    }
  >;
  required?: string[];
};

export interface SkillContext {
  /** Available connector credentials, keyed by connector id. */
  creds: Record<string, ConnectorCredentials>;
}

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  /** Connector ids this skill needs to do real work. */
  requiredConnectors: string[];
  parameters: SkillParamSchema;
  stub: boolean;
  run: (ctx: SkillContext, args: Record<string, unknown>) => Promise<unknown>;
}
