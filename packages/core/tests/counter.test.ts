import { expect, test } from "vite-plus/test"
import { increment } from "../src/index.ts"

test("increments a valid counter", () => {
  expect(increment(41)).toBe(42)
})

test("rejects counters outside the domain", () => {
  expect(() => increment(Number.MAX_SAFE_INTEGER)).toThrow(RangeError)
  expect(() => increment(-1)).toThrow(RangeError)
})
