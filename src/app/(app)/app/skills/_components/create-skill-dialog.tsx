"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Loader2, Code, FormInput, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

type AuthState =
  | { type: "none" }
  | { type: "api_key"; headerName: string; prefix: string; value: string };

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

const OPENAPI_PLACEHOLDER = `openapi: 3.1.0
info:
  title: Weather API
  version: 1.0.0
servers:
  - url: https://api.weather.example.com
paths:
  /current:
    get:
      operationId: getCurrentWeather
      summary: Get the current weather for a city
      parameters:
        - name: city
          in: query
          required: true
          schema:
            type: string
      responses:
        "200":
          description: OK`;

type Created = {
  id: string;
  name: string;
  description: string;
  domain: string;
  opCount: number;
  source: "form" | "openapi";
};

export function CreateSkillDialog({
  trigger,
  onCreated,
}: {
  trigger?: React.ReactNode;
  onCreated?: (skill: Created) => void;
} = {}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<"form" | "openapi">("form");

  // Shared
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [auth, setAuth] = useState<AuthState>({ type: "none" });

  // Form mode
  const [method, setMethod] = useState<(typeof METHODS)[number]>("GET");
  const [url, setUrl] = useState("");
  const [params, setParams] = useState<
    Array<{
      name: string;
      in: "query" | "path" | "header" | "body";
      type: "string" | "number" | "boolean";
      description: string;
      required: boolean;
    }>
  >([]);

  // OpenAPI mode
  const [spec, setSpec] = useState("");

  function reset() {
    setName("");
    setDescription("");
    setAuth({ type: "none" });
    setMethod("GET");
    setUrl("");
    setParams([]);
    setSpec("");
    setTab("form");
  }

  function submit() {
    startTransition(async () => {
      const payload =
        tab === "form"
          ? {
              kind: "form" as const,
              name: name.trim(),
              description: description.trim(),
              method,
              url: url.trim(),
              parameters: params.length ? params : undefined,
              auth,
            }
          : {
              kind: "openapi" as const,
              name: name.trim(),
              description: description.trim(),
              spec,
              auth,
            };
      const res = await fetch("/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create skill");
        return;
      }
      toast.success(
        `Skill created — ${data.skill.operations.length} operation${
          data.skill.operations.length === 1 ? "" : "s"
        } available`
      );
      reset();
      setOpen(false);
      onCreated?.({
        id: data.skill.id,
        name: data.skill.name,
        description: data.skill.description,
        domain: data.skill.domain,
        opCount: data.skill.operations.length,
        source: data.skill.source,
      });
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="h-4 w-4" /> Create skill
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Create custom skill</DialogTitle>
          <DialogDescription>
            Add a tool any of your agents can call. Use <strong>Form</strong> for
            a single endpoint, or paste an <strong>OpenAPI</strong> spec for many
            at once.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="skill-name">Skill name</Label>
              <Input
                id="skill-name"
                placeholder="weather_api"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Used as the function name the model sees.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="skill-desc">Description</Label>
              <Input
                id="skill-desc"
                placeholder="What this skill does"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
            <TabsList>
              <TabsTrigger value="form">
                <FormInput className="h-3.5 w-3.5" /> Form
              </TabsTrigger>
              <TabsTrigger value="openapi">
                <Code className="h-3.5 w-3.5" /> OpenAPI
              </TabsTrigger>
            </TabsList>
            <TabsContent value="form" className="space-y-4 pt-4">
              <div className="grid grid-cols-[120px_1fr] gap-3">
                <div className="space-y-1.5">
                  <Label>Method</Label>
                  <select
                    value={method}
                    onChange={(e) =>
                      setMethod(e.target.value as (typeof METHODS)[number])
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  >
                    {METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>URL</Label>
                  <Input
                    placeholder="https://api.example.com/items/{id}"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Use <code>{"{name}"}</code> for path params.
                  </p>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <Label>Parameters</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setParams((p) => [
                        ...p,
                        {
                          name: "",
                          in: "query",
                          type: "string",
                          description: "",
                          required: false,
                        },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
                {params.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No parameters. Click <strong>Add</strong> to define one.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {params.map((p, i) => (
                      <div
                        key={i}
                        className="grid grid-cols-[1fr_100px_100px_auto] gap-2"
                      >
                        <Input
                          placeholder="name"
                          value={p.name}
                          onChange={(e) =>
                            setParams((arr) =>
                              arr.map((x, j) =>
                                j === i ? { ...x, name: e.target.value } : x
                              )
                            )
                          }
                        />
                        <select
                          value={p.in}
                          onChange={(e) =>
                            setParams((arr) =>
                              arr.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      in: e.target.value as typeof p.in,
                                    }
                                  : x
                              )
                            )
                          }
                          className="flex h-10 rounded-md border border-input bg-background px-2 text-sm"
                        >
                          <option value="query">query</option>
                          <option value="path">path</option>
                          <option value="header">header</option>
                          <option value="body">body</option>
                        </select>
                        <select
                          value={p.type}
                          onChange={(e) =>
                            setParams((arr) =>
                              arr.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      type: e.target.value as typeof p.type,
                                    }
                                  : x
                              )
                            )
                          }
                          className="flex h-10 rounded-md border border-input bg-background px-2 text-sm"
                        >
                          <option value="string">string</option>
                          <option value="number">number</option>
                          <option value="boolean">boolean</option>
                        </select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setParams((arr) => arr.filter((_, j) => j !== i))
                          }
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="openapi" className="space-y-2 pt-4">
              <Label>OpenAPI schema (JSON or YAML)</Label>
              <Textarea
                rows={14}
                value={spec}
                onChange={(e) => setSpec(e.target.value)}
                placeholder={OPENAPI_PLACEHOLDER}
                className="font-mono text-[12px] leading-relaxed"
              />
              <p className="text-[11px] text-muted-foreground">
                Each operation in the spec becomes its own callable function.
              </p>
            </TabsContent>
          </Tabs>

          <div className="rounded-lg border p-3">
            <div className="mb-2 flex items-center gap-2">
              <Label>Authentication</Label>
              <Badge variant="secondary" className="text-[10px]">
                {auth.type === "none" ? "None" : "API key"}
              </Badge>
            </div>
            <div className="space-y-2">
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={auth.type === "none" ? "default" : "outline"}
                  onClick={() => setAuth({ type: "none" })}
                >
                  None
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={auth.type === "api_key" ? "default" : "outline"}
                  onClick={() =>
                    setAuth({
                      type: "api_key",
                      headerName: "Authorization",
                      prefix: "Bearer ",
                      value: "",
                    })
                  }
                >
                  API key
                </Button>
              </div>
              {auth.type === "api_key" && (
                <div className="grid grid-cols-[1fr_120px_1fr] gap-2">
                  <Input
                    placeholder="Header name"
                    value={auth.headerName}
                    onChange={(e) =>
                      setAuth({ ...auth, headerName: e.target.value })
                    }
                  />
                  <Input
                    placeholder="Prefix"
                    value={auth.prefix}
                    onChange={(e) =>
                      setAuth({ ...auth, prefix: e.target.value })
                    }
                  />
                  <Input
                    type="password"
                    placeholder="Secret value"
                    value={auth.value}
                    onChange={(e) =>
                      setAuth({ ...auth, value: e.target.value })
                    }
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={isPending || !name.trim()}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Create skill
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
