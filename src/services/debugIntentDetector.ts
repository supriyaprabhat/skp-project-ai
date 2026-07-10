const debugPhrases = [
  /fix\s+this\s+error/i,
  /debug\s+this/i,
  /why\s+is\s+this\s+failing/i,
  /getting\s+this\s+error/i,
  /build\s+failed/i,
  /app\s+crashed/i,
  /failing\s+with/i,
  /crashes?\s+when/i,
];

const stackTracePatterns = [
  /\b(TypeError|ReferenceError|SyntaxError|RangeError|Exception|Error):/i,
  /\bat\s+[\w.$<>]+\s*\(.+:\d+:\d+\)/,
  /\b[A-Za-z]:\\.+\.(tsx?|jsx?|php|rs|py):\d+/,
  /\b[\w./-]+\.(tsx?|jsx?|php|rs|py):\d+/,
  /\bIlluminate\\[A-Za-z\\]+Exception\b/,
  /\bReact\s+Error\b/i,
  /\bfailed\s+to\s+(compile|build|resolve|load)/i,
];

export function isDebugIntent(prompt: string) {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return false;
  }

  return (
    debugPhrases.some((pattern) => pattern.test(trimmed)) ||
    stackTracePatterns.some((pattern) => pattern.test(trimmed))
  );
}
