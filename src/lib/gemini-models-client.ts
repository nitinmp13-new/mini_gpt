// Lightweight, client-safe list of available models. The server-side gemini.ts
// imports the SDK and reads process.env, so it cannot be imported by client components.

export const GEMINI_MODELS = [
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash · fastest" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro · smartest" },
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash · legacy" },
] as const;

export type GeminiModelId = (typeof GEMINI_MODELS)[number]["id"];
