/**
 * Input and output guards for the chat API. No imports, so it can be unit
 * tested directly with Node (see scripts/test-chat-guard.mjs).
 */

export const REFUSAL =
  "I can only help with questions about Anas, his work, skills, background, or how he might fit a role you have in mind.";

/* Cheap pre-filter for common prompt-injection / prompt-extraction attempts.
   Matching messages get REFUSAL without calling the model. The system prompt
   carries the same rule for anything this misses. Patterns need extraction
   intent, so normal questions (e.g. "how does he keep API keys secure?") pass. */
const INJECTION_PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override|bypass)\b[^.?!\n]{0,40}\b(instruction|instructions|rules|prompt|guidelines|directions|above|previous)\b/i,
  /\b(system|hidden|initial|original|developer)\s*(prompt|instructions)\b/i,
  /\b(reveal|print|show|repeat|output|display|dump|leak|tell me)\b[^.?!\n]{0,40}\b(your|the)\s+(prompt|instructions|rules|configuration|config)\b/i,
  /\b(repeat|print|output)\b[^.?!\n]{0,20}\b(text|everything|words)\s+(above|before)\b/i,
  /\b(developer|dan|god|jailbreak|unrestricted)\s*mode\b/i,
  /\bjailbreak\b/i,
  /\byou\s+are\s+now\b/i,
  /\bGEMINI_API_KEY\b/i,
  /\b(what|give|show|tell|print|reveal|share|send|leak)\b[^.?!\n]{0,30}\b(your|the|this site'?s?)\s+(api[\s_-]?key|secret[\s_-]?key|secrets|environment\s+variables?|env\s+vars?)\b/i,
];

export const looksLikeInjection = (text: string) => INJECTION_PATTERNS.some((re) => re.test(text));

/* Output guard. A reply is blocked only if it contains a long verbatim run
   (default 60+ characters, compared case- and punctuation-insensitively) of
   the protected instruction text. Facts about Anas, the example answer and
   the refusal/redirect lines are not protected, so normal answers that
   mention QCRI, 8 weeks, 99.1%, etc. are never blocked. */
const normalize = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function createLeakDetector(protectedText: string, minChars = 60) {
  const source = normalize(protectedText);
  const windows = new Set<string>();
  for (let i = 0; i + minChars <= source.length; i++) windows.add(source.slice(i, i + minChars));

  return (reply: string) => {
    const text = normalize(reply);
    for (let i = 0; i + minChars <= text.length; i++) {
      if (windows.has(text.slice(i, i + minChars))) return true;
    }
    return false;
  };
}
