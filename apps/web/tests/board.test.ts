import { Deferred, Effect, type Scope } from "effect"
import { Component } from "effect/ui"
import { Locator, TestHost } from "effect/ui/testing"
import { expect, test } from "vite-plus/test"
import { Board } from "../src/board.ts"
import { apiLayer, List } from "../src/client.ts"

const row = { id: "1", title: "Plan", completed: false }
const output = (json: unknown) => Response.json({ json })
const edit = Locator.attr("aria-label", "Edit Plan")
const remove = Locator.attr("aria-label", "Delete Plan")
const toggle = Locator.attr("class", "toggle")
const refresh = Locator.attr("class", "refresh")
const primary = Locator.attr("class", "primary")

function run<E>(program: Effect.Effect<void, E, TestHost.TestHost | Scope.Scope>) {
  return Effect.runPromise(program.pipe(Effect.scoped, Effect.provide(TestHost.layer())))
}

// Keep the real RPCLink and Query/Command lifecycle. Only the HTTP replies are controlled.
function mount(...replies: Array<Response | Promise<Response> | Error>) {
  return Effect.gen(function* () {
    const calls: string[] = []
    const layer = apiLayer("http://localhost", async (url) => {
      const endpoint = new Request(url).url
      calls.push(endpoint.slice(endpoint.lastIndexOf("/") + 1))
      const reply = replies.shift()
      if (!reply) throw new Error("Unexpected RPC")
      if (reply instanceof Error) throw reply
      return reply
    })
    const root = yield* TestHost.mount(Board.pipe(Component.provide(layer)), { date: "Today" })
    yield* TestHost.settle
    const fire = (target: Locator.Locator, event = "click", payload = {}) => {
      Locator.fire(root.get(target), event, payload)
      return TestHost.settle
    }
    const disabled = (target: Locator.Locator) => {
      const button = root.get(target)
      return (
        button._tag === "Element" &&
        (button.attrs.disabled !== undefined || !!button.props.disabled)
      )
    }
    const input = (value: string) => fire(Locator.tag("input"), "input", { value })
    const save = () => fire(Locator.tag("form"), "submit")
    return { root, calls, fire, disabled, input, save }
  })
}

test("a pending read after rename blocks stale row actions until new data arrives", () =>
  run(
    Effect.gen(function* () {
      const next = { ...row, title: "Updated" }
      const read = yield* Deferred.make<Response>()
      const { root, calls, fire, disabled, input, save } = yield* mount(
        output([row]),
        output(next),
        Effect.runPromise(Deferred.await(read)),
      )
      yield* fire(edit)
      yield* input(next.title)
      yield* save()
      expect(root.entry(List, {})?.view.waiting).toBe(true)
      for (const button of [edit, toggle, remove]) {
        expect(disabled(button)).toBe(true)
        // Dispatch directly as well, bypassing the browser's disabled attribute.
        yield* fire(button)
      }
      expect(root.model()).toMatchObject({ editor: { _tag: "New" }, draft: "" })
      expect(calls).toEqual(["list", "rename", "list"])
      yield* Deferred.succeed(read, output([next]))
      yield* TestHost.settle
      const updated = Locator.attr("aria-label", "Edit Updated")
      expect(disabled(updated)).toBe(false)
      yield* fire(updated)
      expect(root.model()?.draft).toBe(next.title)
    }),
  ))

test("refresh pauses an edit even for keyboard submits and resumes without losing the draft", () =>
  run(
    Effect.gen(function* () {
      const read = yield* Deferred.make<Response>()
      const { root, calls, fire, disabled, input, save } = yield* mount(
        output([row]),
        Effect.runPromise(Deferred.await(read)),
      )
      yield* fire(edit)
      yield* input("In progress")
      yield* fire(refresh)
      expect(disabled(primary)).toBe(true)
      yield* save()
      expect(calls).toEqual(["list", "list"])
      yield* Deferred.succeed(read, output([row]))
      yield* TestHost.settle
      expect(disabled(primary)).toBe(false)
      expect(root.model()).toMatchObject({
        editor: { _tag: "Editing", id: row.id },
        draft: "In progress",
      })
    }),
  ))

test("retrying a failed read after a successful write never repeats the write", () =>
  run(
    Effect.gen(function* () {
      const { root, calls, fire } = yield* mount(
        output([row]),
        output(row),
        output([{ ...row, completed: 1 }]),
        output([]),
      )
      yield* fire(remove)
      yield* fire(Locator.text("Try again"))
      expect(calls).toEqual(["list", "remove", "list", "list"])
      expect(root.text()).toContain("No tasks yet")
    }),
  ))

test.each(["create", "rename", "setCompleted", "remove"])(
  "%s rejects an empty or invalid successful response and keeps the draft",
  (method) =>
    run(
      Effect.gen(function* () {
        const invalid =
          method === "create"
            ? new Response(null, { status: 204 })
            : output({ ...row, completed: 1 })
        const { root, calls, fire, input, save } = yield* mount(
          output([row]),
          invalid,
          output([row]),
        )
        if (method === "rename") yield* fire(edit)
        yield* input("Keep me")
        if (method === "setCompleted") yield* fire(toggle)
        else if (method === "remove") yield* fire(remove)
        else yield* save()
        expect(calls).toEqual(["list", method, "list"])
        expect(root.text()).toContain("Unexpected response")
        expect(root.model()).toMatchObject({
          busy: false,
          draft: "Keep me",
          editor: method === "rename" ? { _tag: "Editing", id: row.id } : { _tag: "New" },
        })
      }),
    ),
)

test("network failure preserves the edit target for a deliberate retry", () =>
  run(
    Effect.gen(function* () {
      const updated = { ...row, title: "Revised" }
      const { root, calls, fire, input, save } = yield* mount(
        output([row]),
        new TypeError("offline"),
        output([row]),
        output(updated),
        output([updated]),
      )
      yield* fire(edit)
      yield* input(updated.title)
      yield* save()
      expect(root.model()).toMatchObject({
        draft: updated.title,
        editor: { _tag: "Editing", id: row.id },
      })
      expect(root.text()).toContain("Could not confirm")
      yield* save()
      expect(calls).toEqual(["list", "rename", "list", "rename", "list"])
      expect(root.model()).toMatchObject({ draft: "", editor: { _tag: "New" } })
      expect(root.text()).toContain(updated.title)
    }),
  ))

const missing = (id = row.id) =>
  Response.json(
    { json: { defined: true, code: "NOT_FOUND", message: "Task no longer exists", data: { id } } },
    { status: 404 },
  )

test("a deleted edit survives a failed read and requires an explicit choice to create once", () =>
  run(
    Effect.gen(function* () {
      const copy = { ...row, id: "2", title: "Keep this" }
      const { root, calls, fire, input, save } = yield* mount(
        output([row]),
        missing(),
        new TypeError("offline"),
        output([]),
        output(copy),
        output([copy]),
      )
      yield* fire(edit)
      yield* input(copy.title)
      yield* save()
      expect(root.text()).toContain("no longer exists")
      expect(root.model()?.draft).toBe(copy.title)
      yield* fire(Locator.text("Try again"))
      yield* save()
      expect(calls).toEqual(["list", "rename", "list", "list"])
      yield* fire(Locator.text("Add as new"))
      expect(calls).toEqual(["list", "rename", "list", "list", "create", "list"])
      expect(root.model()?.draft).toBe("")
      expect(root.text()).toContain(copy.title)
    }),
  ))

test("only a successful full list can retire a filtered edit without a write", () =>
  run(
    Effect.gen(function* () {
      const { root, calls, fire, input } = yield* mount(
        output([row]),
        new TypeError("offline"),
        output([row]),
        output([]),
      )
      yield* fire(edit)
      yield* input("Local title")
      yield* fire(Locator.text("Completed"))
      yield* fire(refresh)
      expect(root.text()).toContain("Save")
      yield* fire(Locator.text("Try again"))
      expect(root.text()).toContain("Save")
      yield* fire(refresh)
      expect(root.text()).toContain("no longer exists")
      expect(root.model()?.draft).toBe("Local title")
      yield* fire(Locator.text("Discard"))
      expect(root.model()?.draft).toBe("")
      expect(calls).toEqual(["list", "list", "list", "list"])
    }),
  ))

test("an HTTP route miss is not a missing task", () =>
  run(
    Effect.gen(function* () {
      const { root, fire, input, save } = yield* mount(
        output([row]),
        Response.json({ error: "Not found" }, { status: 404 }),
        output([row]),
      )
      yield* fire(edit)
      yield* input("Keep this")
      yield* save()
      expect(root.text()).toContain("Unexpected response")
      expect(root.text()).toContain("Save")
      expect(root.model()?.draft).toBe("Keep this")
    }),
  ))

test.each(["procedure", "different task"])(
  "a missing %s does not orphan the current edit",
  (target) =>
    run(
      Effect.gen(function* () {
        const failure =
          target === "procedure"
            ? Response.json(
                { json: { defined: false, code: "NOT_FOUND", message: "No procedure" } },
                { status: 404 },
              )
            : missing("another-id")
        const { root, fire, input, save } = yield* mount(output([row]), failure, output([row]))
        yield* fire(edit)
        yield* input("Keep this")
        yield* save()
        expect(root.model()).toMatchObject({
          draft: "Keep this",
          editor: { _tag: "Editing", id: row.id },
        })
        expect(root.text()).not.toContain("no longer exists")
      }),
    ),
)

test.each([{ ...row, id: "other", title: "Revised" }, row])(
  "rename keeps the draft when the server acknowledges $id as $title",
  (reply) =>
    run(
      Effect.gen(function* () {
        const { root, fire, input, save } = yield* mount(
          output([row]),
          output(reply),
          output([row]),
        )
        yield* fire(edit)
        yield* input("Revised")
        yield* save()
        expect(root.model()).toMatchObject({
          draft: "Revised",
          editor: { _tag: "Editing", id: row.id },
        })
        expect(root.text()).toContain("Unexpected response")
      }),
    ),
)

test("an unconfirmed create cannot be repeated while the list is being checked", () =>
  run(
    Effect.gen(function* () {
      const read = yield* Deferred.make<Response>()
      const { root, calls, disabled, input, save } = yield* mount(
        output([]),
        new Response(null, { status: 204 }),
        Effect.runPromise(Deferred.await(read)),
      )
      yield* input("Keep me")
      yield* save()
      expect(disabled(primary)).toBe(true)
      yield* save()
      expect(calls).toEqual(["list", "create", "list"])
      yield* Deferred.succeed(read, output([]))
      yield* TestHost.settle
      expect(disabled(primary)).toBe(false)
      expect(root.model()?.draft).toBe("Keep me")
    }),
  ))
