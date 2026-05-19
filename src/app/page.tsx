import Link from "next/link";
import { Sparkles, Github, MessageSquare, Plug, Wrench, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const FEATURES = [
  {
    icon: Sparkles,
    title: "Create custom agents",
    body: "Spin up purpose-built AI agents with their own system prompt, model, and skills — no code required.",
  },
  {
    icon: Plug,
    title: "Connect your tools",
    body: "GitHub, Slack, Gmail, Drive, Notion, Linear, Jira, Confluence, Teams. Bring your data to the agent.",
  },
  {
    icon: Wrench,
    title: "Add skills",
    body: "PR Reviewer, Code Search, Channel Summarizer, Doc Q&A, Issue Triage. Mix and match per agent.",
  },
  {
    icon: MessageSquare,
    title: "Chat naturally",
    body: "Stream responses, tool calls, and citations — the same feel as ChatGPT, with your own private tools.",
  },
];

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[700px] w-[1300px] -translate-x-1/2 rounded-full bg-gradient-to-b from-primary/25 via-primary/10 to-transparent blur-3xl" />
        <div className="absolute right-0 top-1/3 h-[400px] w-[600px] rounded-full bg-gradient-to-bl from-primary/15 to-transparent blur-3xl" />
      </div>

      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 font-semibold">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm shadow-primary/30">
            <Sparkles className="h-4 w-4" />
          </div>
          <span>Mini GPT</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="https://github.com/nitinmp13-new/mini_gpt"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <Github className="h-4 w-4" />
            <span className="hidden sm:inline">Source</span>
          </Link>
          <Button asChild size="sm">
            <Link href="/app">
              Sign in <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-6 pt-16 text-center sm:pt-24">
        <Badge
          variant="secondary"
          className="mb-6 border border-primary/30 bg-primary/10 text-primary"
        >
          Open source · Free to deploy
        </Badge>
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-6xl">
          Build your own AI agents.{" "}
          <span className="bg-gradient-to-r from-primary via-primary/80 to-primary/50 bg-clip-text text-transparent">
            Give them skills. Watch them work.
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-muted-foreground">
          A ChatGPT-style agent builder. Configure an agent, connect it to GitHub,
          Notion, and more, and upload custom skills via a form or OpenAPI spec —
          all open source, deployable on a free tier.
        </p>
        <div className="mt-10 flex items-center justify-center gap-3">
          <Button
            asChild
            size="lg"
            className="bg-primary text-primary-foreground shadow-lg shadow-primary/30 hover:bg-primary/90"
          >
            <Link href="/app">
              Get started <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link
              href="https://github.com/nitinmp13-new/mini_gpt"
              target="_blank"
              rel="noreferrer"
            >
              <Github className="h-4 w-4" /> View on GitHub
            </Link>
          </Button>
        </div>
      </section>

      <section
        id="features"
        className="mx-auto mt-24 grid max-w-6xl grid-cols-1 gap-4 px-6 pb-24 sm:grid-cols-2"
      >
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <Card key={title} className="border-border/60">
            <CardContent className="flex gap-4 p-6">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-medium">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>
    </main>
  );
}
