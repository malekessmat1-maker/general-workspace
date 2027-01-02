/**
 * Era's MCP server, transport side: Streamable HTTP (the 2025-03-26 / 2025-06-18 / 2025-11-25 specs) answered
 * statelessly. Each POST carries one JSON-RPC message and gets one JSON answer; there is no server-initiated stream
 * (GET answers 405, as the spec allows). A session id is issued on `initialize` for clients that expect one, and any
 * session id sent back is accepted. Pure: the route supplies auth and the tool runner, so this is unit-tested.
 */

export const SUPPORTED_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;
export const LATEST_VERSION = SUPPORTED_VERSIONS[0];

export type RpcId = string | number | null;
export type RpcMessage = {
  jsonrpc?: string;
  id?: RpcId;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: unknown;
};
export type ToolResult = {
  content: { type: "text"; text: string }[];
  structuredContent?: unknown;
  isError?: boolean;
};
export type ToolDef = {
  name: string;
  title?: string;
  description: string;
  inputSchema: object;
  outputSchema?: object;
  annotations?: Record<string, unknown>;
};

export type McpReply = {
  status: number;
  body: unknown | null;
  headers?: Record<string, string>;
};

export type McpServer = {
  tools: readonly ToolDef[];
  /** Runs a tool for the signed-in user; null for an unknown tool. */
  call: (
    name: string,
    args: Record<string, unknown>,
  ) => Promise<ToolResult | null>;
  instructions: string;
  serverInfo: { name: string; title: string; version: string };
  newSessionId: () => string;
};

/** The version both sides speak: the client's when we support it, else our latest (the client then decides). */
export function negotiateVersion(asked: unknown): string {
  return typeof asked === "string" &&
    (SUPPORTED_VERSIONS as readonly string[]).includes(asked)
    ? asked
    : LATEST_VERSION;
}

/** A protocol-version header the client sent that we can't speak (the spec answers 400 for it). */
export function badVersionHeader(header: string | null): boolean {
  return (
    Boolean(header) &&
    !(SUPPORTED_VERSIONS as readonly string[]).includes(header!)
  );
}

const ok = (
  id: RpcId,
  result: unknown,
  headers?: Record<string, string>,
): McpReply => ({ status: 200, body: { jsonrpc: "2.0", id, result }, headers });
export const rpcError = (
  id: RpcId,
  code: number,
  message: string,
  status = 200,
): McpReply => ({
  status,
  body: { jsonrpc: "2.0", id, error: { code, message } },
});

/** Text content plus the same object as structuredContent (2025-06-18), or an error result the model can read. */
export function toolResult(value: unknown, isError = false): ToolResult {
  return {
    content: [
      {
        type: "text",
        text:
          typeof value === "string" ? value : JSON.stringify(value, null, 2),
      },
    ],
    ...(typeof value === "object" && value !== null && !isError
      ? { structuredContent: value }
      : {}),
    ...(isError ? { isError: true } : {}),
  };
}

/** Answers one JSON-RPC message (already authenticated). */
export async function handleMessage(
  server: McpServer,
  raw: unknown,
): Promise<McpReply> {
  if (Array.isArray(raw)) {
    // JSON-RPC batches were removed in 2025-06-18; answer each one anyway for older clients.
    if (!raw.length) return rpcError(null, -32600, "Empty batch", 400);
    const out = [];
    for (const m of raw.slice(0, 20)) {
      const r = await handleMessage(server, m);
      if (r.body) out.push(r.body);
    }
    return out.length
      ? { status: 200, body: out }
      : { status: 202, body: null };
  }
  if (!raw || typeof raw !== "object")
    return rpcError(null, -32600, "Invalid request", 400);
  const msg = raw as RpcMessage;
  if (msg.jsonrpc !== "2.0")
    return rpcError(
      msg.id ?? null,
      -32600,
      'Invalid request: jsonrpc must be "2.0"',
      400,
    );
  // Notifications (no id) and responses to us are acknowledged with 202 and no body.
  if (msg.id === undefined || msg.id === null || typeof msg.method !== "string")
    return { status: 202, body: null };
  const id = msg.id;
  switch (msg.method) {
    case "initialize": {
      const version = negotiateVersion(msg.params?.protocolVersion);
      return ok(
        id,
        {
          protocolVersion: version,
          capabilities: {
            tools: { listChanged: false },
            resources: {},
            prompts: {},
            logging: {},
          },
          serverInfo: server.serverInfo,
          instructions: server.instructions,
        },
        { "Mcp-Session-Id": server.newSessionId() },
      );
    }
    case "ping":
      return ok(id, {});
    case "logging/setLevel":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: server.tools });
    case "resources/list":
      return ok(id, { resources: [] });
    case "resources/templates/list":
      return ok(id, { resourceTemplates: [] });
    case "prompts/list":
      return ok(id, { prompts: [] });
    case "completion/complete":
      return ok(id, { completion: { values: [], hasMore: false } });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const args = msg.params?.arguments;
      if (
        args !== undefined &&
        (typeof args !== "object" || args === null || Array.isArray(args))
      )
        return rpcError(id, -32602, "Tool arguments must be an object");
      try {
        const result = await server.call(
          name,
          (args ?? {}) as Record<string, unknown>,
        );
        return result
          ? ok(id, result)
          : rpcError(id, -32602, `Unknown tool: ${name}`);
      } catch (err) {
        console.error("[mcp] tool failed:", name, (err as Error).message);
        return ok(
          id,
          toolResult(
            "Something went wrong. Please try again in a moment.",
            true,
          ),
        );
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${msg.method}`);
  }
}

/** The WWW-Authenticate header that sends an MCP client to sign in (RFC 9728 + RFC 6750). */
export function wwwAuthenticate(origin: string, invalidToken: boolean): string {
  const parts = [
    `resource_metadata="${origin}/.well-known/oauth-protected-resource/api/mcp"`,
    `scope="videos"`,
  ];
  if (invalidToken)
    parts.unshift(
      `error="invalid_token"`,
      `error_description="The access token is invalid or was revoked"`,
    );
  return `Bearer ${parts.join(", ")}`;
}
