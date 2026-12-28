import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const [command, ...rest] = process.argv.slice(2);

function run(cmd: string, args: string[], env: Record<string, string> = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", env: { ...process.env, ...env } });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code}`));
    });
  });
}

async function main() {
  switch (command) {
    case "dev":
      await run("npm", ["run", "dev", ...rest]);
      return;
    case "build":
      await run("npm", ["run", "build", ...rest]);
      return;
    case "preview":
      await run("npm", ["run", "start", ...rest], { NODE_ENV: "production" });
      return;
    case "generate":
      await run("npx", ["tsx", "src/server/generate.ts", ...rest]);
      return;
    default:
      console.log("Usage: isomorphic <dev|build|preview|generate>");
      process.exit(command ? 1 : 0);
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
