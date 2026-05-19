"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, ChevronDown, ChevronRight, Copy, Wrench, X } from "lucide-react";
import type { MessagePart } from "@/db/schema";
import { cn } from "@/lib/utils";

export function MessagePartView({
  part,
  isUser,
}: {
  part: MessagePart;
  isUser: boolean;
}) {
  if (part.kind === "text") {
    return (
      <div
        className={cn(
          "rounded-2xl text-sm leading-relaxed",
          isUser
            ? "bg-userBubble px-4 py-2.5 text-userBubble-foreground shadow-sm"
            : "border border-border/60 bg-card px-4 py-3 text-foreground"
        )}
      >
        <Markdown text={part.text} />
      </div>
    );
  }
  if (part.kind === "tool_call") {
    return <ToolCallPill name={part.name} args={part.args} />;
  }
  if (part.kind === "tool_result") {
    return (
      <ToolResultPill
        name={part.name}
        result={part.result}
        isError={part.isError}
      />
    );
  }
  return null;
}

function ToolCallPill({
  name,
  args,
}: {
  name: string;
  args: Record<string, unknown>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="inline-block max-w-full rounded-lg border border-primary/30 bg-primary/5 text-xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-1.5 font-medium text-primary"
      >
        {open ? (
          <ChevronDown className="h-3 w-3" />
        ) : (
          <ChevronRight className="h-3 w-3" />
        )}
        <Wrench className="h-3 w-3" />
        <span className="text-muted-foreground">Calling</span>
        <code className="rounded bg-primary/15 px-1.5 py-0.5 text-primary">
          {name}
        </code>
      </button>
      {open && (
        <pre className="scrollbar-thin max-w-2xl overflow-x-auto border-t border-primary/20 bg-background/40 p-2 text-[11px] leading-snug text-foreground">
          {JSON.stringify(args, null, 2)}
        </pre>
      )}
    </div>
  );
}

function ToolResultPill({
  name,
  result,
  isError,
}: {
  name: string;
  result: unknown;
  isError?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={cn(
        "inline-block max-w-full rounded-lg border text-xs",
        isError
          ? "border-destructive/40 bg-destructive/10"
          : "border-emerald-500/30 bg-emerald-500/5"
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center gap-2 px-3 py-1.5 font-medium",
          isError ? "text-destructive" : "text-emerald-500"
        )}
      >
        {open ? (
          <ChevronDown className="h-3 w-3" />
        ) : (
          <ChevronRight className="h-3 w-3" />
        )}
        {isError ? <X className="h-3 w-3" /> : <Check className="h-3 w-3" />}
        <span className="text-muted-foreground">
          {isError ? "Error from" : "Result from"}
        </span>
        <code
          className={cn(
            "rounded px-1.5 py-0.5",
            isError
              ? "bg-destructive/20 text-destructive"
              : "bg-emerald-500/15 text-emerald-500"
          )}
        >
          {name}
        </code>
      </button>
      {open && (
        <pre
          className={cn(
            "scrollbar-thin max-w-2xl overflow-x-auto border-t bg-background/40 p-2 text-[11px] leading-snug text-foreground",
            isError ? "border-destructive/20" : "border-emerald-500/20"
          )}
        >
          {typeof result === "string"
            ? result
            : JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

function Markdown({ text }: { text: string }) {
  return (
    <div className="prose prose-sm prose-neutral max-w-none dark:prose-invert">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code: ({ className, children, ...props }) => {
            const isInline = !className?.startsWith("language-");
            if (isInline) {
              return (
                <code
                  className="rounded bg-foreground/10 px-1 py-0.5 font-mono text-[0.85em]"
                  {...props}
                >
                  {children}
                </code>
              );
            }
            return <CodeBlock className={className}>{String(children)}</CodeBlock>;
          },
          a: ({ children, ...props }) => (
            <a
              {...props}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2"
            >
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children: string;
}) {
  const [copied, setCopied] = useState(false);
  const lang = className?.replace(/^language-/, "") || "text";

  return (
    <div className="my-2 overflow-hidden rounded-lg border bg-background/80">
      <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-1.5 text-[11px] text-muted-foreground">
        <span>{lang}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(children);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-background"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="scrollbar-thin overflow-x-auto p-3 text-[12.5px] leading-relaxed">
        <code>{children}</code>
      </pre>
    </div>
  );
}
