export function increment(current: number): number {
  if (!Number.isSafeInteger(current) || current < 0 || current === Number.MAX_SAFE_INTEGER) {
    throw new RangeError("Counter must be a non-negative safe integer with room to grow")
  }
  return current + 1
}
