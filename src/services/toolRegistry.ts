import type { AgentToolName } from "../types/toolTypes";

export const toolPermissionMap: Record<AgentToolName, string> = {
  read_file: "read_file",
  list_files: "read_file",
  search_files: "read_file",
  create_file: "create_file",
  write_file: "edit_file",
  edit_file: "edit_file",
  create_folder: "create_folder",
  delete_file: "delete_file",
  create_task: "create_task",
  update_task: "create_task",
  update_memory: "update_memory",
  generate_environment_report: "read_file",
  check_project_readiness: "read_file",
  detect_project_initialization: "read_file",
  generate_project_bootstrap_request: "create_task",
  verify_bootstrap_tools: "read_file",
  run_project_bootstrap: "run_command",
  detect_toolchain: "read_file",
  request_command: "run_command",
  cancel_command: "run_command",
  get_command_status: "read_file",
  install_dependencies: "install_package",
  validate_project: "read_file",
  repair_project: "run_command",
  open_project_in_vscode: "read_file",
  open_file_in_vscode: "read_file",
};

export const toolInstructions = `
Available SKP tools are JSON only. When a tool is needed, respond with either:
{"tool":"read_file","arguments":{"path":"README.md"}}
or an array of those objects. Do not wrap tool JSON in Markdown.

Tools:
- read_file: {"path":"README.md"}
- list_files: {}
- search_files: {"query":"text"}
- create_file: {"path":"notes.md","content":"..."}
- write_file: {"path":"notes.md","content":"..."}
- edit_file: {"path":"notes.md","findText":"old","replaceText":"new"}
- create_folder: {"path":"docs"}
- delete_file: {"path":"old.md"}
- create_task: {"title":"...","description":"...","assignedAgent":"optional"}
- update_task: {"id":"task-id","title":"...","description":"...","status":"Todo|In Progress|Done|Blocked|Failed"}
- update_memory: {"fileName":"goals.md","content":"..."}
- generate_environment_report: {}
- check_project_readiness: {}
- detect_project_initialization: {}
- generate_project_bootstrap_request: {"projectType":"laravel|node|react-vite|flutter|html|tailwind|laravel-saas|react-dashboard|crm|portfolio","projectName":"optional"}
- verify_bootstrap_tools: {"projectType":"laravel|node|react-vite|flutter|html|tailwind|laravel-saas|react-dashboard|crm|portfolio"}
- run_project_bootstrap: {"projectType":"laravel|node|react-vite|flutter|html|tailwind|laravel-saas|react-dashboard|crm|portfolio","projectName":"optional","installDependencies":true}
- detect_toolchain: {}
- request_command: {"category":"bootstrap|dependency_install|validation|git|repair","executable":"npm","arguments":["--version"],"workingDirectory":".","reason":"...","riskLevel":"low|medium|high","timeoutSeconds":900}
- cancel_command: {"commandId":"command-id"}
- get_command_status: {"commandId":"command-id"}
- install_dependencies: {}
- validate_project: {}
- repair_project: {}
- open_project_in_vscode: {}
- open_file_in_vscode: {"path":"README.md"}

Safety: never request raw shell scripts, external absolute paths, hidden destructive work, or silent package installation. Use relative workspace paths only. Do not edit .skp internals except memory/task/report actions exposed by tools.
Command safety: every command must use request_command, install_dependencies, validate_project, repair_project, or run_project_bootstrap. Command tools must pass policy validation, workspace validation, permission checks, logging, and visible command status. Always keep executable and arguments separated; never concatenate command strings.
Project readiness safety: before coding tasks or module development, call check_project_readiness. If readiness is not Ready or Ready with Warnings, stop and return blockers with recommendedAction open_environment_setup. Never read, display, log, summarize, or send secret environment values to an AI model; use variable names and redacted status only.
Framework bootstrap safety: before creating framework-dependent application files or folders under app/, src/, routes/, lib/, config/, or similar framework roots, call detect_project_initialization. If the project is not initialized, generate_project_bootstrap_request, verify_bootstrap_tools, and request approved run_project_bootstrap. If dependencies are missing, request install_dependencies or request_command with category dependency_install. After bootstrap/dependency work, request validate_project and generate_environment_report before creating modules. Do not manually imitate Laravel, React, Node, Flutter, Tailwind, or template starter folders when an official initializer is available.
`;

export function isKnownTool(tool: string): tool is AgentToolName {
  return Object.prototype.hasOwnProperty.call(toolPermissionMap, tool);
}
