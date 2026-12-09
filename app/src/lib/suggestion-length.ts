export interface LengthRange {
  min?: number;
  max: number;
}

/**
 * How long a suggestion may be, per check. The title and meta description
 * length checks and the prompts use the same numbers, and so does the hosted
 * service (optia-backend src/lib/ai.ts). Keep them in step.
 */
export const SUGGESTION_LENGTHS = {
  "title-keyword": { max: 60 },
  "meta-description-keyword": { min: 120, max: 155 },
  "images-alt": { max: 124 },
} satisfies Record<string, LengthRange>;

/** "44 characters", or which limit it missed: "162 characters, over 155". */
export function describeLength(
  text: string,
  { min = 0, max }: LengthRange,
): { label: string; inRange: boolean } {
  const { length } = text;
  const count = `${length} ${length === 1 ? "character" : "characters"}`;
  if (length > max) return { label: `${count}, over ${max}`, inRange: false };
  if (length < min) return { label: `${count}, under ${min}`, inRange: false };
  return { label: count, inRange: true };
}
