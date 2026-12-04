import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { headersWithWorkerOrigin } from "./src/features/generate/csp-headers";
import { parseWorkerOrigin } from "./src/features/generate/worker-config";

// `vite preview` ignores Cloudflare Pages `_headers`, so apply the same global rules here.
// That way the e2e suite runs under the production CSP.
function pagesHeaders(rawOrigin: string | undefined): Record<string, string> {
  const source = readFileSync(fileURLToPath(new URL("./public/_headers", import.meta.url)), "utf8");
  // Same rewrite the build applies to `dist/_headers`, so preview runs under the same connect-src.
  const origin = parseWorkerOrigin(rawOrigin);
  const file = origin === null ? source : headersWithWorkerOrigin(source, origin);
  const headers: Record<string, string> = {};
  for (const line of file.split(/\r?\n/)) {
    const match = /^\s+([A-Za-z-]+):\s*(.+)$/.exec(line);
    if (match?.[1] && match[2]) headers[match[1]] = match[2].trim();
  }
  return headers;
}

// Adds the build-time worker origin to connect-src in the built `_headers` (the source file is untouched).
function workerOriginHeaders(rawOrigin: string | undefined, outDir: string): Plugin {
  return {
    name: "worker-origin-headers",
    apply: "build",
    closeBundle() {
      const origin = parseWorkerOrigin(rawOrigin);
      if (origin === null) return;
      const file = fileURLToPath(new URL(`./${outDir}/_headers`, import.meta.url));
      writeFileSync(file, headersWithWorkerOrigin(readFileSync(file, "utf8"), origin));
    },
  };
}
// The e2e build ships no sound: an empty manifest and no audio files. Every spec would otherwise fetch and
// decode the real ambience loops (about 0.8 MB each) and slow the axe scans past their timeout on CI.
// The sound spec answers the manifest and the files itself with page.route.
function e2eWithoutAudio(outDir: string): Plugin {
  return {
    name: "e2e-without-audio",
    apply: "build",
    closeBundle() {
      const audio = fileURLToPath(new URL(`./${outDir}/audio/`, import.meta.url));
      if (!existsSync(audio)) return;
      for (const file of readdirSync(audio)) if (file !== "manifest.json") rmSync(`${audio}${file}`);
      writeFileSync(`${audio}manifest.json`, JSON.stringify({ version: 1, cues: {} }));
    },
  };
}
export default defineConfig(({ mode }) => {
  const workerUrl = loadEnv(mode, fileURLToPath(new URL(".", import.meta.url)), "VITE_").VITE_WORKER_URL;
  const motionFiles = ["title.webm", "title.mp4", "to-desk-top.webm", "to-desk-top.mp4",
    "desk-top-tilt.webm", "desk-top-tilt.mp4", "descent-desk.webm", "descent-desk.mp4",
    "stairs-loop.webm", "stairs-loop.mp4", "stairs-loop-poster.webp",
    // The doors between rooms (asset contract v2.4 section 15), picked by destination.
    "room-to-room-library.webm", "room-to-room-library.mp4", "room-to-room-chapel.webm", "room-to-room-chapel.mp4"]
    .filter((file) => existsSync(new URL(`./public/art/motion/${file}`, import.meta.url)));
  return {
  plugins: [react(), workerOriginHeaders(workerUrl, mode === "e2e" ? "dist-e2e" : "dist"),
    ...(mode === "e2e" ? [e2eWithoutAudio("dist-e2e")] : [])],
  define: { __MOTION_FILES__: JSON.stringify(motionFiles) },
  worker: { format: "es" },
  preview: { headers: pagesHeaders(workerUrl) },
  build: {
    // The e2e build goes to its own folder, so dist only ever holds a normal build.
    outDir: mode === "e2e" ? "dist-e2e" : "dist",
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        // The layout-test parent is built only for end-to-end runs (`--mode e2e`).
        ...(mode === "e2e"
          ? { "test-parent": fileURLToPath(new URL("./test-parent.html", import.meta.url)) }
          : {}),
      },
    },
  },
  };
});
