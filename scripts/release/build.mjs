import { run, writeBuildInfo } from "./common.mjs";

run("npm", ["run", "release:check"]);
run("cargo", ["build", "--release"], { cwd: "src-tauri" });
writeBuildInfo({ profile: "release-candidate", cargoReleaseBuild: true });
