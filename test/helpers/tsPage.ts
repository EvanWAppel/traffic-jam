import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { build, type Rolldown } from "vite";
import { root } from "./paths";

let cached: Promise<string> | undefined;

/**
 * The TS page under the harness boot contract: index.html with its module script swapped for
 * the bundle as one inlined classic IIFE, and the CSS inlined, so jsdom runs it in its own realm
 * exactly as it runs legacy (PRD "Page oracle").
 */
export function tsPageHtml(): Promise<string> {
  cached ??= bundle();
  return cached;
}

async function bundle(): Promise<string> {
  const env = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  let out: Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
  try {
    out = (await build({
      root,
      mode: "production",
      logLevel: "silent",
      build: {
        write: false,
        minify: false,
        lib: { entry: resolve(root, "src/main.ts"), formats: ["iife"], name: "trafficJam" },
      },
    })) as Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
  } finally {
    process.env.NODE_ENV = env;
  }
  const files = (Array.isArray(out) ? out : [out]).flatMap((o) => o.output);
  const js = files.find((f) => f.type === "chunk")?.code;
  const css = files
    .filter((f) => f.type === "asset" && f.fileName.endsWith(".css"))
    .map((f) => (f.type === "asset" ? String(f.source) : ""))
    .join("\n");
  if (!js) throw new Error("vite produced no JS chunk for src/main.ts");
  const html = readFileSync(resolve(root, "index.html"), "utf8");
  const shell = html.replace(/<script type="module"[^>]*><\/script>\s*/, "");
  if (shell === html) throw new Error("index.html has no module script to replace");
  return shell
    .replace("</head>", `<style>${css}</style>\n</head>`)
    .replace("</body>", `<script>${js.replaceAll("</script", "<\\/script")}</script>\n</body>`);
}
