# SKP Phase 29 End-to-End Testing Plan

## Objective

Verify that major SKP features work together by using a sample workspace named `SKP Test Notes App`.

## Test Workspace

Path:

`test-workspaces/skp-test-notes-app`

Application:

- React
- Vite
- TypeScript
- Tailwind CSS
- LocalStorage persistence

Features:

- Home page
- Add note
- Edit note
- Delete note
- Mark note as completed
- Responsive UI

## Test Procedure

1. Create or reset `test-workspaces/skp-test-notes-app`.
2. Open the workspace in SKP.
3. Verify `.skp/` exists.
4. Verify `.gitignore` contains `.skp/`.
5. Run environment analyzer.
6. Confirm `.skp/reports/environment-report.md` exists.
7. In Chat, send:

   `Plan a simple React notes app with add, edit, delete, complete, and localStorage.`

8. Verify Planner Agent returns a structured plan.
9. Verify `Create Tasks from Plan` appears.
10. Convert selected tasks to Task Board tasks.
11. Verify tasks appear in Todo.
12. Move one task to In Progress.
13. Run a task with an agent to create/update project files.
14. Verify backup and snapshot records are created before file changes.
15. Verify file changes remain inside the workspace.
16. Open the project and files in VS Code.
17. Verify Git Manager:
    - initialize repository
    - show status
    - show diff
    - commit changes
18. Start the sample app preview server and verify Browser Preview detects `http://127.0.0.1:5173`.
19. Verify Project Memory:
    - save app goals
    - update architecture notes
    - enable memory in chat
20. Verify Custom Agent:
    - create React Helper Agent
    - export it
    - import it again
21. Verify Voice:
    - speech-to-text inserts message when supported
    - TTS speaks assistant reply when supported
22. Verify Plugin Manager:
    - install dummy local plugin
    - enable plugin
    - disable plugin
23. Verify Snapshot Restore:
    - modify a file
    - restore previous snapshot
24. Verify Backup Recovery:
    - create pending backup
    - restore backup
25. Verify Timeline includes:
    - project opened
    - environment scanned
    - plan created
    - tasks created
    - files changed
    - git actions
    - preview actions

## CLI Verification Commands

From SKP root:

```powershell
npm run build
cargo check
cargo test --lib
npm run tauri -- dev
```

From sample workspace:

```powershell
..\..\node_modules\.bin\tsc.cmd --noEmit
..\..\node_modules\.bin\vite.cmd build
git status --short
git log --oneline -1
```

Preview smoke test:

```powershell
..\..\node_modules\.bin\vite.cmd --host 127.0.0.1 --port 5173
```

Then open:

`http://127.0.0.1:5173`

## Notes

- VS Code, voice, and SKP UI click-through tests require interactive Windows desktop verification.
- This automated pass creates the sample project, validates metadata and builds, runs SKP build/check/test, and documents manual verification gaps.
