"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function StarterChips({
  agentId,
  starters,
}: {
  agentId: string;
  starters: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function onClick(prompt: string) {
    startTransition(async () => {
      const res = await fetch("/api/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId, title: prompt.slice(0, 60) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to start chat");
        return;
      }
      const params = new URLSearchParams({ prefill: prompt });
      router.push(
        `/app/agents/${agentId}/threads/${data.thread.id}?${params.toString()}`
      );
    });
  }

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {starters.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onClick(s)}
          disabled={isPending}
          className="flex items-start gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent/40 disabled:opacity-50"
        >
          {isPending && (
            <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
          )}
          <span className="line-clamp-2">{s}</span>
        </button>
      ))}
    </div>
  );
}
