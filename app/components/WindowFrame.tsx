import type { ReactNode } from "react";
import { HAIRLINE } from "./dashboardStyles";

function Dots() {
  return (
    <span className="flex items-center gap-1.5" aria-hidden="true">
      {[0, 1, 2].map((dot) => (
        <span key={dot} className="h-2.5 w-2.5 rounded-md bg-[#1E131B]/10 dark:bg-[#DF9EC0]/15" />
      ))}
    </span>
  );
}

// Title bar shared by dashboard windows, matching the landing page mockups.
// Pass `header` to replace the title bar with a functional toolbar.
export default function WindowFrame({
  title,
  progress,
  header,
  children,
}: {
  title: string;
  // 0–100. Renders a thin bar under the title instead of a plain divider.
  progress?: number;
  // Replaces the dots + title row (used by the daily grid search toolbar).
  header?: ReactNode;
  children: ReactNode;
}) {
  const safe =
    progress === undefined || !Number.isFinite(progress)
      ? 0
      : Math.min(100, Math.max(0, progress));

  return (
    <div>
      {header ? (
        <div className="px-3 py-2.5">{header}</div>
      ) : (
        <div className="flex h-11 items-center gap-3 px-4">
          <Dots />
          <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
            {title}
          </p>
          <span className="w-[42px]" aria-hidden="true" />
        </div>
      )}
      {progress === undefined ? (
        <div className={`border-t ${HAIRLINE}`} />
      ) : (
        <div
          className="h-0.5 bg-[rgba(138,67,104,0.28)] dark:bg-[rgba(223,158,192,0.24)]"
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(safe)}
        >
          <div
            className="h-full bg-[#1E131B] transition-[width] duration-500 ease-out motion-reduce:transition-none dark:bg-[#DF9EC0] dark:text-[#120D11]"
            style={{ width: `${safe}%` }}
          />
        </div>
      )}
      {children}
    </div>
  );
}
