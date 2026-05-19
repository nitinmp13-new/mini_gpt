import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents, threads } from "@/db/schema";
import { and, eq } from "drizzle-orm";

const Body = z.object({
  agentId: z.string().uuid(),
  title: z.string().max(120).optional(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "invalid body" }, { status: 400 });

  // Verify ownership of the agent.
  const [agent] = await db
    .select()
    .from(agents)
    .where(
      and(eq(agents.id, parsed.data.agentId), eq(agents.userId, session.user.id))
    );
  if (!agent) return NextResponse.json({ error: "agent not found" }, { status: 404 });

  const [t] = await db
    .insert(threads)
    .values({
      userId: session.user.id,
      agentId: parsed.data.agentId,
      title: parsed.data.title ?? "New chat",
    })
    .returning();
  return NextResponse.json({ thread: t });
}
