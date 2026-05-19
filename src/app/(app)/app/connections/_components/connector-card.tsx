"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Plus, Loader2, Trash2 } from "lucide-react";
import type { ConnectorDef } from "@/lib/connectors";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConnectorLogo } from "@/components/connector-logo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  connector: ConnectorDef;
  connection:
    | null
    | { id: string; label: string; metadata: Record<string, unknown> };
};

export function ConnectorCard({ connector, connection }: Props) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const isConnected = !!connection;

  function onConnect(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectorId: connector.id,
          credentials: values,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to connect");
        return;
      }
      toast.success(`Connected ${connector.name}`);
      setOpen(false);
      setValues({});
      router.refresh();
    });
  }

  function onDisconnect() {
    if (!connection) return;
    startTransition(async () => {
      const res = await fetch(`/api/connections/${connection.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success(`Disconnected ${connector.name}`);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Failed to disconnect");
      }
    });
  }

  return (
    <>
      <Card className="border-border/60">
        <CardContent className="flex flex-col gap-3 p-5">
          <div className="flex items-start gap-3">
            <ConnectorLogo brand={connector.brand} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-medium">{connector.name}</h3>
                {isConnected && (
                  <Badge className="gap-1 bg-emerald-600 text-[10px] text-white hover:bg-emerald-600">
                    <Check className="h-3 w-3" /> Connected
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {connector.description}
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            {isConnected ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onDisconnect}
                disabled={isPending}
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Disconnect
              </Button>
            ) : (
              <Button size="sm" onClick={() => setOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Connect
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect {connector.name}</DialogTitle>
            <DialogDescription>
              Credentials are encrypted at rest. You can disconnect anytime.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onConnect} className="space-y-4">
            {connector.authType === "oauth" ? (
              <p className="text-sm text-muted-foreground">
                OAuth flow not yet wired in this preview. Save will store an empty
                placeholder so you can wire the agent for now.
              </p>
            ) : (
              connector.authFields.map((f) => (
                <div key={f.name} className="space-y-1.5">
                  <Label htmlFor={f.name}>{f.label}</Label>
                  <Input
                    id={f.name}
                    type={f.type}
                    placeholder={f.placeholder}
                    required={f.required}
                    value={values[f.name] ?? ""}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [f.name]: e.target.value }))
                    }
                  />
                  {f.helpText && (
                    <p className="text-xs text-muted-foreground">
                      {f.helpText}
                      {f.helpUrl && (
                        <>
                          {" "}
                          <a
                            href={f.helpUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                          >
                            Open
                          </a>
                        </>
                      )}
                    </p>
                  )}
                </div>
              ))
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
