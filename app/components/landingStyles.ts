export const BORDER = "border-[rgba(138,67,104,0.28)] dark:border-[rgba(223,158,192,0.24)]";

export const WINDOW = `rounded-2xl border bg-[#FCF7FA] shadow-window dark:bg-[#211720] dark:shadow-none ${BORDER}`;

export const MONO_LABEL =
  "text-xs tracking-normal text-[#1E131B] opacity-65 dark:text-[#F6EFF4]";

export const BADGE =
  "rounded-md border border-[#1E131B]/40 px-2.5 py-1 text-xs tracking-normal text-[#1E131B] opacity-65 dark:border-[#DF9EC0]/40 dark:text-[#F6EFF4]";

export const MUTED = "text-[#1E131B]/80 dark:text-[#DF9EC0]/80";

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E131B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F4EF] dark:focus-visible:ring-[#120D11] dark:focus-visible:ring-offset-[#161615]";

export const FOCUS_ROW =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E131B] dark:focus-visible:ring-[#120D11]";

const TACTILE =
  "shadow-[inset_0_-1px_0_rgb(0_0_0/0.18)] transition-[filter,transform,box-shadow] duration-200 hover:brightness-110 active:translate-y-px active:shadow-none dark:shadow-[inset_0_-1px_0_rgb(0_0_0/0.12)] dark:active:shadow-none";

export const BUTTON_PRIMARY = `inline-flex items-center justify-center gap-2 rounded-lg bg-[#DF9EC0] px-6 py-3 text-base font-semibold text-[#120D11] dark:bg-[#DF9EC0] dark:text-[#120D11] ${TACTILE} ${FOCUS_RING}`;

export const BUTTON_PILL = `inline-flex items-center justify-center gap-2 rounded-md bg-[#DF9EC0] px-6 py-3 text-base font-semibold text-[#120D11] dark:bg-[#DF9EC0] dark:text-[#120D11] ${TACTILE} ${FOCUS_RING}`;

export const BUTTON_ICON = `flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#DF9EC0] text-[#120D11] dark:bg-[#DF9EC0] dark:text-[#120D11] ${TACTILE} ${FOCUS_RING}`;
