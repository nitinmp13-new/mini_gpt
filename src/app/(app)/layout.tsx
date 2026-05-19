import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents, threads } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { Sidebar } from "./_components/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/signin");

  const userId = session.user.id;
  const agentList = await db
    .select()
    .from(agents)
    .where(eq(agents.userId, userId))
    .orderBy(desc(agents.updatedAt));

  const threadList = await db
    .select()
    .from(threads)
    .where(eq(threads.userId, userId))
    .orderBy(desc(threads.updatedAt))
    .limit(50);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <Sidebar
          user={{
            name: session.user.name ?? null,
            email: session.user.email ?? null,
            image: session.user.image ?? null,
          }}
          agents={agentList.map((a) => ({
            id: a.id,
            name: a.name,
            emoji: a.emoji,
          }))}
          threads={threadList.map((t) => ({
            id: t.id,
            title: t.title,
            agentId: t.agentId,
          }))}
        />
        <main className="flex min-w-0 flex-1 flex-col">{children}</main>
      </div>
    </TooltipProvider>
  );
}
