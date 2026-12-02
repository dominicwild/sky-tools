// Hands out work item and decision numbers that no other branch, machine or person can also get.
// Source: https://github.com/dominicwild/work-ids. Change it there, then copy it into each repo.
import { execFileSync, spawnSync } from "node:child_process";

const REMOTE = "origin";
const decision = process.argv[2] === "--decision";
const args = process.argv.slice(decision ? 4 : 2);
let width = 0;
if (decision) {
  width = Number(process.argv[3]);
  if (args[0] === "--width") {
    width = Number(args[1]);
    args.splice(0, 2);
  }
}
const CLAIMS = decision ? "refs/decision-ids/" : "refs/work-ids/";
const LABEL = decision ? "decision" : "work item";
// Branches and tags only. Tools such as T3 Code keep thousands of snapshot refs that each re-add every file,
// which made the history too big for Node to read.
const HISTORY_REFS = ["--branches", "--remotes", "--tags"];
const CLAIM_REF = new RegExp(`\\t${CLAIMS}(\\d+)$`);
const CLAIMED_LINE = new RegExp(`^\\*\\t[^\\t]*:${CLAIMS}(\\d+)\\t`);
const WORK_ITEM_FILE = /(?:^|\/)WORK-(\d+)[^/]*$/;
const DECISION_FILE = /(?:^|\/)(?:decisions?|decision-records?|adrs?)\/(?:[^/]+\/)*(?!\d{4}-\d{2}-\d{2}(?:-|\.))(\d+)[a-z]*[-_.][^/]*\.md$/;

type PushResult = { claimed: number[]; output: string };

function git(args: string[], input = ""): string {
  return execFileSync("git", args, { input, encoding: "utf8", stdio: ["pipe", "pipe", "inherit"] });
}

function lines(text: string): string[] {
  return text.split(/\r?\n/).filter(Boolean);
}

function parseCount(args: string[]): number {
  if (args.length === 0) {
    return 1;
  }
  const count = Number(args[0]);
  if (args.length > 1 || !Number.isInteger(count) || count < 1) {
    throw new Error(`Usage: ${decision ? "decision-id" : "work-id"} [how many numbers, default 1]`);
  }
  return count;
}

function claimedOnRemote(): number[] {
  return lines(git(["ls-remote", REMOTE, `${CLAIMS}*`])).map((line) => {
    const match = CLAIM_REF.exec(line);
    if (!match) {
      throw new Error(`Unexpected claim ref on ${REMOTE}: ${line}`);
    }
    return Number(match[1]);
  });
}

function numbersInHistory(): number[] {
  const patterns = decision
    ? ["decisions", "decision", "decision-records", "decision-record", "adrs", "adr"].map((folder) => `:(glob)**/${folder}/**`)
    : [":(glob)**/WORK-*"];
  const paths = git(["log", ...HISTORY_REFS, ...(decision ? ["--no-renames"] : []), "--diff-filter=A", "--name-only", "--format=", "--", ...patterns]);
  return lines(paths).flatMap((path) => {
    const match = (decision ? DECISION_FILE : WORK_ITEM_FILE).exec(path);
    return match ? [Number(match[1])] : [];
  });
}

function claimCommit(): string {
  const emptyTree = git(["hash-object", "-t", "tree", "-w", "--stdin"]).trim();
  return git(["commit-tree", emptyTree, "-m", `Claim ${LABEL} numbers`]).trim();
}

// Each ref is pushed only if it does not exist yet, so the remote hands every number to exactly one caller.
// Hooks are skipped because this push carries no code, only the claim refs.
function pushClaims(numbers: number[], commit: string): PushResult {
  const refs = numbers.map((n) => `${CLAIMS}${n}`);
  const push = spawnSync(
    "git",
    [
      "push",
      "--porcelain",
      "--no-verify",
      ...refs.map((ref) => `--force-with-lease=${ref}:`),
      REMOTE,
      ...refs.map((ref) => `${commit}:${ref}`),
    ],
    { encoding: "utf8" },
  );
  const claimed = lines(push.stdout).flatMap((line) => {
    const match = CLAIMED_LINE.exec(line);
    return match ? [Number(match[1])] : [];
  });
  return { claimed, output: push.stdout + push.stderr };
}

function claim(count: number): number[] {
  const commit = claimCommit();
  const claimed: number[] = [];
  let next = Math.max(0, ...claimedOnRemote(), ...numbersInHistory()) + 1;
  while (claimed.length < count) {
    const attempt = Array.from({ length: count - claimed.length }, (_, i) => next + i);
    const push = pushClaims(attempt, commit);
    claimed.push(...push.claimed);
    next += attempt.length;
    if (push.claimed.length < attempt.length) {
      const onRemote = claimedOnRemote();
      const refused = attempt.filter((n) => !push.claimed.includes(n) && !onRemote.includes(n));
      if (refused.length > 0) {
        throw new Error(`Could not claim ${LABEL} numbers from ${REMOTE}:\n${push.output}`);
      }
      next = Math.max(next, ...onRemote.map((n) => n + 1));
    }
  }
  return claimed.sort((a, b) => a - b);
}

try {
  if (decision && (!Number.isInteger(width) || width < 1 || width > 20)) {
    throw new Error("Usage: decision-id [--width <number width>] [how many numbers, default 1]");
  }
  console.log(claim(parseCount(args)).map((n) => decision ? String(n).padStart(width, "0") : String(n)).join("\n"));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
