"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Trash2, Save, X, Plus, Wrench, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ConnectorLogo } from "@/components/connector-logo";
import { GEMINI_MODELS } from "@/lib/gemini-models-client";
import { cn } from "@/lib/utils";
import { CreateSkillDialog } from "../../skills/_components/create-skill-dialog";

type ConnectorOpt = {
  id: string;
  name: string;
  brand: string;
  description: string;
  stub: boolean;
  connected: boolean;
};

type SkillOpt = {
  id: string;
  name: string;
  description: string;
  requiredConnectors: string[];
  stub: boolean;
};

type CustomSkillOpt = {
  id: string;
  name: string;
  description: string;
  domain: string;
  opCount: number;
  source: "form" | "openapi";
};

type Agent = {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  model: string;
  emoji: string;
  connectors: string[];
  skills: string[];
  customSkills: string[];
  conversationStarters: string[];
};

export function AgentEditor({
  agent,
  connectors,
  skills,
  customSkills: initialCustomSkills,
}: {
  agent: Agent;
  connectors: ConnectorOpt[];
  skills: SkillOpt[];
  customSkills: CustomSkillOpt[];
}) {
  const [customSkills, setCustomSkills] = useState(initialCustomSkills);
  const router = useRouter();
  const [name, setName] = useState(agent.name);
  const [description, setDescription] = useState(agent.description);
  const [systemPrompt, setSystemPrompt] = useState(agent.systemPrompt);
  const [model, setModel] = useState(agent.model);
  const [emoji] = useState(agent.emoji);
  const [starters, setStarters] = useState<string[]>(
    agent.conversationStarters.length > 0 ? agent.conversationStarters : [""]
  );
  const [chosenConnectors, setChosenConnectors] = useState<Set<string>>(
    new Set(agent.connectors)
  );
  const [chosenSkills, setChosenSkills] = useState<Set<string>>(
    new Set(agent.skills)
  );
  const [chosenCustom, setChosenCustom] = useState<Set<string>>(
    new Set(agent.customSkills)
  );
  const [isPending, startTransition] = useTransition();

  function toggle<T>(set: Set<T>, v: T, setFn: (s: Set<T>) => void) {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    setFn(next);
  }

  function save() {
    startTransition(async () => {
      const cleanStarters = starters.map((s) => s.trim()).filter(Boolean);
      const res = await fetch(`/api/agents/${agent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          systemPrompt: systemPrompt.trim(),
          model,
          emoji,
          conversationStarters: cleanStarters,
          connectors: Array.from(chosenConnectors),
          skills: Array.from(chosenSkills),
          customSkills: Array.from(chosenCustom),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Save failed");
        return;
      }
      toast.success("Saved");
      router.push(`/app/agents/${agent.id}`);
      router.refresh();
    });
  }

  function remove() {
    if (!confirm(`Delete agent "${agent.name}"? This cannot be undone.`)) return;
    startTransition(async () => {
      const res = await fetch(`/api/agents/${agent.id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Agent deleted");
        router.push("/app");
        router.refresh();
      } else {
        toast.error("Delete failed");
      }
    });
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Edit agent</h1>
        <Button variant="destructive" size="sm" onClick={remove} disabled={isPending}>
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </Button>
      </header>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="desc">Description</Label>
            <Input
              id="desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="model">Model</Label>
            <select
              id="model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {GEMINI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="prompt">System instructions</Label>
            <Textarea
              id="prompt"
              rows={6}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold">Conversation starters</h2>
            <p className="text-sm text-muted-foreground">
              Up to 6 prompt suggestions shown on the agent&apos;s home screen.
            </p>
          </div>
          <div className="space-y-2">
            {starters.map((s, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  placeholder="e.g. Review this PR: <paste URL>"
                  value={s}
                  onChange={(e) =>
                    setStarters((arr) =>
                      arr.map((v, j) => (j === i ? e.target.value : v))
                    )
                  }
                />
                {starters.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setStarters((arr) => arr.filter((_, j) => j !== i))
                    }
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            {starters.length < 6 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStarters((arr) => [...arr, ""])}
              >
                <Plus className="h-3.5 w-3.5" /> Add starter
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold">Connectors</h2>
            <p className="text-sm text-muted-foreground">
              The tools this agent can use. Manage credentials on the Connections page.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {connectors.map((c) => {
              const on = chosenConnectors.has(c.id);
              const doToggle = () =>
                toggle(chosenConnectors, c.id, setChosenConnectors);
              return (
                <div
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  onClick={doToggle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      doToggle();
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-left",
                    on
                      ? "border-foreground/60 bg-accent"
                      : "border-border hover:bg-accent/40"
                  )}
                >
                  <ConnectorLogo brand={c.brand} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{c.name}</span>
                      {c.connected && (
                        <Badge className="gap-1 bg-emerald-600 px-1.5 py-0 text-[9px] text-white hover:bg-emerald-600">
                          <Check className="h-2.5 w-2.5" /> Connected
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {c.description}
                    </p>
                  </div>
                  <Switch checked={on} tabIndex={-1} aria-hidden />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold">Built-in skills</h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {skills.map((s) => {
              const on = chosenSkills.has(s.id);
              const doToggle = () => {
                toggle(chosenSkills, s.id, setChosenSkills);
                if (!on) {
                  const nextC = new Set(chosenConnectors);
                  for (const c of s.requiredConnectors) nextC.add(c);
                  setChosenConnectors(nextC);
                }
              };
              return (
                <div
                  key={s.id}
                  role="button"
                  tabIndex={0}
                  onClick={doToggle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      doToggle();
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-left",
                    on
                      ? "border-foreground/60 bg-accent"
                      : "border-border hover:bg-accent/40"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{s.name}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {s.description}
                    </p>
                  </div>
                  <Switch checked={on} tabIndex={-1} aria-hidden />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Custom skills</h2>
              <p className="text-sm text-muted-foreground">
                Skills you uploaded via Form or OpenAPI.
              </p>
            </div>
            <CreateSkillDialog
              trigger={
                <Button variant="outline" size="sm">
                  <Plus className="h-3.5 w-3.5" /> New skill
                </Button>
              }
              onCreated={(s) => {
                setCustomSkills((cs) => [s, ...cs]);
                setChosenCustom((set) => {
                  const next = new Set(set);
                  next.add(s.id);
                  return next;
                });
              }}
            />
          </div>
          {customSkills.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-xs text-muted-foreground">
              No custom skills yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {customSkills.map((s) => {
                const on = chosenCustom.has(s.id);
                const doToggle = () =>
                  toggle(chosenCustom, s.id, setChosenCustom);
                return (
                  <div
                    key={s.id}
                    role="button"
                    tabIndex={0}
                    onClick={doToggle}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        doToggle();
                      }
                    }}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-left",
                      on
                        ? "border-foreground/60 bg-accent"
                        : "border-border hover:bg-accent/40"
                    )}
                  >
                    <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-muted">
                      <Wrench className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{s.name}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {s.source}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {s.opCount} op{s.opCount === 1 ? "" : "s"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {s.description || s.domain}
                      </p>
                    </div>
                    <Switch checked={on} tabIndex={-1} aria-hidden />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button onClick={save} disabled={isPending || !name.trim()}>
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save changes
        </Button>
      </div>
    </div>
  );
}
