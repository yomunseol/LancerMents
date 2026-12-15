// Shared surface + control classes for the dashboard interior. The card surface
// and hairline border match the landing page windows.
export const WINDOW =
  "rounded-2xl border border-[#E2D8E0] bg-[#FFFFFF] shadow-window dark:border-[#4A2E46] dark:bg-[#221C21] dark:shadow-none";

export const HAIRLINE = "border-[#E2D8E0] dark:border-[#4A2E46]";

export const DIVIDE = "divide-[#E2D8E0] dark:divide-[#4A2E46]";

// Secondary labels use a crisp off-white in dark mode (13.4:1 on the canvas).
export const MUTED_TEXT = "text-[#151115]/80 dark:text-[#DFD8DD]";

// Quiet sentence-case label used for pane headings ("Today", "Client").
// tabular-nums keeps counters like "1/3 done" from jittering.
export const PANE_LABEL = `text-xs tracking-normal tabular-nums ${MUTED_TEXT}`;

export const ACCENT_TEXT = "text-[#151115] dark:text-[#F8F4F7]";

export const FIELD =
  "h-11 w-full rounded-lg border border-[#E2D8E0] bg-[#FFFFFF] px-3 text-sm text-[#151115] placeholder:text-[#151115]/45 transition-colors duration-200 focus:border-[#151115] focus:outline-none focus:ring-2 focus:ring-[#151115]/30 dark:border-[#4A2E46] dark:bg-[#221C21] dark:text-[#F8F4F7] dark:placeholder:text-[#D8A8D3]/45 dark:focus:border-[#120D11] dark:focus:ring-[#120D11]/30 sm:h-10";

export const POPOVER =
  "rounded-xl border border-[#E2D8E0] bg-[#FFFFFF] p-1 shadow-xl dark:border-[#4A2E46] dark:bg-[#221C21]";

export const FOCUS_ROW =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#151115] dark:focus-visible:ring-[#120D11]";
