import {
  GoogleGenerativeAI,
  type Content,
  type Part,
  type FunctionDeclaration,
  type Tool,
  SchemaType,
} from "@google/generative-ai";
import { env } from "./env";
import type { SkillDef } from "./skills/types";
import type { MessagePart } from "@/db/schema";

export const GEMINI_MODELS = [
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
] as const;

export function getGeminiClient() {
  return new GoogleGenerativeAI(env().GEMINI_API_KEY);
}

function paramTypeToSchemaType(t: string): SchemaType {
  switch (t) {
    case "string":
      return SchemaType.STRING;
    case "number":
      return SchemaType.NUMBER;
    case "boolean":
      return SchemaType.BOOLEAN;
    case "array":
      return SchemaType.ARRAY;
    case "object":
      return SchemaType.OBJECT;
    default:
      return SchemaType.STRING;
  }
}

export function skillsToTools(skills: SkillDef[]): Tool[] {
  if (skills.length === 0) return [];
  const declarations: FunctionDeclaration[] = skills.map((s) => ({
    name: s.id,
    description: s.description,
    parameters: {
      type: SchemaType.OBJECT,
      properties: Object.fromEntries(
        Object.entries(s.parameters.properties).map(([k, v]) => [
          k,
          {
            type: paramTypeToSchemaType(v.type),
            description: v.description,
            ...(v.items
              ? { items: { type: paramTypeToSchemaType(v.items.type) } }
              : {}),
          },
        ])
      ),
      required: s.parameters.required ?? [],
    },
  }));
  return [{ functionDeclarations: declarations }];
}

// ---------------------------------------------------------------
// Convert our stored Message[] (role + MessagePart[]) into Gemini Content[].
//
// Gemini convention:
//   • A "model" turn can contain text + functionCall parts.
//   • Tool results are sent back as a "user"-role turn whose parts are
//     functionResponse entries.
// ---------------------------------------------------------------

export function partsToContents(
  history: Array<{ role: string; parts: MessagePart[] }>
): Content[] {
  const contents: Content[] = [];

  for (const m of history) {
    if (m.role === "tool") {
      // Each tool_result becomes its own functionResponse part inside a single user turn.
      const fnParts: Part[] = [];
      for (const p of m.parts) {
        if (p.kind === "tool_result") {
          fnParts.push({
            functionResponse: {
              name: p.name,
              response:
                typeof p.result === "object" && p.result !== null
                  ? (p.result as Record<string, unknown>)
                  : { value: p.result },
            },
          });
        }
      }
      if (fnParts.length > 0) contents.push({ role: "user", parts: fnParts });
      continue;
    }

    const role =
      m.role === "assistant" ? "model" : m.role === "user" ? "user" : null;
    if (!role) continue;

    const geminiParts: Part[] = [];
    for (const p of m.parts) {
      if (p.kind === "text" && p.text) {
        geminiParts.push({ text: p.text });
      } else if (p.kind === "tool_call") {
        geminiParts.push({
          functionCall: { name: p.name, args: p.args ?? {} },
        });
      } else if (p.kind === "tool_result") {
        // Stored on the assistant message — emit as a separate user turn (Gemini convention).
        contents.push({
          role: "user",
          parts: [
            {
              functionResponse: {
                name: p.name,
                response:
                  typeof p.result === "object" && p.result !== null
                    ? (p.result as Record<string, unknown>)
                    : { value: p.result },
              },
            },
          ],
        });
      }
    }
    if (geminiParts.length > 0) contents.push({ role, parts: geminiParts });
  }
  return contents;
}
