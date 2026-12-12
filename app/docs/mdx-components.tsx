import { isValidElement, type ComponentType, type ReactNode } from "react";
import { slugifyHeading } from "./lib/headings";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

const Callout = ({ children }: { children?: React.ReactNode }) => (
  <aside className="my-6 rounded-xl border-l-4 border-[#1E131B] bg-[#1E131B]/10 p-4 text-sm leading-6 text-[#1E131B] dark:border-[#DF9EC0] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]">
    {children}
  </aside>
);

export const mdxComponents: Record<string, ComponentType<Record<string, unknown>>> = {
  h2: ({ children, ...props }) => (
    <h2
      {...props}
      id={slugifyHeading(textOf(children as ReactNode))}
      className="mt-10 scroll-mt-24 text-2xl font-bold text-[#1E131B] dark:text-[#F6EFF4]"
    >
      {children as ReactNode}
    </h2>
  ),
  h3: ({ children, ...props }) => (
    <h3
      {...props}
      id={slugifyHeading(textOf(children as ReactNode))}
      className="mt-8 scroll-mt-24 text-lg font-semibold text-[#1E131B] dark:text-[#F6EFF4]"
    >
      {children as ReactNode}
    </h3>
  ),
  p: (props) => (
    <p className="mt-4 leading-7 text-[#1E131B]/85 dark:text-[#DF9EC0]/85" {...props} />
  ),
  ul: (props) => (
    <ul
      className="mt-4 list-disc space-y-2 pl-6 leading-7 text-[#1E131B]/85 dark:text-[#DF9EC0]/85"
      {...props}
    />
  ),
  ol: (props) => (
    <ol
      className="mt-4 list-decimal space-y-2 pl-6 leading-7 text-[#1E131B]/85 dark:text-[#DF9EC0]/85"
      {...props}
    />
  ),
  a: (props) => (
    <a
      className="font-medium text-[#1E131B] underline underline-offset-4 dark:text-[#F6EFF4]"
      {...props}
    />
  ),
  strong: (props) => (
    <strong className="font-semibold text-[#1E131B] dark:text-[#F6EFF4]" {...props} />
  ),
  code: (props) => (
    <code
      className="rounded bg-[#1E131B]/10 px-1.5 py-0.5 text-sm text-[#1E131B] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]"
      {...props}
    />
  ),
  pre: (props) => (
    <pre
      className="mt-4 overflow-x-auto rounded-xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-4 text-sm text-[#F3E7EE] dark:border-[rgba(223,158,192,0.24)]"
      {...props}
    />
  ),
  blockquote: Callout,
};
