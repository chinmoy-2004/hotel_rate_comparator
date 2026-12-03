import { randomUUID } from "node:crypto";
import express from "express";
import { Client, Connection, type WorkflowHandle } from "@temporalio/client";
import type { SearchInput, SupplierMode } from "./model";
import { supplierEndpoint } from "./suppliers";
import { hotelSearchWorkflow } from "./workflows";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const supplierModes: SupplierMode[] = ["normal", "fail", "empty", "slow", "fail-twice"];
let temporalClient: Promise<Client> | undefined;

async function getTemporalClient(): Promise<Client> {
  temporalClient ??= Connection.connect({
    address: process.env.TEMPORAL_ADDRESS ?? "127.0.0.1:7233",
  }).then((connection) =>
    new Client({
      connection,
      namespace: process.env.TEMPORAL_NAMESPACE ?? "default",
    })
  );
  try {
    return await temporalClient;
  } catch (error) {
    temporalClient = undefined;
    throw error;
  }
}

app.use(express.json());

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/supplierA/hotels", supplierEndpoint("Supplier A"));
app.get("/supplierB/hotels", supplierEndpoint("Supplier B"));

app.post("/api/search-hotels", async (req, res) => {
  const { city, checkIn, checkOut, modes } = req.body ?? {};
  if (
    typeof city !== "string" ||
    city.trim().length === 0 ||
    typeof checkIn !== "string" ||
    typeof checkOut !== "string" ||
    !Number.isFinite(Date.parse(checkIn)) ||
    !Number.isFinite(Date.parse(checkOut)) ||
    Date.parse(checkOut) <= Date.parse(checkIn)
  ) {
    res.status(400).json({
      error: "Enter a city and valid dates, with check-out after check-in.",
    });
    return;
  }

  if (
    modes !== undefined &&
    (typeof modes !== "object" ||
      modes === null ||
      Array.isArray(modes) ||
      Object.values(modes).some(
        (mode) => typeof mode !== "string" || !supplierModes.includes(mode as SupplierMode)
      ))
  ) {
    res.status(400).json({ error: "Supplier mode is not supported." });
    return;
  }

  let handle: WorkflowHandle<typeof hotelSearchWorkflow> | undefined;
  try {
    const client = await getTemporalClient();
    const searchId = randomUUID();
    handle = await client.workflow.start(hotelSearchWorkflow, {
      taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? "hotel-search",
      workflowId: `hotel-search-${searchId}`,
      workflowExecutionTimeout: "30 seconds",
      args: [
        {
          city: city.trim(),
          checkIn,
          checkOut,
          searchId,
          modes: modes as SearchInput["modes"],
        },
      ],
    });

    const workflowHandle = handle;
    const cancelOnDisconnect = (): void => {
      if (!res.writableEnded) void workflowHandle.cancel();
    };
    res.once("close", cancelOnDisconnect);
    try {
      const bestHotel = await workflowHandle.result();
      if (!res.destroyed) res.json(bestHotel);
    } finally {
      res.off("close", cancelOnDisconnect);
    }
  } catch (error) {
    if (res.destroyed) return;
    const message = error instanceof Error ? error.message : "Hotel search failed.";
    const status = message === "No hotels found." ? 404 : 502;
    res.status(status).json({ error: message });
  }
});

app.listen(port, () => {
  console.log(`Hotel search API listening on http://localhost:${port}`);
});
