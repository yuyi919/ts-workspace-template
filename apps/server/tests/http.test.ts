import { once } from "node:events"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect, test } from "vite-plus/test"
import { createORPCClient } from "@orpc/client"
import { RPCLink } from "@orpc/client/fetch"
import type { RouterContractClient } from "@orpc/contract"
import { type contract, apiPath, rpcPath, healthPath } from "@starter/contract"
import { createApp } from "../src/app.ts"

async function withApp(webRoot: string | undefined, run: (base: string) => Promise<void>) {
  const app = createApp(webRoot)
  try {
    app.listen(0, "127.0.0.1")
    await once(app, "listening")
    const address = app.address()
    if (address === null || typeof address === "string") throw new Error("Missing TCP address")
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    app.closeAllConnections()
    await new Promise<void>((resolve) => app.close(() => resolve()))
  }
}

test("oRPC validates input and preserves domain errors over HTTP", async () => {
  await withApp(undefined, async (base) => {
    const client: RouterContractClient<typeof contract> = createORPCClient(
      new RPCLink({ origin: base, url: rpcPath }),
    )
    const { id } = await client.create({ title: "  Hello    世界  " })
    expect(await client.list()).toContainEqual({ id, title: "Hello 世界", completed: false })
    await client.rename({ id, title: "Updated" })
    await client.setCompleted({ id, completed: true })
    expect(await client.setCompleted({ id, completed: true })).toEqual({
      id,
      title: "Updated",
      completed: true,
    })
    await client.remove({ id })
    expect((await client.list()).some((row) => row.id === id)).toBe(false)
    const missing = { defined: true, code: "NOT_FOUND", data: { id } }
    await expect(client.remove({ id })).rejects.toMatchObject(missing)
    await expect(client.rename({ id, title: "Late" })).rejects.toMatchObject(missing)
    await expect(client.setCompleted({ id, completed: false })).rejects.toMatchObject(missing)
    await expect(client.create({ title: "  " })).rejects.toMatchObject({ code: "BAD_REQUEST" })
  })
})

async function checkApi(base: string) {
  const health = await fetch(base + healthPath + "?ready=1")
  expect(await health.json()).toEqual({ status: "ok" })
  const post = await fetch(base + healthPath, { method: "POST" })
  expect(post.status).toBe(405)
  expect(post.headers.get("allow")).toBe("GET")

  for (const [method, path] of [
    ["GET", apiPath],
    ["GET", apiPath + "/"],
    ["GET", apiPath + "?page=1"],
    ["GET", apiPath + "/missing"],
    ["GET", rpcPath + "/list"],
    ["POST", rpcPath],
    ["POST", rpcPath + "/unknown"],
    ["POST", rpcPath + "x/list"],
  ] as const) {
    const response = await fetch(base + path, { method })
    expect(response.status, method + " " + path).toBe(404)
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(await response.json()).toEqual({ error: "Not found" })
  }

  // A matched procedure owns its response even when validation fails.
  const invalid = await fetch(base + rpcPath + "/rename", { method: "POST" })
  expect(invalid.status).toBe(400)
  expect(invalid.headers.get("cache-control")).toBe("no-store")
  expect(await invalid.json()).toMatchObject({ json: { code: "BAD_REQUEST" } })

  const list = await fetch(base + rpcPath + "/list?test=1", { method: "POST" })
  expect(list.status).toBe(200)
  expect(list.headers.get("cache-control")).toBe("no-store")
  expect(await list.json()).toMatchObject({ json: expect.any(Array) })
}

test("API and health checks work without a web build", async () => {
  await withApp(undefined, async (base) => {
    await checkApi(base)
    expect((await fetch(base)).status).toBe(404)
  })
})

test("static files only serve reads outside the API namespace", async () => {
  const dir = mkdtempSync(join(tmpdir(), "starter-http-"))
  try {
    // Same-name files must not turn API misses into successful pages.
    mkdirSync(join(dir, "api", "rpc"), { recursive: true })
    writeFileSync(join(dir, "api", "index.html"), "shadow")
    writeFileSync(join(dir, "api", "rpc", "list.html"), "shadow")
    writeFileSync(join(dir, "index.html"), "starter")
    writeFileSync(join(dir, "apiary.txt"), "public")
    await withApp(dir, async (base) => {
      await checkApi(base)
      const page = await fetch(base)
      expect(page.headers.get("cache-control")).not.toBe("no-store")
      expect(await page.text()).toBe("starter")
      expect(await (await fetch(base + "/apiary.txt")).text()).toBe("public")
      expect((await fetch(base, { method: "HEAD" })).status).toBe(200)
      const write = await fetch(base + "/index.html", { method: "POST" })
      expect(write.status).toBe(405)
      expect(write.headers.get("allow")).toBe("GET, HEAD")
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
