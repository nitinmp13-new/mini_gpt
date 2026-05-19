import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents, threads } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import { MessageSquare, Settings, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NewChatButton } from "../_components/new-chat-button";
import { StarterChips } from "../_components/starter-chips";
import { formatRelativeTime } from "@/lib/utils";

export default async function AgentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  const { id } = await params;

  const [agent] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.userId, session.user.id)));
  if (!agent) notFound();

  const agentThreads = await db
    .select()
    .from(threads)
    .where(eq(threads.agentId, id))
    .orderBy(desc(threads.updatedAt));

  const starters = agent.conversationStarters ?? [];

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-xl bg-muted text-3xl">
            {agent.emoji}
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{agent.name}</h1>
            {agent.description && (
              <p className="mt-1 text-sm text-muted-foreground">
                {agent.description}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {agent.model}
              </Badge>
              {agent.skills.map((s) => (
                <Badge key={s} className="text-[10px]">
                  {s}
                </Badge>
              ))}
              {(agent.customSkills ?? []).map((s) => (
                <Badge key={s} className="text-[10px]">
                  custom
                </Badge>
              ))}
              {agent.connectors.map((c) => (
                <Badge key={c} variant="secondary" className="text-[10px]">
                  {c}
                </Badge>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/app/agents/${agent.id}/edit`}>
              <Settings className="h-3.5 w-3.5" /> Edit
            </Link>
          </Button>
          <NewChatButton agentId={agent.id} />
        </div>
      </header>

      {starters.length > 0 && (
        <section className="mb-8">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <Lightbulb className="h-3 w-3" /> Try this
          </div>
          <StarterChips agentId={agent.id} starters={starters} />
        </section>
      )}

      <h2 className="mb-3 text-sm font-medium text-muted-foreground">
        Recent chats
      </h2>
      {agentThreads.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <MessageSquare className="h-8 w-8 text-muted-foreground" />
            <div className="text-sm text-muted-foreground">
              No chats yet. Start one below.
            </div>
            <NewChatButton agentId={agent.id} />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {agentThreads.map((t) => (
            <Link
              key={t.id}
              href={`/app/agents/${agent.id}/threads/${t.id}`}
              className="flex items-center justify-between rounded-md border px-4 py-3 hover:bg-accent/40"
            >
              <span className="truncate text-sm">{t.title}</span>
              <span className="text-xs text-muted-foreground">
                {formatRelativeTime(t.updatedAt)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
