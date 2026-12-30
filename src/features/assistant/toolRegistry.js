import { useEffect, useRef } from 'react';

// Tools are registered in groups by the components that own the state they
// control (the app root, the header music player, ...). Each tool:
// { name, description, parameters: JSONSchema, run(args) => result }
const groups = new Map();

export function registerToolGroup(groupId, getTools) {
  groups.set(groupId, getTools);
  return () => {
    if (groups.get(groupId) === getTools) groups.delete(groupId);
  };
}

export function getRegisteredTools() {
  const byName = new Map();
  for (const getTools of groups.values()) {
    for (const tool of getTools() || []) byName.set(tool.name, tool);
  }
  return [...byName.values()];
}

/**
 * Registers a tool group for the component's lifetime. `buildTools(ctx)` is
 * called when the agent needs the tools, with the latest `ctx` value, so tools
 * never act on stale React state.
 */
export function useAssistantToolGroup(groupId, buildTools, ctx) {
  const ctxRef = useRef(ctx);
  const buildRef = useRef(buildTools);
  useEffect(() => {
    ctxRef.current = ctx;
    buildRef.current = buildTools;
  });
  useEffect(() => registerToolGroup(groupId, () => buildRef.current(() => ctxRef.current)), [groupId]);
}
