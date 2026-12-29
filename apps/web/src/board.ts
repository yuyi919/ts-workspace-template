import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { normalizeLabel } from "@starter/shared"
import { Action, List, Write, WriteFailure } from "./client.ts"

const filters = ["All", "Active", "Completed"] as const
const Filter = Schema.Literals(filters)
const failureMessages = {
  NOT_FOUND: "This task no longer exists.",
  INVALID_RESPONSE: "Unexpected response. Refresh to check your tasks before trying again.",
  UNCONFIRMED: "Could not confirm the change. Refresh to check your tasks before trying again.",
}
const Editor = UiSchema.TaggedEnum({
  New: {},
  Editing: { id: Schema.String },
  Deleted: {},
})
const Msg = UiSchema.TaggedEnum({
  Draft: { value: Schema.String },
  Filter: { value: Filter },
  Edit: { id: Schema.String },
  Cancel: {},
  Reconcile: {},
  Save: { asNew: Schema.Boolean },
  Run: { action: Action },
  Saved: { action: Action },
  Failed: { action: Action, error: WriteFailure },
})
const model = Schema.Struct({
  draft: Schema.String,
  editor: Editor,
  filter: Filter,
  error: Schema.NullOr(WriteFailure),
  busy: Schema.Boolean,
})
const rowLocked = (m: typeof model.Type, waiting: boolean) =>
  m.busy || m.editor._tag !== "New" || waiting
const saveLocked = (m: typeof model.Type, waiting: boolean) =>
  m.busy ||
  (waiting && (m.editor._tag === "Editing" || m.error !== null)) ||
  !normalizeLabel(m.draft)

const submit = (action: typeof Action.Type) =>
  Write.make({ action }).pipe(
    Command.match({
      onSuccess: () => Msg.Saved({ action }),
      onFailure: (error) => Msg.Failed({ action, error }),
    }),
  )
export const Board = Html.component({
  name: "Board",
  props: Schema.Struct({ date: Schema.String }),
  model,
  message: Msg,
  queries: { rows: { query: List, args: () => ({}), onChange: () => Msg.Reconcile() } },
}).make({
  init: () => ({ draft: "", editor: Editor.New(), filter: "All", error: null, busy: false }),
  update: {
    Draft: ($, { value }) => $.evolve({ draft: value }),
    Filter: ($, { value }) => $.evolve({ filter: value }),
    Edit: ($, { id }) => {
      const rows = $.queries.rows
      if (rowLocked($.model, rows.waiting) || $.model.draft || !AsyncResult.isSuccess(rows))
        return $.model
      const row = rows.value.find((item) => item.id === id)
      return row
        ? $.evolve({ editor: Editor.Editing({ id }), draft: row.title, error: null })
        : $.model
    },
    Cancel: ($) => $.evolve({ editor: Editor.New(), draft: "", error: null }),
    Reconcile: ($) => {
      const { editor } = $.model
      const rows = $.queries.rows
      if (editor._tag !== "Editing" || rows.waiting || !AsyncResult.isSuccess(rows)) return $.model
      return rows.value.some((row) => row.id === editor.id)
        ? $.model
        : $.evolve({ editor: Editor.Deleted(), error: null })
    },
    Save: ($, { asNew }) => {
      const { editor } = $.model
      // A pending or repeated form submit must never turn a rename into a create.
      if (asNew !== (editor._tag === "Deleted") || saveLocked($.model, $.queries.rows.waiting))
        return $.model
      const title = normalizeLabel($.model.draft)
      const action =
        editor._tag === "Editing" ? Action.Rename({ id: editor.id, title }) : Action.Add({ title })
      return $.evolve({ busy: true, error: null }).run(submit(action))
    },
    Run: ($, { action }) => {
      if ($.model.busy || $.queries.rows.waiting) return $.model
      if (action._tag !== "Refresh" && $.model.editor._tag !== "New") return $.model
      return $.evolve({ busy: true, error: null }).run(submit(action))
    },
    Saved: ($, { action }) => {
      if (action._tag === "Add" || action._tag === "Rename")
        return $.evolve({
          busy: false,
          draft: "",
          editor: Editor.New(),
          filter: action._tag === "Add" ? "All" : $.model.filter,
        })
      return $.evolve({ busy: false })
    },
    Failed: ($, { action, error }) => {
      const { editor } = $.model
      if (
        error === "NOT_FOUND" &&
        action._tag === "Rename" &&
        editor._tag === "Editing" &&
        action.id === editor.id
      )
        return $.evolve({ busy: false, editor: Editor.Deleted(), error: null })
      return $.evolve({ busy: false, error })
    },
  },
  view: (h, m) => {
    const result = h.queries.rows
    const rows = AsyncResult.isSuccess(result) ? result.value : []
    const count = rows.filter((row) => row.completed).length
    const visible = rows.filter(
      (row) => m.filter === "All" || row.completed === (m.filter === "Completed"),
    )
    const editing = m.editor._tag === "Editing"
    const deleted = m.editor._tag === "Deleted"
    const alert =
      m.error !== null
        ? failureMessages[m.error]
        : deleted
          ? "This task no longer exists. Add your draft as a new task or discard it."
          : ""
    const locked = rowLocked(m, result.waiting)
    const refreshing = m.busy || result.waiting
    const refresh = Msg.Run({ action: Action.Refresh() })
    return h.main(
      h.header(
        h.div.class("brand").children(h.span.class("mark").children(""), "Daymark"),
        h.button.class("refresh").disabled(refreshing).on("click", refresh).children("↻ Refresh"),
      ),
      h.section.class("hero").children(
        h.p.class("date").children(h.props.date),
        h.h1("My tasks"),
        h.div.class("progress").children(
          h.progress.attrs({
            max: String(rows.length || 1),
            value: String(count),
            "aria-label": "Completed tasks",
          }),
          h.span(`${count} of ${rows.length} done`),
        ),
      ),
      h.form.on("submit", Msg.Save({ asNew: false })).children(
        h.input
          .attrs({
            "aria-label": editing ? "Edit task" : "New task",
            maxlength: "120",
            placeholder: "What needs to get done?",
            autocomplete: "off",
          })
          .disabled(m.busy)
          .value(m.draft)
          .on("input", ({ value }) => Msg.Draft({ value })),
        editing || deleted
          ? h.button
              .attr("type", "button")
              .disabled(m.busy)
              .on("click", Msg.Cancel())
              .children(deleted ? "Discard" : "Cancel")
          : null,
        deleted
          ? h.button
              .class("primary")
              .attr("type", "button")
              .disabled(saveLocked(m, result.waiting))
              .on("click", Msg.Save({ asNew: true }))
              .children("Add as new")
          : h.button
              .class("primary")
              .attr("type", "submit")
              .disabled(saveLocked(m, result.waiting))
              .children(editing ? "Save" : "+ Add task"),
      ),
      alert ? h.p.attr("role", "alert").children(alert) : null,
      h.section.class("panel").children(
        h.nav.attr("aria-label", "Filter tasks").children(
          filters.map((value, i) =>
            h.button
              .key(value)
              .attr("aria-pressed", value === m.filter ? "true" : "false")
              .on("click", Msg.Filter({ value }))
              .children(value, h.span(String([rows.length, rows.length - count, count][i]))),
          ),
        ),
        AsyncResult.match(result, {
          onInitial: () => h.p.class("empty").children("Loading tasks…"),
          onFailure: () =>
            h.div
              .class("empty")
              .children(
                "Could not load tasks. ",
                h.button.disabled(refreshing).on("click", refresh).children("Try again"),
              ),
          onSuccess: () =>
            visible.length === 0
              ? h.p
                  .class("empty")
                  .children(
                    m.filter === "All"
                      ? "No tasks yet. Add your first task above."
                      : m.filter === "Active"
                        ? "All caught up!"
                        : "No completed tasks yet.",
                  )
              : h.ul(
                  visible.map((row) =>
                    h.li
                      .key(row.id)
                      .class(row.completed ? "done" : "active")
                      .children(
                        h.button
                          .class("toggle")
                          .attr("aria-pressed", row.completed ? "true" : "false")
                          .disabled(locked)
                          .on(
                            "click",
                            Msg.Run({
                              action: Action.Complete({ id: row.id, completed: !row.completed }),
                            }),
                          )
                          .children(h.span.class("circle").children(""), h.span(row.title)),
                        h.button
                          .class("icon edit")
                          .attrs({ "aria-label": "Edit " + row.title, title: "Edit" })
                          .disabled(locked || !!m.draft)
                          .on("click", Msg.Edit({ id: row.id }))
                          .children(""),
                        h.button
                          .class("icon delete")
                          .attrs({ "aria-label": "Delete " + row.title, title: "Delete" })
                          .disabled(locked)
                          .on("click", Msg.Run({ action: Action.Remove({ id: row.id }) }))
                          .children(""),
                      ),
                  ),
                ),
        }),
      ),
    )
  },
})
