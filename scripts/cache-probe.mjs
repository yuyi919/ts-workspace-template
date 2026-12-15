import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { spawnSync } from "node:child_process"
import { globSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { performance } from "node:perf_hooks"

const pkg = createRequire(import.meta.url).resolve("vite-plus/package.json")
const vp = join(dirname(pkg), JSON.parse(readFileSync(pkg, "utf8")).bin.vp)
const web = "apps/web/src/main.ts"
const shared = "packages/shared/src/label.ts"
const locks = "pnpm-lock.yaml"
const originals = new Map([web, shared, locks].map((name) => [name, readFileSync(name, "utf8")]))
const sha = (text) => createHash("sha256").update(text).digest("hex")
function output() {
  return Object.fromEntries(
    globSync("apps/web/dist/**/*").filter((p) => /\.(js|css|html)$/.test(p)).sort()
      .map((p) => [p.replaceAll("\\", "/"), sha(readFileSync(p))]),
  )
}
function run(label, value, marker) {
  const started = performance.now()
  const r = spawnSync(process.execPath, [vp, "run", "--cache", "--remote-cache", "off", "--log", "grouped", "@starter/web#build:unit"], {
    encoding: "utf8",
    env: { ...process.env, VITE_PROBE_ORCHESTRATION: value },
  })
  const log = r.stdout + r.stderr
  console.log(label, Math.round(performance.now() - started), "ms\n" + log)
  assert.equal(r.status, 0, label)
  assert.match(log, marker, label)
}
try {
  writeFileSync(web, originals.get(web) + '\ndocument.documentElement.dataset.taskProbe = import.meta.env.VITE_PROBE_ORCHESTRATION\n')
  run("cold", "one", /0\/1 cache hit/)
  const first = output()
  assert.equal(Object.keys(first).length, 3)
  run("warm", "one", /1\/1 cache hit/)
  rmSync("apps/web/dist", { recursive: true })
  run("missing dist", "one", /1\/1 cache hit/)
  assert.deepEqual(output(), first)
  run("env change", "two", /0\/1 cache hit/)
  const envChanged = output()
  assert.notDeepEqual(envChanged, first)
  writeFileSync(shared, originals.get(shared).replace("maxLabelLength = 60", "maxLabelLength = 59"))
  run("dependency change", "two", /0\/1 cache hit/)
  const libraryChanged = output()
  assert.notDeepEqual(libraryChanged, envChanged)
  writeFileSync(locks, originals.get(locks) + "\n# Vite+ task probe\n")
  run("lockfile change", "two", /0\/1 cache hit/)
  assert.deepEqual(output(), libraryChanged)
} finally {
  for (const [path, contents] of originals) writeFileSync(path, contents)
}
