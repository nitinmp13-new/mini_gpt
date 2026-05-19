import { auth } from "@/auth";
import { db } from "@/lib/db";
import { connections } from "@/db/schema";
import { eq } from "drizzle-orm";
import { CONNECTORS } from "@/lib/connectors";
import { ConnectorCard } from "./_components/connector-card";

export default async function ConnectionsPage() {
  const session = await auth();
  if (!session?.user) return null;

  const myConns = await db
    .select()
    .from(connections)
    .where(eq(connections.userId, session.user.id));

  const byId = new Map(myConns.map((c) => [c.connectorId, c] as const));

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Connections</h1>
        <p className="text-sm text-muted-foreground">
          Connect the tools your agents will use. Credentials are encrypted at rest.
        </p>
      </header>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CONNECTORS.map((c) => {
          const existing = byId.get(c.id);
          return (
            <ConnectorCard
              key={c.id}
              connector={c}
              connection={
                existing
                  ? {
                      id: existing.id,
                      label: existing.label,
                      metadata: existing.metadata,
                    }
                  : null
              }
            />
          );
        })}
      </div>
    </div>
  );
}
