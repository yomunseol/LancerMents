"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { ensureCollabThread, requireUserId } from "@/lib/collab";
import { useCollabDock } from "../CollabDockContext";
import { formatCurrency, formatDate } from "@/lib/format";
import EmptyState from "@/app/components/EmptyState";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import TierGate from "@/app/components/TierGate";
import AttachedNotes from "@/app/components/AttachedNotes";
import { useWorkspaceGate } from "../useWorkspaceData";

type Client = {
  id: string;
  workspace_id: string;
  name: string;
  email: string | null;
  status: string | null;
  created_at: string;
  address: string | null;
  address_lat: number | null;
  address_lng: number | null;
  relationship_type: string | null;
  linked_profile_id: string | null;
};

type Note = { id: string; title: string | null };
type Deal = { id: string; title: string; value: number | null; stage: string | null };
type Invoice = { id: string; amount: number | null; status: string | null };

type TypeFilter = "all" | "client" | "partner";
type StatusFilter = "active" | "blocked";

/** The four mutually exclusive render states of the page body. */
type ViewState = "loading" | "empty" | "data";

const TYPE_FILTERS: { id: TypeFilter; key: string }[] = [
  { id: "all", key: "all_types" },
  { id: "client", key: "clients" },
  { id: "partner", key: "partners" },
];

const STATUS_FILTERS: { id: StatusFilter; key: string }[] = [
  { id: "active", key: "active" },
  { id: "blocked", key: "blocked" },
];

function parseClientFilters(params: URLSearchParams): {
  type: TypeFilter;
  status: StatusFilter;
} {
  const typeParam = params.get("type");
  const statusParam = params.get("status");
  const legacyTab = params.get("tab");
  let type: TypeFilter = "all";
  if (typeParam === "partners" || typeParam === "partner") type = "partner";
  else if (typeParam === "clients" || typeParam === "client") type = "client";
  else if (legacyTab === "partners") type = "partner";

  let status: StatusFilter = "active";
  if (statusParam === "blocked" || statusParam === "active") status = statusParam;
  else if (!statusParam && (legacyTab === "blocked" || legacyTab === "active")) {
    status = legacyTab;
  }
  return { type, status };
}

const BORDER = "border-hairline";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fieldClass =
  "w-full rounded-control border border-hairline bg-surface px-4 py-3 text-sm text-primary-text placeholder:text-muted-text transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-accent/25";

const accentButtonClass =
  "inline-flex min-h-11 items-center gap-2 rounded-control bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover";

const sectionLabelClass = "text-[11px] tracking-normal text-muted-text";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Only statuses the vocabulary actually defines may be looked up. */
function invoiceStatusKey(status: string | null): "status_draft" | "status_sent" | "status_paid" | "status_overdue" {
  if (status === "sent" || status === "paid" || status === "overdue") {
    return `status_${status}` as const;
  }
  return "status_draft";
}

function MagnifierIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 opacity-50"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function StatusPill({ status }: { status: string | null }) {
  const t = useTranslations();
  const value = status === "blocked" ? "blocked" : "active";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-control px-2.5 py-1 text-[11px] font-semibold ${
        value === "blocked"
          ? "bg-red-500/15 text-red-700 dark:text-red-400"
          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
      }`}
    >
      {t("status_" + value)}
    </span>
  );
}

function TypePill({ isPartner }: { isPartner: boolean }) {
  const t = useTranslations();
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-control px-2.5 py-1 text-[11px] font-semibold ${
        isPartner
          ? "bg-accent-soft text-accent-text"
          : "bg-accent-soft text-muted-text"
      }`}
    >
      {isPartner ? t("partner") : t("client_singular")}
    </span>
  );
}

function ClientsInner() {
  const t = useTranslations();
  const locale = useLocale();
  const ws = useWorkspaceGate();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openThread } = useCollabDock();

  const { type: typeFilter, status: statusFilter } = parseClientFilters(searchParams);

  function updateFilters(next: { type?: TypeFilter; status?: StatusFilter }) {
    const nextType = next.type ?? typeFilter;
    const nextStatus = next.status ?? statusFilter;
    const params = new URLSearchParams();
    if (nextType !== "all") {
      params.set("type", nextType === "partner" ? "partners" : "clients");
    }
    if (nextStatus !== "active") {
      params.set("status", nextStatus);
    } else if (searchParams.get("status") === "active") {
      params.set("status", "active");
    }
    const qs = params.toString();
    router.replace(qs ? `/dashboard/clients?${qs}` : "/dashboard/clients", {
      scroll: false,
    });
  }

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [chatBusyId, setChatBusyId] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addShown, setAddShown] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newType, setNewType] = useState<"client" | "partner">("client");
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmBlockId, setConfirmBlockId] = useState<string | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [selectedNotes, setSelectedNotes] = useState<Note[]>([]);
  const [selectedDeals, setSelectedDeals] = useState<Deal[]>([]);
  const [selectedInvoices, setSelectedInvoices] = useState<Invoice[]>([]);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editNameError, setEditNameError] = useState<string | null>(null);
  const [editEmailError, setEditEmailError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const workspaceId = ws?.id ?? "";

  const load = useCallback(
    async (id: string) => {
      setFb(null);
      try {
        const { data, error: loadError } = await supabase
          .from("clients")
          .select(
            "id,name,email,status,address,address_lat,address_lng,created_at,relationship_type,linked_profile_id",
          )
          .eq("workspace_id", id)
          .order("created_at", { ascending: false });
        if (loadError) throw loadError;
        setClients((data ?? []) as Client[]);
        setLoadFailed(false);
      } catch (loadError) {
        setLoadFailed(true);
        setFb({
          kind: "error",
          label: t("err_load"),
          raw: rawReason(loadError),
          onRetry: () => retryLoad(id),
        });
      }
    },
    [t],
  );

  function retryLoad(id: string) {
    setLoading(true);
    load(id).finally(() => setLoading(false));
  }

  function openAdd() {
    setFb(null);
    setNameError(null);
    setEmailError(null);
    setAddOpen(true);
  }

  function closeAdd() {
    setAddOpen(false);
    setNameError(null);
    setEmailError(null);
    setNewType("client");
  }

  async function chatWith(client: Client) {
    if (!client.linked_profile_id || chatBusyId) return;
    setFb(null);
    setChatBusyId(client.id);
    try {
      const meId = await requireUserId();
      const threadId = await ensureCollabThread(meId, client.linked_profile_id);
      openThread(threadId);
    } catch (chatError) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(chatError),
      });
    } finally {
      setChatBusyId(null);
    }
  }

  async function setClientType(client: Client, next: "client" | "partner") {
    if ((client.relationship_type === "partner") === (next === "partner")) return;
    setFb(null);
    const nextValue = next === "partner" ? "partner" : "client";
    setClients((current) =>
      current.map((item) =>
        item.id === client.id ? { ...item, relationship_type: nextValue } : item,
      ),
    );
    setSelectedClient((current) =>
      current && current.id === client.id
        ? { ...current, relationship_type: nextValue }
        : current,
    );
    try {
      const { error: updateError } = await supabase
        .from("clients")
        .update({ relationship_type: nextValue })
        .eq("id", client.id);
      if (updateError) throw updateError;
    } catch (updateError) {
      setClients((current) =>
        current.map((item) =>
          item.id === client.id
            ? { ...item, relationship_type: client.relationship_type }
            : item,
        ),
      );
      setSelectedClient((current) =>
        current && current.id === client.id
          ? { ...current, relationship_type: client.relationship_type }
          : current,
      );
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(updateError),
      });
    }
  }

  useEffect(() => {
    if (!ws?.id) return; // WS-GATE
    setLoading(true);
    load(ws.id).finally(() => setLoading(false));
  }, [ws?.id, load]);

  /**
   * OMEGA-06: callable re-fetch exposed in page scope — the add modal (07) and
   * the follow-up prompts (09) call refresh() after a mutation to reload rows.
   * Deliberately does not flip `loading`, so a mutation never swaps the table
   * for the skeleton.
   */
  const refresh = useCallback(async () => {
    if (!ws?.id) return;
    await load(ws.id);
  }, [ws?.id, load]);

  // Add-modal shell (OMEGA-07): drive the entrance transition from a mount flag
  // and close on Escape. Outside-click close lives on the overlay below.
  useEffect(() => {
    if (!addOpen) {
      setAddShown(false);
      return;
    }
    const frame = requestAnimationFrame(() => setAddShown(true));
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setAddOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [addOpen]);

  // Client-side only: search (name OR email, case-insensitive) + status filter
  // compose in memory. Typing never triggers a server round-trip.
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return clients.filter((client) => {
      const blocked = client.status === "blocked";
      const isPartner = client.relationship_type === "partner";
      if (statusFilter === "blocked" ? !blocked : blocked) return false;
      if (typeFilter === "partner" && !isPartner) return false;
      if (typeFilter === "client" && isPartner) return false;
      if (!term) return true;
      return (
        client.name.toLowerCase().includes(term) ||
        (client.email ?? "").toLowerCase().includes(term)
      );
    });
  }, [clients, search, typeFilter, statusFilter]);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitNewClient();
  }

  async function submitNewClient() {
    setFb(null);
    const name = newName.trim();
    const email = newEmail.trim();
    const address = newAddress.trim();

    // 1. Validate FIRST — inline field errors, never a banner.
    const nameInvalid = !name;
    const emailInvalid = Boolean(email) && !EMAIL_RE.test(email);
    setNameError(nameInvalid ? t("err_name_required") : null);
    setEmailError(emailInvalid ? t("err_email_invalid") : null);
    if (nameInvalid || emailInvalid) return;
    if (!workspaceId) return;

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setFb({ kind: "error", label: t("err_add_client"), raw: "Not signed in" });
        return;
      }

      // 2. Insert IMMEDIATELY, with NO coordinates — client creation is never
      // blocked by geocoding.
      const payload = {
        workspace_id: workspaceId,
        name,
        email: email || null,
        address: address || null,
        created_by: user.id,
        relationship_type: newType === "partner" ? "partner" : "client",
      };
      const { data: inserted, error: insertError } = await supabase
        .from("clients")
        .insert(payload)
        .select("id")
        .single();

      if (insertError) {
        setFb({
          kind: "error",
          label: t("err_add_client"),
          raw: rawReason(insertError),
          onRetry: () => void submitNewClient(),
        });
        return;
      }

      // 3. Success: close + clear, refresh the page rows, surface the banner.
      closeAdd();
      setNewName("");
      setNewEmail("");
      setNewAddress("");
      setNewType("client");
      setFb({ kind: "success", label: t("saved") });
      await refresh();
    } catch (insertError) {
      setFb({
        kind: "error",
        label: t("err_add_client"),
        raw: rawReason(insertError),
        onRetry: () => void submitNewClient(),
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggleBlock(client: Client) {
    setFb(null);
    setConfirmBlockId(null);
    const next = client.status === "blocked" ? "active" : "blocked";
    setClients((current) =>
      current.map((item) => (item.id === client.id ? { ...item, status: next } : item)),
    );
    try {
      const { error: updateError } = await supabase
        .from("clients")
        .update({ status: next })
        .eq("id", client.id);
      if (updateError) throw updateError;
    } catch (updateError) {
      setClients((current) =>
        current.map((item) =>
          item.id === client.id ? { ...item, status: client.status } : item,
        ),
      );
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(updateError),
      });
    }
  }

  function closeSelected() {
    setSelectedClient(null);
    setEditing(false);
    setEditError(null);
    setEditNameError(null);
    setEditEmailError(null);
  }

  function openClient(client: Client) {
    setSelectedClient(client);
    setSelectedNotes([]);
    setSelectedDeals([]);
    setSelectedInvoices([]);
    setEditing(false);
    setEditError(null);
    setEditNameError(null);
    setEditEmailError(null);
    try {
      void Promise.all([
        supabase.from("notes").select("id,title").eq("linked_client_id", client.id).limit(20),
        supabase.from("deals").select("id,title,value,stage").eq("client_id", client.id).limit(20),
        supabase.from("invoices").select("id,amount,status").eq("client_id", client.id).limit(20),
      ]).then(([notes, deals, invoices]) => {
        setSelectedNotes((notes.data ?? []) as Note[]);
        setSelectedDeals((deals.data ?? []) as Deal[]);
        setSelectedInvoices((invoices.data ?? []) as Invoice[]);
      });
    } catch {
      /* the modal simply shows what it has */
    }
  }

  function startEdit(client: Client) {
    setEditName(client.name ?? "");
    setEditEmail(client.email ?? "");
    setEditAddress(client.address ?? "");
    setEditNameError(null);
    setEditEmailError(null);
    setEditError(null);
    setEditing(true);
  }

  async function saveEdit(event?: FormEvent) {
    event?.preventDefault();
    if (!selectedClient || editSaving) return;
    const name = editName.trim();
    const email = editEmail.trim();
    const address = editAddress.trim();
    const nameInvalid = !name;
    const emailInvalid = Boolean(email) && !EMAIL_RE.test(email);
    setEditNameError(nameInvalid ? t("err_name_required") : null);
    setEditEmailError(emailInvalid ? t("err_email_invalid") : null);
    if (nameInvalid || emailInvalid) return;

    const previous = selectedClient;
    setEditSaving(true);
    setEditError(null);
    try {
      const { error: updateError } = await supabase
        .from("clients")
        .update({
          name,
          email: email || null,
          address: address || null,
        })
        .eq("id", previous.id);
      if (updateError) throw updateError;

      const updated: Client = {
        ...previous,
        name,
        email: email || null,
        address: address || null,
      };
      setSelectedClient(updated);
      setClients((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setEditing(false);
      setFb({ kind: "success", label: t("saved") });
    } catch (updateError) {
      setEditError(rawReason(updateError));
    } finally {
      setEditSaving(false);
    }
  }

  // Modal shell: Escape + outside-click close, focus the panel on open, keep
  // Tab inside it, and restore focus on close.
  useEffect(() => {
    if (!selectedClient) return;

    lastFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setSelectedClient(null);
        setEditing(false);
        setEditError(null);
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const restore = lastFocusRef.current;
      if (restore && restore.isConnected) restore.focus();
    };
  }, [selectedClient]);

  const state: ViewState = loading ? "loading" : clients.length === 0 ? "empty" : "data";
  const busy = saving;

  if (loadFailed) {
    // OMEGA-05: a failed load renders the FeedbackBanner and nothing else.
    return (
      <FeedbackBanner
        kind={fb?.kind ?? "error"}
        label={fb?.label ?? t("err_load")}
        raw={fb?.raw}
        onRetry={fb?.onRetry}
      />
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-light tracking-[-0.025em] text-primary-text sm:text-3xl">{t("clients")}</h1>
        <button type="button" onClick={openAdd} className={accentButtonClass}>
          <PlusIcon />
          {t("add_client")}
        </button>
      </div>

      {/* Mutation feedback (OMEGA-05). Orthogonal to the load states below. */}
      {!loading && fb && !addOpen && (
        <div className="mt-6">
          <FeedbackBanner
            kind={fb.kind}
            label={fb.label}
            raw={fb.raw}
            onRetry={fb.onRetry}
          />
        </div>
      )}

      {/* Exactly one of loading / empty / data renders — never two at once. */}
      {state === "loading" && (
        <div className="mt-6 flex flex-col gap-3">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-card bg-accent-soft"
            />
          ))}
        </div>
      )}

      {state === "empty" && (
        <div
          className={`lm-card mt-6 flex flex-col items-center justify-center border border-dashed p-16 text-center ${BORDER}`}
        >
          <p className="text-base font-bold text-primary-text">
            {t("empty_clients")}
          </p>
          <p className="mt-1 text-sm text-muted-text">{t("empty_clients_sub")}</p>
          <button type="button" onClick={openAdd} className={`mt-6 ${accentButtonClass}`}>
            <PlusIcon />
            {t("add_first_client")}
          </button>
        </div>
      )}

      {state === "data" && (
        <>
          <div className="mt-6 flex flex-col gap-3">
            <div className="relative max-w-md flex-1">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute start-3 top-1/2 flex -translate-y-1/2 text-muted-text"
              >
                <MagnifierIcon />
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("search")}
                aria-label={t("search")}
                className="h-10 w-full min-w-0 rounded-control bg-surface-raised ps-9 pe-10 text-sm text-primary-text placeholder:text-muted-text transition-colors duration-200 hover:bg-accent-soft focus:outline-none focus:ring-2 focus:ring-accent/30 [appearance:none] [&::-webkit-search-cancel-button]:appearance-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label={t("grid.clear_search")}
                  className="absolute end-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-surface hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  <CloseIcon />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={sectionLabelClass}>{t("type_label")}</span>
                {TYPE_FILTERS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={typeFilter === option.id}
                    onClick={() => updateFilters({ type: option.id })}
                    className={`inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold transition-all duration-200 sm:min-h-0 ${
                      typeFilter === option.id
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-text hover:bg-accent-soft hover:text-primary-text"
                    }`}
                  >
                    {t(option.key)}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={sectionLabelClass}>{t("status")}</span>
                {STATUS_FILTERS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={statusFilter === option.id}
                    onClick={() => updateFilters({ status: option.id })}
                    className={`inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold transition-all duration-200 sm:min-h-0 ${
                      statusFilter === option.id
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-text hover:bg-accent-soft hover:text-primary-text"
                    }`}
                  >
                    {t(option.key)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title={
                  typeFilter === "partner" && !search.trim()
                    ? t("empty_partners")
                    : "No matches."
                }
                subtitle={
                  typeFilter === "partner" && !search.trim()
                    ? ""
                    : "Try a different search or filter."
                }
              />
            </div>
          ) : (
            <>
              <div className={`lm-card mt-6 hidden overflow-hidden border md:block ${BORDER}`}>
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-hairline bg-canvas text-[11px] uppercase tracking-[0.12em] text-muted-text">
                    <tr>
                      <th className="px-5 py-3 font-semibold">{t("client_name")}</th>
                      <th className="px-5 py-3 font-semibold">{t("email")}</th>
                      <th className="px-5 py-3 font-semibold">{t("status")}</th>
                      <th className="px-5 py-3 text-right font-semibold">{t("actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((client) => (
                      <tr
                        key={client.id}
                        tabIndex={0}
                        onClick={() => void openClient(client)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            void openClient(client);
                          }
                        }}
                        className={`cursor-pointer border-b border-hairline transition-colors duration-200 hover:bg-accent-soft ${
                          client.status === "blocked" ? "border-dashed" : ""
                        }`}
                      >
                        <td className="px-5 py-3 font-medium">
                          <Link
                            href={`/dashboard/clients/${client.id}`}
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => event.stopPropagation()}
                            className="text-primary-text transition-colors duration-200 hover:text-accent-text hover:underline"
                          >
                            {client.name}
                          </Link>
                        </td>
                        <td className="px-5 py-3 text-muted-text">
                          {client.email ?? "—"}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusPill status={client.status} />
                            <TypePill isPartner={client.relationship_type === "partner"} />
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <div
                            className="flex items-center justify-end gap-2"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {client.relationship_type === "partner" &&
                              client.linked_profile_id && (
                                <button
                                  type="button"
                                  onClick={() => void chatWith(client)}
                                  disabled={chatBusyId === client.id}
                                  className="inline-flex min-h-11 items-center rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:opacity-50 sm:min-h-0"
                                >
                                  {t("chat")}
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={() => setConfirmBlockId(client.id)}
                              className={`inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft sm:min-h-0`}
                            >
                              {client.status === "blocked" ? t("unblock") : t("block")}
                            </button>
                            {confirmBlockId === client.id && (
                              <button
                                type="button"
                                onClick={() => void toggleBlock(client)}
                                className="inline-flex min-h-11 items-center rounded-control bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-700 transition-all duration-200 sm:min-h-0 dark:text-red-400"
                              >
                                {t("sure")}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                void openClient(client);
                              }}
                              onKeyDown={(event) => event.stopPropagation()}
                              className="inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft sm:min-h-0"
                            >
                              {t("view")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="mt-6 flex flex-col gap-3 md:hidden">
                {visible.map((client) => (
                  <li
                    key={client.id}
                    className={`lm-card overflow-hidden border bg-surface transition-colors duration-200 ${BORDER} ${
                      client.status === "blocked" ? "border-dashed" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void openClient(client)}
                      className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors duration-200 hover:bg-accent-soft"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-primary-text">
                          {client.name}
                        </span>
                        <span className="block truncate text-xs text-muted-text">
                          {client.email ?? "—"}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <TypePill isPartner={client.relationship_type === "partner"} />
                        <StatusPill status={client.status} />
                        <ChevronRightIcon />
                      </span>
                    </button>
                    <div
                      className={`flex flex-wrap items-center gap-2 border-t px-4 py-2 ${BORDER}`}
                    >
                      <Link
                        href={`/dashboard/clients/${client.id}`}
                        className="inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft sm:min-h-0"
                      >
                        {t("view")}
                      </Link>
                      {client.relationship_type === "partner" &&
                        client.linked_profile_id && (
                          <button
                            type="button"
                            onClick={() => void chatWith(client)}
                            disabled={chatBusyId === client.id}
                            className="inline-flex min-h-11 items-center rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:opacity-50 sm:min-h-0"
                          >
                            {t("chat")}
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => setConfirmBlockId(client.id)}
                        className={`inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft sm:min-h-0`}
                      >
                        {client.status === "blocked" ? t("unblock") : t("block")}
                      </button>
                      {confirmBlockId === client.id && (
                        <button
                          type="button"
                          onClick={() => void toggleBlock(client)}
                          className="rounded-control bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                        >
                          {t("sure")}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {portalReady && addOpen && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={closeAdd}
        >
          <form
            onSubmit={handleAdd}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("add_client")}
            className={`lm-card w-full max-w-lg border p-6 transition-all duration-200 ease-out motion-reduce:transition-none ${BORDER} bg-surface ${
              addShown ? "scale-100 opacity-100" : "scale-95 opacity-0"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-semibold text-primary-text">
                {t("add_client")}
              </h2>
              <button
                type="button"
                onClick={closeAdd}
                aria-label={t("cancel")}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control p-2 text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text sm:h-9 sm:w-9`}
              >
                <CloseIcon />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <input
                  value={newName}
                  onChange={(event) => {
                    setNewName(event.target.value);
                    if (nameError) setNameError(null);
                  }}
                  placeholder={t("client_name")}
                  className={fieldClass}
                />
                {nameError && <p className="text-xs text-red-700">{nameError}</p>}
              </div>

              <div className="flex flex-col gap-1.5">
                <input
                  type="email"
                  value={newEmail}
                  onChange={(event) => {
                    setNewEmail(event.target.value);
                    if (emailError) setEmailError(null);
                  }}
                  placeholder={t("client_email_optional")}
                  className={fieldClass}
                />
                {emailError && <p className="text-xs text-red-700">{emailError}</p>}
              </div>

              <div className="flex flex-col gap-1.5">
                <input
                  value={newAddress}
                  onChange={(event) => setNewAddress(event.target.value)}
                  placeholder={t("address_optional")}
                  className={fieldClass}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className={sectionLabelClass}>{t("type_label")}</span>
                {(["client", "partner"] as const).map((option) => {
                  const active = newType === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setNewType(option)}
                      className={`inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold transition-all duration-200 sm:min-h-0 ${
 active
 ? "bg-accent text-accent-foreground"
 : "text-muted-text hover:bg-accent-soft hover:text-primary-text"
 }`}
                    >
                      {option === "partner" ? t("partners") : t("clients")}
                    </button>
                  );
                })}
              </div>
            </div>

            {fb && (
              <div className="mt-3">
                <FeedbackBanner
                  kind={fb.kind}
                  label={fb.label}
                  raw={fb.raw}
                  onRetry={fb.onRetry}
                />
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeAdd}
                className={`rounded-control px-4 py-2 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft`}
              >
                {t("cancel")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`${accentButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {busy && <Spinner />}
                {t("create")}
              </button>
            </div>
          </form>
        </div>,
        document.body,
      )}

      {portalReady && selectedClient && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={closeSelected}
        >
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={selectedClient.name}
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
            className="lm-card max-h-[90vh] w-full max-w-md overflow-y-auto border border-hairline bg-surface p-6 outline-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold text-primary-text">
                  {editing ? editName.trim() || selectedClient.name : selectedClient.name}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <StatusPill status={selectedClient.status} />
                  <TypePill isPartner={selectedClient.relationship_type === "partner"} />
                </div>
              </div>
              <button
                type="button"
                onClick={closeSelected}
                aria-label={t("close")}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control p-2 text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text sm:h-9 sm:w-9`}
              >
                <CloseIcon />
              </button>
            </div>

            {editing ? (
              <form
                onSubmit={(event) => void saveEdit(event)}
                className="mt-6 flex flex-col gap-3"
              >
                <div className="flex flex-col gap-1.5">
                  <input
                    value={editName}
                    onChange={(event) => {
                      setEditName(event.target.value);
                      if (editNameError) setEditNameError(null);
                    }}
                    placeholder={t("client_name")}
                    aria-label={t("client_name")}
                    className={fieldClass}
                  />
                  {editNameError && (
                    <p className="text-xs text-red-700">{editNameError}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(event) => {
                      setEditEmail(event.target.value);
                      if (editEmailError) setEditEmailError(null);
                    }}
                    placeholder={t("client_email_optional")}
                    aria-label={t("email")}
                    className={fieldClass}
                  />
                  {editEmailError && (
                    <p className="text-xs text-red-700">{editEmailError}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <input
                    value={editAddress}
                    onChange={(event) => setEditAddress(event.target.value)}
                    placeholder={t("address_optional")}
                    aria-label={t("location")}
                    className={fieldClass}
                  />
                </div>
                {editError && (
                  <p className="break-all font-mono text-[11px] text-red-700 dark:text-red-400">
                    {editError}
                  </p>
                )}
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setEditError(null);
                    }}
                    className={`rounded-control px-4 py-2 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft`}
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className={`${accentButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    {editSaving && <Spinner />}
                    {t("save")}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <dl className="mt-6 flex flex-col gap-2">
                  <div className={`flex items-center justify-between gap-4 rounded-control border px-3 py-2 ${BORDER}`}>
                    <dt className={sectionLabelClass}>{t("email")}</dt>
                    <dd className="min-w-0 truncate text-sm text-primary-text">
                      {selectedClient.email ?? "—"}
                    </dd>
                  </div>
                  <div className={`flex items-center justify-between gap-4 rounded-control border px-3 py-2 ${BORDER}`}>
                    <dt className={sectionLabelClass}>{t("location")}</dt>
                    <dd className="min-w-0 text-sm text-primary-text">
                      <span className="block truncate">{selectedClient.address ?? "—"}</span>
                    </dd>
                  </div>
                  <div className={`flex items-center justify-between gap-4 rounded-control border px-3 py-2 ${BORDER}`}>
                    <dt className={sectionLabelClass}>{t("saved")}</dt>
                    <dd className="lm-numeric text-sm text-primary-text">
                      {formatDate(selectedClient.created_at, locale)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(selectedClient)}
                    className={`inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft sm:min-h-0`}
                  >
                    {t("edit")}
                  </button>
                  <div className="flex items-center gap-1.5">
                    {(["client", "partner"] as const).map((option) => {
                      const active =
                        (selectedClient.relationship_type === "partner") ===
                        (option === "partner");
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={active}
                          onClick={() => void setClientType(selectedClient, option)}
                          className={`inline-flex min-h-11 items-center rounded-control px-3 py-1.5 text-xs font-semibold transition-all duration-200 sm:min-h-0 ${
 active
 ? "bg-accent text-accent-foreground"
 : "text-primary-text hover:bg-accent-soft"
 }`}
                        >
                          {option === "partner" ? t("partners") : t("clients")}
                        </button>
                      );
                    })}
                  </div>
                  {selectedClient.relationship_type === "partner" &&
                    selectedClient.linked_profile_id && (
                      <button
                        type="button"
                        onClick={() => void chatWith(selectedClient)}
                        disabled={chatBusyId === selectedClient.id}
                        className="inline-flex min-h-11 items-center rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:opacity-50 sm:min-h-0"
                      >
                        {t("chat")}
                      </button>
                    )}
                </div>

                <section className="mt-6">
                  <h3 className={sectionLabelClass}>{t("notes")}</h3>
                  <AttachedNotes
                    workspaceId={workspaceId}
                    clientId={selectedClient.id}
                    hideHeading
                    className="mt-2"
                  />
                </section>

                <section className="mt-6">
                  <h3 className={sectionLabelClass}>{t("deals")}</h3>
                  <ul className="mt-2 flex flex-col gap-2">
                    {selectedDeals.length === 0 && (
                      <li className="text-sm text-muted-text">{t("no_deals_yet")}</li>
                    )}
                    {selectedDeals.map((deal) => (
                      <li
                        key={deal.id}
                        className={`flex items-center justify-between rounded-control border px-3 py-2 text-sm ${BORDER}`}
                      >
                        <span className="text-primary-text">{deal.title}</span>
                        <span className="lm-amount font-semibold text-primary-text">
                          {formatCurrency(deal.value, locale)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="mt-6">
                  <h3 className={sectionLabelClass}>{t("invoices")}</h3>
                  <ul className="mt-2 flex flex-col gap-2">
                    {selectedInvoices.length === 0 && (
                      <li className="text-sm text-muted-text">{t("no_invoices_yet")}</li>
                    )}
                    {selectedInvoices.map((invoice) => (
                      <li
                        key={invoice.id}
                        className={`flex items-center justify-between rounded-control border px-3 py-2 text-sm ${BORDER}`}
                      >
                        <span className="capitalize text-muted-text">
                          {t(invoiceStatusKey(invoice.status))}
                        </span>
                        <span className="lm-amount font-semibold text-primary-text">
                          {formatCurrency(invoice.amount, locale)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <div className="mt-8 flex flex-wrap gap-2">
                  <Link
                    href={`/dashboard/crm?client=${selectedClient.id}`}
                    className="flex-1 rounded-control bg-accent px-4 py-2.5 text-center text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover"
                  >
                    {t("new_deal")}
                  </Link>
                  <Link
                    href={`/dashboard/invoices?client=${selectedClient.id}`}
                    className={`flex-1 rounded-control px-4 py-2.5 text-center text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft`}
                  >
                    {t("new_invoice")}
                  </Link>
                  <button
                    type="button"
                    onClick={closeSelected}
                    className={`w-full rounded-control px-4 py-2.5 text-center text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft`}
                  >
                    {t("close")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export default function ClientsPage() {
  return (
    <TierGate requiredTier="starter" featureKey="clients">
      <Suspense fallback={null}>
        <ClientsInner />
      </Suspense>
    </TierGate>
  );
}
