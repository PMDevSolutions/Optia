import { useState, useCallback, useEffect, useRef } from "react";
import { Copy, RefreshCw, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { aiErrorMessage } from "@/lib/ai-error";

interface H2Item {
  index: number;
  text: string;
  suggestion: string;
}

interface H2SelectionListProps {
  items: H2Item[];
  /** The heading to offer first. One H2 with the keyword passes the check (#108). */
  suggestedIndex?: number;
  onRegenerateOne: (index: number, h2Text: string) => Promise<string>;
  onToast: (message: string) => void;
  aiDisabled?: boolean;
  className?: string;
}

function omitIndex(errors: Record<number, string>, index: number): Record<number, string> {
  if (!(index in errors)) return errors;
  const next = { ...errors };
  delete next[index];
  return next;
}

export function H2SelectionList({
  items,
  suggestedIndex = 0,
  onRegenerateOne,
  onToast,
  aiDisabled = false,
  className,
}: H2SelectionListProps) {
  const [suggestions, setSuggestions] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const item of items) {
      if (item.suggestion) map[item.index] = item.suggestion;
    }
    return map;
  });
  const textareaRefs = useRef<Map<number, HTMLTextAreaElement>>(new Map());

  // Sync suggestions when items change (e.g., when AI suggestions complete)
  useEffect(() => {
    const newMap: Record<number, string> = {};
    for (const item of items) {
      if (item.suggestion) newMap[item.index] = item.suggestion;
    }
    setSuggestions((prev) => {
      // Only update if there are new suggestions from props
      const hasNewSuggestions = items.some(
        (item) => item.suggestion && item.suggestion !== prev[item.index]
      );
      return hasNewSuggestions ? { ...prev, ...newMap } : prev;
    });
  }, [items]);

  // Auto-resize a specific textarea
  const adjustHeight = useCallback((index: number) => {
    const textarea = textareaRefs.current.get(index);
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, []);

  // Adjust all textarea heights when suggestions change
  useEffect(() => {
    for (const index of Object.keys(suggestions).map(Number)) {
      adjustHeight(index);
    }
  }, [suggestions, adjustHeight]);
  const [loadingItems, setLoadingItems] = useState<Set<number>>(new Set());
  const [copiedItems, setCopiedItems] = useState<Set<number>>(new Set());
  const [showAll, setShowAll] = useState(false);
  // Per-item generation failures, shown inside each item's card until that
  // item is retried (#67).
  const [errors, setErrors] = useState<Record<number, string>>({});

  const handleRegenerateOne = useCallback(
    async (index: number, h2Text: string) => {
      setLoadingItems((prev) => new Set(prev).add(index));
      setErrors((prev) => omitIndex(prev, index));
      try {
        const result = await onRegenerateOne(index, h2Text);
        setSuggestions((prev) => ({ ...prev, [index]: result }));
        onToast("H2 suggestion regenerated");
      } catch (err) {
        const message = aiErrorMessage(err, "Failed to regenerate");
        onToast(message);
        setErrors((prev) => ({ ...prev, [index]: message }));
      } finally {
        setLoadingItems((prev) => {
          const next = new Set(prev);
          next.delete(index);
          return next;
        });
      }
    },
    [onRegenerateOne, onToast],
  );

  const handleCopy = useCallback(
    async (index: number) => {
      const text = suggestions[index];
      if (!text) return;
      await navigator.clipboard.writeText(text);
      setCopiedItems((prev) => new Set(prev).add(index));
      onToast("Copied to clipboard");
      setTimeout(() => {
        setCopiedItems((prev) => {
          const next = new Set(prev);
          next.delete(index);
          return next;
        });
      }, 2000);
    },
    [suggestions, onToast],
  );

  const visibleItems = showAll ? items : [items[suggestedIndex] ?? items[0]];

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <span className="text-body-12 uppercase tracking-wider text-muted">
        {showAll ? "H2 Headings" : "Suggested H2 to change"}
      </span>

      {aiDisabled && (
        <p className="text-body-12 text-muted opacity-70">
          Activate Optia Pro or add your own Anthropic key in options to use AI suggestions.
        </p>
      )}

      {visibleItems.map((item) => {
        const suggestion = suggestions[item.index] ?? "";
        const isLoading = loadingItems.has(item.index);
        const isCopied = copiedItems.has(item.index);

        return (
          <div key={item.index} className="rounded-card bg-surface-2 p-3">
            <div className="mb-1.5 text-body-12 text-muted">
              <span className="font-medium text-ink">H2 #{item.index + 1}:</span>{" "}
              {item.text}
            </div>
            <div className="flex gap-2">
              <textarea
                ref={(el) => {
                  if (el) textareaRefs.current.set(item.index, el);
                }}
                value={suggestion}
                onChange={(e) => {
                  setSuggestions((prev) => ({ ...prev, [item.index]: e.target.value }));
                  adjustHeight(item.index);
                }}
                placeholder="Click regenerate to get a suggestion..."
                rows={1}
                className="flex-1 rounded-input bg-surface px-3 py-2 text-body-12 text-ink placeholder:text-faint outline-none focus:ring-1 focus:ring-brand transition-shadow resize-none overflow-hidden"
              />
              <div className="flex items-start gap-1">
                <button
                  onClick={() => handleCopy(item.index)}
                  disabled={!suggestion}
                  className={cn(
                    "rounded-full p-1.5 transition-colors disabled:opacity-30",
                    isCopied
                      ? "bg-good/15 text-good"
                      : "text-muted hover:bg-surface-2 hover:text-ink",
                  )}
                  title="Copy"
                >
                  {isCopied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  onClick={() => handleRegenerateOne(item.index, item.text)}
                  disabled={isLoading || aiDisabled}
                  className="rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-ink transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted"
                  title={aiDisabled ? "Activate Optia Pro or add your own Anthropic key in options" : "Regenerate"}
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
                  />
                </button>
              </div>
            </div>
            {errors[item.index] && (
              <p role="alert" className="mt-1.5 text-body-12 text-poor">
                {errors[item.index]}
              </p>
            )}
          </div>
        );
      })}

      {items.length > 1 && (
        <button
          type="button"
          onClick={() => setShowAll((shown) => !shown)}
          className="self-start text-body-12 font-semibold text-brand hover:underline"
        >
          {showAll ? "Show one heading" : `Show all ${items.length} headings`}
        </button>
      )}
    </div>
  );
}
