import type { SkillDef } from "./types";

const stubRun = (skillName: string) => async () => ({
  stub: true,
  message: `The "${skillName}" skill is wired into the UI but not implemented yet. Returning placeholder data.`,
});

export const STUB_SKILLS: SkillDef[] = [
  {
    id: "channel_summarizer",
    name: "Channel Summarizer",
    description:
      "Summarize recent activity in a Slack channel (top topics, who said what, action items).",
    requiredConnectors: ["slack"],
    parameters: {
      type: "object",
      properties: {
        channel: { type: "string", description: "Channel name or ID" },
        hours: { type: "number", description: "How many hours back to summarize" },
      },
      required: ["channel"],
    },
    stub: true,
    run: stubRun("Channel Summarizer"),
  },
  {
    id: "inbox_triage",
    name: "Inbox Triage",
    description: "Categorize and rank unread Gmail threads, surface what needs a reply.",
    requiredConnectors: ["gmail"],
    parameters: {
      type: "object",
      properties: {
        hours: { type: "number", description: "Hours of inbox to scan" },
      },
    },
    stub: true,
    run: stubRun("Inbox Triage"),
  },
  {
    id: "doc_qa",
    name: "Doc Q&A",
    description: "Answer questions over Google Drive / Notion documents.",
    requiredConnectors: ["gdrive"],
    parameters: {
      type: "object",
      properties: {
        question: { type: "string", description: "User question" },
      },
      required: ["question"],
    },
    stub: true,
    run: stubRun("Doc Q&A"),
  },
  {
    id: "issue_triage",
    name: "Issue Triage",
    description: "Rank, label, and suggest assignees for Linear/Jira issues.",
    requiredConnectors: ["linear"],
    parameters: {
      type: "object",
      properties: {
        project: { type: "string", description: "Linear/Jira project key" },
      },
    },
    stub: true,
    run: stubRun("Issue Triage"),
  },
  {
    id: "meeting_notes",
    name: "Meeting Notes",
    description: "Summarize a Teams meeting transcript into decisions and action items.",
    requiredConnectors: ["teams"],
    parameters: {
      type: "object",
      properties: {
        meeting_id: { type: "string", description: "Teams meeting id" },
      },
      required: ["meeting_id"],
    },
    stub: true,
    run: stubRun("Meeting Notes"),
  },
];
