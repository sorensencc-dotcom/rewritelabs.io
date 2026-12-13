import test from "node:test";
import assert from "node:assert/strict";
import { isOsmBreakerOpen, tripOsmBreaker } from "./http.js";

test("tripped Overpass breaker is open until cooldown", () => {
  tripOsmBreaker(1_000, 60_000);
  assert.equal(isOsmBreakerOpen(1_001), true);
  assert.equal(isOsmBreakerOpen(61_001), false);
});
