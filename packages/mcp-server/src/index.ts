#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { QR_SOLUTIONS } from "@nuktaqr/solutions";

const API_BASE = process.env.NUKTAQR_API_BASE_URL ?? "http://localhost:3000/api/v1";
const API_KEY = process.env.NUKTAQR_API_KEY ?? "";

const server = new Server(
  { name: "nuktaqr-mcp", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "list_qr_solutions",
      description: "List all 32 supported NuktaQR code solutions.",
      inputSchema: { type: "object", properties: {} },
    },
    {
      name: "create_qr_code",
      description: "Create a static or dynamic QR code in NuktaQR.",
      inputSchema: {
        type: "object",
        required: ["name", "solutionType"],
        properties: {
          name: { type: "string" },
          solutionType: { type: "string" },
          mode: { type: "string", enum: ["static", "dynamic"] },
          targetUrl: { type: "string" },
          payload: { type: "object" },
        },
      },
    },
    {
      name: "get_qr_analytics",
      description: "Fetch scan analytics for a NuktaQR code by ID.",
      inputSchema: {
        type: "object",
        required: ["qrId"],
        properties: { qrId: { type: "string" } },
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params;

  if (name === "list_qr_solutions") {
    return {
      content: [{ type: "text", text: JSON.stringify(QR_SOLUTIONS, null, 2) }],
    };
  }

  if (name === "create_qr_code") {
    const res = await fetch(`${API_BASE}/qr`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
      },
      body: JSON.stringify(args),
    });
    const text = await res.text();
    return { content: [{ type: "text", text }] };
  }

  if (name === "get_qr_analytics") {
    const qrId = String((args as Record<string, unknown>).qrId ?? "");
    const res = await fetch(`${API_BASE}/analytics/${encodeURIComponent(qrId)}`, {
      headers: API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {},
    });
    const text = await res.text();
    return { content: [{ type: "text", text }] };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
