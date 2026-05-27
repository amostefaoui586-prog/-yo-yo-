import fs from "fs";
import path from "path";

const IGNORED = new Set([
  "node_modules", ".git", ".next", "dist", "build",
  "__pycache__", ".venv", "venv", ".env", "coverage",
  ".DS_Store", "*.lock", "package-lock.json", "yarn.lock"
]);

function shouldIgnore(name) {
  return IGNORED.has(name) || name.startsWith(".");
}

export function readWorkspaceTree(dir = process.cwd(), depth = 0, maxDepth = 3) {
  if (depth > maxDepth) return [];
  const entries = [];
  let items;
  try {
    items = fs.readdirSync(dir);
  } catch {
    return entries;
  }
  for (const item of items) {
    if (shouldIgnore(item)) continue;
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      entries.push({ type: "dir", path: path.relative(process.cwd(), fullPath) });
      entries.push(...readWorkspaceTree(fullPath, depth + 1, maxDepth));
    } else {
      entries.push({ type: "file", path: path.relative(process.cwd(), fullPath), size: stat.size });
    }
  }
  return entries;
}

export function readFile(filePath) {
  const full = path.resolve(process.cwd(), filePath);
  if (!full.startsWith(process.cwd())) throw new Error("Access denied: path outside workspace");
  return fs.readFileSync(full, "utf-8");
}

export function writeFile(filePath, content) {
  const full = path.resolve(process.cwd(), filePath);
  if (!full.startsWith(process.cwd())) throw new Error("Access denied: path outside workspace");
  const dir = path.dirname(full);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(full, content, "utf-8");
  return full;
}

export function applyEdit(filePath, original, replacement) {
  const full = path.resolve(process.cwd(), filePath);
  if (!full.startsWith(process.cwd())) throw new Error("Access denied: path outside workspace");
  let content = fs.readFileSync(full, "utf-8");
  if (!content.includes(original)) throw new Error(`Target block not found in ${filePath}`);
  content = content.replace(original, replacement);
  fs.writeFileSync(full, content, "utf-8");
  return full;
}

export function ensureGitignore() {
  const gitignorePath = path.join(process.cwd(), ".gitignore");
  const yoyoLine = ".yo-yo/";
  let content = "";
  if (fs.existsSync(gitignorePath)) {
    content = fs.readFileSync(gitignorePath, "utf-8");
    if (content.includes(yoyoLine)) return;
  }
  fs.writeFileSync(gitignorePath, content + "\n" + yoyoLine + "\n", "utf-8");
}
