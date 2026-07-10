import { useEffect, useState } from "react";
import { Loader2, Save, Search } from "lucide-react";
import {
  getMemoryFile,
  getMemoryState,
  saveProjectMemoryFile,
  searchProjectMemory,
} from "../memory/memoryService";
import type { MemoryFile, MemorySearchMatch, MemoryState } from "../memory/memoryTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type MemoryPageProps = {
  currentProject: ProjectMetadata | null;
  memoryState: MemoryState | null;
  onMemoryStateChange: (state: MemoryState) => void;
};

export function MemoryPage({
  currentProject,
  memoryState,
  onMemoryStateChange,
}: MemoryPageProps) {
  const [selectedFile, setSelectedFile] = useState<MemoryFile | null>(null);
  const [draftContent, setDraftContent] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatches, setSearchMatches] = useState<MemorySearchMatch[]>([]);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!currentProject) {
      setSelectedFile(null);
      setDraftContent("");
      return;
    }

    void refreshMemory();
  }, [currentProject?.path]);

  async function refreshMemory() {
    if (!currentProject) {
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      const nextState = await getMemoryState(currentProject.path);
      onMemoryStateChange(nextState);
      const firstFileName = selectedFile?.name ?? nextState.files[0]?.name;
      if (firstFileName) {
        await selectFile(firstFileName);
      }
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    } finally {
      setIsLoading(false);
    }
  }

  async function selectFile(fileName: string) {
    if (!currentProject) {
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      const file = await getMemoryFile(currentProject.path, fileName);
      setSelectedFile(file);
      setDraftContent(file.content);
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    } finally {
      setIsLoading(false);
    }
  }

  async function saveSelectedFile() {
    if (!currentProject || !selectedFile) {
      return;
    }

    setIsSaving(true);
    setMessage(null);

    try {
      const saved = await saveProjectMemoryFile(
        currentProject.path,
        selectedFile.name,
        draftContent,
      );
      setSelectedFile(saved);
      setDraftContent(saved.content);
      onMemoryStateChange(await getMemoryState(currentProject.path));
      setMessage({ type: "success", text: `${saved.name} saved.` });
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    } finally {
      setIsSaving(false);
    }
  }

  async function runSearch() {
    if (!currentProject || !searchQuery.trim()) {
      setSearchMatches([]);
      return;
    }

    setIsSearching(true);
    setMessage(null);

    try {
      setSearchMatches(await searchProjectMemory(currentProject.path, searchQuery));
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    } finally {
      setIsSearching(false);
    }
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open or create a project to manage project memory.
      </section>
    );
  }

  return (
    <section className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[18rem_1fr]">
      <aside className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
        <h2 className="text-lg font-semibold text-white">Memory Files</h2>
        <div className="mt-4 space-y-2">
          {(memoryState?.files ?? []).map((file) => (
            <button
              key={file.name}
              className={`focus-ring w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                selectedFile?.name === file.name
                  ? "bg-cyan-400/10 text-cyan-100 ring-1 ring-cyan-400/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
              }`}
              type="button"
              onClick={() => void selectFile(file.name)}
            >
              <span className="block font-medium">{file.name}</span>
              <span className="mt-1 block text-xs text-slate-500">
                {formatTimestamp(file.updatedAt)}
              </span>
            </button>
          ))}
        </div>
      </aside>

      <div className="space-y-5">
        {message ? <MessageBanner message={message} /> : null}

        <section className="rounded-lg border border-slate-800 bg-slate-900/50">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4">
            <div>
              <p className="text-sm font-medium text-cyan-300">Project Memory</p>
              <h2 className="mt-1 text-xl font-semibold text-white">
                {selectedFile?.name ?? "Select a file"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Last updated: {selectedFile ? formatTimestamp(selectedFile.updatedAt) : "Unknown"}
              </p>
            </div>
            <button
              className="focus-ring inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={!selectedFile || isSaving}
              type="button"
              onClick={() => void saveSelectedFile()}
            >
              {isSaving ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Save aria-hidden="true" className="h-4 w-4" />
              )}
              Save
            </button>
          </div>
          {isLoading && !selectedFile ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading memory...</div>
          ) : (
            <textarea
              className="min-h-[26rem] w-full resize-y bg-transparent p-4 text-sm leading-6 text-slate-100 outline-none placeholder:text-slate-600"
              disabled={!selectedFile}
              placeholder="Select a memory file to edit."
              value={draftContent}
              onChange={(event) => setDraftContent(event.target.value)}
            />
          )}
        </section>

        <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
          <h3 className="text-lg font-semibold text-white">Search Memory</h3>
          <div className="mt-4 flex gap-2">
            <input
              className="input"
              placeholder="Search project memory"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void runSearch();
                }
              }}
            />
            <button
              className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200"
              disabled={isSearching}
              type="button"
              onClick={() => void runSearch()}
            >
              {isSearching ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Search aria-hidden="true" className="h-4 w-4" />
              )}
              Search
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {searchMatches.length > 0 ? (
              searchMatches.map((match) => (
                <button
                  key={`${match.fileName}-${match.lineNumber}-${match.preview}`}
                  className="focus-ring block w-full rounded-lg border border-slate-800 bg-slate-950/50 p-3 text-left text-sm"
                  type="button"
                  onClick={() => void selectFile(match.fileName)}
                >
                  <span className="font-medium text-slate-200">
                    {match.fileName}:{match.lineNumber}
                  </span>
                  <span className="mt-1 block text-slate-500">{match.preview}</span>
                </button>
              ))
            ) : (
              <p className="text-sm text-slate-500">No search results yet.</p>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}

function MessageBanner({
  message,
}: {
  message: { type: "success" | "error"; text: string };
}) {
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

function formatTimestamp(value: string | null | undefined) {
  const seconds = Number(value);

  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "Unknown";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(seconds * 1000));
}

function normalizeError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
