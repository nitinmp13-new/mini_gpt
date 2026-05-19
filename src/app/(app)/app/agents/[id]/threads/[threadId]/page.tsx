import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents, threads, messages } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { ChatThread } from "../../../_components/chat-thread";

export default async function ThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; threadId: string }>;
  searchParams: Promise<{ prefill?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  const { id: agentId, threadId } = await params;
  const { prefill } = await searchParams;

  const [agent] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, agentId), eq(agents.userId, session.user.id)));
  if (!agent) notFound();

  const [thread] = await db
    .select()
    .from(threads)
    .where(and(eq(threads.id, threadId), eq(threads.agentId, agentId)));
  if (!thread) notFound();

  const history = await db
    .select()
    .from(messages)
    .where(eq(messages.threadId, threadId))
    .orderBy(asc(messages.createdAt));

  return (
    <ChatThread
      agent={{
        id: agent.id,
        name: agent.name,
        emoji: agent.emoji,
        model: agent.model,
      }}
      threadId={thread.id}
      prefill={prefill}
      initialMessages={history.map((m) => ({
        id: m.id,
        role: m.role,
        parts: m.parts,
      }))}
    />
  );
}
