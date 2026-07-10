type HelpSearchProps = {
  query: string;
  onQueryChange: (query: string) => void;
};

export function HelpSearch({ onQueryChange, query }: HelpSearchProps) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-300">Search Help</span>
      <input
        className="input mt-2"
        placeholder="Search modules, workflows, keywords..."
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
    </label>
  );
}
