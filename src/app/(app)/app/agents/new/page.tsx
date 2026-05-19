import { auth } from "@/auth";
import { db } from "@/lib/db";
import { connections, customSkills } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { AgentWizard } from "../_components/agent-wizard";
import { CONNECTORS } from "@/lib/connectors";
import { SKILLS } from "@/lib/skills";

export default async function NewAgentPage() {
  const session = await auth();
  if (!session?.user) return null;

  const myConns = await db
    .select({ connectorId: connections.connectorId })
    .from(connections)
    .where(eq(connections.userId, session.user.id));

  const myCustom = await db
    .select()
    .from(customSkills)
    .where(eq(customSkills.userId, session.user.id))
    .orderBy(desc(customSkills.updatedAt));

  const connectedIds = new Set(myConns.map((c) => c.connectorId));

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <AgentWizard
        connectors={CONNECTORS.map((c) => ({
          id: c.id,
          name: c.name,
          brand: c.brand,
          description: c.description,
          stub: c.stub,
          connected: connectedIds.has(c.id),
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
