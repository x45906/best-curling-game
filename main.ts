// Builds the submission dossier after copying the playable game and screenshots.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function dossierBuffer(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === "string") return Buffer.from(value, "utf8");
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(new Uint8Array(value));
  return Buffer.from(JSON.stringify(value), "utf8");
}

try {
  fs.mkdirSync(outputDir, { recursive: true });
  fs.cpSync(path.join(rootDir, "game"), path.join(outputDir, "game"), {
    recursive: true,
  });
  fs.cpSync(
    path.join(rootDir, "screenshots"),
    path.join(outputDir, "screenshots"),
    { recursive: true },
  );

  const dossier = await buildDossier(outputDir, caps);
  const bytes = dossierBuffer(dossier);
  fs.writeFileSync(path.join(outputDir, "dossier.json"), bytes);
  console.log(`dossier.json written: ${bytes.byteLength} bytes`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}
