"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import DatePicker from "@/app/components/DatePicker";
import FolderIcon from "@/app/components/FolderIcon";
import GroupSelect from "@/app/components/GroupSelect";
import TaskGroupMenu from "@/app/components/TaskGroupMenu";
import WindowFrame from "@/app/components/WindowFrame";
import {
  ACCENT_TEXT,
  FIELD,
  FOCUS_ROW,
  HAIRLINE,
  MUTED_TEXT,
  PANE_LABEL,
  WINDOW,
} from "@/app/components/dashboardStyles";
import { useTaskGroups, type TaskGroup } from "@/app/components/useTaskGroups";
import { useWorkspaceGate } from "./useWorkspaceData";

export type Task = {
  id: string;
  workspace_id: string;
  title: string;
  due_date: string | null;
  created_at: string;
  is_completed: boolean;
  client_name?: string | null;
  group_id?: string | null;
};

const TASK_COLUMNS = "id,workspace_id,title,due_date,created_at,is_completed";
const TASK_COLUMNS_GROUP = `${TASK_COLUMNS},group_id`;

const ROW = "flex items-center justify-between gap-3 py-2";
const ROW_HOVER =
  "transition-colors duration-200 hover:bg-[#85587D]/5 dark:hover:bg-[#D8A8D3]/10";
const ROW_INSET = "rounded-lg px-2.5";
const CHECK_BOX =
  "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors duration-200";
const CHECK_ON =
  "border-[#151115] bg-[#151115] dark:border-[#D8A8D3] dark:bg-[#D8A8D3] dark:text-[#120D11]";
const CHECK_OFF = "border-black/35 dark:border-white/35";
const PULSE = "animate-pulse bg-[#E2D8E0]/70 dark:bg-[#D8A8D3]/10";

function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20h4l10-10-4-4L4 16zM14 6l4 4" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`transition-transform duration-200 ${open ? "rotate-90" : ""}`}
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function TaskRow({
  task,
  clientLabel,
  groups,
  onToggle,
  onDelete,
  onMove,
  onEdit,
  onDueDate,
}: {
  task: Task;
  clientLabel?: string;
  groups: TaskGroup[];
  onToggle: (task: Task) => void;
  onDelete: (task: Task) => void;
  onMove: (task: Task, groupId: string | null) => void;
  onEdit: (task: Task, title: string) => void;
  onDueDate: (task: Task, due: string | null) => void;
}) {
  const t = useTranslations();
  const checked = task.is_completed;
  const subLabel = clientLabel?.trim();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const editInputRef = useRef<HTMLInputElement>(null);
  const committedRef = useRef(false);

  useEffect(() => {
    if (!editing) return;
    committedRef.current = false;
    setDraft(task.title);
    const frame = requestAnimationFrame(() => {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [editing, task.title]);

  function beginEdit() {
    if (editing) {
      editInputRef.current?.focus();
      return;
    }
    setDraft(task.title);
    setEditing(true);
  }

  function commitEdit() {
    if (committedRef.current) return;
    committedRef.current = true;
    const next = draft.trim();
    setEditing(false);
    if (next && next !== task.title) onEdit(task, next);
    else setDraft(task.title);
  }

  function cancelEdit() {
    committedRef.current = true;
    setEditing(false);
    setDraft(task.title);
  }

  const actionButtonClass = `flex h-7 w-7 items-center justify-center rounded-md text-[#151115]/80 transition-colors duration-200 hover:bg-[#151115]/10 hover:text-[#151115] dark:text-white/75 dark:hover:bg-[#151115]/10 dark:hover:text-[#F8F4F7] ${FOCUS_ROW}`;

  return (
    <li className={`group ${ROW} ${ROW_INSET} ${ROW_HOVER}`}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <label className="relative flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center before:absolute before:-inset-2 before:content-['']">
          <input
            id={`task-${task.id}`}
            type="checkbox"
            checked={checked}
            aria-checked={checked}
            onChange={() => onToggle(task)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onToggle(task);
              }
            }}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={`${CHECK_BOX} peer-focus-visible:ring-2 peer-focus-visible:ring-[#151115] dark:peer-focus-visible:ring-[#120D11] ${
              checked ? CHECK_ON : CHECK_OFF
            }`}
          >
            <svg
              className={`h-3 w-3 text-white transition-transform duration-300 ease-spring dark:text-[#F8F4F7] ${
                checked ? "scale-100" : "scale-0"
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12l4 4L19 6" />
            </svg>
          </span>
        </label>

        {editing ? (
          <div className="min-w-0 flex-1">
          <input
            ref={editInputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitEdit();
              } else if (event.key === "Escape") {
                event.preventDefault();
                cancelEdit();
              }
            }}
            onBlur={commitEdit}
            aria-label={t("tasks.edit")}
            className="block w-full bg-transparent text-sm font-semibold text-[#151115] focus:outline-none dark:text-[#F8F4F7]"
          />
          {subLabel && (
            <span className={`mt-0.5 block truncate text-xs ${MUTED_TEXT}`}>
              {subLabel}
            </span>
          )}
        </div>
      ) : (
        <label htmlFor={`task-${task.id}`} className="min-w-0 flex-1 cursor-pointer">
          <span
            className={`relative block w-fit max-w-full truncate text-sm font-semibold transition-colors duration-300 ${
              checked
                ? "text-[#85587D] dark:text-[#D8A8D3]"
                : "text-[#151115] dark:text-[#F8F4F7]"
            }`}
          >
            {task.title}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute start-0 top-1/2 h-px -translate-y-1/2 bg-[#85587D] transition-[width] duration-300 ease-out motion-reduce:transition-none dark:bg-[#D8A8D3] ${
                checked ? "w-full" : "w-0"
              }`}
            />
          </span>
          {subLabel && (
            <span
              className={`mt-0.5 block truncate text-xs ${MUTED_TEXT} ${
                checked ? "line-through" : ""
              }`}
            >
              {subLabel}
            </span>
          )}
        </label>
      )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="flex items-center gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100 [@media(pointer:coarse)]:opacity-100">
          <TaskGroupMenu
            groups={groups}
            currentGroupId={task.group_id ?? null}
            onMove={(groupId) => onMove(task, groupId)}
          />
          <button
            type="button"
            onClick={beginEdit}
            aria-label={t("tasks.edit")}
            className={actionButtonClass}
          >
            <PencilIcon />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task)}
            aria-label={t("tasks.delete")}
            className={actionButtonClass}
          >
            <TrashIcon />
          </button>
        </div>
        <div className="font-mono tabular-nums">
          <DatePicker
            variant="pill"
            value={task.due_date}
            onChange={(value) => onDueDate(task, value)}
            placeholder={t("dashboard.due_date")}
          />
        </div>
      </div>
    </li>
  );
}

export default function TasksBoard({
  className = "",
  frame,
}: {
  className?: string;
  // Renders the board as a split-pane window: tasks on the left, `aside` on the right.
  // `aside` may be a render function to receive the live search query.
  frame?: {
    title: string;
    aside: ReactNode | ((query: string) => ReactNode);
    // Rendered at the bottom of the left (Today) pane.
    leftFooter?: ReactNode;
  };
}) {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const titleInputRef = useRef<HTMLInputElement>(null);
  const undoTimerRef = useRef<number | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDue, setNewDue] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [undoTask, setUndoTask] = useState<{ task: Task; index: number } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState("");
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(
    null,
  );
  const [folderToast, setFolderToast] = useState<string | null>(null);
  const groupInputRef = useRef<HTMLInputElement>(null);
  const folderToastTimerRef = useRef<number | null>(null);

  const workspaceId = ws?.id ?? "";
  const {
    groups,
    loaded: groupsLoaded,
    error: groupsError,
    createGroup,
    deleteGroup,
  } = useTaskGroups(workspaceId);

  useEffect(() => {
    if (
      selectedGroupId &&
      !groups.some((group) => group.id === selectedGroupId && (group.name ?? "").trim())
    ) {
      setSelectedGroupId(null);
    }
  }, [groups, selectedGroupId]);

  const loadTasks = useCallback(
    async (activeWorkspaceId: string) => {
      setFb(null);
      try {
        const query = (columns: string) =>
          supabase
            .from("tasks")
            .select(columns)
            .eq("workspace_id", activeWorkspaceId)
            .order("created_at", { ascending: true });

        let result = await query(TASK_COLUMNS_GROUP);
        if (result.error && (result.error as { code?: string }).code === "42703") {
          result = await query(TASK_COLUMNS);
        }

        const { data, error: loadError } = result;
        if (loadError) throw loadError;
        setTasks((data ?? []) as unknown as Task[]);
        setLoadFailed(false);
      } catch (loadError) {
        setLoadFailed(true);
        setFb({
          kind: "error",
          label: t("err_load"),
          raw: rawReason(loadError),
          onRetry: () => retryLoad(activeWorkspaceId),
        });
      }
    },
    [t],
  );

  function retryLoad(activeWorkspaceId: string) {
    setLoading(true);
    loadTasks(activeWorkspaceId).finally(() => setLoading(false));
  }

  useEffect(() => {
    if (!ws?.id) return; // WS-GATE
    setLoading(true);
    setFb(null);
    loadTasks(ws.id).finally(() => setLoading(false));
  }, [ws?.id, loadTasks]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      if (folderToastTimerRef.current !== null) {
        window.clearTimeout(folderToastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (creatingGroup) groupInputRef.current?.focus();
  }, [creatingGroup]);

  async function handleToggle(task: Task) {
    setFb(null);
    const next = !task.is_completed;
    setTasks((current) =>
      current.map((item) =>
        item.id === task.id ? { ...item, is_completed: next } : item,
      ),
    );

    try {
      const { error } = await supabase
        .from("tasks")
        .update({ is_completed: next })
        .eq("id", task.id);
      if (error) throw error;
    } catch (updateError) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, is_completed: task.is_completed } : item,
        ),
      );
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(updateError),
      });
    }
  }

  async function handleEditTitle(task: Task, title: string) {
    const next = title.trim();
    if (!next || next === task.title) return;
    const previous = task.title;
    setTasks((current) =>
      current.map((item) =>
        item.id === task.id ? { ...item, title: next } : item,
      ),
    );

    try {
      const { error } = await supabase
        .from("tasks")
        .update({ title: next })
        .eq("id", task.id);
      if (error) throw error;
    } catch (updateError) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, title: previous } : item,
        ),
      );
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(updateError),
      });
    }
  }

  async function handleDueDate(task: Task, due: string | null) {
    const previous = task.due_date;
    setTasks((current) =>
      current.map((item) =>
        item.id === task.id ? { ...item, due_date: due } : item,
      ),
    );

    try {
      const { error } = await supabase
        .from("tasks")
        .update({ due_date: due })
        .eq("id", task.id);
      if (error) throw error;
    } catch (updateError) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, due_date: previous } : item,
        ),
      );
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(updateError),
      });
    }
  }

  async function createTask(
    title: string,
    due: string | null,
    groupId: string | null,
  ) {
    if (!workspaceId) return;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: Task = {
      id: tempId,
      workspace_id: workspaceId,
      title,
      due_date: due,
      created_at: new Date().toISOString(),
      is_completed: false,
      group_id: groupId,
    };

    setFb(null);
    setTasks((current) => [...current, optimistic]);
    if (groupId) {
      setExpandedGroups((current) => ({ ...current, [groupId]: true }));
    }

    try {
      const payload: Record<string, unknown> = {
        workspace_id: workspaceId,
        title,
        due_date: due,
      };
      if (groupId) payload.group_id = groupId;

      const { data, error: insertError } = await supabase
        .from("tasks")
        .insert(payload)
        .select(groupId ? TASK_COLUMNS_GROUP : TASK_COLUMNS)
        .single();

      if (insertError) throw insertError;

      setTasks((current) =>
        current.map((item) =>
          item.id === tempId ? (data as unknown as Task) : item,
        ),
      );
      setFb({ kind: "success", label: t("saved") });
    } catch (insertError) {
      setTasks((current) => current.filter((item) => item.id !== tempId));
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(insertError),
        onRetry: () => {
          void createTask(title, due, groupId);
        },
      });
    }
  }

  function handleAdd() {
    const title = newTitle.trim();
    if (!title || !workspaceId) return;

    const due = newDue;
    setNewTitle("");
    setNewDue(null);
    titleInputRef.current?.focus();
    void createTask(title, due, selectedGroupId);
  }

  async function handleCreateGroup() {
    const name = groupName.trim();
    if (!name) return;

    try {
      const group = await createGroup(name);
      setSelectedGroupId(group.id);
      setGroupName("");
      setCreatingGroup(false);
    } catch (createError) {
      // Keep the inline input (and the typed name) so the user can retry.
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(createError),
        onRetry: () => void handleCreateGroup(),
      });
      groupInputRef.current?.focus();
    }
  }

  function toggleGroup(id: string) {
    setExpandedGroups((current) => ({ ...current, [id]: !current[id] }));
  }

  async function handleDeleteGroup(group: TaskGroup) {
    setConfirmDeleteGroupId(null);
    setFb(null);
    const taskSnapshot = tasks;
    setTasks((current) =>
      current.map((item) =>
        item.group_id === group.id ? { ...item, group_id: null } : item,
      ),
    );
    try {
      await deleteGroup(group.id);
      if (folderToastTimerRef.current !== null) {
        window.clearTimeout(folderToastTimerRef.current);
      }
      setFolderToast(t("folder_deleted"));
      folderToastTimerRef.current = window.setTimeout(() => {
        setFolderToast(null);
        folderToastTimerRef.current = null;
      }, 2600);
    } catch (deleteError) {
      setTasks(taskSnapshot);
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(deleteError),
      });
    }
  }

  async function handleMoveTask(task: Task, groupId: string | null) {
    const previous = task.group_id ?? null;
    setTasks((current) =>
      current.map((item) =>
        item.id === task.id ? { ...item, group_id: groupId } : item,
      ),
    );
    if (groupId) {
      setExpandedGroups((current) => ({ ...current, [groupId]: true }));
    }

    try {
      const { error } = await supabase
        .from("tasks")
        .update({ group_id: groupId })
        .eq("id", task.id);
      if (error) throw error;
    } catch (moveError) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, group_id: previous } : item,
        ),
      );
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(moveError),
      });
    }
  }

  async function handleDelete(task: Task) {
    setFb(null);
    const index = tasks.findIndex((item) => item.id === task.id);
    const snapshot = { ...task };
    setTasks((current) => current.filter((item) => item.id !== task.id));

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoTask({ task: snapshot, index: index >= 0 ? index : tasks.length });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoTask(null);
      undoTimerRef.current = null;
    }, 5000);

    setDeleting(true);
    try {
      const { error } = await supabase.from("tasks").delete().eq("id", task.id);
      if (error) throw error;
    } catch (deleteError) {
      setTasks((current) => {
        if (current.some((item) => item.id === snapshot.id)) return current;
        const next = [...current];
        next.splice(
          Math.min(index >= 0 ? index : next.length, next.length),
          0,
          snapshot,
        );
        return next;
      });
      setUndoTask(null);
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(deleteError),
      });
    } finally {
      setDeleting(false);
    }
  }

  async function handleUndo() {
    const target = undoTask;
    if (!target || deleting) return;

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoTask(null);

    const { task, index } = target;
    setTasks((current) => {
      if (current.some((item) => item.id === task.id)) return current;
      const next = [...current];
      next.splice(Math.min(index, next.length), 0, task);
      return next;
    });
    if (task.group_id) {
      setExpandedGroups((current) => ({ ...current, [task.group_id as string]: true }));
    }

    try {
      const payload: Record<string, unknown> = {
        id: task.id,
        workspace_id: task.workspace_id,
        title: task.title,
        due_date: task.due_date,
        created_at: task.created_at,
        is_completed: task.is_completed,
      };
      if (task.group_id) payload.group_id = task.group_id;
      const { error } = await supabase.from("tasks").insert(payload);
      if (error) throw error;
    } catch (undoError) {
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(undoError),
      });
    }
  }

  const needle = query.trim().toLowerCase();
  const matches = (text: string | null | undefined) =>
    !needle || (text ?? "").toLowerCase().includes(needle);

  const visibleTasks = tasks.filter(
    (task) => (task.title ?? "").trim().length > 0 && matches(task.title),
  );
  const validGroups = groups.filter(
    (group) =>
      (group.name ?? "").trim().length > 0 &&
      (!needle ||
        matches(group.name) ||
        visibleTasks.some((task) => task.group_id === group.id)),
  );
  const groupIds = new Set(validGroups.map((group) => group.id));
  const rootTasks = visibleTasks.filter(
    (task) => !task.group_id || !groupIds.has(task.group_id),
  );
  const completedVisible = visibleTasks.filter((task) => task.is_completed).length;
  const busy = loading || !ws || !groupsLoaded;
  const showEmptyRoot = validGroups.length === 0 && rootTasks.length === 0;
  const progress =
    visibleTasks.length > 0 ? (completedVisible / visibleTasks.length) * 100 : 0;

  const rowFor = (task: Task) => (
    <TaskRow
      key={task.id}
      task={task}
      clientLabel={task.client_name ?? undefined}
      groups={validGroups}
      onToggle={handleToggle}
      onDelete={handleDelete}
      onMove={handleMoveTask}
      onEdit={handleEditTitle}
      onDueDate={handleDueDate}
    />
  );

  const pane = (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className={PANE_LABEL}>{t("dashboard.today")}</p>
        <p aria-live="polite" className={PANE_LABEL}>
          {completedVisible}/{visibleTasks.length} {t("dashboard.done")}
        </p>
      </div>

      {loadFailed && fb ? (
        <FeedbackBanner
          kind={fb.kind}
          label={fb.label}
          raw={fb.raw}
          onRetry={fb.onRetry}
        />
      ) : busy ? (
        <ul className="space-y-3.5" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className={`${ROW} ${ROW_INSET}`}>
              <span className={`h-[18px] w-[18px] shrink-0 rounded-[5px] ${PULSE}`} />
              <span className={`h-4 flex-1 rounded ${PULSE} ${i % 2 === 0 ? "w-4/5" : "w-3/5"}`} />
              <span className={`h-6 w-24 shrink-0 rounded-md ${PULSE}`} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-3.5">
          {validGroups.map((group) => {
            const groupTasks = visibleTasks.filter(
              (task) => task.group_id === group.id,
            );
            const groupDone = groupTasks.filter((task) => task.is_completed).length;
            const open = !!expandedGroups[group.id] || (needle.length > 0 && groupTasks.length > 0);

            return (
              <li key={group.id}>
                <div className={`${ROW} ${ROW_INSET} ${ROW_HOVER}`}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => toggleGroup(group.id)}
                    className={`flex min-w-0 flex-1 items-center gap-3 text-left ${FOCUS_ROW}`}
                  >
                    <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[#151115]/80 dark:text-white/75">
                      <ChevronIcon open={open} />
                    </span>
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <FolderIcon className={`h-4 w-4 shrink-0 ${ACCENT_TEXT}`} />
                      <span className="truncate text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                        {group.name}
                      </span>
                    </span>
                    <span className={`shrink-0 whitespace-nowrap ${PANE_LABEL}`}>
                      {groupDone}/{groupTasks.length} {t("dashboard.done")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDeleteGroupId((current) =>
                        current === group.id ? null : group.id,
                      )
                    }
                    aria-label={t("delete_folder")}
                    title={t("delete_folder")}
                    aria-expanded={confirmDeleteGroupId === group.id}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#151115]/80 transition-colors duration-200 hover:bg-red-500/10 hover:text-red-600 dark:text-white/75 dark:hover:text-red-400 ${FOCUS_ROW}`}
                  >
                    <TrashIcon />
                  </button>
                </div>
                {confirmDeleteGroupId === group.id && (
                  <div className="flex flex-wrap items-center justify-end gap-2 px-2.5 pb-2 pt-1">
                    <span className={`me-auto text-xs ${MUTED_TEXT}`}>
                      {t("folder_delete_q")}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteGroup(group)}
                      className="rounded-md bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-600 transition-colors duration-200 hover:bg-red-500/20 dark:text-red-400"
                    >
                      {t("delete")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteGroupId(null)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors duration-200 hover:bg-[#151115]/10 ${HAIRLINE} ${ACCENT_TEXT}`}
                    >
                      {t("cancel")}
                    </button>
                  </div>
                )}
                {open && groupTasks.length > 0 && (
                  <ul className={`space-y-3.5 ps-8`}>{groupTasks.map(rowFor)}</ul>
                )}
              </li>
            );
          })}

          {rootTasks.map(rowFor)}

          {showEmptyRoot && (
            <li className={`${ROW} items-start ${ROW_INSET}`}>
              <span className="h-[18px] w-[18px] shrink-0" />
              <p className={`min-w-0 flex-1 whitespace-normal break-words text-sm leading-relaxed ${MUTED_TEXT}`}>
                {needle ? t("grid.no_results") : t("tasks.empty")}
              </p>
              <span className="shrink-0" />
            </li>
          )}

          <li className="flex flex-wrap items-center gap-2 py-2 ps-2.5">
            {creatingGroup ? (
              <>
                <input
                  ref={groupInputRef}
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void handleCreateGroup();
                    } else if (event.key === "Escape") {
                      setCreatingGroup(false);
                      setGroupName("");
                    }
                  }}
                  placeholder={t("groups.placeholder")}
                  aria-label={t("groups.placeholder")}
                  className={`${FIELD} w-56`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setCreatingGroup(false);
                    setGroupName("");
                  }}
                  aria-label={t("cancel")}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-[#151115]/80 transition-colors duration-200 hover:bg-[#151115]/10 hover:text-[#151115] dark:text-white/75 dark:hover:bg-[#151115]/10 dark:hover:text-[#F8F4F7] ${FOCUS_ROW}`}
                >
                  <XIcon />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGroupName("");
                  setCreatingGroup(true);
                }}
                className={`rounded-lg px-2 py-1.5 text-sm font-medium transition-colors duration-200 hover:bg-[#151115]/10 dark:hover:bg-[#151115]/10 ${ACCENT_TEXT} ${FOCUS_ROW}`}
              >
                {t("groups.new")}
              </button>
            )}
          </li>

          {groupsError && (
            <li className="ps-2.5">
              <p role="alert" className={`text-xs leading-5 ${MUTED_TEXT}`}>
                {t("err_load")}{" "}
                <span className="font-mono break-all text-red-600 dark:text-red-400">
                  {groupsError}
                </span>
              </p>
            </li>
          )}

          <li className="flex flex-wrap items-center gap-3 pt-4">
            <button
              type="button"
              onClick={handleAdd}
              aria-label={t("add_task_aria")}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${FOCUS_ROW}`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#85587D] text-[#120D11] transition-all duration-200 hover:brightness-95 active:scale-95 dark:bg-[#D8A8D3] dark:text-[#120D11]">
                <PlusIcon />
              </span>
            </button>
            <input
              ref={titleInputRef}
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleAdd();
              }}
              placeholder={t("dashboard.add_task_placeholder")}
              aria-label={t("dashboard.add_task_placeholder")}
              className={`${FIELD} min-w-[10rem] flex-1`}
            />
            <GroupSelect
              groups={validGroups}
              value={selectedGroupId}
              onChange={setSelectedGroupId}
            />
            <div className="font-mono tabular-nums">
              <DatePicker
                value={newDue}
                onChange={setNewDue}
                placeholder={t("dashboard.due_date")}
                onPick={() => titleInputRef.current?.focus()}
              />
            </div>
          </li>
        </ul>
      )}
    </div>
  );

  const searchBar = (
    <div className="relative flex items-center">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute start-3 flex text-[#151115]/80 dark:text-white/75"
      >
        <SearchIcon />
      </span>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("grid.search_placeholder")}
        aria-label={t("grid.search_placeholder")}
        className={`h-9 w-full rounded-lg bg-transparent ps-9 pe-9 text-sm text-[#151115] placeholder:text-[#151115]/45 transition-colors duration-200 hover:bg-[#151115]/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#151115] dark:text-[#F8F4F7] dark:placeholder:text-[#D8A8D3]/45 dark:hover:bg-[#151115]/5 dark:focus-visible:ring-[#120D11] [appearance:none] [&::-webkit-search-cancel-button]:appearance-none`}
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label={t("grid.clear_search")}
          className={`absolute end-2 flex h-6 w-6 items-center justify-center rounded-md text-[#151115]/80 transition-colors duration-200 hover:bg-[#151115]/10 hover:text-[#151115] dark:text-white/75 dark:hover:bg-[#151115]/10 dark:hover:text-[#F8F4F7] ${FOCUS_ROW}`}
        >
          <XIcon />
        </button>
      )}
    </div>
  );

  const overlays = (
    <>
      {fb && !loadFailed && (
        <div className="fixed bottom-4 end-4 z-50 w-[min(22rem,calc(100vw-2rem))]">
          <FeedbackBanner
            kind={fb.kind}
            label={fb.label}
            raw={fb.raw}
            onRetry={fb.onRetry}
          />
        </div>
      )}

      {folderToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg border bg-[#FFFFFF] px-4 py-2 text-xs shadow-xl ${HAIRLINE} ${MUTED_TEXT} dark:bg-[#221C21]`}
        >
          {folderToast}
        </div>
      )}

      {undoTask && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-lg border bg-[#FFFFFF] px-4 py-2 shadow-xl ${HAIRLINE} dark:bg-[#221C21]`}
        >
          <span className={`text-xs tracking-normal ${MUTED_TEXT}`}>
            {t("tasks.deleted")}
          </span>
          <button
            type="button"
            onClick={() => void handleUndo()}
            disabled={deleting}
            className={`text-sm font-semibold hover:underline disabled:cursor-not-allowed disabled:opacity-50 ${ACCENT_TEXT}`}
          >
            {t("tasks.undo")}
          </button>
        </div>
      )}
    </>
  );

  return (
    <section className={className}>
      <div className={WINDOW}>
        <WindowFrame
          title={frame?.title ?? t("dashboard.daily_tasks")}
          progress={progress}
          header={searchBar}
        >
          {frame ? (
            <div className="mt-6 grid grid-cols-1 gap-8 p-6 sm:p-8 md:grid-cols-[1.1fr_1fr] md:items-start">
              <div className={`min-w-0 p-6 sm:p-7 md:border-e ${HAIRLINE}`}>
                {pane}
                {frame.leftFooter && (
                  <div className={`mt-6 border-t pt-6 ${HAIRLINE}`}>{frame.leftFooter}</div>
                )}
              </div>
              <div className={`min-w-0 border-t p-6 sm:p-7 md:border-t-0 ${HAIRLINE}`}>
                {typeof frame.aside === "function" ? frame.aside(query) : frame.aside}
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-5">{pane}</div>
          )}
        </WindowFrame>
      </div>
      {overlays}
    </section>
  );
}
