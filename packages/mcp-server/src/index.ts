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

const authHeaders = (): Record<string, string> => ({
  "Content-Type": "application/json",
  ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
});

const server = new Server(
  { name: "nuktaqr-mcp", version: "1.0.0" },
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
      name: "list_qr_codes",
      description: "List QR codes in the active workspace.",
      inputSchema: { type: "object", properties: { search: { type: "string" } } },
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
      name: "update_qr_code",
      description: "Update a dynamic QR code destination or payload without reprinting.",
      inputSchema: {
        type: "object",
        required: ["id"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          targetUrl: { type: "string" },
          payload: { type: "object" },
          isActive: { type: "boolean" },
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
    {
      name: "bulk_manage_qr",
      description: "Find, add, update, or delete bulk QR codes by slug.",
      inputSchema: {
        type: "object",
        required: ["action"],
        properties: {
          action: { type: "string", enum: ["find", "add", "update", "delete"] },
          slug: { type: "string" },
          records: { type: "array", items: { type: "object" } },
        },
      },
    },
    {
      name: "parse_business_card_ocr",
      description: "Extract structured contact fields from business card text and optionally save to CRM.",
      inputSchema: {
        type: "object",
        required: ["rawText"],
        properties: {
          rawText: { type: "string" },
          saveToContacts: { type: "boolean" },
        },
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params;
  const a = args as Record<string, unknown>;

  if (name === "list_qr_solutions") {
    return { content: [{ type: "text", text: JSON.stringify(QR_SOLUTIONS, null, 2) }] };
  }

  if (name === "list_qr_codes") {
    const q = a.search ? `?search=${encodeURIComponent(String(a.search))}` : "";
    const res = await fetch(`${API_BASE}/qr${q}`, { headers: authHeaders() });
    return { content: [{ type: "text", text: await res.text() }] };
  }

  if (name === "create_qr_code") {
    const res = await fetch(`${API_BASE}/qr`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(a),
    });
    return { content: [{ type: "text", text: await res.text() }] };
  }

  if (name === "update_qr_code") {
    const { id, ...rest } = a;
    const res = await fetch(`${API_BASE}/qr/${encodeURIComponent(String(id ?? ""))}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify(rest),
    });
    return { content: [{ type: "text", text: await res.text() }] };
  }

  if (name === "get_qr_analytics") {
    const res = await fetch(
      `${API_BASE}/analytics/${encodeURIComponent(String(a.qrId ?? ""))}`,
      { headers: authHeaders() }
    );
    return { content: [{ type: "text", text: await res.text() }] };
  }

  if (name === "bulk_manage_qr") {
    const res = await fetch(`${API_BASE}/bulk/api`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(a),
    });
    return { content: [{ type: "text", text: await res.text() }] };
  }

  if (name === "parse_business_card_ocr") {
    const res = await fetch(`${API_BASE}/ocr/business-card`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(a),
    });
    return { content: [{ type: "text", text: await res.text() }] };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
