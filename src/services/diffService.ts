export function simpleDiff(before: string, after: string) {
  const beforeLines = before.split("\n");
  const afterLines = after.split("\n");
  const max = Math.max(beforeLines.length, afterLines.length);
  const rows: Array<{ type: "same" | "added" | "removed" | "changed"; text: string }> = [];

  for (let index = 0; index < max; index += 1) {
    const beforeLine = beforeLines[index];
    const afterLine = afterLines[index];
    if (beforeLine === afterLine) {
      rows.push({ type: "same", text: `  ${beforeLine ?? ""}` });
    } else {
      if (beforeLine !== undefined) {
        rows.push({ type: afterLine === undefined ? "removed" : "changed", text: `- ${beforeLine}` });
      }
      if (afterLine !== undefined) {
        rows.push({ type: beforeLine === undefined ? "added" : "changed", text: `+ ${afterLine}` });
      }
    }
  }

  return rows.slice(0, 400);
}
