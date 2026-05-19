import type { ConnectorDef } from "./types";
import { GITHUB_CONNECTOR } from "./github";
import { NOTION_CONNECTOR } from "./notion";
import { STUB_CONNECTORS } from "./stubs";

export const CONNECTORS: ConnectorDef[] = [
  GITHUB_CONNECTOR,
  NOTION_CONNECTOR,
  ...STUB_CONNECTORS,
];

export function getConnector(id: string): ConnectorDef | undefined {
  return CONNECTORS.find((c) => c.id === id);
}

export * from "./types";
