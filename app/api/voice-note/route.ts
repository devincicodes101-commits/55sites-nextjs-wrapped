import { NextResponse } from "next/server";
import { createCrmLead, findRecentCrmLead, isCrmConfigured, updateCrmRecord } from "@/lib/crm";
import { officeState } from "@/lib/office-hours";
import { describePhoneProblem, normaliseUkPhone, ukPhoneProblem } from "@/lib/uk-phone";
import { rejectUnlessFromVapi } from "@/lib/vapi-auth";
import { argReader, hasRetry, RETRY_TTL_MS, toolReply as reply, unwrapToolCall } from "@/lib/vapi-tool";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * The phone agent's add_note tool: something the caller says after send_quote has
 * already logged their enquiry. On test and live calls the agent said "I'll make
 * sure that's noted" about a Rottweiler on site, and "I've corrected that" about a
 * phone number, with nothing to save either, so both were lost.
 *
 * Adds the note to the lead logged earlier on the call, found by phone or email.
 * If that lead can't be found, logs a new one, so nothing is lost.
 */

const phoneRetries = new Map<string, number>();

export async function POST(request: Request) {
  const rejected = rejectUnlessFromVapi(request);
  if (rejected) return rejected;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { args, toolCallId, callId } = unwrapToolCall(body);
  const arg = argReader(args);
  const note = arg("note");
  const customerName = arg("customerName");
  const customerEmail = arg("customerEmail").toLowerCase();
  const customerPhone = arg("customerPhone") ? normaliseUkPhone(arg("customerPhone")) : "";
  const correctedPhone = arg("correctedPhone") ? normaliseUkPhone(arg("correctedPhone")) : "";
  const retryKey = callId ?? (customerPhone || customerEmail || null);

  if (!note && !correctedPhone) {
    console.log(`[voice-note] call=${callId ?? "none"} outcome=empty`);
    return reply(toolCallId, "Nothing was added: note was empty. Put what the caller wants the team to know in note and call add_note again.");
  }

  const phoneProblem = correctedPhone ? ukPhoneProblem(correctedPhone) : null;
  if (phoneProblem && !hasRetry(phoneRetries, retryKey)) {
    if (retryKey) phoneRetries.set(retryKey, Date.now() + RETRY_TTL_MS);
    console.log(`[voice-note] call=${callId ?? "none"} outcome=phone_to_check`);
    return reply(
      toolCallId,
      `The corrected number "${correctedPhone}" doesn't look like a complete UK number: it ${describePhoneProblem(phoneProblem)}. Nothing has been saved yet. Read it back to the caller in small groups and ask them to check it. Never mention how many digits it has. Then call add_note again with the right number, or the same one if they say it's right.`,
    );
  }
  if (retryKey) phoneRetries.delete(retryKey);

  if (!isCrmConfigured()) {
    console.error("[voice-note] CRM is not configured, so this note was not saved:", note);
    return reply(toolCallId, "The note couldn't be saved. Don't tell the caller it's been noted. Ask them to mention it when the team call, or in reply to the quote email.");
  }

  const { clock } = officeState();
  const phoneLine = correctedPhone
    ? ` Corrected phone number: ${correctedPhone}${customerPhone && customerPhone !== correctedPhone ? ` (was ${customerPhone})` : ""}.`
    : "";
  const added = `ADDED LATER ON THE CALL (${clock} UK): ${note}${phoneLine}`.trim();
  const done = correctedPhone
    ? "Saved: the team now have the corrected number on the enquiry."
    : "Saved: the note is on the caller's enquiry for the team.";

  const lead = await findRecentCrmLead({ phone: customerPhone, email: customerEmail });
  if (lead) {
    const updated = await updateCrmRecord("Lead", lead.id, {
      notes: [lead.notes, added].filter(Boolean).join("\n\n"),
      ...(correctedPhone ? { phone: correctedPhone } : {}),
    });
    if (updated) {
      // The quote is what a rep opens to ring the customer, so it needs the number too.
      if (correctedPhone && lead.converted_to_quote_id) {
        await updateCrmRecord("Quote", lead.converted_to_quote_id, { customer_phone: correctedPhone });
      }
      console.log(`[voice-note] call=${callId ?? "none"} outcome=added_to_lead phoneChanged=${Boolean(correctedPhone)}`);
      return reply(toolCallId, done);
    }
  }

  const leadId = await createCrmLead({
    name: customerName || "Phone enquiry",
    email: customerEmail,
    phone: correctedPhone || customerPhone,
    source: "AI Phone Agent",
    originCity: "UK",
    originDomain: "asbestosukteams.co.uk",
    serviceInterest: "Note from a caller",
    message: note,
    notes: `${added} This couldn't be attached to the caller's earlier enquiry, so check for a quote or call-back under the same name.`,
  });
  console.log(`[voice-note] call=${callId ?? "none"} outcome=${leadId ? "new_lead" : "failed"}`);
  return leadId
    ? reply(toolCallId, done)
    : reply(toolCallId, "The note couldn't be saved. Don't tell the caller it's been noted. Ask them to mention it when the team call, or in reply to the quote email.");
}
