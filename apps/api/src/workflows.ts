import { CancelledFailure } from "@temporalio/common";
import { proxyActivities } from "@temporalio/workflow";
import type { HotelRate, SearchInput, Supplier, SupplierSearchInput } from "./model";
import { chooseBestHotel } from "./model";
import type * as activities from "./activities";

const { fetchSupplierHotels } = proxyActivities<typeof activities>({
  startToCloseTimeout: "7 seconds",
  retry: {
    initialInterval: "200 milliseconds",
    maximumInterval: "1 second",
    maximumAttempts: 3,
    nonRetryableErrorTypes: ["SupplierTimeout", "TimeoutFailure"],
  },
});

export async function hotelSearchWorkflow(
  input: SearchInput & { searchId: string }
): Promise<HotelRate> {
  const suppliers: Supplier[] = ["Supplier A", "Supplier B"];
  const requests: SupplierSearchInput[] = suppliers.map((supplier) => ({
    ...input,
    supplier,
    mode: input.modes?.[supplier] ?? "normal",
  }));
  const results = await Promise.allSettled(
    requests.map((request) => fetchSupplierHotels(request))
  );

  const cancelled = results.find(
    (result) =>
      result.status === "rejected" && result.reason instanceof CancelledFailure
  );
  if (cancelled?.status === "rejected") throw cancelled.reason;

  const hotels = results.flatMap((result) =>
    result.status === "fulfilled" ? result.value : []
  );
  const best = chooseBestHotel(hotels);
  if (best) return best;

  if (results.every((result) => result.status === "rejected")) {
    throw new Error("Unable to retrieve hotel rates from either supplier.");
  }
  throw new Error("No hotels found.");
}
