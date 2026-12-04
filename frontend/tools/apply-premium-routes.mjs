import fs from "node:fs";
import path from "node:path";

const roots = [
  "patients",
  "assessments",
  "dietary-assessments",
  "nutrition-diagnoses",
  "interventions",
  "monitoring-records",
  "evaluations",
  "care-plans",
  "appointments",
  "meal-plans",
  "shopping-lists",
  "recipes",
  "condition-pathways",
  "food-logs",
  "hydration-logs",
  "weight-logs",
];

const api = path.join("src", "app", "api");
let count = 0;

function transform(filePath) {
  let src = fs.readFileSync(filePath, "utf8");
  const orig = src;
  if (!src.includes("requireUserRoute") && !src.includes("requireAdminRoute")) {
    return;
  }

  const usedAdmin = /requireAdminRoute\s*\(/.test(src);
  const usedUser = /requireUserRoute\s*\(/.test(src);

  src = src.replace(/requireUserRoute\s*\(/g, "requirePremiumRoute(");

  if (usedAdmin) {
    src = src.replace(
      /const auth = await requireAdminRoute\(request\);\r?\n(\s*)if \(isUnauthorizedResponse\(auth\)\) return auth;/g,
      `const auth = await requirePremiumRoute(request);
$1if (isUnauthorizedResponse(auth)) return auth;
$1if (!(await isAdminUser(auth.userId))) {
$1  return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
$1}`,
    );
  }

  // Rebuild auth-middleware import
  const importRe = /import \{([^}]+)\} from "@\/lib\/auth-middleware";/;
  const match = src.match(importRe);
  if (!match) {
    console.log("skip (no auth import)", filePath);
    return;
  }

  let parts = match[1]
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .filter(
      (x) =>
        x !== "requireUserRoute" &&
        x !== "requirePremiumRoute" &&
        x !== "requireAdminRoute",
    );
  if (!parts.includes("isUnauthorizedResponse")) {
    parts.unshift("isUnauthorizedResponse");
  }

  let importBlock = `import { ${[...new Set(parts)].join(", ")} } from "@/lib/auth-middleware";\nimport { requirePremiumRoute } from "@/lib/subscription-access";`;

  if (usedAdmin) {
    if (/import \{([^}]+)\} from "@\/lib\/patient-access";/.test(src)) {
      src = src.replace(
        /import \{([^}]+)\} from "@\/lib\/patient-access";/,
        (m, inner) => {
          const p = inner
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean);
          if (!p.includes("isAdminUser")) p.push("isAdminUser");
          return `import { ${[...new Set(p)].join(", ")} } from "@/lib/patient-access";`;
        },
      );
    } else {
      importBlock += `\nimport { isAdminUser } from "@/lib/patient-access";`;
    }
    if (!/NextResponse/.test(src.split("\n").slice(0, 15).join("\n"))) {
      // NextResponse usually already imported from next/server
    }
  }

  src = src.replace(importRe, importBlock);

  // Deduplicate requirePremiumRoute import lines
  let seen = false;
  src = src
    .split("\n")
    .filter((line) => {
      if (
        line.includes('from "@/lib/subscription-access"') &&
        line.includes("requirePremiumRoute")
      ) {
        if (seen) return false;
        seen = true;
      }
      return true;
    })
    .join("\n");

  if (src !== orig) {
    fs.writeFileSync(filePath, src);
    count += 1;
    console.log("updated", path.relative(process.cwd(), filePath), {
      usedUser,
      usedAdmin,
    });
  }
}

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (ent.name === "route.ts") transform(p);
  }
}

for (const root of roots) {
  const dir = path.join(api, root);
  if (fs.existsSync(dir)) walk(dir);
}

console.log("updated files:", count);
