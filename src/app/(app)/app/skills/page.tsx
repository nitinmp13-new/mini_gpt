import { auth } from "@/auth";
import { db } from "@/lib/db";
import { customSkills } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { Wrench, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateSkillDialog } from "./_components/create-skill-dialog";
import { DeleteSkillButton } from "./_components/delete-skill-button";

export default async function SkillsPage() {
  const session = await auth();
  if (!session?.user) return null;

  const mySkills = await db
    .select()
    .from(customSkills)
    .where(eq(customSkills.userId, session.user.id))
    .orderBy(desc(customSkills.updatedAt));

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Skills</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload custom tools your agents can call. Use the simple form for a
            single endpoint, or paste an OpenAPI 3.x spec for multiple operations
            at once (like ChatGPT&apos;s Actions).
          </p>
        </div>
        <CreateSkillDialog />
      </header>

      {mySkills.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Wrench className="h-8 w-8 text-muted-foreground" />
            <div className="text-sm text-muted-foreground">
              No custom skills yet. Click <strong>Create skill</strong> to add one.
            </div>
            <CreateSkillDialog />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {mySkills.map((s) => (
            <Card key={s.id} className="border-border/60">
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Wrench className="h-4 w-4 shrink-0" />
                      <h3 className="truncate font-medium">{s.name}</h3>
                      <Badge variant="outline" className="text-[10px]">
                        {s.source}
                      </Badge>
                    </div>
                    {s.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {s.description}
                      </p>
                    )}
                  </div>
                  <DeleteSkillButton id={s.id} name={s.name} />
                </div>

                {s.domain && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ExternalLink className="h-3 w-3" />
                    {s.domain}
                  </div>
                )}

                <div className="flex flex-wrap gap-1">
                  {s.operations.slice(0, 5).map((op) => (
                    <Badge key={op.name} className="text-[10px]">
                      {op.method} {op.name}
                    </Badge>
                  ))}
                  {s.operations.length > 5 && (
                    <Badge variant="secondary" className="text-[10px]">
                      +{s.operations.length - 5} more
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
