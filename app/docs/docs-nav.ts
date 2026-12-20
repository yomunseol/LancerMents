export const CATEGORY_ORDER = [
  "getting-started",
  "daily-work",
  "clients-pipeline",
  "money-data",
  "releases-verification",
  "help-beta",
] as const;

export type Category = (typeof CATEGORY_ORDER)[number];

export const CATEGORY_LABEL_KEYS: Record<string, string> = {
  "getting-started": "docs_cat_getting_started",
  "daily-work": "docs_cat_daily_work",
  "clients-pipeline": "docs_cat_clients_pipeline",
  "money-data": "docs_cat_money_data",
  "releases-verification": "docs_cat_releases_verification",
  "help-beta": "docs_cat_help_beta",
};

export const CATEGORY_DESCRIPTION_KEYS: Record<string, string> = {
  "getting-started": "docs_cat_getting_started_desc",
  "daily-work": "docs_cat_daily_work_desc",
  "clients-pipeline": "docs_cat_clients_pipeline_desc",
  "money-data": "docs_cat_money_data_desc",
  "releases-verification": "docs_cat_releases_verification_desc",
  "help-beta": "docs_cat_help_beta_desc",
};

export const CATEGORY_ICON_PATHS: Record<string, string> = {
  "getting-started": "M4 12l8-8 8 8M12 4v16",
  "daily-work": "M4 7l2 2 4-4M14 8h6M4 17l2 2 4-4M14 18h6",
  "clients-pipeline": "M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M5 20a7 7 0 0 1 14 0",
  "money-data": "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
  "releases-verification": "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4",
  "help-beta": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .8-1 1.7M12 17h.01",
};

export const HELP_MAP: Record<string, string> = {
  tasks: "daily-work",
  notes: "daily-work",
  calendar: "daily-work",
  dashboard: "getting-started",
  clients: "clients-pipeline",
  invoices: "money-data",
  analytics: "money-data",
  organizer: "money-data",
  security: "getting-started",
  settings: "getting-started",
  profile: "getting-started",
  docs: "help-beta",
};
