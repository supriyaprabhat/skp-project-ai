import { run } from "./common.mjs";

run("npm", ["run", "build"]);
run("cargo", ["fmt", "--check"], { cwd: "src-tauri" });
run("cargo", ["clippy", "--", "-D", "warnings"], { cwd: "src-tauri" });
run("cargo", ["test", "--lib", "--", "--test-threads=1"], { cwd: "src-tauri" });
run("cargo", ["check"], { cwd: "src-tauri" });
run("npm", ["audit", "--omit=dev", "--audit-level=high"]);
run("node", ["scripts/release/verify.mjs"]);
