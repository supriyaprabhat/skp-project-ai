export type CommandPaletteCommand = {
  id: string;
  label: string;
  keywords: string[];
  run: () => void;
};
