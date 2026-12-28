import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { generateStaticSite } from "./ssg.js";

type Args = {
  base?: string;
  outDir?: string;
  paramsFile?: string;
};

type StaticConfig = {
  baseUrl?: string;
  outDir?: string;
  routeParams?: Record<string, Array<Record<string, string>>>;
  extraPaths?: string[];
};

function parseArgs(argv: string[]): Args {
  const args: Args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base") args.base = argv[++i];
    else if (a === "--out") args.outDir = argv[++i];
    else if (a === "--params") args.paramsFile = argv[++i];
  }
  return args;
}

function readJsonIfExists<T>(file: string): T | undefined {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rootDir = process.cwd();
  const config =
    readJsonIfExists<StaticConfig>(path.resolve(rootDir, "static.config.json")) ??
    readJsonIfExists<StaticConfig>(path.resolve(rootDir, "ssg.config.json"));

  const paramsFile = args.paramsFile
    ? path.resolve(rootDir, args.paramsFile)
    : fs.existsSync(path.resolve(rootDir, "static.params.json"))
      ? path.resolve(rootDir, "static.params.json")
      : fs.existsSync(path.resolve(rootDir, "ssg.params.json"))
        ? path.resolve(rootDir, "ssg.params.json")
        : undefined;

  const fileParams = paramsFile
    ? readJsonIfExists<Record<string, Array<Record<string, string>>>>(paramsFile)
    : undefined;

  const result = await generateStaticSite({
    rootDir,
    baseUrl: args.base ?? process.env.BASE_URL ?? config?.baseUrl ?? "/",
    outDir: args.outDir ?? config?.outDir,
    routeParams: fileParams ?? config?.routeParams,
    extraPaths: config?.extraPaths,
  });

  console.log(`Generated ${result.files.length} files to ${result.outDir}`);
  for (const p of result.paths) console.log(`  ${p}`);
  console.log("  /404.html");
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
