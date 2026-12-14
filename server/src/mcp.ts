import { toNodeHandler, type NodeMcpRequestHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { errorBody } from './errors.ts';
import { operations } from './operations/index.ts';
import { runOperation } from './operations/registry.ts';
import type { Program } from './program.ts';
import { forAgent } from './write/summary.ts';

/** Claude's and Codex's way in (ADR-004): one tool per operation, each the same call the API makes. Only a change is
    told shorter than there (write/summary.ts). */
export function mcpHandler(program: Program): NodeMcpRequestHandler {
  const serve = (): McpServer => {
    const server = new McpServer({ name: 'design-system', version: '0.0.0' });
    for (const operation of operations) {
      const { name, description, input, readOnly } = operation;
      server.registerTool(
        name,
        {
          description,
          inputSchema: input,
          annotations: { readOnlyHint: readOnly, destructiveHint: !readOnly, openWorldHint: false },
        },
        async (asked: unknown) => {
          const call = { program, source: 'agent' } as const;
          try {
            const answer = await runOperation(operation, call, asked);
            const given = forAgent(operation, answer);
            return { content: [{ type: 'text', text: JSON.stringify(given) }] };
          } catch (error) {
            const text = JSON.stringify(errorBody(error));
            return { content: [{ type: 'text', text }], isError: true };
          }
        },
      );
    }
    return server;
  };
  return toNodeHandler(createMcpHandler(serve));
}
