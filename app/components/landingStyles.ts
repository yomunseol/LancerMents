export const BORDER = "border-[#E2D8E0] dark:border-[#4A2E46]";

export const WINDOW = `rounded-2xl border bg-white shadow-window dark:bg-[#221C21] dark:shadow-none ${BORDER}`;

export const MONO_LABEL =
  "text-xs tracking-normal text-[#85587D] opacity-65 dark:text-[#D8A8D3]";

export const BADGE =
  "rounded-full border border-[#85587D]/40 px-2.5 py-1 text-xs tracking-normal text-[#85587D] opacity-65 dark:border-[#D8A8D3]/40 dark:text-[#D8A8D3]";

export const MUTED = "text-[#151115]/60 dark:text-[#F8F4F7]/60";

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#85587D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F4F7] dark:focus-visible:ring-[#D8A8D3] dark:focus-visible:ring-offset-[#151115]";

export const FOCUS_ROW =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#85587D] dark:focus-visible:ring-[#D8A8D3]";

const TACTILE =
  "shadow-[inset_0_-1px_0_rgb(0_0_0/0.18)] transition-[filter,transform,box-shadow] duration-200 hover:brightness-110 active:translate-y-px active:shadow-none dark:shadow-[inset_0_-1px_0_rgb(0_0_0/0.12)] dark:active:shadow-none";

export const BUTTON_PRIMARY = `inline-flex items-center justify-center gap-2 rounded-lg bg-[#85587D] px-6 py-3 text-base font-semibold text-white dark:bg-[#D8A8D3] dark:text-[#151115] ${TACTILE} ${FOCUS_RING}`;

export const BUTTON_PILL = `inline-flex items-center justify-center gap-2 rounded-full bg-[#85587D] px-6 py-3 text-base font-semibold text-white dark:bg-[#D8A8D3] dark:text-[#151115] ${TACTILE} ${FOCUS_RING}`;

export const BUTTON_ICON = `flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#85587D] text-white dark:bg-[#D8A8D3] dark:text-[#151115] ${TACTILE} ${FOCUS_RING}`;
