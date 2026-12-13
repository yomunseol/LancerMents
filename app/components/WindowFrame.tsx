import type { ReactNode } from "react";
import { HAIRLINE } from "./dashboardStyles";

function Dots() {
  return (
    <span className="flex items-center gap-1.5" aria-hidden="true">
      {[0, 1, 2].map((dot) => (
        <span key={dot} className="h-2.5 w-2.5 rounded-md bg-[#151115]/10 dark:bg-[#D8A8D3]/15" />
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
  showDots = true,
  children,
}: {
  title: string;
  // 0–100. Renders a thin bar under the title instead of a plain divider.
  progress?: number;
  // Replaces the dots + title row (used by the daily grid search toolbar).
  header?: ReactNode;
  // Set false to keep the centered title but drop the traffic-light dots.
  showDots?: boolean;
  children: ReactNode;
}) {
  const safe =
    progress === undefined || !Number.isFinite(progress)
      ? 0
      : Math.min(100, Math.max(0, progress));

  return (
    <div>
      {header ? (
        <div className="px-6 pb-4 pt-6 sm:px-8">{header}</div>
      ) : (
        <div className="flex h-11 items-center gap-3 px-4">
          {showDots ? <Dots /> : <span className="w-[42px]" aria-hidden="true" />}
          <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
            {title}
          </p>
          <span className="w-[42px]" aria-hidden="true" />
        </div>
      )}
      {progress === undefined ? (
        <div className={`border-t ${HAIRLINE}`} />
      ) : (
        <div
          className="h-0.5 bg-[#E2D8E0] dark:bg-[#4A2E46]"
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(safe)}
        >
          <div
            className="h-full bg-[#151115] transition-[width] duration-500 ease-out motion-reduce:transition-none dark:bg-[#D8A8D3] dark:text-[#120D11]"
            style={{ width: `${safe}%` }}
          />
        </div>
      )}
      {children}
    </div>
  );
}
