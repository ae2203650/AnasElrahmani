import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { limit } from "../../../lib/rateLimit";
import { SYSTEM_PROMPT, PROTECTED_INSTRUCTIONS } from "../../../lib/chatPrompt";
import { REFUSAL, looksLikeInjection, createLeakDetector } from "../../../lib/chatGuard";



/* ---------- Limits ---------- */
const MAX_INPUT_CHARS = 500; // per user message, enforced here (the UI also caps it)
const MAX_MESSAGES = 20; // whole conversation (user + assistant turns)
const MAX_ASSISTANT_CHARS = 4000; // assistant turns are echoed back by the client
const MAX_BODY_BYTES = 64 * 1024;
const MAX_OUTPUT_TOKENS = 600;

const MessageSchema = z.object({
  role: z.enum(["user", "model", "assistant"]),
  content: z.string().trim().min(1),
});
const BodySchema = z.object({ messages: z.array(MessageSchema).min(1) });

/* Blocks a reply only if it repeats 60+ characters of the instruction text. */
const leaksInstructions = createLeakDetector(PROTECTED_INSTRUCTIONS, 60);

const reply = (text: string, status = 200, headers?: HeadersInit) =>
  NextResponse.json({ reply: text }, { status, headers });

function clientIp(req: NextRequest) {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  // Rate limit first, so rejected and malformed requests count too.
  const rl = await limit(clientIp(req));
  if (!rl.success) {
    const retryAfter = Math.max(1, Math.ceil((rl.reset - Date.now()) / 1000));
    return reply(
      "You've sent a lot of messages in a short time. Please wait a few minutes and try again.",
      429,
      { "Retry-After": String(retryAfter) }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return reply("Chat is currently unavailable. Please try again later.", 500);
  }

  let messages: z.infer<typeof MessageSchema>[];
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) return reply("That request is too large.", 413);
    const parsed = BodySchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return reply("Sorry, I couldn't read that message. Please try again.", 400);
    messages = parsed.data.messages;
  } catch {
    return reply("Sorry, I couldn't read that message. Please try again.", 400);
  }

  if (messages.length > MAX_MESSAGES) {
    return reply(
      "This conversation has reached its length limit. Refresh the page to start a new one.",
      400
    );
  }

  const last = messages[messages.length - 1];
  if (last.role !== "user") return reply("Sorry, I couldn't read that message. Please try again.", 400);

  for (const m of messages) {
    const max = m.role === "user" ? MAX_INPUT_CHARS : MAX_ASSISTANT_CHARS;
    if (m.content.length > max) {
      return reply(
        m.role === "user"
          ? `Please keep your message under ${MAX_INPUT_CHARS} characters.`
          : "Sorry, I couldn't read that message. Please try again.",
        400
      );
    }
  }

  if (looksLikeInjection(last.content)) return reply(REFUSAL);

  try {
    const callGemini = () =>
      fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // Key in a header, not the URL, so it can't end up in URL logs.
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: messages.map((m) => ({
              role: m.role === "user" ? "user" : "model",
              parts: [{ text: m.content }],
            })),
            generationConfig: {
              maxOutputTokens: MAX_OUTPUT_TOKENS,
              temperature: 0.4,
            },
          }),
        }
      );

    let res = await callGemini();
    // Google occasionally answers 500/503 when the model is overloaded; one quick retry.
    if (res.status === 500 || res.status === 503) {
      await new Promise((r) => setTimeout(r, 700));
      res = await callGemini();
    }

    if (!res.ok) {
      // Log status only; never forward upstream error text to the client.
      console.error("Gemini API error:", res.status);
      if (res.status === 429) {
        // The API key's own quota (shared by all visitors), not this visitor's limit.
        return reply("I'm getting a lot of questions right now. Please try again in a minute.", 503, {
          "Retry-After": "60",
        });
      }
      return reply("Sorry, I'm having trouble connecting right now. Please try again in a moment.", 502);
    }

    const data = await res.json();
    const text: string | undefined = data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("")
      .trim();

    if (!text) return reply("I couldn't generate a response. Please try again.");
    if (leaksInstructions(text)) return reply(REFUSAL);
    return reply(text);
  } catch {
    console.error("Chat API error");
    return reply("Something went wrong. Please try again.", 500);
  }
}
