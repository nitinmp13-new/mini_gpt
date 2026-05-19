import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents, connections, customSkills } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import { CONNECTORS } from "@/lib/connectors";
import { SKILLS } from "@/lib/skills";
import { AgentEditor } from "../../_components/agent-editor";

export default async function EditAgentPage({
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

  const myConns = await db
    .select({ connectorId: connections.connectorId })
    .from(connections)
    .where(eq(connections.userId, session.user.id));
  const connected = new Set(myConns.map((c) => c.connectorId));

  const myCustom = await db
    .select()
    .from(customSkills)
    .where(eq(customSkills.userId, session.user.id))
    .orderBy(desc(customSkills.updatedAt));

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <AgentEditor
        agent={{
          id: agent.id,
          name: agent.name,
          description: agent.description ?? "",
          systemPrompt: agent.systemPrompt,
          model: agent.model,
          emoji: agent.emoji,
          connectors: agent.connectors,
          skills: agent.skills,
          customSkills: agent.customSkills,
          conversationStarters: agent.conversationStarters,
        }}
        connectors={CONNECTORS.map((c) => ({
          id: c.id,
          name: c.name,
          brand: c.brand,
          description: c.description,
          stub: c.stub,
          connected: connected.has(c.id),
        }))}
        skills={SKILLS.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          requiredConnectors: s.requiredConnectors,
          stub: s.stub,
        }))}
        customSkills={myCustom.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          domain: s.domain,
          opCount: s.operations.length,
          source: s.source,
        }))}
      />
    </div>
  );
}
