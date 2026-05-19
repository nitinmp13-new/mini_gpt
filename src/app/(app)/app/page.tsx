import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AppHome() {
  const session = await auth();
  if (!session?.user) return null;

  const myAgents = await db
    .select()
    .from(agents)
    .where(eq(agents.userId, session.user.id))
    .orderBy(desc(agents.updatedAt));

  if (myAgents.length === 0) {
    return (
      <div className="grid flex-1 place-items-center px-6">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-foreground text-background">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-semibold">Welcome to your workspace</h1>
          <p className="mt-2 text-muted-foreground">
            Create your first AI agent. Pick a model, connect tools like GitHub, and add skills.
          </p>
          <Button asChild size="lg" className="mt-6">
            <Link href="/app/agents/new">
              <Plus className="h-4 w-4" />
              Create your first agent
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your agents</h1>
          <p className="text-sm text-muted-foreground">
            Click an agent to start chatting, or create a new one.
          </p>
        </div>
        <Button asChild>
          <Link href="/app/agents/new">
            <Plus className="h-4 w-4" />
            New agent
          </Link>
        </Button>
      </header>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {myAgents.map((a) => (
          <Link key={a.id} href={`/app/agents/${a.id}`}>
            <Card className="h-full transition-colors hover:border-foreground/40">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-muted text-xl">
                    {a.emoji}
                  </div>
                  <CardTitle className="text-base">{a.name}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {a.description ?? "No description yet."}
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  {a.skills.slice(0, 3).map((s) => (
                    <span
                      key={s}
                      className="rounded-full bg-muted px-2 py-0.5 text-foreground"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
