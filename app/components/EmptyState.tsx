"use client";

export default function EmptyState({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[rgba(138,67,104,0.28)] px-6 py-14 text-center dark:border-[rgba(223,158,192,0.24)]">
      {icon && <div className="opacity-70">{icon}</div>}
      <p className="mt-4 text-base font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
        {title}
      </p>
      {subtitle && (
        <p className="mt-1 text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
          {subtitle}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 rounded-lg bg-[#DF9EC0] px-5 py-2.5 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#DF9EC0] dark:text-[#120D11]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
