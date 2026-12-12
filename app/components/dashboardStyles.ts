// Shared surface + control classes for the dashboard interior. The card surface
// and hairline border match the landing page windows.
export const WINDOW =
  "rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] shadow-window dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:shadow-none";

export const HAIRLINE = "border-[rgba(138,67,104,0.28)] dark:border-[rgba(223,158,192,0.24)]";

export const DIVIDE = "divide-[rgba(138,67,104,0.28)] dark:divide-[rgba(223,158,192,0.24)]";

export const MUTED_TEXT = "text-[#1E131B]/80 dark:text-[#DF9EC0]/80";

// Quiet sentence-case label used for pane headings ("Today", "Client").
// tabular-nums keeps counters like "1/3 done" from jittering.
export const PANE_LABEL = `text-xs tracking-normal tabular-nums ${MUTED_TEXT}`;

export const ACCENT_TEXT = "text-[#1E131B] dark:text-[#F6EFF4]";

export const FIELD =
  "h-10 w-full rounded-lg border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] px-3 text-sm text-[#1E131B] placeholder:text-[#1E131B]/45 transition-colors duration-200 focus:border-[#1E131B] focus:outline-none focus:ring-2 focus:ring-[#1E131B]/30 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:text-[#F6EFF4] dark:placeholder:text-[#DF9EC0]/45 dark:focus:border-[#120D11] dark:focus:ring-[#120D11]/30";

export const POPOVER =
  "rounded-xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-1 shadow-xl dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]";

export const FOCUS_ROW =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E131B] dark:focus-visible:ring-[#120D11]";
