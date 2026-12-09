import { useState, useCallback, useEffect, useRef } from "react";
import { Copy, RefreshCw, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { aiErrorMessage } from "@/lib/ai-error";
import type { LengthRange } from "@/lib/suggestion-length";
import { CharacterCount } from "./CharacterCount";

/** What the box says before there is a suggestion. */
export const RECOMMENDATION_PLACEHOLDER = "Click regenerate to generate...";

interface EditableRecommendationProps {
  label: string;
  initialValue: string;
  /** Shows the text's length, marked when it falls outside this range. */
  lengthRange?: LengthRange;
  onRegenerate: () => Promise<string>;
  onToast: (message: string) => void;
  aiDisabled?: boolean;
  className?: string;
}

export function EditableRecommendation({
  label,
  initialValue,
  lengthRange,
  onRegenerate,
  onToast,
  aiDisabled = false,
  className,
}: EditableRecommendationProps) {
  const [text, setText] = useState(initialValue);
  // Last generation failure, shown inside the box until the next attempt or a
  // new suggestion. The toast alone disappears within seconds and leaves an
  // empty box that looks like nothing happened (#67).
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync state when initialValue changes (e.g., when AI suggestions complete)
  useEffect(() => {
    setText(initialValue);
    setError(null);
  }, [initialValue]);

  // Auto-resize textarea to fit content
  const adjustHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [text, adjustHeight]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    onToast("Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  }, [text, onToast]);

  const handleRegenerate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const newText = await onRegenerate();
      setText(newText);
      onToast("Recommendation regenerated");
    } catch (err) {
      const message = aiErrorMessage(err, "Failed to regenerate");
      onToast(message);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [onRegenerate, onToast]);

  return (
    <div className={cn("rounded-card bg-surface-2 p-3", className)}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-body-12 uppercase tracking-wider text-muted">
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopy}
            className={cn(
              "rounded-full p-1.5 transition-colors",
              copied
                ? "bg-good/15 text-good"
                : "text-muted hover:bg-surface-2 hover:text-ink",
            )}
            title="Copy to clipboard"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={handleRegenerate}
            disabled={loading || aiDisabled}
            className="rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-ink transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted"
            title={aiDisabled ? "Activate Optia Pro or add your own Anthropic key in options" : "Regenerate"}
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", loading && "animate-spin")}
            />
          </button>
        </div>
      </div>
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          adjustHeight();
        }}
        rows={1}
        className="w-full rounded-input bg-surface px-3 py-2 text-body-16 text-ink placeholder:text-faint outline-none focus:ring-1 focus:ring-brand transition-shadow resize-none overflow-hidden"
      />
      {lengthRange && text && text !== RECOMMENDATION_PLACEHOLDER && (
        <CharacterCount text={text} range={lengthRange} />
      )}
      {error && (
        <p role="alert" className="mt-2 text-body-12 text-poor">
          {error}
        </p>
      )}
      {aiDisabled && (
        <p className="mt-2 text-body-12 text-muted opacity-70">
          Activate Optia Pro or add your own Anthropic key in options to use AI suggestions.
        </p>
      )}
    </div>
  );
}
