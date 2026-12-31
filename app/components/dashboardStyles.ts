// Shared surface + control classes for the dashboard interior. Surfaces,
// hairline borders, and focus rings all use the Signature Mauve family.
export const WINDOW = "lm-card lm-mauve-surface";

export const HAIRLINE = "border-mauve-hairline";

export const DIVIDE = "divide-mauve-hairline";

// Secondary labels use the muted mauve text color.
export const MUTED_TEXT = "text-mauve-muted";

// Quiet sentence-case label used for pane headings ("Today", "Client").
// tabular-nums keeps counters like "1/3 done" from jittering.
export const PANE_LABEL = `text-xs tracking-normal tabular-nums ${MUTED_TEXT}`;

export const ACCENT_TEXT = "text-mauve-ink";

export const FIELD =
  "h-11 w-full rounded-md border border-mauve-hairline bg-mauve-surface px-3 text-sm text-mauve-ink placeholder:text-mauve-muted transition-colors duration-200 focus:border-mauve-accent focus:outline-none focus:ring-2 focus:ring-mauve-accent/50 sm:h-10";

export const POPOVER = "lm-card lm-mauve-surface p-1";

export const FOCUS_ROW =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-mauve-accent";
