"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Sparkles,
  Wrench,
  Plug,
  MessageSquare,
  X,
  Plus,
  Lightbulb,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ConnectorLogo } from "@/components/connector-logo";
import { GEMINI_MODELS } from "@/lib/gemini-models-client";
import { CreateSkillDialog } from "../../skills/_components/create-skill-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const EMOJI_OPTIONS: { emoji: string; hint: string }[] = [
  { emoji: "🤖", hint: "Generic assistant" },
  { emoji: "🧠", hint: "Thinker / researcher" },
  { emoji: "🛠️", hint: "Builder / coder" },
  { emoji: "📦", hint: "Project / product" },
  { emoji: "🪄", hint: "Creative / magic" },
  { emoji: "🐙", hint: "Multi-tasker" },
  { emoji: "📨", hint: "Communications" },
  { emoji: "📚", hint: "Research / docs" },
  { emoji: "🧪", hint: "Experimenter" },
  { emoji: "💡", hint: "Ideas / brainstorm" },
];
const EMOJIS = EMOJI_OPTIONS.map((o) => o.emoji);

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

type Step = 0 | 1 | 2 | 3 | 4 | 5;

const STEPS = [
  { title: "Basics", icon: Sparkles },
  { title: "Instructions", icon: MessageSquare },
  { title: "Starters", icon: Lightbulb },
  { title: "Connectors", icon: Plug },
  { title: "Skills", icon: Wrench },
  { title: "Review", icon: Check },
] as const;

export function AgentWizard({
  connectors,
  skills,
  customSkills: initialCustomSkills,
}: {
  connectors: ConnectorOpt[];
  skills: SkillOpt[];
  customSkills: CustomSkillOpt[];
}) {
  const [customSkills, setCustomSkills] = useState(initialCustomSkills);
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a helpful assistant. Use the available tools whenever they're relevant."
  );
  const [model, setModel] = useState<string>(GEMINI_MODELS[0].id);
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [starters, setStarters] = useState<string[]>([""]);
  const [picked, setPicked] = useState<{
    connectors: Set<string>;
    skills: Set<string>;
    customSkills: Set<string>;
  }>({
    connectors: new Set(),
    skills: new Set(),
    customSkills: new Set(),
  });
  const [isPending, startTransition] = useTransition();

  function toggleConnector(id: string) {
    setPicked((p) => {
      const next = new Set(p.connectors);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...p, connectors: next };
    });
  }

  function toggleSkill(s: SkillOpt) {
    setPicked((p) => {
      const next = new Set(p.skills);
      if (next.has(s.id)) {
        next.delete(s.id);
        return { ...p, skills: next };
      }
      next.add(s.id);
      const nextC = new Set(p.connectors);
      for (const c of s.requiredConnectors) nextC.add(c);
      return { ...p, connectors: nextC, skills: next };
    });
  }

  function toggleCustomSkill(id: string) {
    setPicked((p) => {
      const next = new Set(p.customSkills);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...p, customSkills: next };
    });
  }

  function submit() {
    startTransition(async () => {
      const cleanStarters = starters.map((s) => s.trim()).filter(Boolean);
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          systemPrompt: systemPrompt.trim(),
          model,
          emoji,
          conversationStarters: cleanStarters,
          connectors: Array.from(picked.connectors),
          skills: Array.from(picked.skills),
          customSkills: Array.from(picked.customSkills),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create agent");
        return;
      }
      toast.success("Agent created");
      router.push(`/app/agents/${data.agent.id}`);
      router.refresh();
    });
  }

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const active = i === step;
          const done = i < step;
          return (
            <div key={s.title} className="flex items-center gap-2">
              <div
                className={cn(
                  "grid h-7 w-7 place-items-center rounded-full border transition-colors",
                  active && "border-foreground bg-foreground text-background",
                  done && "border-green-600 bg-green-600 text-white",
                  !active && !done && "border-border"
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
              </div>
              <span className={cn(active && "text-foreground font-medium")}>
                {s.title}
              </span>
              {i < STEPS.length - 1 && (
                <div className="mx-2 h-px w-6 bg-border" />
              )}
            </div>
          );
        })}
      </div>

      <Card className="border-border/60">
        <CardContent className="space-y-6 p-6">
          {step === 0 && (
            <>
              <h2 className="text-xl font-semibold">Name your agent</h2>
              <div className="space-y-2">
                <Label>
                  Emoji{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    — just a visual avatar for the agent (no effect on behavior)
                  </span>
                </Label>
                <div className="flex flex-wrap gap-2">
                  {EMOJI_OPTIONS.map(({ emoji: e, hint }) => (
                    <Tooltip key={e}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setEmoji(e)}
                          aria-label={hint}
                          className={cn(
                            "grid h-10 w-10 place-items-center rounded-lg text-xl transition-colors",
                            emoji === e
                              ? "bg-primary text-primary-foreground ring-2 ring-primary/40"
                              : "bg-muted hover:bg-muted/70"
                          )}
                        >
                          {e}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">{hint}</TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="e.g. Code Helper"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="desc">Description</Label>
                <Input
                  id="desc"
                  placeholder="What does this agent do?"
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
            </>
          )}

          {step === 1 && (
            <>
              <h2 className="text-xl font-semibold">System instructions</h2>
              <p className="text-sm text-muted-foreground">
                How should this agent behave? Tell it its role, tone, and any
                constraints.
              </p>
              <Textarea
                rows={8}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
              />
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="text-xl font-semibold">Conversation starters</h2>
              <p className="text-sm text-muted-foreground">
                Up to 6 suggested prompts shown on the agent&apos;s home screen, like
                ChatGPT.
              </p>
              <div className="space-y-2">
                {starters.map((s, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      placeholder={
                        i === 0
                          ? "e.g. Review this PR: <paste URL>"
                          : "Another suggestion…"
                      }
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
            </>
          )}

          {step === 3 && (
            <>
              <h2 className="text-xl font-semibold">Connect tools</h2>
              <p className="text-sm text-muted-foreground">
                Pick the tools this agent can use. Manage credentials on the{" "}
                <Link href="/app/connections" className="underline">
                  Connections page
                </Link>
                .
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {connectors.map((c) => {
                  const on = picked.connectors.has(c.id);
                  return (
                    <div
                      key={c.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleConnector(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleConnector(c.id);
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
                          <span className="truncate text-sm font-medium">
                            {c.name}
                          </span>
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
            </>
          )}

          {step === 4 && (
            <>
              <h2 className="text-xl font-semibold">Give it skills</h2>
              <p className="text-sm text-muted-foreground">
                Built-in skills below; your custom-uploaded skills appear under{" "}
                <Link href="/app/skills" className="underline">
                  Custom
                </Link>
                .
              </p>

              <div>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Built-in
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {skills.map((s) => {
                    const on = picked.skills.has(s.id);
                    return (
                      <div
                        key={s.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => toggleSkill(s)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleSkill(s);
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
                            <span className="truncate text-sm font-medium">
                              {s.name}
                            </span>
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
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Custom (uploaded)
                  </h3>
                  <CreateSkillDialog
                    trigger={
                      <Button variant="outline" size="sm">
                        <Plus className="h-3.5 w-3.5" /> New custom skill
                      </Button>
                    }
                    onCreated={(s) => {
                      setCustomSkills((cs) => [s, ...cs]);
                      setPicked((p) => {
                        const next = new Set(p.customSkills);
                        next.add(s.id);
                        return { ...p, customSkills: next };
                      });
                    }}
                  />
                </div>
                {customSkills.length === 0 ? (
                  <p className="rounded-md border border-dashed p-4 text-xs text-muted-foreground">
                    No custom skills yet. Create one on the Skills page.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {customSkills.map((s) => {
                      const on = picked.customSkills.has(s.id);
                      return (
                        <div
                          key={s.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleCustomSkill(s.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleCustomSkill(s.id);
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
                              <span className="truncate text-sm font-medium">
                                {s.name}
                              </span>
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
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <h2 className="text-xl font-semibold">Review</h2>
              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-muted text-xl">
                    {emoji}
                  </div>
                  <div>
                    <div className="font-semibold">{name || "Untitled agent"}</div>
                    <div className="text-xs text-muted-foreground">
                      {description || "No description"}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  Model: <span className="text-foreground">{model}</span>
                </div>
                {starters.some((s) => s.trim()) && (
                  <div className="flex flex-wrap gap-1">
                    {starters.filter((s) => s.trim()).map((s) => (
                      <Badge key={s} variant="secondary" className="text-[10px]">
                        {s.length > 40 ? s.slice(0, 40) + "…" : s}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1">
                  {Array.from(picked.connectors).map((c) => (
                    <Badge key={c} variant="secondary" className="text-[10px]">
                      {c}
                    </Badge>
                  ))}
                  {picked.connectors.size === 0 && (
                    <span className="text-xs text-muted-foreground">No connectors</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {Array.from(picked.skills).map((s) => (
                    <Badge key={s} className="text-[10px]">
                      {s}
                    </Badge>
                  ))}
                  {Array.from(picked.customSkills).map((id) => {
                    const s = customSkills.find((cs) => cs.id === id);
                    if (!s) return null;
                    return (
                      <Badge key={id} className="text-[10px]">
                        {s.name} ({s.opCount} op)
                      </Badge>
                    );
                  })}
                  {picked.skills.size === 0 && picked.customSkills.size === 0 && (
                    <span className="text-xs text-muted-foreground">No skills</span>
                  )}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <div className="mt-6 flex items-center justify-between">
        <Button
          variant="outline"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, (s - 1) as Step) as Step)}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        {step < 5 ? (
          <Button
            disabled={step === 0 && !name.trim()}
            onClick={() => setStep((s) => Math.min(5, (s + 1) as Step) as Step)}
          >
            Next <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={submit} disabled={isPending || !name.trim()}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Create agent
          </Button>
        )}
      </div>
    </div>
  );
}
