import assert from "node:assert/strict";
import test from "node:test";
import { BUSINESS_ADDRESS, BUSINESS_MAP_URL, BUSINESS_POSTAL_ADDRESS, resolveBusinessLocation } from "../../../shared/business/location.js";
import { organizationGraph } from "../../../shared/seo/seo.js";

test("old saved address defaults resolve to the owner's exact shop and Maps link", () => {
  for (const address of [undefined, "", "Jalandhar, Punjab, India", "B-14, Okhla Phase II, New Delhi - 110020"]) {
    assert.deepEqual(resolveBusinessLocation({ address, mapUrl: "https://example.test/old-map" }), { address: BUSINESS_ADDRESS, mapUrl: BUSINESS_MAP_URL });
  }
  assert.deepEqual(resolveBusinessLocation({ address: BUSINESS_ADDRESS }), { address: BUSINESS_ADDRESS, mapUrl: BUSINESS_MAP_URL });
});

test("a deliberate future address update keeps its matching map", () => {
  assert.deepEqual(resolveBusinessLocation({ address: "New shop address", mapUrl: "https://example.test/new-map" }), { address: "New shop address", mapUrl: "https://example.test/new-map" });
});

test("organization SEO includes the full street, postal code and verified map location", () => {
  const organization = organizationGraph()["@graph"].find(item => item["@type"] === "Organization");
  assert.deepEqual(organization.address, BUSINESS_POSTAL_ADDRESS);
  assert.equal(organization.address.postalCode, "144008");
  assert.equal(organization.address.streetAddress, "Street No. 4, Grand Trunk Rd, Janta Colony, Suranussi");
  assert.equal(organization.location.hasMap, BUSINESS_MAP_URL);
});
