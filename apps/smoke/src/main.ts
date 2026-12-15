import { strictEqual } from "node:assert"
import { increment } from "@starter/core"

strictEqual(increment(41), 42)
console.log("Public workspace entry OK")
