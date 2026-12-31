export const BORDER = "border-hairline";

export const WINDOW = `lm-card border bg-surface shadow-window dark:shadow-none ${BORDER}`;

export const MONO_LABEL = "text-xs tracking-normal text-accent-text";

export const BADGE =
  "rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold tracking-normal text-accent-text";

export const MUTED = "text-muted-text";

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

export const FOCUS_ROW =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

export const BUTTON_PRIMARY = `inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover ${FOCUS_RING}`;

export const BUTTON_PILL = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover ${FOCUS_RING}`;

export const BUTTON_ICON = `flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground transition-colors duration-200 hover:bg-accent-hover ${FOCUS_RING}`;
