/**
 * Phone numbers the agent takes down. A caller corrected her number after the
 * lead was logged, the agent accepted "012537724444" (one digit too many) and
 * the CRM kept the old one. These checks catch a number that can't be a UK one
 * before it's saved.
 */

/** Digits only, with a +44 / 0044 prefix turned back into the leading zero. */
export function normaliseUkPhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  let hadCountryCode = false;
  if (digits.startsWith("0044")) {
    digits = digits.slice(4);
    hadCountryCode = true;
  } else if (digits.startsWith("44") && digits.length >= 12) {
    digits = digits.slice(2);
    hadCountryCode = true;
  }
  // "+44 (0) 7700 900123" keeps its zero; "+44 7700 900123" gets one back.
  if (hadCountryCode && !digits.startsWith("0")) digits = `0${digits}`;
  return digits;
}

/**
 * What's wrong with a normalised number, or null if it could be a UK number.
 * Nearly all are 11 digits; a few older area codes and 0800 numbers have 10.
 */
export function ukPhoneProblem(digits: string): "no_leading_zero" | "too_short" | "too_long" | null {
  if (!digits.startsWith("0")) return "no_leading_zero";
  if (digits.length < 10) return "too_short";
  if (digits.length > 11) return "too_long";
  return null;
}

/** The problem in words the agent can act on, without a digit count to repeat. */
export function describePhoneProblem(problem: NonNullable<ReturnType<typeof ukPhoneProblem>>): string {
  switch (problem) {
    case "no_leading_zero":
      return "doesn't start with 0";
    case "too_short":
      return "looks a digit or more short";
    case "too_long":
      return "looks a digit or more too long";
  }
}
