"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Plug,
  Plus,
  Sparkles,
  Settings,
  LogOut,
  MessageSquare,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOutAction } from "../actions";

type Props = {
  user: { name: string | null; email: string | null; image: string | null };
  agents: { id: string; name: string; emoji: string }[];
  threads: { id: string; title: string; agentId: string }[];
};

export function Sidebar({ user, agents, threads }: Props) {
  const pathname = usePathname();
  const threadsByAgent = new Map<string, typeof threads>();
  for (const t of threads) {
    const list = threadsByAgent.get(t.agentId) ?? [];
    list.push(t);
    threadsByAgent.set(t.agentId, list);
  }

  const initial =
    (user.name ?? user.email ?? "?").trim().slice(0, 1).toUpperCase() || "?";

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between px-4 py-4">
        <Link href="/app" className="flex items-center gap-2 font-semibold">
          <div className="grid h-7 w-7 place-items-center rounded-md bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm shadow-primary/30">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <span>Mini GPT</span>
        </Link>
      </div>
      <div className="px-3">
        <Button
          asChild
          className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
          size="sm"
        >
          <Link href="/app/agents/new">
            <Plus className="h-4 w-4" />
            New agent
          </Link>
        </Button>
      </div>

      <Separator className="my-3" />

      <ScrollArea className="flex-1 px-2">
        <div className="px-2 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Agents
        </div>
        {agents.length === 0 ? (
          <div className="px-2 py-3 text-xs text-muted-foreground">
            No agents yet. Click <span className="font-medium">New agent</span> to create one.
          </div>
        ) : (
          <div className="space-y-0.5">
            {agents.map((a) => {
              const active = pathname === `/app/agents/${a.id}` ||
                pathname.startsWith(`/app/agents/${a.id}/`);
              const agentThreads = threadsByAgent.get(a.id) ?? [];
              return (
                <div key={a.id}>
                  <Link
                    href={`/app/agents/${a.id}`}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                      active
                        ? "bg-sidebar-accent text-foreground"
                        : "text-sidebar-foreground hover:bg-sidebar-accent/60"
                    )}
                  >
                    <span className="text-base leading-none">{a.emoji}</span>
                    <span className="truncate">{a.name}</span>
                  </Link>
                  {agentThreads.length > 0 && (
                    <div className="ml-6 mt-0.5 space-y-0.5 border-l border-sidebar-border pl-2">
                      {agentThreads.slice(0, 5).map((t) => {
                        const tActive = pathname.includes(`/threads/${t.id}`);
                        return (
                          <Link
                            key={t.id}
                            href={`/app/agents/${a.id}/threads/${t.id}`}
                            className={cn(
                              "flex items-center gap-2 rounded-md px-2 py-1 text-xs",
                              tActive
                                ? "bg-sidebar-accent text-foreground"
                                : "text-muted-foreground hover:bg-sidebar-accent/60"
                            )}
                          >
                            <MessageSquare className="h-3 w-3 shrink-0" />
                            <span className="truncate">{t.title}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      <Separator className="my-2" />

      <div className="space-y-0.5 px-2">
        <Link
          href="/app/skills"
          className={cn(
            "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
            pathname.startsWith("/app/skills")
              ? "bg-sidebar-accent text-foreground"
              : "text-sidebar-foreground hover:bg-sidebar-accent/60"
          )}
        >
          <Wrench className="h-4 w-4" />
          Skills
        </Link>
        <Link
          href="/app/connections"
          className={cn(
            "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
            pathname === "/app/connections"
              ? "bg-sidebar-accent text-foreground"
              : "text-sidebar-foreground hover:bg-sidebar-accent/60"
          )}
        >
          <Plug className="h-4 w-4" />
          Connections
        </Link>
      </div>

      <div className="border-t border-sidebar-border p-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-sidebar-accent/60">
              <Avatar className="h-7 w-7">
                {user.image && <AvatarImage src={user.image} alt="" />}
                <AvatarFallback>{initial}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {user.name ?? "You"}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-56">
            <DropdownMenuLabel className="truncate">
              {user.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/app/connections">
                <Settings className="h-4 w-4" /> Manage connections
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <form action={signOutAction}>
              <button
                type="submit"
                className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
