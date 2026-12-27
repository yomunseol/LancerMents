import type { CSSProperties } from "react";

export type FixedPopoverPosition = {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
  maxHeight: number;
  up: boolean;
};

/**
 * Viewport-level fixed popover placement for custom pickers.
 * The panel opens above the trigger (like `bottom-full mb-2`) when there is
 * more room above than below, and always stays inside the viewport margins.
 */
export function computeFixedPopover(
  trigger: HTMLElement,
  options: {
    matchWidth?: boolean;
    minWidth?: number;
    width?: number;
    align?: "start" | "end";
    maxHeight?: number;
    gap?: number;
  } = {},
): FixedPopoverPosition {
  const margin = 8;
  const gap = options.gap ?? 8;
  const maxHeight = options.maxHeight ?? 280;
  const rect = trigger.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  const baseWidth =
    options.matchWidth === false
      ? options.width ?? 208
      : Math.max(rect.width, options.minWidth ?? 160);
  const width = Math.min(baseWidth, Math.max(120, viewportWidth - margin * 2));

  const rawLeft = options.align === "end" ? rect.right - width : rect.left;
  const left = Math.min(
    Math.max(margin, rawLeft),
    Math.max(margin, viewportWidth - width - margin),
  );

  const spaceBelow = viewportHeight - rect.bottom - gap - margin;
  const spaceAbove = rect.top - gap - margin;
  const up = spaceBelow < Math.min(maxHeight, 200) && spaceAbove > spaceBelow;
  const available = Math.max(120, Math.min(maxHeight, up ? spaceAbove : spaceBelow));

  return {
    left,
    width,
    maxHeight: available,
    up,
    top: up ? undefined : rect.bottom + gap,
    bottom: up ? viewportHeight - rect.top + gap : undefined,
  };
}

export function fixedPopoverStyle(
  position: FixedPopoverPosition | null,
): CSSProperties | undefined {
  if (!position) return undefined;
  return {
    left: position.left,
    top: position.top,
    bottom: position.bottom,
    width: position.width,
    maxHeight: position.maxHeight,
  };
}
