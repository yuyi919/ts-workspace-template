import { createServer, type ServerResponse } from "node:http"
import { RPCHandler } from "@orpc/server/node"
import { apiPath, healthPath, rpcPath } from "@starter/contract"
import { Context } from "effect"
import sirv from "sirv"
import { router, TodoStore, memoryStore } from "./router.ts"

const health = new URLPattern({ pathname: healthPath })
// Reserve /api and its descendants, but leave paths like /apiary.txt alone.
const api = new URLPattern({ pathname: `${apiPath}{/*}?` })

function json(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  })
  response.end(JSON.stringify(body))
}

function methodNotAllowed(response: ServerResponse, allow: string) {
  response.setHeader("allow", allow)
  json(response, 405, { error: "Method not allowed" })
}

export function createApp(webRoot?: string) {
  const serveWeb = webRoot === undefined ? undefined : sirv(webRoot)
  const handler = new RPCHandler(router)
  const context = { "effect/context": Context.make(TodoStore, memoryStore()) }

  return createServer(async (request, response) => {
    try {
      response.setHeader("cache-control", "no-store")
      const { matched } = await handler.handle(request, response, { prefix: rpcPath, context })
      if (matched) return

      // An unmatched request can still be an API miss. Never serve it as a page.
      const url = request.url ?? "/"
      if (health.test(url, "http://localhost")) {
        if (request.method !== "GET") return methodNotAllowed(response, "GET")
        return json(response, 200, { status: "ok" })
      }
      const notFound = () => json(response, 404, { error: "Not found" })
      if (!serveWeb || api.test(url, "http://localhost")) return notFound()
      if (request.method !== "GET" && request.method !== "HEAD")
        return methodNotAllowed(response, "GET, HEAD")
      response.removeHeader("cache-control")
      serveWeb(request, response, notFound)
    } catch {
      if (response.headersSent) response.destroy()
      else json(response, 500, { error: "Request failed" })
    }
  })
}
