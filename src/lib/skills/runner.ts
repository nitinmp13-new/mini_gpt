import type { CustomSkill, NormalizedOperation, CustomSkillAuth } from "@/db/schema";
import type { SkillDef } from "./types";

const MAX_RESPONSE_CHARS = 100_000;
const REQUEST_TIMEOUT_MS = 45_000;

/**
 * Turn a stored CustomSkill into one SkillDef per operation. The decrypted
 * auth is captured in the closure so the runner can attach it at call time.
 */
export function customSkillToSkillDefs(
  skill: CustomSkill,
  auth: CustomSkillAuth
): SkillDef[] {
  return skill.operations.map((op) => buildOpSkill(skill, op, auth));
}

function buildOpSkill(
  skill: CustomSkill,
  op: NormalizedOperation,
  auth: CustomSkillAuth
): SkillDef {
  return {
    id: op.name,
    name: op.name,
    description: `${op.description} (custom skill: ${skill.name})`,
    requiredConnectors: [],
    stub: false,
    parameters: {
      type: "object",
      properties: Object.fromEntries(
        Object.entries(op.parameters.properties).map(([k, v]) => [
          k,
          { type: v.type, description: v.description ?? "", items: v.items },
        ])
      ),
      required: op.parameters.required,
    },
    async run(_ctx, args) {
      return executeOperation(op, args, auth);
    },
  };
}

export async function executeOperation(
  op: NormalizedOperation,
  args: Record<string, unknown>,
  auth: CustomSkillAuth
): Promise<unknown> {
  // 1. Substitute path params.
  let url = op.urlTemplate;
  const usedKeys = new Set<string>();
  for (const [name, spec] of Object.entries(op.parameters.properties)) {
    if (spec.in === "path" && args[name] !== undefined) {
      url = url.replace(
        new RegExp(`\\{${name}\\}`, "g"),
        encodeURIComponent(String(args[name]))
      );
      usedKeys.add(name);
    }
  }

  // 2. Build query string.
  const qs = new URLSearchParams();
  for (const [name, spec] of Object.entries(op.parameters.properties)) {
    if (spec.in === "query" && args[name] !== undefined) {
      qs.set(name, String(args[name]));
      usedKeys.add(name);
    }
  }
  if ([...qs].length > 0) url += (url.includes("?") ? "&" : "?") + qs.toString();

  // 3. Build headers.
  const headers: Record<string, string> = { ...op.staticHeaders };
  for (const [name, spec] of Object.entries(op.parameters.properties)) {
    if (spec.in === "header" && args[name] !== undefined) {
      headers[name] = String(args[name]);
      usedKeys.add(name);
    }
  }
  if (auth.type === "api_key" && auth.value) {
    headers[auth.headerName] = `${auth.prefix ?? ""}${auth.value}`;
  }

  // 4. Build JSON body from the remaining body-param args.
  let body: string | undefined;
  if (op.method !== "GET") {
    const bodyObj: Record<string, unknown> = {};
    for (const [name, spec] of Object.entries(op.parameters.properties)) {
      if (spec.in === "body" && args[name] !== undefined) {
        bodyObj[name] = args[name];
        usedKeys.add(name);
      }
    }
    if (Object.keys(bodyObj).length > 0) {
      body = JSON.stringify(bodyObj);
      headers["Content-Type"] ??= "application/json";
    }
  }

  // 5. Execute with timeout.
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: op.method,
      headers,
      body,
      signal: controller.signal,
    });
    const text = await res.text();
    const truncated = text.length > MAX_RESPONSE_CHARS;
    const responseBody = truncated ? text.slice(0, MAX_RESPONSE_CHARS) : text;
    // Try to parse JSON for nicer LLM consumption.
    let parsed: unknown = responseBody;
    try {
      parsed = JSON.parse(responseBody);
    } catch {
      // leave as string
    }
    return {
      status: res.status,
      ok: res.ok,
      url,
      method: op.method,
      truncated,
      body: parsed,
    };
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      return { error: `Request timed out after ${REQUEST_TIMEOUT_MS / 1000}s`, url };
    }
    return {
      error: e instanceof Error ? e.message : String(e),
      url,
    };
  } finally {
    clearTimeout(t);
  }
}
