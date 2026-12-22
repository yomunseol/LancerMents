import { isValidElement, type ComponentType, type ReactNode } from "react";
import { isExternalUrl } from "@/app/components/SmartLink";
import { slugifyHeading } from "./lib/headings";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

const Callout = ({ children }: { children?: React.ReactNode }) => (
  <aside className="my-6 rounded-xl border-l-4 border-[#1A1318] bg-[#E2D8E0]/60 p-4 text-sm leading-6 text-[#1A1318] dark:border-[#E2B4CC] dark:bg-[#E2B4CC]/10 dark:text-[#F8F2F6]">
    {children}
  </aside>
);

export const mdxComponents: Record<string, ComponentType<Record<string, unknown>>> = {
  h2: ({ children, ...props }) => (
    <h2
      {...props}
      id={slugifyHeading(textOf(children as ReactNode))}
      className="mt-10 scroll-mt-24 text-2xl font-bold text-[#1A1318] dark:text-[#F8F2F6]"
    >
      {children as ReactNode}
    </h2>
  ),
  h3: ({ children, ...props }) => (
    <h3
      {...props}
      id={slugifyHeading(textOf(children as ReactNode))}
      className="mt-8 scroll-mt-24 text-lg font-semibold text-[#1A1318] dark:text-[#F8F2F6]"
    >
      {children as ReactNode}
    </h3>
  ),
  p: (props) => (
    <p
      className="mt-4 leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100"
      {...props}
    />
  ),
  ul: (props) => (
    <ul
      className="mt-4 list-disc space-y-2 pl-6 leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100"
      {...props}
    />
  ),
  ol: (props) => (
    <ol
      className="mt-4 list-decimal space-y-2 pl-6 leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100"
      {...props}
    />
  ),
  a: (props) => {
    const href = typeof props.href === "string" ? props.href : "";
    const external = isExternalUrl(href);
    const externalProps = external
      ? { target: "_blank", rel: "noopener noreferrer" }
      : {};

    return (
      <a
        {...props}
        {...externalProps}
        className={
          external
            ? "mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-[#85587D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#85587D] dark:bg-[#D8A8D3] dark:text-[#151115] dark:focus-visible:ring-[#D8A8D3]"
            : "font-medium text-[#1A1318] underline underline-offset-4 dark:text-[#F8F2F6]"
        }
      />
    );
  },
  strong: (props) => (
    <strong className="font-semibold text-[#1A1318] dark:text-[#F8F2F6]" {...props} />
  ),
  code: (props) => (
    <code
      className="rounded bg-[#E2D8E0]/70 px-1.5 py-0.5 text-sm text-[#1A1318] dark:bg-[#E2B4CC]/10 dark:text-[#F8F2F6]"
      {...props}
    />
  ),
  pre: (props) => (
    <pre
      className="mt-4 overflow-x-auto rounded-xl border border-[#E2D8E0] bg-[#F8F4F7] p-4 text-sm text-[#1A1318] dark:border-[#4A2E46] dark:bg-[#1E161E] dark:text-[#F8F2F6]"
      {...props}
    />
  ),
  blockquote: Callout,
};
