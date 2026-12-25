// Shared surface + control classes for the dashboard interior. The card surface
// and hairline border match the landing page windows.
export const WINDOW =
  "lm-card border border-hairline bg-surface";

export const HAIRLINE = "border-hairline";

export const DIVIDE = "divide-hairline";

// Secondary labels use the muted semantic text color.
export const MUTED_TEXT = "text-muted-text";

// Quiet sentence-case label used for pane headings ("Today", "Client").
// tabular-nums keeps counters like "1/3 done" from jittering.
export const PANE_LABEL = `text-xs tracking-normal tabular-nums ${MUTED_TEXT}`;

export const ACCENT_TEXT = "text-primary-text";

export const FIELD =
  "h-11 w-full rounded-control border border-hairline bg-surface px-3 text-sm text-primary-text placeholder:text-muted-text transition-colors duration-200 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 sm:h-10";

export const POPOVER =
  "lm-card border border-hairline bg-surface p-1";

export const FOCUS_ROW =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50";
