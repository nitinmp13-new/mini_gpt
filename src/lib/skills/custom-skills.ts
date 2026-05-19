import yaml from "js-yaml";
import type { NormalizedOperation } from "@/db/schema";

// ---------------------------------------------------------------
// Form-shape custom skill
// ---------------------------------------------------------------

export type FormSkillInput = {
  name: string;
  description: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  url: string;
  parameters?: Array<{
    name: string;
    in: "query" | "path" | "header" | "body";
    type: "string" | "number" | "boolean";
    description?: string;
    required?: boolean;
  }>;
  headers?: Record<string, string>;
};

export function normalizeFormSkill(input: FormSkillInput): NormalizedOperation[] {
  const props: NormalizedOperation["parameters"]["properties"] = {};
  const required: string[] = [];
  for (const p of input.parameters ?? []) {
    props[p.name] = {
      type: p.type,
      description: p.description,
      in: p.in,
    };
    if (p.required) required.push(p.name);
  }
  return [
    {
      name: sanitizeFunctionName(input.name),
      description: input.description || `Call ${input.method} ${input.url}`,
      method: input.method,
      urlTemplate: input.url,
      parameters: { type: "object", properties: props, required },
      staticHeaders: input.headers ?? {},
    },
  ];
}

// ---------------------------------------------------------------
// OpenAPI 3.x normalizer
// ---------------------------------------------------------------

type OpenAPIDoc = {
  servers?: Array<{ url: string }>;
  paths?: Record<string, Record<string, OpenAPIOperation>>;
};

type OpenAPIOperation = {
  operationId?: string;
  summary?: string;
  description?: string;
  parameters?: Array<{
    name: string;
    in: "query" | "path" | "header" | "cookie";
    required?: boolean;
    description?: string;
    schema?: { type?: string };
  }>;
  requestBody?: {
    content?: {
      "application/json"?: {
        schema?: {
          type?: string;
          properties?: Record<
            string,
            { type?: string; description?: string }
          >;
          required?: string[];
        };
      };
    };
  };
};

export function parseSpec(text: string): OpenAPIDoc {
  // Try JSON first; fall back to YAML.
  try {
    return JSON.parse(text) as OpenAPIDoc;
  } catch {
    const parsed = yaml.load(text);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Spec is neither valid JSON nor valid YAML");
    }
    return parsed as OpenAPIDoc;
  }
}

const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

export function normalizeOpenAPI(text: string): NormalizedOperation[] {
  const doc = parseSpec(text);
  const baseUrl = doc.servers?.[0]?.url ?? "";
  if (!baseUrl) throw new Error("Spec must declare at least one server URL");

  const ops: NormalizedOperation[] = [];
  for (const [path, methods] of Object.entries(doc.paths ?? {})) {
    for (const [method, op] of Object.entries(methods)) {
      if (!HTTP_METHODS.has(method.toLowerCase())) continue;
      const opObj = op as OpenAPIOperation;
      const opId =
        opObj.operationId ??
        `${method}${path.replace(/[^a-zA-Z0-9]+/g, "_")}`.replace(/_+$/, "");
      const description =
        opObj.description || opObj.summary || `Call ${method.toUpperCase()} ${path}`;

      const props: NormalizedOperation["parameters"]["properties"] = {};
      const required: string[] = [];

      for (const p of opObj.parameters ?? []) {
        if (p.in === "cookie") continue; // skip cookies; out of scope
        const t = (p.schema?.type ?? "string") as "string" | "number" | "boolean";
        props[p.name] = {
          type: t === "string" || t === "number" || t === "boolean" ? t : "string",
          description: p.description,
          in: p.in,
        };
        if (p.required) required.push(p.name);
      }

      const body = opObj.requestBody?.content?.["application/json"]?.schema;
      if (body?.properties) {
        for (const [name, schema] of Object.entries(body.properties)) {
          const t = (schema.type ?? "string") as "string" | "number" | "boolean";
          props[name] = {
            type: t === "string" || t === "number" || t === "boolean" ? t : "string",
            description: schema.description,
            in: "body",
          };
        }
        for (const r of body.required ?? []) {
          if (!required.includes(r)) required.push(r);
        }
      }

      ops.push({
        name: sanitizeFunctionName(opId),
        description,
        method: method.toUpperCase() as NormalizedOperation["method"],
        urlTemplate: joinUrl(baseUrl, path),
        parameters: { type: "object", properties: props, required },
        staticHeaders: { Accept: "application/json" },
      });
    }
  }
  if (ops.length === 0) throw new Error("Spec contains no operations");
  return ops;
}

function joinUrl(base: string, path: string): string {
  return base.replace(/\/$/, "") + (path.startsWith("/") ? path : "/" + path);
}

// Gemini function names: ^[a-zA-Z_][a-zA-Z0-9_-]*$
export function sanitizeFunctionName(s: string): string {
  let n = s.replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!/^[a-zA-Z_]/.test(n)) n = "op_" + n;
  return n.slice(0, 64);
}

export function extractDomain(ops: NormalizedOperation[]): string {
  const first = ops[0]?.urlTemplate;
  if (!first) return "";
  try {
    return new URL(first.replace(/\{[^}]+\}/g, "x")).host;
  } catch {
    return "";
  }
}
