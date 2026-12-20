import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/privacy", destination: "/trust", permanent: true },
      { source: "/terms", destination: "/trust", permanent: true },
      {
        source: "/docs/downloads",
        destination: "/docs/releases-verification/releases",
        permanent: true,
      },
      {
        source: "/docs/help-beta/releases",
        destination: "/docs/releases-verification/releases",
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
