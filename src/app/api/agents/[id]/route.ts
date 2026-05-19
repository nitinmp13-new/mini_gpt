import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents } from "@/db/schema";
import { and, eq } from "drizzle-orm";

const Patch = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(500).optional(),
  systemPrompt: z.string().max(8000).optional(),
  model: z.string().optional(),
  connectors: z.array(z.string()).optional(),
  skills: z.array(z.string()).optional(),
  customSkills: z.array(z.string()).optional(),
  conversationStarters: z.array(z.string().max(200)).max(6).optional(),
  emoji: z.string().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "invalid body", details: parsed.error.flatten() },
      { status: 400 }
    );

  const [row] = await db
    .update(agents)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(agents.id, id), eq(agents.userId, session.user.id)))
    .returning();
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ agent: row });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  await db
    .delete(agents)
    .where(and(eq(agents.id, id), eq(agents.userId, session.user.id)));
  return NextResponse.json({ ok: true });
}
