// node portable/build.mjs -> public/al-hashim-essai.html
// The trial is built offline: no database read, deployment or external assets.
import { build } from "esbuild";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const require = createRequire(import.meta.url);
const { generateSQLiteDrizzleJson, generateSQLiteMigration } = require("drizzle-kit/api");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const here = file => resolve(root, file);
const schema = here("src/db/schema.ts");
const columns = {
  name: "trial-dialect",
  setup(ctx) {
    ctx.onResolve({ filter: /^drizzle-orm\/pg-core$/ }, ({ importer }) => {
      if (importer === schema) return { path: here("portable/columns.ts") };
    });
  },
};

// Generate DDL from the project's table definitions, not from a running DB.
const tmp = here(".next/cache/portable-schema.cjs");
await mkdir(dirname(tmp), { recursive: true });
await build({ entryPoints: [schema], bundle: true, outfile: tmp, platform: "node", format: "cjs", packages: "external", plugins: [columns] });
const tables = require(tmp);
await unlink(tmp);
const snapshot = await generateSQLiteDrizzleJson(tables);
const statements = await generateSQLiteMigration(await generateSQLiteDrizzleJson({}), snapshot);
if (!snapshot.tables.learners || !snapshot.tables.users) throw new Error("Schéma d’essai incomplet");

const adapters = new Map([
  ["@/components/ui/AccountPassword", "TrialAccount.tsx"],
  ["@/db", "store.ts"], ["@/lib/seed", "fixtures.ts"], ["@/lib/auth", "profiles.ts"],
  ["@/lib/transport", "transport.ts"], ["@/components/LoginScreen", "EntryScreen.tsx"],
]);
const isolated = {
  name: "trial-isolation",
  setup(ctx) {
    ctx.onResolve({ filter: /^@\// }, ({ path }) => {
      if (adapters.has(path)) return { path: here(`portable/${adapters.get(path)}`) };
    });
    ctx.onResolve({ filter: /^\.\/transport$/ }, ({ importer }) => {
      if (importer === here("src/lib/pdf-generator.ts")) return { path: here("portable/transport.ts") };
    });
  },
};
const b64 = async name => (await readFile(here(name))).toString("base64");
const browser = await build({
  absWorkingDir: root, entryPoints: ["portable/main.tsx"], bundle: true, write: false,
  format: "iife", platform: "browser", target: ["chrome99", "safari15.4"],
  minify: true, jsx: "automatic", legalComments: "inline", metafile: true,
  define: {
    "process.env.NODE_ENV": '"production"',
    TRIAL_ENGINE: JSON.stringify(await b64("node_modules/sql.js/dist/sql-wasm-browser.wasm")),
    TRIAL_SCHEMA: JSON.stringify(statements),
  },
  plugins: [columns, isolated],
});
for (const path of Object.keys(browser.metafile.inputs)) {
  if (/src\/(lib\/(auth|seed|transport|deployment)\.ts|db\/index\.ts|app\/api\/auth\/|components\/(LoginScreen|ui\/AccountPassword)\.tsx)|node_modules\/(pg|next)\//.test(path)) throw new Error(`Module serveur interdit dans la démo : ${path}`);
}
const script = browser.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
if (/type:"password"|DATABASE_URL|SESSION_SECRET|alhashim_session_token|@2026|\.e2b\.app|postgresql:\/\/|\+229 [0-9 ]{11}/i.test(script)) throw new Error("Référence privée détectée dans le fichier d’essai");

const from = here("src/app/globals.css");
let { css } = await postcss([tailwind({ base: root, optimize: {minify: true} })]).process(await readFile(from, "utf8"), { from });
for (const family of ["manrope", "source-serif-4"]) {
  const file = `${family}-latin-wght-normal.woff2`;
  const font = await b64(`node_modules/@fontsource-variable/${family}/files/${file}`);
  css = css.replaceAll(`../../node_modules/@fontsource-variable/${family}/files/${file}`, `data:font/woff2;base64,${font}`);
}
css = css.replaceAll("/atelier.jpg", `data:image/jpeg;base64,${await b64("public/atelier.jpg")}`);
if (/url\(["']?(?!["']|data:)[^)]/.test(css)) throw new Error("Ressource CSS non intégrée");
const licenses = (await Promise.all(["sql.js", "@fontsource-variable/manrope", "@fontsource-variable/source-serif-4", "react", "react-dom", "lucide-react", "tailwindcss", "jspdf"].map(async name => `${name}\n${await readFile(here(`node_modules/${name}/LICENSE`), "utf8")}`))).join("\n").replaceAll("--", "—");
const html = `<!doctype html>
<html lang="fr"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; font-src data:; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="theme-color" content="#073e33">
<title>AL-HASHIM Management · Démonstration</title>
<link rel="icon" href="data:image/svg+xml;base64,${await b64("src/app/icon.svg")}">
<style>${css}</style>
</head><body>
<div id="alhashim"><main class="access"><p>AL-HASHIM · Ouverture de la démonstration…</p><noscript>Activez JavaScript pour utiliser cette version d’essai.</noscript></main></div>
<script>${script}</script>
<!-- ${licenses}
drizzle-orm (Apache-2.0)
${(await readFile(here("portable/Apache-2.0.txt"),"utf8")).replaceAll("--", "—")} -->
</body></html>`;
const destination = here("public/al-hashim-essai.html");
await writeFile(destination, html);
console.log(`Démo isolée : ${Object.keys(snapshot.tables).length} tables, ${Math.ceil(Buffer.byteLength(html)/1024)} Kio. ${destination}`);
