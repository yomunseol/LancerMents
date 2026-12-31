"use client";

import { AuthErrorCta, ErrorHomeLink } from "./ErrorActionButtons";
import { useAuthSession } from "./useAuthState";

export default function NotFoundCta() {
  const { state } = useAuthSession();

  if (state === "authed") {
    return <AuthErrorCta variant="primary" />;
  }

  return <ErrorHomeLink variant="primary" />;
}
