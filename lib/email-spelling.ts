/**
 * The phone agent reads an email back to the caller letter by letter, then writes
 * the address into send_quote itself. On a test call it read back
 * "Z, A, K, I, H, A, I, D, E, R, four, four, four", the caller confirmed it, and it
 * then sent "zakiihaider444@gmail.com", so the quote went to a stranger. The agent
 * now also sends the spelling it read back, and the quote route checks the two
 * agree before anything is emailed.
 */

const NUMBER_WORDS: Record<string, string> = {
  zero: "0",
  oh: "0",
  nought: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
};

const SYMBOL_WORDS: Record<string, string> = {
  at: "@",
  dot: ".",
  period: ".",
  point: ".",
  dash: "-",
  hyphen: "-",
  underscore: "_",
  plus: "+",
};

const REPEAT_WORDS: Record<string, number> = { double: 2, triple: 3 };

/** One read-back piece ("Z", "four", "A as in Alpha", "double seven", "gmail") as characters. */
function pieceToChars(piece: string): string {
  let words = piece
    .toLowerCase()
    .replace(/[^a-z0-9@._+\- ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "";

  // Phonetic read-backs: "A as in Alpha", "M for Mike". Keep only the character.
  const cut = words.findIndex((w, i) => i > 0 && ((w === "as" && words[i + 1] === "in") || w === "for"));
  if (cut > 0) words = words.slice(0, cut);

  let times = 1;
  if (words.length > 1 && REPEAT_WORDS[words[0]]) {
    times = REPEAT_WORDS[words[0]];
    words = words.slice(1);
  }
  return words.map((w) => NUMBER_WORDS[w] ?? SYMBOL_WORDS[w] ?? w).join("").repeat(times);
}

/** "D, E, V, one, zero, one, at, G, M, A, I, L, dot, C, O, M" -> "dev101@gmail.com" */
export function spellingToText(spelling: string): string {
  return spelling
    .split(/[,;\n]+/)
    .map(pieceToChars)
    .join("");
}

/**
 * Whether the email sent agrees with the spelling the caller confirmed. A spelling
 * without "@" covers only the part before it, which is the half read back letter by
 * letter. An empty or unreadable spelling has nothing to check against, so it passes.
 */
export function checkEmailAgainstSpelling(
  email: string,
  spelling: string,
): { ok: boolean; spelled: string } {
  const spelled = spellingToText(spelling);
  if (!spelled) return { ok: true, spelled };
  const sent = email.trim().toLowerCase();
  const compared = spelled.includes("@") ? sent : sent.split("@")[0];
  return { ok: compared === spelled, spelled };
}
