import { NativeConnection, Worker } from "@temporalio/worker";
import { fetchSupplierHotels } from "./activities";

async function runWorker(): Promise<void> {
  const connection = await NativeConnection.connect({
    address: process.env.TEMPORAL_ADDRESS ?? "127.0.0.1:7233",
  });
  const worker = await Worker.create({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE ?? "default",
    taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? "hotel-search",
    workflowsPath: require.resolve("./workflows"),
    activities: { fetchSupplierHotels },
  });
  console.log("Temporal hotel-search worker started.");
  await worker.run();
}

runWorker().catch((error: unknown) => {
  console.error("Temporal worker failed to start.", error);
  process.exitCode = 1;
});
