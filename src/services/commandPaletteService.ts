import type { CommandPaletteCommand } from "../types/commandPaletteTypes";

export function filterCommands(commands: CommandPaletteCommand[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return commands;
  }
  return commands.filter((command) =>
    [command.label, ...command.keywords].some((value) =>
      value.toLowerCase().includes(normalized),
    ),
  );
}
