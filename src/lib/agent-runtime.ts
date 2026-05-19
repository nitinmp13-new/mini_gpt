import "server-only";
import { db } from "./db";
import {
  connections,
  customSkills,
  type Agent,
  type CustomSkillAuth,
} from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { decrypt } from "./crypto";
import { getSkill } from "./skills";
import { customSkillToSkillDefs } from "./skills/runner";
import type { SkillContext, SkillDef } from "./skills/types";

export async function loadAgentSkillsAndCreds(agent: Agent): Promise<{
  skills: SkillDef[];
  ctx: SkillContext;
}> {
  // Built-in skills enabled on the agent.
  const builtIn = (agent.skills ?? [])
    .map((id) => getSkill(id))
    .filter((s): s is SkillDef => Boolean(s));

  // Custom skills enabled on the agent (each can expand into multiple operations).
  let custom: SkillDef[] = [];
  const customIds = agent.customSkills ?? [];
  if (customIds.length > 0) {
    const rows = await db
      .select()
      .from(customSkills)
      .where(
        and(
          eq(customSkills.userId, agent.userId),
          inArray(customSkills.id, customIds)
        )
      );
    for (const r of rows) {
      let auth: CustomSkillAuth = { type: "none" };
      try {
        if (r.authEnc) auth = JSON.parse(decrypt(r.authEnc)) as CustomSkillAuth;
      } catch {
        // fall through with no auth
      }
      custom = custom.concat(customSkillToSkillDefs(r, auth));
    }
  }

  // Decrypt connector credentials matching enabled connectors.
  const enabledConnectorIds = new Set(agent.connectors ?? []);
  const userConns = await db
    .select()
    .from(connections)
    .where(eq(connections.userId, agent.userId));

  const creds: SkillContext["creds"] = {};
  for (const c of userConns) {
    if (!enabledConnectorIds.has(c.connectorId)) continue;
    try {
      creds[c.connectorId] = JSON.parse(decrypt(c.credentialsEnc));
    } catch {
      // skip — skill will report "not connected"
    }
  }

  return { skills: [...builtIn, ...custom], ctx: { creds } };
}

export async function getOwnedConnection(
  userId: string,
  connectorId: string
): Promise<{ id: string; creds: Record<string, string> } | null> {
  const [row] = await db
    .select()
    .from(connections)
    .where(
      and(eq(connections.userId, userId), eq(connections.connectorId, connectorId))
    )
    .limit(1);
  if (!row) return null;
  try {
    return { id: row.id, creds: JSON.parse(decrypt(row.credentialsEnc)) };
  } catch {
    return null;
  }
}
