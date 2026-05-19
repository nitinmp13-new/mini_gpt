import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents } from "@/db/schema";

const Body = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(500).optional().default(""),
  systemPrompt: z.string().max(8000).optional().default(""),
  model: z.string().default("gemini-2.5-flash"),
  connectors: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  customSkills: z.array(z.string()).default([]),
  conversationStarters: z.array(z.string().max(200)).max(6).default([]),
  emoji: z.string().default("🤖"),
});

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

  const [row] = await db
    .insert(agents)
    .values({ ...parsed.data, userId: session.user.id })
    .returning();
  return NextResponse.json({ agent: row });
}
