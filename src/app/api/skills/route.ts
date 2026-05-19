import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { customSkills, type CustomSkillAuth } from "@/db/schema";
import { encrypt } from "@/lib/crypto";
import {
  normalizeFormSkill,
  normalizeOpenAPI,
  extractDomain,
} from "@/lib/skills/custom-skills";

const AuthZ = z.discriminatedUnion("type", [
  z.object({ type: z.literal("none") }),
  z.object({
    type: z.literal("api_key"),
    headerName: z.string().min(1).default("Authorization"),
    prefix: z.string().default("Bearer "),
    value: z.string().min(1),
  }),
]);

const FormSkillZ = z.object({
  kind: z.literal("form"),
  name: z.string().min(1).max(80),
  description: z.string().max(500).default(""),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  url: z.string().url(),
  parameters: z
    .array(
      z.object({
        name: z.string().min(1),
        in: z.enum(["query", "path", "header", "body"]),
        type: z.enum(["string", "number", "boolean"]),
        description: z.string().optional(),
        required: z.boolean().optional(),
      })
    )
    .optional(),
  headers: z.record(z.string()).optional(),
  auth: AuthZ.default({ type: "none" }),
});

const OpenAPISkillZ = z.object({
  kind: z.literal("openapi"),
  name: z.string().min(1).max(80),
  description: z.string().max(500).default(""),
  spec: z.string().min(1),
  auth: AuthZ.default({ type: "none" }),
});

const Body = z.discriminatedUnion("kind", [FormSkillZ, OpenAPISkillZ]);

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "invalid body", details: parsed.error.flatten() },
      { status: 400 }
    );

  try {
    let operations;
    let rawSpec: string;
    if (parsed.data.kind === "form") {
      operations = normalizeFormSkill({
        name: parsed.data.name,
        description: parsed.data.description,
        method: parsed.data.method,
        url: parsed.data.url,
        parameters: parsed.data.parameters,
        headers: parsed.data.headers,
      });
      rawSpec = JSON.stringify(parsed.data, null, 2);
    } else {
      operations = normalizeOpenAPI(parsed.data.spec);
      rawSpec = parsed.data.spec;
    }

    const authForStorage: CustomSkillAuth = parsed.data.auth;
    const authEnc = encrypt(JSON.stringify(authForStorage));

    const [row] = await db
      .insert(customSkills)
      .values({
        userId: session.user.id,
        name: parsed.data.name,
        description: parsed.data.description,
        source: parsed.data.kind,
        rawSpec,
        operations,
        domain: extractDomain(operations),
        authEnc,
      })
      .returning();
    return NextResponse.json({ skill: row });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "failed to save skill" },
      { status: 400 }
    );
  }
}
