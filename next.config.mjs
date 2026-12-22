import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();
const standalone = process.env.LANCERMENTS_STANDALONE === "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(standalone ? { output: "standalone" } : {}),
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
