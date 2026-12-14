import { toNodeHandler, type NodeMcpRequestHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { errorBody } from './errors.ts';
import { operations } from './operations/index.ts';
import { runOperation } from './operations/registry.ts';
import type { Program } from './program.ts';

/** Claude's and Codex's way in (ADR-004): one tool per operation, each the same call the API makes. */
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
        async (given: unknown) => {
          const call = { program, source: 'agent' } as const;
          try {
            const answer = await runOperation(operation, call, given);
            return { content: [{ type: 'text', text: JSON.stringify(answer) }] };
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
