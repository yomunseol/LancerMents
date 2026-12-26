import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/privacy", destination: "/trust", permanent: true },
      { source: "/terms", destination: "/trust", permanent: true },
      { source: "/dashboard", destination: "/dashboard/tasks", permanent: false },
      { source: "/dashboard/time", destination: "/dashboard/timer", permanent: false },
      { source: "/dashboard/spreadsheet", destination: "/dashboard", permanent: false },
      { source: "/dashboard/crm", destination: "/dashboard/clients", permanent: false },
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
