import { NextResponse } from "next/server";
import { CATALOG_PRICING } from "@/lib/catalog-pricing";
import { describeOfficeHours, officeState, OFFICE_HOURS_CONFIG } from "@/lib/office-hours";
import { buildServiceList, loadVoiceCatalog } from "@/lib/voice-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * "Is the office open?" for the phone agent.
 *
 * The 0800 goes straight to Vapi, so there is no telephony-level business-hours
 * routing in front of it — the assistant asks this at the start of every call and
 * transfers the caller to a human when the team is in.
 *
 * The answer also carries the live service list from Base44. The agent calls this
 * first on every call, phone or website, so a service added in the CRM reaches the
 * agent without a prompt edit. Website calls never pass through the
 * assistant-request webhook, so {{service_list}} alone left them with no list.
 *
 * Hours are Europe/London so BST is handled without us tracking the clock change.
 */

/** The live list, or the snapshot if Base44 fails. Never throws: the call must go on. */
async function liveServiceList(): Promise<string> {
  const started = Date.now();
  try {
    const catalog = await loadVoiceCatalog();
    console.log(`[office-hours] catalog=${catalog.source} services=${catalog.services.length} ms=${Date.now() - started}`);
    return buildServiceList(catalog.services);
  } catch (err) {
    console.error("[office-hours] catalog=snapshot, building the list failed:", err);
    return buildServiceList(CATALOG_PRICING);
  }
}

/** Vapi reads `result` aloud to the model, so it must say what to DO. */
function spokenResult(isOpen: boolean, clock: string, serviceList: string) {
  const state = isOpen
    ? `OPEN. The team are in the office right now (${clock} UK time) and they handle daytime enquiries themselves. Do NOT quote and do NOT ask for measurements or the site address. Tell the caller the team are in and someone will call them straight back, take only their full name, phone number and a short description of the work, then call send_quote with those details and NO services so the lead is logged. Then end the call politely.`
    : `CLOSED. The office is closed right now (${clock} UK time). Handle the call yourself: take their details and produce the quotation as normal.`;
  const use = isOpen
    ? "Use it only to tell the caller whether we do the work they mention. Do not quote while the office is open."
    : "These are the only services you can quote. Copy names to send_quote character for character.";
  const hours = `OFFICE HOURS: ${describeOfficeHours()}. If the caller asks when the office is open, tell them that. For bank holidays and Christmas, say the team can confirm.`;
  return `${state}\n\n${hours}\n\nSERVICE LIST (live from the CRM, one service per line: service name | what to ask for | short description). ${use}\n${serviceList}`;
}

async function respond(toolCallId: string | null) {
  const { isOpen, clock } = officeState();
  const serviceList = await liveServiceList();
  const spoken = spokenResult(isOpen, clock, serviceList);
  if (toolCallId) {
    return NextResponse.json({ results: [{ toolCallId, result: spoken }] });
  }
  return NextResponse.json({
    isOpen,
    ukTime: clock,
    openHour: OFFICE_HOURS_CONFIG.OPEN_HOUR,
    closeHour: OFFICE_HOURS_CONFIG.CLOSE_HOUR,
    openDays: OFFICE_HOURS_CONFIG.OPEN_DAYS,
    message: spoken,
  });
}

export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    // Vapi sometimes posts an empty body; the answer doesn't depend on input.
  }
  const message = body.message as { toolCalls?: Array<{ id?: string }> } | undefined;
  const id = Array.isArray(message?.toolCalls) ? message!.toolCalls[0]?.id : undefined;
  return respond(typeof id === "string" ? id : null);
}

/** Plain GET so the hours and the agent's service list can be checked in a browser. */
export async function GET() {
  return respond(null);
}
