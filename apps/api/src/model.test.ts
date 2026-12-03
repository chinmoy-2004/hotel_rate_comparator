import assert from "node:assert/strict";
import test from "node:test";
import { chooseBestHotel } from "./model";
import type { HotelRate } from "./model";

const a: HotelRate = {
  hotelId: "a",
  name: "A Hotel",
  price: 100,
  supplier: "Supplier A",
};
const b: HotelRate = {
  hotelId: "b",
  name: "B Hotel",
  price: 100,
  supplier: "Supplier B",
};

test("selects the lower-priced supplier result", () => {
  assert.deepEqual(chooseBestHotel([{ ...a, price: 130 }, { ...b, price: 95 }]), {
    ...b,
    price: 95,
  });
});

test("breaks equal-rate ties in favor of Supplier A", () => {
  assert.equal(chooseBestHotel([b, a]), a);
});

test("returns null when suppliers return no hotels", () => {
  assert.equal(chooseBestHotel([]), null);
});
