import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app";
import { openApiDocumentConfig } from "../src/openapi/config";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, "openapi");

const app = createApp();
const document = app.getOpenAPI31Document(openApiDocumentConfig);

await mkdir(outDir, { recursive: true });
await writeFile(
  path.join(outDir, "openapi.json"),
  `${JSON.stringify(document, null, 2)}\n`,
  "utf8",
);
await writeFile(
  path.join(outDir, "openapi.yaml"),
  "# Generated from src/ via npm run openapi\n",
  "utf8",
);

console.log("Wrote openapi/openapi.json");
