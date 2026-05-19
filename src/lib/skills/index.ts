import type { SkillDef } from "./types";
import { PR_REVIEWER_SKILL } from "./pr-reviewer";
import { CODE_SEARCH_SKILL } from "./code-search";
import { NOTION_SEARCH_SKILL } from "./notion-search";
import { NOTION_READ_PAGE_SKILL } from "./notion-read-page";
import { STUB_SKILLS } from "./stubs";

export const SKILLS: SkillDef[] = [
  PR_REVIEWER_SKILL,
  CODE_SEARCH_SKILL,
  NOTION_SEARCH_SKILL,
  NOTION_READ_PAGE_SKILL,
  ...STUB_SKILLS,
];

export function getSkill(id: string): SkillDef | undefined {
  return SKILLS.find((s) => s.id === id);
}

export * from "./types";
