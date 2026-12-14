import assert from "node:assert/strict";
import test from "node:test";
import { readStorage, writeStorage } from "../../src/utils/storage.js";

test("server rendering neither reads nor retains customer browser storage", () => {
  assert.deepEqual(readStorage("cart", []), []);
  assert.equal(writeStorage("cart", [{ id: "private-customer-item" }]), false);
});

test("old malformed browser values cannot turn list state into an object", () => {
  globalThis.window = new EventTarget();
  globalThis.localStorage = { getItem: () => '{"old":"format"}' };
  try { assert.deepEqual(readStorage("wishlist", []), []); }
  finally { delete globalThis.window; delete globalThis.localStorage; }
});

test("blocked storage preserves the cart in this browser tab and notifies the navbar", () => {
  globalThis.window = new EventTarget();
  globalThis.localStorage = { getItem: () => null, setItem: () => { throw new Error("Quota exceeded"); } };
  const cart = [{ id: "test-award", qty: 12 }];
  const events = [];
  window.addEventListener("legacy-storage", event => events.push(event.detail));
  try {
    assert.equal(writeStorage("cart", cart), false);
    assert.deepEqual(readStorage("cart", []), cart);
    assert.deepEqual(events, [{ key: "cart", value: cart }]);
    let saved;
    localStorage.setItem = (_key, value) => { saved = value; };
    assert.equal(writeStorage("cart", []), true);
    assert.equal(saved, "[]");
    assert.deepEqual(readStorage("cart", []), []);
  } finally { delete globalThis.window; delete globalThis.localStorage; }
});
