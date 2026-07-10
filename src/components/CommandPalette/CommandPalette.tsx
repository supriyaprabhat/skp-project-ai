import { useEffect, useMemo, useState } from "react";
import type { CommandPaletteCommand } from "../../types/commandPaletteTypes";
import { filterCommands } from "../../services/commandPaletteService";

type CommandPaletteProps = {
  commands: CommandPaletteCommand[];
  isOpen: boolean;
  onClose: () => void;
};

export function CommandPalette({ commands, isOpen, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => filterCommands(commands, query), [commands, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 p-4 pt-24 backdrop-blur-sm">
      <section className="w-full max-w-2xl overflow-hidden rounded-lg border border-slate-800 bg-slate-950 shadow-2xl">
        <input
          autoFocus
          className="w-full border-b border-slate-800 bg-transparent px-4 py-4 text-sm text-slate-100 outline-none placeholder:text-slate-600"
          placeholder="Type a command..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              onClose();
            }
          }}
        />
        <div className="max-h-96 overflow-auto p-2">
          {filtered.map((command) => (
            <button
              className="focus-ring block w-full rounded-lg px-3 py-3 text-left text-sm text-slate-200 transition hover:bg-cyan-400/10 hover:text-cyan-100"
              key={command.id}
              type="button"
              onClick={() => {
                command.run();
                onClose();
              }}
            >
              {command.label}
            </button>
          ))}
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">No commands found.</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
