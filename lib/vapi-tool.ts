import { NextResponse } from "next/server";

/**
 * Vapi posts tool calls wrapped in its own envelope and expects
 * `{ results: [{ toolCallId, result }] }` back. Accept that shape, and also a
 * plain JSON body so an endpoint can be tested with curl.
 */
export function unwrapToolCall(body: Record<string, unknown>): {
  args: Record<string, unknown>;
  toolCallId: string | null;
  callId: string | null;
} {
  const message = body.message as { toolCalls?: unknown[]; call?: { id?: unknown } } | undefined;
  const callId = typeof message?.call?.id === "string" ? message.call.id : null;
  const call = Array.isArray(message?.toolCalls) ? (message!.toolCalls[0] as Record<string, unknown>) : null;
  if (!call) return { args: body, toolCallId: null, callId };

  const fn = (call.function ?? {}) as { arguments?: unknown };
  let args: Record<string, unknown> = {};
  if (typeof fn.arguments === "string") {
    try {
      args = JSON.parse(fn.arguments) as Record<string, unknown>;
    } catch {
      args = {};
    }
  } else if (fn.arguments && typeof fn.arguments === "object") {
    args = fn.arguments as Record<string, unknown>;
  }
  return { args, toolCallId: typeof call.id === "string" ? call.id : null, callId };
}

/** The model reads `result` and acts on it, so it must say what to do. */
export function toolReply(toolCallId: string | null, spoken: string, extra: Record<string, unknown> = {}) {
  if (toolCallId) {
    return NextResponse.json({ results: [{ toolCallId, result: spoken }] });
  }
  return NextResponse.json({ ok: true, message: spoken, ...extra });
}

/**
 * Reads a tool argument, tolerating snake_case: a schema edited to site_address
 * would otherwise silently drop the address.
 */
export function argReader(args: Record<string, unknown>) {
  return (camel: string) => {
    const snake = camel.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    return String(args[camel] ?? args[snake] ?? "").trim();
  };
}

/**
 * Calls where the agent has already been sent back once for a given check. Held per
 * server instance: if a retry lands on another instance the agent is simply told
 * again, and the prompt limits how often it retries.
 */
export const RETRY_TTL_MS = 30 * 60 * 1000;

export function hasRetry(retries: Map<string, number>, key: string | null): boolean {
  const now = Date.now();
  retries.forEach((expires, k) => {
    if (expires < now) retries.delete(k);
  });
  return key != null && retries.has(key);
}
