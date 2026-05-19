import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { agents, messages, threads, type MessagePart } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { getGeminiClient, partsToContents, skillsToTools } from "@/lib/gemini";
import { loadAgentSkillsAndCreds } from "@/lib/agent-runtime";

const Body = z.object({ content: z.string().min(1).max(20_000) });

const MAX_TOOL_ROUNDS = 6;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: threadId } = await params;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "invalid body" }, { status: 400 });

  // Load thread + agent + history.
  const [thread] = await db
    .select()
    .from(threads)
    .where(and(eq(threads.id, threadId), eq(threads.userId, session.user.id)));
  if (!thread)
    return NextResponse.json({ error: "thread not found" }, { status: 404 });

  const [agent] = await db
    .select()
    .from(agents)
    .where(eq(agents.id, thread.agentId));
  if (!agent)
    return NextResponse.json({ error: "agent not found" }, { status: 404 });

  const history = await db
    .select()
    .from(messages)
    .where(eq(messages.threadId, threadId))
    .orderBy(asc(messages.createdAt));

  // Persist the user message immediately so it shows on refresh too.
  const userMessageParts: MessagePart[] = [{ kind: "text", text: parsed.data.content }];
  const [userMsg] = await db
    .insert(messages)
    .values({ threadId, role: "user", parts: userMessageParts })
    .returning();

  // If thread title is still "New chat", set it from the first user message.
  if (thread.title === "New chat") {
    const title = parsed.data.content.slice(0, 60);
    await db
      .update(threads)
      .set({ title, updatedAt: new Date() })
      .where(eq(threads.id, threadId));
  } else {
    await db
      .update(threads)
      .set({ updatedAt: new Date() })
      .where(eq(threads.id, threadId));
  }

  const { skills, ctx } = await loadAgentSkillsAndCreds(agent);
  const tools = skillsToTools(skills);

  const genai = getGeminiClient();
  const model = genai.getGenerativeModel({
    model: agent.model,
    systemInstruction: agent.systemPrompt || undefined,
    tools: tools.length > 0 ? tools : undefined,
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      // Send the persisted user message id so the client can replace its optimistic copy.
      send("user_message", { id: userMsg.id });

      // Build conversation history for Gemini.
      const conv: { role: string; parts: MessagePart[] }[] = [
        ...history.map((h) => ({ role: h.role, parts: h.parts })),
        { role: "user", parts: userMessageParts },
      ];

      const finalParts: MessagePart[] = [];

      try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          const contents = partsToContents(conv);
          const result = await model.generateContentStream({ contents });

          let textBuf = "";
          const pendingCalls: {
            toolCallId: string;
            name: string;
            args: Record<string, unknown>;
          }[] = [];

          for await (const chunk of result.stream) {
            const candidates = chunk.candidates ?? [];
            for (const cand of candidates) {
              const parts = cand.content?.parts ?? [];
              for (const p of parts) {
                if ("text" in p && p.text) {
                  textBuf += p.text;
                  send("text_delta", { delta: p.text });
                } else if ("functionCall" in p && p.functionCall) {
                  const toolCallId = `tc_${Date.now()}_${pendingCalls.length}`;
                  const call = {
                    toolCallId,
                    name: p.functionCall.name,
                    args: (p.functionCall.args as Record<string, unknown>) ?? {},
                  };
                  pendingCalls.push(call);
                  send("tool_call", call);
                }
              }
            }
          }

          if (textBuf) {
            finalParts.push({ kind: "text", text: textBuf });
          }

          if (pendingCalls.length === 0) {
            // Done.
            break;
          }

          // Add the assistant turn that initiated tool calls to conversation.
          const assistantParts: MessagePart[] = [];
          if (textBuf) assistantParts.push({ kind: "text", text: textBuf });
          for (const c of pendingCalls) {
            assistantParts.push({
              kind: "tool_call",
              toolCallId: c.toolCallId,
              name: c.name,
              args: c.args,
            });
            finalParts.push({
              kind: "tool_call",
              toolCallId: c.toolCallId,
              name: c.name,
              args: c.args,
            });
          }
          conv.push({ role: "assistant", parts: assistantParts });

          // Execute each tool call.
          const resultsForConv: MessagePart[] = [];
          for (const c of pendingCalls) {
            const skill = skills.find((s) => s.id === c.name);
            let toolResult: unknown;
            let isError = false;
            if (!skill) {
              toolResult = { error: `Unknown skill: ${c.name}` };
              isError = true;
            } else {
              try {
                toolResult = await skill.run(ctx, c.args);
              } catch (e) {
                toolResult = { error: e instanceof Error ? e.message : String(e) };
                isError = true;
              }
            }
            send("tool_result", {
              toolCallId: c.toolCallId,
              name: c.name,
              result: toolResult,
              isError,
            });
            const part: MessagePart = {
              kind: "tool_result",
              toolCallId: c.toolCallId,
              name: c.name,
              result: toolResult,
              isError,
            };
            resultsForConv.push(part);
            finalParts.push(part);
          }
          conv.push({ role: "tool", parts: resultsForConv });
        }

        // Persist the assistant message (collapsed final parts).
        const [assistantMsg] = await db
          .insert(messages)
          .values({ threadId, role: "assistant", parts: finalParts })
          .returning();
        send("done", { id: assistantMsg.id });
      } catch (e) {
        send("error", { message: e instanceof Error ? e.message : String(e) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
