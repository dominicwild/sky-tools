// Source: https://github.com/dominicwild/work-ids. Change it there, then copy it into each repo.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { basename, posix } from "node:path";

const ROOT = ".agents/friction";
const KEYS = ["summary", "work-item", "branch", "environment", "agent"];
const ENVIRONMENTS = ["wsl", "mac", "windows", "linux", "ephemeral"];
const HAS_LETTER = /\p{L}/u;
const WORK_ITEM = /^(?:WORK-\d+|none)$/;
const FILE_NAME = /^FRICTION-(\d+)-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

type HeaderEntry = { key: string; value: string };
type Section = { heading: string; lines: string[] };
type FrictionFile = {
  path: string;
  headerClosed: boolean;
  entries: HeaderEntry[];
  malformedHeader: string[];
  sections: Section[];
};

function parseFile(path: string): FrictionFile {
  const bytes = readFileSync(path);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("save the file as UTF-8");
  }
  const lines = text.split(/\r?\n/);
  const end = lines.findIndex((line, index) => index > 0 && line.trimEnd() === "---");
  const headerClosed = lines[0]?.trimEnd() === "---" && end > 0;
  const entries: HeaderEntry[] = [];
  const malformedHeader: string[] = [];
  if (headerClosed) {
    for (const line of lines.slice(1, end).filter((line) => line.trim())) {
      const separator = line.indexOf(":");
      if (separator < 1) {
        malformedHeader.push(line);
      } else {
        entries.push({ key: line.slice(0, separator).trim(), value: line.slice(separator + 1).trim() });
      }
    }
  }
  const sections: Section[] = [];
  let section: Section = { heading: "", lines: [] };
  let fence = "";
  for (const line of lines.slice(headerClosed ? end + 1 : 0)) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker && fence === "") {
      fence = marker;
    } else if (marker && marker[0] === fence[0] && marker.length >= fence.length && /^ {0,3}(?:`+|~+)\s*$/.test(line)) {
      fence = "";
    } else if (fence === "") {
      const heading = /^ {0,3}##[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/.exec(line)?.[1];
      if (heading) {
        section = { heading, lines: [] };
        sections.push(section);
        continue;
      }
    }
    section.lines.push(line);
  }
  return { path, headerClosed, entries, malformedHeader, sections };
}

const faults: string[] = [];
const numbers = new Map<string, string>();
let checked = 0;

function fault(path: string, message: string): void {
  faults.push(`${path}: ${message}`);
}

function checkFile(file: FrictionFile, folder: string): void {
  const { path, entries, sections } = file;
  if (!file.headerClosed) {
    fault(path, "start with a header enclosed by two --- lines");
  } else {
    for (const line of file.malformedHeader) {
      fault(path, `invalid header line ${JSON.stringify(line)}; use one key: value per line`);
    }
    for (const key of KEYS) {
      const values = entries.filter((entry) => entry.key === key);
      if (values.length !== 1 || values.some((entry) => entry.value.length === 0)) {
        fault(path, `header ${key} must appear exactly once with a non-empty single-line value`);
      }
    }
    for (const { key, value } of entries) {
      if (!KEYS.includes(key)) {
        fault(path, `unknown header key ${JSON.stringify(key)}; allowed keys: ${KEYS.join(", ")}`);
      } else if (key === "work-item" && !WORK_ITEM.test(value)) {
        fault(path, "work-item must be WORK-<number> or none");
      } else if (key === "environment" && !ENVIRONMENTS.includes(value)) {
        fault(path, `environment must be one of ${ENVIRONMENTS.join(", ")}`);
      }
    }
  }
  const required = ["Problem", "Workaround"];
  if (folder === "resolved") {
    required.push("Resolution");
  }
  for (const heading of required) {
    const matching = sections.filter((section) => section.heading === heading);
    if (matching.length === 0 || matching.some((section) => !section.lines.some((line) => line.trim() && !/^ {0,3}#{1,6}\s/.test(line)))) {
      fault(path, `## ${heading} must have text under it`);
    }
  }
  if (folder === "open" && sections.some((section) => section.heading === "Resolution")) {
    fault(path, "## Resolution is only allowed in resolved/; remove it from open files");
  }
  for (const section of sections.filter((section) => section.heading === "Also seen")) {
    for (const line of section.lines.filter((line) => line.trim())) {
      const item = /^ {0,3}(?:[-+*]|\d+[.)])[ \t]+(.+)$/.exec(line);
      const parts = item?.[1]?.split(" · ").map((part) => part.trim()) ?? [];
      const [workItem, branch, environment, agent, note] = parts;
      if (parts.length !== 5 || !workItem || !WORK_ITEM.test(workItem) || !branch || !environment || !ENVIRONMENTS.includes(environment) || !agent || !HAS_LETTER.test(agent) || !note) {
        fault(path, `Also seen entries must be list items: WORK-<number> or none · branch · environment (${ENVIRONMENTS.join(", ")}) · agent (harness and model, containing a letter) · +1 or text containing a letter`);
      } else if (note !== "+1" && !HAS_LETTER.test(note)) {
        fault(path, "Also seen note must be +1 or text containing a letter");
      }
    }
  }
}

function checkPath(path: string): void {
  const folder = posix.dirname(path).slice(ROOT.length + 1);
  const allowedFolder = folder === "open" || folder === "resolved";
  if (!lstatSync(path).isFile()) {
    fault(path, "only regular friction Markdown files and open/.gitkeep or resolved/.gitkeep are allowed");
    return;
  }
  if (allowedFolder && basename(path) === ".gitkeep") {
    return;
  }
  checked++;
  const digits = FILE_NAME.exec(basename(path))?.[1];
  if (!digits) {
    fault(path, "name must be FRICTION-<number>-<lowercase-slug>.md");
    return;
  }
  const number = BigInt(digits).toString();
  const previous = numbers.get(number);
  if (previous) {
    fault(path, `number ${number} is also used by ${previous}; use each number only once across open/ and resolved/`);
  }
  numbers.set(number, path);
  if (!allowedFolder) {
    fault(path, "files must live directly in .agents/friction/open/ or .agents/friction/resolved/");
  }
  try {
    checkFile(parseFile(path), folder);
  } catch (error) {
    fault(path, error instanceof Error ? error.message : String(error));
  }
}

function checkFolders(directory: string): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const path = posix.join(directory, entry.name);
    if (directory !== ROOT || (entry.name !== "open" && entry.name !== "resolved")) {
      const ignored = spawnSync("git", ["check-ignore", "-q", "--", path], { encoding: "utf8" });
      if (ignored.status === 0) {
        continue;
      }
      if (ignored.error || ignored.status !== 1) {
        throw new Error(`could not check ignored folders: ${ignored.error?.message ?? ignored.stderr}`);
      }
      fault(path, "only open/ and resolved/ folders directly under .agents/friction/ are allowed");
    }
    checkFolders(path);
  }
}

function gitFiles(...args: string[]): string[] {
  const paths = execFileSync("git", ["ls-files", "-z", ...args, "--", ROOT], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return paths.split("\0").filter(Boolean);
}

try {
  if (!existsSync(ROOT) || !lstatSync(ROOT).isDirectory()) {
    fault(ROOT, "folder is required; create .agents/friction/open/ and .agents/friction/resolved/");
  } else {
    const deleted = new Set(gitFiles("--deleted"));
    for (const path of new Set(gitFiles("--cached", "--others", "--exclude-standard"))) {
      if (!deleted.has(path)) {
        checkPath(path);
      }
    }
    for (const path of gitFiles("--others", "--ignored", "--exclude-standard")) {
      if (/^FRICTION-.*\.md$/.test(basename(path))) {
        fault(path, "git ignores this report so it will not be committed; change the ignore rule or explicitly add the report");
      }
    }
    checkFolders(ROOT);
  }
} catch (error) {
  fault(ROOT, `could not check files; ensure they are readable (${error instanceof Error ? error.message.replace(/\r?\n/g, " ") : String(error)})`);
}
if (faults.length > 0) {
  console.error(faults.join("\n"));
  process.exit(1);
}
console.log(`Checked ${checked} friction ${checked === 1 ? "file" : "files"}.`);
