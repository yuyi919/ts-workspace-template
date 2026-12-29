import { createServer, type RequestListener, type ServerResponse } from "node:http"
import { RPCHandler } from "@orpc/server/node"
import { apiPath, healthPath, rpcPath } from "@starter/contract"
import { Context } from "effect"
import { FindMyWay } from "effect/http"
import sirv from "sirv"
import { router, TodoStore, memoryStore } from "./router.ts"

function json(response: ServerResponse, status: number, body: object): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  })
  response.end(JSON.stringify(body))
}

function notFound(response: ServerResponse) {
  json(response, 404, { error: "Not found" })
}

function methodNotAllowed(response: ServerResponse, allow: string) {
  response.setHeader("allow", allow)
  json(response, 405, { error: "Method not allowed" })
}

export function createApp(webRoot?: string) {
  const routes = FindMyWay.make<RequestListener>(FindMyWay.strictConfig)
  const handler = new RPCHandler(router)
  const context = { "effect/context": Context.make(TodoStore, memoryStore()) }

  routes.all(healthPath, (request, response) => {
    if (request.method !== "GET") return methodNotAllowed(response, "GET")
    json(response, 200, { status: "ok" })
  })

  // Reserve the entire API namespace. Only oRPC matches the RPC prefix and procedures.
  routes.all(apiPath, (_, response) => notFound(response))
  routes.all(`${apiPath}/*`, (request, response) => {
    response.setHeader("cache-control", "no-store")
    void handler
      .handle(request, response, { prefix: rpcPath, context })
      .then(({ matched }) => {
        if (!matched) notFound(response)
      })
      .catch(() => {
        if (response.headersSent) response.destroy()
        else json(response, 500, { error: "Request failed" })
      })
  })

  if (webRoot !== undefined) {
    const serveWeb = sirv(webRoot)
    routes.on(["GET", "HEAD"], "*", (request, response) => {
      serveWeb(request, response, () => notFound(response))
    })
  }

  return createServer((request, response) => {
    const route = routes.find(request.method ?? "GET", request.url ?? "/")
    if (route) return route.handler(request, response)
    if (webRoot === undefined) return notFound(response)
    methodNotAllowed(response, "GET, HEAD")
  })
}
