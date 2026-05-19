"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowUp, Loader2, Sparkles, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { MessagePartView } from "./message-parts";
import type { MessagePart } from "@/db/schema";

type ChatMessage = {
  id: string;
  role: string;
  parts: MessagePart[];
  pending?: boolean;
};

type Props = {
  agent: { id: string; name: string; emoji: string; model: string };
  threadId: string;
  initialMessages: ChatMessage[];
  prefill?: string;
};

export function ChatThread({ agent, threadId, initialMessages, prefill }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState(prefill ?? "");
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (prefill) taRef.current?.focus();
  }, [prefill]);

  async function send() {
    const text = input.trim();
    if (!text || streaming) return;
    setInput("");
    setStreaming(true);

    // Optimistic user message
    const optimisticUserId = `temp_user_${Date.now()}`;
    const optimisticAsstId = `temp_asst_${Date.now()}`;
    setMessages((m) => [
      ...m,
      { id: optimisticUserId, role: "user", parts: [{ kind: "text", text }] },
      { id: optimisticAsstId, role: "assistant", parts: [], pending: true },
    ]);

    try {
      const res = await fetch(`/api/threads/${threadId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const updateAsst = (mutator: (parts: MessagePart[]) => MessagePart[]) => {
        setMessages((curr) =>
          curr.map((m) =>
            m.id === optimisticAsstId
              ? { ...m, parts: mutator(m.parts) }
              : m
          )
        );
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let idx: number;
        while ((idx = buffer.indexOf("\n\n")) !== -1) {
          const rawEvent = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);

          let eventName = "message";
          let dataLine = "";
          for (const line of rawEvent.split("\n")) {
            if (line.startsWith("event: ")) eventName = line.slice(7).trim();
            else if (line.startsWith("data: ")) dataLine += line.slice(6);
          }
          if (!dataLine) continue;
          const data = JSON.parse(dataLine);

          if (eventName === "text_delta") {
            updateAsst((parts) => {
              const next = [...parts];
              const last = next[next.length - 1];
              if (last && last.kind === "text") {
                next[next.length - 1] = { ...last, text: last.text + data.delta };
              } else {
                next.push({ kind: "text", text: data.delta });
              }
              return next;
            });
          } else if (eventName === "tool_call") {
            updateAsst((parts) => [
              ...parts,
              {
                kind: "tool_call",
                toolCallId: data.toolCallId,
                name: data.name,
                args: data.args,
              },
            ]);
          } else if (eventName === "tool_result") {
            updateAsst((parts) => [
              ...parts,
              {
                kind: "tool_result",
                toolCallId: data.toolCallId,
                name: data.name,
                result: data.result,
                isError: data.isError,
              },
            ]);
          } else if (eventName === "done") {
            setMessages((curr) =>
              curr.map((m) =>
                m.id === optimisticAsstId
                  ? { ...m, id: data.id, pending: false }
                  : m
              )
            );
          } else if (eventName === "user_message") {
            setMessages((curr) =>
              curr.map((m) =>
                m.id === optimisticUserId ? { ...m, id: data.id } : m
              )
            );
          } else if (eventName === "error") {
            toast.error(data.message ?? "Stream error");
          }
        }
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Request failed");
      setMessages((curr) =>
        curr.filter((m) => m.id !== optimisticAsstId)
      );
    } finally {
      setStreaming(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="flex h-full flex-col bg-background">
      <header className="flex items-center gap-3 border-b border-border/60 bg-card/40 px-6 py-3 backdrop-blur">
        <div className="grid h-8 w-8 place-items-center rounded-md bg-muted text-base">
          {agent.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{agent.name}</div>
        </div>
        <Badge variant="outline" className="border-primary/30 text-[10px] text-primary">
          {agent.model}
        </Badge>
      </header>

      <div className="scrollbar-thin flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-8">
          {messages.length === 0 ? (
            <div className="grid place-items-center pt-20 text-center">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-primary-foreground shadow-lg shadow-primary/30">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-xl font-semibold">
                Chat with {agent.name}
              </h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Try asking it to review a PR, search code, or anything related to
                its skills.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((m) => (
                <MessageRow key={m.id} message={m} agentEmoji={agent.emoji} />
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-3xl px-6 py-4">
          <div className="relative rounded-2xl border border-border bg-card shadow-sm transition-shadow focus-within:border-primary/50 focus-within:shadow-md focus-within:shadow-primary/10">
            <Textarea
              ref={taRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder={`Message ${agent.name}…`}
              className="min-h-[52px] resize-none border-0 bg-transparent pr-12 focus-visible:ring-0 focus-visible:ring-offset-0"
              disabled={streaming}
            />
            <Button
              size="icon"
              onClick={send}
              disabled={streaming || !input.trim()}
              className="absolute bottom-2 right-2 h-8 w-8 rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {streaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" />
              )}
            </Button>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Enter to send · Shift+Enter for newline
          </p>
        </div>
      </div>
    </div>
  );
}

function MessageRow({
  message,
  agentEmoji,
}: {
  message: ChatMessage;
  agentEmoji: string;
}) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <div
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm",
          isUser
            ? "bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm shadow-primary/20"
            : "border border-border bg-muted text-foreground"
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <span>{agentEmoji}</span>}
      </div>
      <div
        className={cn(
          "flex min-w-0 max-w-[calc(100%-3rem)] flex-col gap-2",
          isUser && "items-end"
        )}
      >
        {message.parts.length === 0 && message.pending ? (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /> Thinking…
          </div>
        ) : (
          message.parts.map((p, i) => (
            <MessagePartView key={i} part={p} isUser={isUser} />
          ))
        )}
      </div>
    </div>
  );
}
