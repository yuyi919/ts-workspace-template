import { createORPCClient, isDefinedError, MalformedResponseError, ORPCError } from "@orpc/client"
import { RPCLink } from "@orpc/client/fetch"
import { type RouterContractClient, ValidationError } from "@orpc/contract"
import { ResponseValidationLinkPlugin } from "@orpc/contract/plugins"
import { createEffectClient } from "@orpc/effect"
import { Effect, Layer, Schema } from "effect"
import { Command, Query, UiSchema } from "effect/ui"
import { contract, rpcPath, Todos } from "@starter/contract"

export const Action = UiSchema.TaggedEnum({
  Add: { title: Schema.String },
  Rename: { id: Schema.String, title: Schema.String },
  Complete: { id: Schema.String, completed: Schema.Boolean },
  Remove: { id: Schema.String },
  Refresh: {},
})
const tag = Query.Tag("todos")
export class List extends Query.Service<List>()("todos/list", {
  success: Todos,
  staleTime: "30 seconds",
  error: Schema.String,
  tags: [tag],
}) {}
export const WriteFailure = Schema.Literals(["NOT_FOUND", "INVALID_RESPONSE", "UNCONFIRMED"])
export class Write extends Command.Service<Write>()("todos/write", {
  args: { action: Action },
  success: Schema.Void,
  error: WriteFailure,
  invalidates: () => [tag],
}) {}

export function apiLayer(origin: string, fetch = globalThis.fetch) {
  const client: RouterContractClient<typeof contract> = createORPCClient(
    new RPCLink({
      origin,
      url: rpcPath,
      fetch,
      plugins: [new ResponseValidationLinkPlugin(contract)],
    }),
  )
  const api = createEffectClient(client)
  function mutate(action: Exclude<typeof Action.Type, { _tag: "Refresh" }>) {
    switch (action._tag) {
      case "Add":
        return api.create({ title: action.title })
      case "Rename":
        return api.rename({ id: action.id, title: action.title })
      case "Complete":
        return api.setCompleted({ id: action.id, completed: action.completed })
      case "Remove":
        return api.remove({ id: action.id })
    }
  }
  return Layer.merge(
    List.toLayer(() => api.list().pipe(Effect.mapError(() => "Could not load tasks."))),
    Write.toLayer(({ action }) => {
      if (action._tag === "Refresh") return Effect.void
      return mutate(action).pipe(
        Effect.mapError((error): typeof WriteFailure.Type => {
          // A missing route or another task is not evidence that this task was deleted.
          if (isDefinedError(error) && error.code === "NOT_FOUND") {
            return "id" in action && error.data.id === action.id ? "NOT_FOUND" : "INVALID_RESPONSE"
          }
          if (
            error instanceof MalformedResponseError ||
            (error instanceof ORPCError && error.cause instanceof ValidationError)
          )
            return "INVALID_RESPONSE"
          return "UNCONFIRMED"
        }),
        Effect.flatMap((todo) => {
          // A valid Todo must also acknowledge the fields we sent.
          if (
            ("id" in action && todo.id !== action.id) ||
            ("title" in action && todo.title !== action.title) ||
            ("completed" in action && todo.completed !== action.completed)
          )
            return Effect.fail("INVALID_RESPONSE" as const)
          return Effect.void
        }),
      )
    }),
  )
}
