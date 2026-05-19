import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { connections } from "@/db/schema";
import { encrypt } from "@/lib/crypto";
import { getConnector } from "@/lib/connectors";
import { githubVerify } from "@/lib/connectors/github";
import { notionVerify } from "@/lib/connectors/notion";
import { and, eq } from "drizzle-orm";

const Body = z.object({
  connectorId: z.string().min(1),
  label: z.string().optional(),
  credentials: z.record(z.string()),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "invalid body", details: parsed.error.flatten() },
      { status: 400 }
    );

  const def = getConnector(parsed.data.connectorId);
  if (!def) return NextResponse.json({ error: "unknown connector" }, { status: 404 });

  let metadata: Record<string, unknown> = {};

  // Verify real connectors' credentials on save.
  if (def.id === "github" && !def.stub) {
    try {
      const v = await githubVerify(parsed.data.credentials);
      metadata = { login: v.login, avatar: v.avatar };
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "verification failed" },
        { status: 400 }
      );
    }
  } else if (def.id === "notion" && !def.stub) {
    try {
      const v = await notionVerify(parsed.data.credentials);
      metadata = { integration: v.name, workspace: v.workspaceName };
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "verification failed" },
        { status: 400 }
      );
    }
  }

  const credentialsEnc = encrypt(JSON.stringify(parsed.data.credentials));

  // Upsert by (userId, connectorId)
  const existing = await db
    .select()
    .from(connections)
    .where(
      and(
        eq(connections.userId, session.user.id),
        eq(connections.connectorId, def.id)
      )
    );

  if (existing.length > 0) {
    const [row] = await db
      .update(connections)
      .set({ credentialsEnc, metadata, label: parsed.data.label ?? def.name, isStub: def.stub })
      .where(eq(connections.id, existing[0].id))
      .returning();
    return NextResponse.json({ connection: row });
  }

  const [row] = await db
    .insert(connections)
    .values({
      userId: session.user.id,
      connectorId: def.id,
      label: parsed.data.label ?? def.name,
      credentialsEnc,
      metadata,
      isStub: def.stub,
    })
    .returning();
  return NextResponse.json({ connection: row });
}
