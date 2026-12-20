import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export type DocMeta = {
  slug: string;
  category: string;
  title: string;
  description: string;
  order: number;
  titleKey?: string;
  descriptionKey?: string;
};

// Guides whose body lives in messages/*.json (VOCAB16) instead of markdown.
export const LOCALIZED_DOC_KEYS: Record<
  string,
  { title: string; description: string }
> = {
  "getting-started/quickstart": { title: "qs_title", description: "qs_desc" },
  "getting-started/profile-security": {
    title: "ps_title",
    description: "ps_desc",
  },
  "daily-work/tasks": { title: "tkg_title", description: "tkg_desc" },
  "daily-work/notes": { title: "ntg_title", description: "ntg_desc" },
  "daily-work/calendar": { title: "calg_title", description: "calg_desc" },
  "clients-pipeline/clients": { title: "clg_title", description: "clg_desc" },
  "money-data/invoices": { title: "ivg_title", description: "ivg_desc" },
  "money-data/organizer": { title: "orgg_title", description: "orgg_desc" },
  "money-data/analytics": { title: "ang_title", description: "ang_desc" },
  "releases-verification/releases": {
    title: "rel_title",
    description: "rel_desc",
  },
  "help-beta/beta-support": { title: "bsg_title", description: "bsg_desc" },
};

export function docTitle(doc: DocMeta, t: (key: string) => string): string {
  return doc.titleKey ? t(doc.titleKey) : doc.title;
}

export function docDescription(doc: DocMeta, t: (key: string) => string): string {
  return doc.descriptionKey ? t(doc.descriptionKey) : doc.description;
}

const CONTENT_DIR = path.join(process.cwd(), "content", "docs");

function readMetaFromPath(relPath: string): DocMeta {
  const raw = fs.readFileSync(path.join(CONTENT_DIR, relPath), "utf8");
  const { data } = matter(raw);
  const slug = relPath.replace(/\.mdx$/, "");
  const name = path.basename(slug);
  const categoryFromPath = slug.includes("/") ? slug.split("/")[0] : "";
  const localized = LOCALIZED_DOC_KEYS[slug];
  return {
    slug,
    category:
      typeof data.category === "string" ? data.category : categoryFromPath,
    title: typeof data.title === "string" ? data.title : name,
    description: typeof data.description === "string" ? data.description : "",
    order: Number(data.order ?? 0),
    titleKey: localized?.title,
    descriptionKey: localized?.description,
  };
}

export function listDocs(): DocMeta[] {
  if (!fs.existsSync(CONTENT_DIR)) return [];

  const docs: DocMeta[] = [];
  for (const entry of fs.readdirSync(CONTENT_DIR)) {
    const fullPath = path.join(CONTENT_DIR, entry);
    if (fs.statSync(fullPath).isDirectory()) {
      for (const file of fs.readdirSync(fullPath)) {
        if (file.endsWith(".mdx")) {
          docs.push(readMetaFromPath(`${entry}/${file}`));
        }
      }
    } else if (entry.endsWith(".mdx")) {
      docs.push(readMetaFromPath(entry));
    }
  }

  return docs.sort(
    (a, b) => a.category.localeCompare(b.category) || a.order - b.order,
  );
}

export function getDoc(slug: string): { meta: DocMeta; content: string } | null {
  if (!slug || slug.includes("..")) return null;

  const relPath = `${slug}.mdx`;
  const file = path.join(CONTENT_DIR, relPath);
  if (!fs.existsSync(file)) return null;

  const raw = fs.readFileSync(file, "utf8");
  const { content } = matter(raw);
  return { meta: readMetaFromPath(relPath), content };
}
