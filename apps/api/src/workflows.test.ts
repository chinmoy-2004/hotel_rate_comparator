import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Context } from "@temporalio/activity";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import { Worker } from "@temporalio/worker";
import type { HotelRate, SearchInput, SupplierSearchInput } from "./model";
import { hotelSearchWorkflow } from "./workflows";

const input: SearchInput & { searchId: string } = {
  city: "Toronto",
  checkIn: "2026-12-10",
  checkOut: "2026-12-12",
  searchId: "test-search",
};

const rateA: HotelRate = {
  hotelId: "a",
  name: "Hotel A",
  price: 100,
  supplier: "Supplier A",
};
const rateB: HotelRate = {
  hotelId: "b",
  name: "Hotel B",
  price: 110,
  supplier: "Supplier B",
};

async function runWorkflow(
  activity: (request: SupplierSearchInput) => Promise<HotelRate[]>,
  workflowOptions: { onStarted?: () => void } = {}
): Promise<HotelRate> {
  const environment = await TestWorkflowEnvironment.createTimeSkipping();
  try {
    const taskQueue = `hotel-search-${randomUUID()}`;
    const worker = await Worker.create({
      connection: environment.nativeConnection,
      taskQueue,
      workflowsPath: require.resolve("./workflows"),
      activities: {
        fetchSupplierHotels: async (request: SupplierSearchInput) => {
          workflowOptions.onStarted?.();
          return activity(request);
        },
      },
    });
    return await worker.runUntil(
      environment.client.workflow.execute(hotelSearchWorkflow, {
        taskQueue,
        workflowId: `test-${randomUUID()}`,
        args: [input],
      })
    );
  } finally {
    await environment.teardown();
  }
}

test("returns Supplier A when it has the cheaper rate", async () => {
  const result = await runWorkflow(async ({ supplier }) => [
    supplier === "Supplier A" ? rateA : rateB,
  ]);
  assert.equal(result.supplier, "Supplier A");
});

test("returns Supplier B when it has the cheaper rate", async () => {
  const result = await runWorkflow(async ({ supplier }) => [
    supplier === "Supplier A" ? rateB : { ...rateB, price: 90 },
  ]);
  assert.equal(result.supplier, "Supplier B");
  assert.equal(result.price, 90);
});

test("breaks equal-rate ties in favor of Supplier A", async () => {
  const result = await runWorkflow(async ({ supplier }) => [
    supplier === "Supplier A" ? rateA : { ...rateA, supplier: "Supplier B" },
  ]);
  assert.equal(result.supplier, "Supplier A");
});

test("uses the available result when one supplier fails", async () => {
  const result = await runWorkflow(async ({ supplier }) => {
    if (supplier === "Supplier A") throw new Error("Supplier A unavailable");
    return [rateB];
  });
  assert.equal(result.supplier, "Supplier B");
});

test("fails clearly when both suppliers fail", async () => {
  await assert.rejects(
    runWorkflow(async () => {
      throw new Error("Supplier unavailable");
    }),
    /Unable to retrieve hotel rates from either supplier/
  );
});

test("uses the available result when the other supplier returns no hotels", async () => {
  const result = await runWorkflow(async ({ supplier }) =>
    supplier === "Supplier A" ? [] : [rateB]
  );
  assert.equal(result.supplier, "Supplier B");
});

test("reports no hotels when both suppliers return empty results", async () => {
  await assert.rejects(runWorkflow(async () => []), /No hotels found/);
});

test("retries a supplier twice before succeeding", async () => {
  let attempts = 0;
  const result = await runWorkflow(async ({ supplier }) => {
    if (supplier === "Supplier A") {
      attempts += 1;
      if (attempts <= 2) throw new Error("Temporary supplier failure");
      return [{ ...rateA, price: 90 }];
    }
    return [rateB];
  });
  assert.equal(attempts, 3);
  assert.equal(result.supplier, "Supplier A");
  assert.equal(result.price, 90);
});

test("continues with the fast supplier and cancels a timed-out activity", async () => {
  let slowActivityCancelled = false;
  const result = await runWorkflow(async ({ supplier }) => {
    if (supplier === "Supplier B") return [rateB];
    const signal = Context.current().cancellationSignal;
    return new Promise<HotelRate[]>((_resolve, reject) => {
      signal.addEventListener(
        "abort",
        () => {
          slowActivityCancelled = true;
          reject(new Error("Slow supplier activity cancelled"));
        },
        { once: true }
      );
    });
  });
  assert.equal(result.supplier, "Supplier B");
  assert.equal(slowActivityCancelled, true);
});
