import { cn } from "@/lib/utils";
import { describeLength, type LengthRange } from "@/lib/suggestion-length";

interface CharacterCountProps {
  text: string;
  range: LengthRange;
}

/** The measured length of a suggestion, marked when it misses its range. */
export function CharacterCount({ text, range }: CharacterCountProps) {
  const { label, inRange } = describeLength(text, range);
  return <p className={cn("mt-1.5 text-body-12", inRange ? "text-muted" : "text-poor")}>{label}</p>;
}
