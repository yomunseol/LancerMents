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
    <div className="lm-card flex flex-col items-center justify-center border border-dashed border-hairline px-6 py-14 text-center">
      {icon && <div className="opacity-70">{icon}</div>}
      <p className="mt-4 text-base font-semibold text-primary-text">
        {title}
      </p>
      {subtitle && (
        <p className="mt-1 text-sm text-muted-text">
          {subtitle}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 rounded-control bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
