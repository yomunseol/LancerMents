import { isValidElement, type ComponentType, type ReactNode } from "react";
import { slugifyHeading } from "./lib/headings";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

const Callout = ({ children }: { children?: React.ReactNode }) => (
  <aside className="lm-card my-8 border border-hairline border-l-2 border-l-accent bg-accent-soft p-5 text-sm leading-7 text-primary-text/90">
    {children}
  </aside>
);

export const mdxComponents: Record<string, ComponentType<Record<string, unknown>>> = {
  h2: ({ children, ...props }) => (
    <h2
      {...props}
      id={slugifyHeading(textOf(children as ReactNode))}
      className="mt-10 scroll-mt-24 text-2xl font-semibold tracking-[-0.02em] text-primary-text"
    >
      {children as ReactNode}
    </h2>
  ),
  h3: ({ children, ...props }) => (
    <h3
      {...props}
      id={slugifyHeading(textOf(children as ReactNode))}
      className="mt-6 scroll-mt-24 text-lg font-semibold tracking-[-0.01em] text-primary-text"
    >
      {children as ReactNode}
    </h3>
  ),
  p: (props) => (
    <p
      className="mt-5 leading-[1.75] text-primary-text/85"
      {...props}
    />
  ),
  ul: (props) => (
    <ul
      className="mt-4 list-disc space-y-2.5 pl-6 leading-[1.75] text-primary-text/85 marker:text-accent-text"
      {...props}
    />
  ),
  ol: (props) => (
    <ol
      className="mt-4 list-decimal space-y-2.5 pl-6 leading-[1.75] text-primary-text/85 marker:text-accent-text"
      {...props}
    />
  ),
  a: (props) => {
    const href = typeof props.href === "string" ? props.href : "";
    const external = /^https?:\/\//.test(href);
    const externalProps = external
      ? { target: "_blank", rel: "noopener noreferrer" }
      : {};

    return (
      <a
        {...props}
        {...externalProps}
        className={
          external
            ? "mt-5 inline-flex items-center justify-center gap-2 rounded-control bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            : "font-medium text-accent-text underline decoration-accent/40 underline-offset-4 transition-colors duration-200 hover:text-accent-hover hover:decoration-accent"
        }
      />
    );
  },
  strong: (props) => (
    <strong className="font-semibold text-primary-text" {...props} />
  ),
  code: (props) => (
    <code
      className="rounded-control border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[0.85em] text-primary-text"
      {...props}
    />
  ),
  pre: (props) => (
    <pre
      className="mt-6 overflow-x-auto lm-card border border-hairline bg-surface p-5 font-mono text-[0.875rem] leading-7 text-primary-text [&_code]:border-0 [&_code]:bg-transparent [&_code]:px-0 [&_code]:py-0 [&_code]:text-[inherit]"
      {...props}
    />
  ),
  blockquote: Callout,
  table: ({ children, ...props }) => (
    <div className="lm-card mt-6 overflow-x-auto border border-hairline">
      <table className="w-full border-collapse text-left text-sm leading-7" {...props}>
        {children as ReactNode}
      </table>
    </div>
  ),
  thead: (props) => <thead className="bg-accent-soft text-primary-text" {...props} />,
  th: (props) => (
    <th
      className="border-b border-hairline px-4 py-3 text-left font-semibold text-primary-text"
      {...props}
    />
  ),
  tbody: (props) => (
    <tbody className="[&_tr:last-child_td]:border-b-0" {...props} />
  ),
  tr: (props) => <tr className="transition-colors duration-150 hover:bg-accent-soft/50" {...props} />,
  td: (props) => (
    <td
      className="border-b border-hairline px-4 py-3 align-top text-primary-text/85"
      {...props}
    />
  ),
  hr: (props) => <hr className="my-10 border-hairline" {...props} />,
};
