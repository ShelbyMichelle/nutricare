/**
 * Builds preview/dist/index.html: one self-contained page with the real
 * screens (see preview/main.tsx). Needs `npm run build` first, because it
 * reuses the compiled Tailwind stylesheet from .next/.
 * Run: npm run preview:build
 */
import { build, type Plugin } from "esbuild";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const shim = (f: string) => join(root, "preview/shims", f);

const shims: Plugin = {
  name: "preview-shims",
  setup(b) {
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: shim("next-link.tsx") }));
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: shim("next-navigation.ts") }));
    b.onResolve({ filter: /^next\/image$/ }, () => ({ path: shim("next-image.tsx") }));
    b.onResolve({ filter: /^@\/(oc\/)?lib\/share\/print-page$/ }, () => ({ path: shim("print-page.ts") }));
    b.onResolve({ filter: /^@\/(oc\/)?lib\/asset$/ }, () => ({ path: shim("asset.ts") }));
    b.onResolve({ filter: /^@\/components\/auth\/AuthContext$/ }, () => ({ path: shim("auth-context.tsx") }));
  },
};

function dataUri(file: string, type: string): string {
  return `data:${type};base64,${readFileSync(file).toString("base64")}`;
}

async function main() {
  const pub = (p: string) => join(root, "public", p);
  const assets: Record<string, string> = {};
  for (const p of ["/brand/officialcare-logo@2x.webp", "/brand/officialcare-logo-dark-bg@2x.webp", "/brand/officialcare-opening-start.webp"]) assets[p] = dataUri(pub(p), "image/webp");
  assets["/brand/officialcare-icon-64.png"] = dataUri(pub("/brand/officialcare-icon-64.png"), "image/png");
  assets["/brand/officialcare-opening.mp4"] = dataUri(pub("/brand/officialcare-opening.mp4"), "video/mp4");
  // Stock photos: the 800 px files stand in for the full-size ones to keep the page small.
  for (const f of readdirSync(pub("images/stock")).filter((n) => !n.endsWith("-800.webp"))) {
    assets[`/images/stock/${f}`] = dataUri(pub(`images/stock/${f.replace(".webp", "-800.webp")}`), "image/webp");
  }
  for (const f of readdirSync(pub("images/pay"))) assets[`/images/pay/${f}`] = dataUri(pub(`images/pay/${f}`), "image/webp");
  const portrait = dataUri(pub("founder/apatsa-kabondo-800.webp"), "image/webp");
  for (const w of [480, 800, 1200]) assets[`/founder/apatsa-kabondo-${w}.webp`] = portrait;

  const out = await build({
    entryPoints: [join(root, "preview/main.tsx")],
    bundle: true,
    write: false,
    outfile: join(root, "preview/dist/app.js"),
    minify: true,
    format: "iife",
    target: "es2020",
    jsx: "automatic",
    tsconfig: join(root, "tsconfig.json"),
    loader: { ".css": "empty" },
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.NEXT_PUBLIC_API_URL": '"/api"',
      "process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID": '""',
      "process.env.NEXT_PUBLIC_APP_NAME": '"OfficialCare"',
      __PREVIEW_ASSETS__: JSON.stringify(assets),
    },
    plugins: [shims],
    logLevel: "warning",
  });
  const js = out.outputFiles.find((f) => f.path.endsWith(".js"))!.text.replace(/<\/script/gi, "<\\/script");

  const cssDir = join(root, ".next/static/chunks");
  const cssFiles = readdirSync(cssDir).filter((f) => f.endsWith(".css")).sort();
  if (!cssFiles.length) throw new Error("No compiled stylesheet in .next/static/chunks: run `npm run build` first.");
  const allCss = cssFiles.map((f) => readFileSync(join(cssDir, f), "utf8")).join("\n");
  if (!/\.bg-brand-950/.test(allCss) || !/\.au-shell/.test(allCss)) throw new Error("The app stylesheet or the sign-in styles were not found in .next/static/chunks.");
  const css = allCss.replace(/url\((?:\/_next\/static|\.\.)\/media\/([^)]+\.woff2)\)/g, (_, name: string) =>
    `url(${dataUri(join(root, ".next/static/media", name), "font/woff2")})`,
  );
  const fontClasses = [...new Set([...css.matchAll(/\.([A-Za-z0-9_-]+)\{--font-(?:inter|fraunces):/g)].map((m) => m[1]))].join(" ");

  const html = `<!DOCTYPE html>
<html lang="en-GB" class="${fontClasses} h-full antialiased">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OfficialCare (edition on the other developer's code) preview</title>
<meta name="claude:search" content="A working preview of OfficialCare built on the other developer's Next.js code with patient records removed: sign-in screens, home, adult and child assessments, WHO growth, Malawian foods, meal plans with hospital portions, labs, knowledge hub, education, and the formula library. Nothing typed is saved.">
<style>${css}</style>
</head>
<body class="min-h-full flex flex-col">
<div id="root"></div>
<script>${js}</script>
</body>
</html>
`;
  mkdirSync(join(root, "preview/dist"), { recursive: true });
  writeFileSync(join(root, "preview/dist/index.html"), html);
  console.log(`preview/dist/index.html written (${Math.round(html.length / 1024)} KB)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
