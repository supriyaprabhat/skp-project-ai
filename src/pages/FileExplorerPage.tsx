import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Clipboard,
  Code2,
  ExternalLink,
  File,
  Folder,
  FolderOpen,
  RefreshCw,
  Search,
} from "lucide-react";
import type { FileExplorerState, FileNode } from "../fileExplorer/fileExplorerTypes";
import {
  getProjectFileTree,
  getProjectFolderNode,
  openFileAtLineInVsCode,
  openFileInVsCode,
  openProjectInVsCode,
  recordCopiedFilePath,
  revealInWindowsExplorer,
} from "../fileExplorer/fileExplorerService";
import type { ProjectMetadata } from "../workspace/projectTypes";

type FileExplorerPageProps = {
  currentProject: ProjectMetadata | null;
};

type Message = { type: "success" | "error"; text: string } | null;
type ContextMenuState = { x: number; y: number; node: FileNode } | null;

export function FileExplorerPage({ currentProject }: FileExplorerPageProps) {
  const [state, setState] = useState<FileExplorerState | null>(null);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [loadingFolderPath, setLoadingFolderPath] = useState<string | null>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const visibleTree = useMemo(() => {
    if (!state) {
      return null;
    }

    return filterTree(state.root, deferredSearchQuery);
  }, [state, deferredSearchQuery]);

  useEffect(() => {
    if (!currentProject) {
      setState(null);
      return;
    }

    void refreshTree(currentProject.path);
  }, [currentProject?.path]);

  useEffect(() => {
    function closeContextMenu() {
      setContextMenu(null);
    }

    window.addEventListener("click", closeContextMenu);
    return () => window.removeEventListener("click", closeContextMenu);
  }, []);

  async function refreshTree(projectPath = currentProject?.path) {
    if (!projectPath) {
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      const nextState = await getProjectFileTree(projectPath);
      setState(nextState);
      setExpandedPaths((current) => new Set([nextState.root.path, ...current]));
    } catch (error) {
      setMessage({
        type: "error",
        text: normalizeError(error),
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function runExplorerAction(action: () => Promise<void>, successText: string) {
    setMessage(null);

    try {
      await action();
      setMessage({ type: "success", text: successText });
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    }
  }

  async function toggleFolder(node: FileNode) {
    setExpandedPaths((current) => {
      const next = new Set(current);

      if (next.has(node.path)) {
        next.delete(node.path);
      } else {
        next.add(node.path);
      }

      return next;
    });

    if (!currentProject || !state || !node.isDirectory || node.childrenLoaded) {
      return;
    }

    setLoadingFolderPath(node.path);
    try {
      const loadedNode = await getProjectFolderNode(currentProject.path, node.path);
      setState((current) =>
        current
          ? {
              ...current,
              root: replaceNode(current.root, loadedNode),
            }
          : current,
      );
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    } finally {
      setLoadingFolderPath(null);
    }
  }

  function openContextMenu(event: React.MouseEvent, node: FileNode) {
    event.preventDefault();
    setContextMenu({ x: event.clientX, y: event.clientY, node });
  }

  async function copyPath(path: string) {
    if (!currentProject) {
      setMessage({ type: "error", text: "No project is currently open." });
      return;
    }

    try {
      await navigator.clipboard.writeText(path);
      await recordCopiedFilePath(currentProject.path, path);
      setMessage({ type: "success", text: "Path copied to clipboard." });
    } catch {
      setMessage({ type: "error", text: "Clipboard permission was denied." });
    }
  }

  if (!currentProject) {
    return (
      <EmptyState
        title="No Project Open"
        text="Open or create a project from the Projects page to browse files."
      />
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Phase 4</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            File Explorer
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Browse files inside {currentProject.name}. Actions are restricted to the
            selected project folder.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isLoading}
            type="button"
            onClick={() => void refreshTree()}
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Refresh
          </button>
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isLoading}
            type="button"
            onClick={() =>
              void runExplorerAction(
                () => openProjectInVsCode(currentProject.path),
                "Project opened in VS Code.",
              )
            }
          >
            <Code2 aria-hidden="true" className="h-4 w-4" />
            Open Project in VS Code
          </button>
        </div>
      </div>

      {message ? <MessageBanner message={message} /> : null}

      {state && !state.vsCode.isAvailable ? (
        <section className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-5 text-amber-100">
          <h3 className="text-sm font-semibold">VS Code CLI not detected</h3>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
            {state.vsCode.setupInstructions.map((instruction) => (
              <li key={instruction}>{instruction}</li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="rounded-lg border border-slate-800 bg-slate-900/50">
        <div className="border-b border-slate-800 p-4">
          <label className="relative block">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              className="input pl-9"
              placeholder="Search files and folders"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
          {state ? (
            <p className="mt-3 text-xs text-slate-500">
              Ignoring {state.ignoredDirectories.join(", ")}
            </p>
          ) : null}
        </div>

        <div className="min-h-80 p-3">
          {isLoading ? (
            <InlineState text="Loading project files..." />
          ) : visibleTree ? (
            visibleTree.children.length > 0 ? (
              <FileTree
                expandedPaths={expandedPaths}
                node={visibleTree}
                root
                loadingFolderPath={loadingFolderPath}
                onContextMenu={openContextMenu}
                onToggleFolder={toggleFolder}
              />
            ) : (
              <InlineState text="No files match your search." />
            )
          ) : (
            <InlineState text="No files loaded yet." />
          )}
        </div>
      </section>

      {contextMenu ? (
        <ContextMenu
          currentProject={currentProject}
          menu={contextMenu}
          onCopyPath={copyPath}
          onRunAction={runExplorerAction}
        />
      ) : null}
    </section>
  );
}

function FileTree({
  expandedPaths,
  node,
  loadingFolderPath,
  onContextMenu,
  onToggleFolder,
  root = false,
}: {
  expandedPaths: Set<string>;
  node: FileNode;
  loadingFolderPath: string | null;
  onContextMenu: (event: React.MouseEvent, node: FileNode) => void;
  onToggleFolder: (node: FileNode) => void;
  root?: boolean;
}) {
  const isExpanded = expandedPaths.has(node.path);
  const visibleChildren = node.children.slice(0, 250);
  const hiddenCount = node.children.length - visibleChildren.length;

  return (
    <div>
      {!root ? (
        <div
          className="flex select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-200 hover:bg-slate-800/70"
          onContextMenu={(event) => onContextMenu(event, node)}
        >
          {node.isDirectory ? (
            <button
              className="focus-ring rounded p-0.5 text-slate-400"
              type="button"
              onClick={() => onToggleFolder(node)}
            >
              <ChevronRight
                aria-hidden="true"
                className={`h-4 w-4 transition ${isExpanded ? "rotate-90" : ""}`}
              />
            </button>
          ) : (
            <span className="w-5" />
          )}
          {node.isDirectory ? (
            isExpanded ? (
              <FolderOpen aria-hidden="true" className="h-4 w-4 text-cyan-300" />
            ) : (
              <Folder aria-hidden="true" className="h-4 w-4 text-cyan-300" />
            )
          ) : (
            <File aria-hidden="true" className="h-4 w-4 text-slate-500" />
          )}
          <span className="truncate">{node.name}</span>
          {loadingFolderPath === node.path ? (
            <span className="text-xs text-cyan-300">loading...</span>
          ) : null}
        </div>
      ) : null}

      {(root || isExpanded) && node.children.length > 0 ? (
        <div className={root ? "" : "ml-5 border-l border-slate-800 pl-2"}>
          {visibleChildren.map((child) => (
            <FileTree
              key={child.path}
              expandedPaths={expandedPaths}
              loadingFolderPath={loadingFolderPath}
              node={child}
              onContextMenu={onContextMenu}
              onToggleFolder={onToggleFolder}
            />
          ))}
          {hiddenCount > 0 ? (
            <div className="ml-6 rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-100">
              Showing first 250 items in this folder. Use search to narrow {hiddenCount} more.
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function replaceNode(current: FileNode, replacement: FileNode): FileNode {
  if (current.path === replacement.path) {
    return replacement;
  }

  return {
    ...current,
    children: current.children.map((child) => replaceNode(child, replacement)),
  };
}

function ContextMenu({
  currentProject,
  menu,
  onCopyPath,
  onRunAction,
}: {
  currentProject: ProjectMetadata;
  menu: NonNullable<ContextMenuState>;
  onCopyPath: (path: string) => Promise<void>;
  onRunAction: (action: () => Promise<void>, successText: string) => Promise<void>;
}) {
  const actions = [
    {
      label: "Open file in VS Code",
      icon: Code2,
      disabled: menu.node.isDirectory,
      run: () =>
        onRunAction(
          () => openFileInVsCode(currentProject.path, menu.node.path),
          "File opened in VS Code.",
        ),
    },
    {
      label: "Open in VS Code at line 1",
      icon: Code2,
      disabled: menu.node.isDirectory,
      run: () =>
        onRunAction(
          () => openFileAtLineInVsCode(currentProject.path, menu.node.path, 1),
          "File opened in VS Code at line 1.",
        ),
    },
    {
      label: "Open project in VS Code",
      icon: FolderOpen,
      disabled: false,
      run: () =>
        onRunAction(
          () => openProjectInVsCode(currentProject.path),
          "Project opened in VS Code.",
        ),
    },
    {
      label: "Reveal in Windows Explorer",
      icon: ExternalLink,
      disabled: false,
      run: () =>
        onRunAction(
          () => revealInWindowsExplorer(currentProject.path, menu.node.path),
          "Path revealed in Windows Explorer.",
        ),
    },
    {
      label: "Copy path",
      icon: Clipboard,
      disabled: false,
      run: () => onCopyPath(menu.node.path),
    },
  ];

  return (
    <div
      className="fixed z-50 w-64 rounded-lg border border-slate-700 bg-slate-950 p-1 shadow-2xl shadow-black/40"
      style={{ left: menu.x, top: menu.y }}
      onClick={(event) => event.stopPropagation()}
    >
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <button
            key={action.label}
            className="focus-ring flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            disabled={action.disabled}
            type="button"
            onClick={() => void action.run()}
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
            {action.label}
          </button>
        );
      })}
    </div>
  );
}

function MessageBanner({ message }: { message: NonNullable<Message> }) {
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-sm ${
        message.type === "success"
          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
          : "border-rose-400/30 bg-rose-400/10 text-rose-100"
      }`}
      role="status"
    >
      {message.text}
    </div>
  );
}

function EmptyState({ text, title }: { text: string; title: string }) {
  return (
    <section className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-6xl items-center">
      <div className="w-full rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center">
        <h2 className="text-2xl font-semibold text-white">{title}</h2>
        <p className="mt-3 text-sm text-slate-400">{text}</p>
      </div>
    </section>
  );
}

function InlineState({ text }: { text: string }) {
  return (
    <div className="flex min-h-72 items-center justify-center rounded-lg border border-dashed border-slate-800 text-sm text-slate-500">
      {text}
    </div>
  );
}

function filterTree(node: FileNode, query: string): FileNode | null {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) {
    return node;
  }

  const children = node.children
    .map((child) => filterTree(child, query))
    .filter((child): child is FileNode => Boolean(child));
  const matches =
    node.name.toLowerCase().includes(normalizedQuery) ||
    node.relativePath.toLowerCase().includes(normalizedQuery);

  if (!matches && children.length === 0) {
    return null;
  }

  return { ...node, children };
}

function normalizeError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
