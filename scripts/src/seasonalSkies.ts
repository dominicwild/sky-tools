import {execFileSync, spawnSync} from "node:child_process"
import {closeSync, mkdtempSync, openSync, statSync} from "node:fs"
import {homedir, tmpdir} from "node:os"
import {join, resolve} from "node:path"
import {parseArgs} from "node:util"
import {skyCalendarEntries, type SkyCalendarEntry} from "../../data/skyEvents"
import {missingSkies} from "../../lib/seasonal-skies"
import {getCurrentSkyDay} from "../../lib/sky-day"

const root = resolve(__dirname, "../..")
// The daily job can carry an API key and a separate OpenCode environment. Pass neither to the artists.
const env = {HOME: homedir(), PATH: process.env.PATH, LANG: "C.UTF-8"}

function requireSubscription() {
    const status = spawnSync("codex", ["login", "status", "-c", "model_provider=openai"], {cwd: root, env, encoding: "utf8"})
    if (status.status !== 0 || ![status.stdout, status.stderr].some(line => line.includes("Logged in using ChatGPT"))) {
        throw new Error("Seasonal artwork needs Codex signed in with ChatGPT. No artists were launched.")
    }
}

function drawEdition(entry: SkyCalendarEntry) {
    const proof = mkdtempSync(join(tmpdir(), "sky-art-"))
    const workerEnv = {
        ...env,
        AGENT_BROWSER_ARGS: process.env.AGENT_BROWSER_ARGS,
        AGENT_BROWSER_SOCKET_DIR: proof,
        XDG_RUNTIME_DIR: proof,
    }
    const brief = `Read docs/seasonal-skies.md. Work on the calendar entry ${entry.id} (${entry.title}).
Save review screenshots in ${proof}. Work only on this edition. Do not commit or push.`
    const tasks = [
        {role: "artist", verdict: "DRAWN"},
        {role: "reviewer", verdict: "APPROVED"},
    ]
    for (const {role, verdict} of tasks) {
        const log = join(proof, role + ".log")
        console.log(`Starting the ${role} for ${entry.id}. Progress log at ${log}`)
        const fd = openSync(log, "w")
        try {
            const answer = execFileSync("codex", [
                "exec", "--ignore-user-config", "--ephemeral", "--model", "gpt-6.3-astra",
                "-c", "model_provider=openai", "-c", "forced_login_method=chatgpt", "-c", "model_reasoning_effort=high",
                "--sandbox", "workspace-write", "-c", "sandbox_workspace_write.network_access=true", "-",
            ], {
                cwd: root, env: workerEnv, encoding: "utf8", stdio: ["pipe", "pipe", fd],
                input: `${brief}\nYou are the ${role}. Only on success, end with a line containing exactly ${verdict}.`,
            }).trim()
            console.log(answer)
            if (answer.split("\n").at(-1) !== verdict) throw new Error(`No ${verdict} verdict for ${entry.id}`)
        } finally {
            closeSync(fd)
        }
    }
    for (const view of ["phone", "desktop"]) {
        for (const subject of ["day-1", "day-2", "night-1", "night-2"]) {
            const file = join(proof, `${subject}-${view}.png`)
            if (statSync(file).size === 0) throw new Error(`Empty screenshot at ${file}`)
        }
    }
    console.log(`Reviewed ${entry.id}. Screenshots saved in ${proof}`)
}

const {values} = parseArgs({options: {check: {type: "boolean"}}})
const pending = missingSkies(skyCalendarEntries, getCurrentSkyDay())
if (pending.length === 0) {
    console.log("No seasonal artwork due.")
} else {
    console.log("Missing seasonal artwork", pending.map(entry => entry.id))
    if (values.check) {
        process.exitCode = 1
    } else {
        requireSubscription()
        for (const entry of pending) drawEdition(entry)
    }
}
