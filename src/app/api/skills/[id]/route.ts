import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { customSkills } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  await db
    .delete(customSkills)
    .where(
      and(eq(customSkills.id, id), eq(customSkills.userId, session.user.id))
    );
  return NextResponse.json({ ok: true });
}
