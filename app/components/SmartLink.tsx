import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

const INTERNAL_HOSTS = new Set([
  "lancerments.online",
  "www.lancerments.online",
  "localhost",
  "127.0.0.1",
  "::1",
]);

export function isExternalUrl(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false;
  try {
    const url = new URL(href);
    const host = url.hostname.toLowerCase();
    if (host === "lancerments.online" || host.endsWith(".lancerments.online")) {
      return false;
    }
    if (INTERNAL_HOSTS.has(host)) return false;
    if (typeof window !== "undefined" && url.host === window.location.host) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

type SmartLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children?: ReactNode;
};

export default function SmartLink({
  href,
  children,
  ...props
}: SmartLinkProps) {
  if (isExternalUrl(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    );
  }

  if (href.startsWith("/") || href.startsWith("#")) {
    return (
      <Link href={href} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
