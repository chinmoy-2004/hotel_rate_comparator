import { Context } from "@temporalio/activity";
import { ApplicationFailure } from "@temporalio/common";
import type { HotelRate, SupplierHotel, SupplierSearchInput } from "./model";

const supplierTimeoutMs = 5000;

export async function fetchSupplierHotels(
  input: SupplierSearchInput
): Promise<HotelRate[]> {
  const baseUrl = process.env.SUPPLIER_BASE_URL ?? "http://localhost:3001";
  const url = new URL(
    input.supplier === "Supplier A" ? "/supplierA/hotels" : "/supplierB/hotels",
    baseUrl
  );
  url.search = new URLSearchParams({
    city: input.city,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    searchId: input.searchId,
    mode: input.mode,
  }).toString();

  const controller = new AbortController();
  const context = Context.current();
  let timedOut = false;
  const onCancellation = (): void => controller.abort();
  context.cancellationSignal.addEventListener("abort", onCancellation, { once: true });
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, supplierTimeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`${input.supplier} returned HTTP ${response.status}.`);
    }

    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("hotels" in payload) ||
      !Array.isArray(payload.hotels)
    ) {
      throw new Error(`${input.supplier} returned an invalid response.`);
    }

    return payload.hotels.map((hotel: SupplierHotel) => ({
      ...hotel,
      supplier: input.supplier,
    }));
  } catch (error) {
    if (timedOut) {
      throw ApplicationFailure.nonRetryable(
        `${input.supplier} exceeded the 5 second response limit.`,
        "SupplierTimeout"
      );
    }
    if (context.cancellationSignal.aborted) throw error;
    throw error;
  } finally {
    clearTimeout(timeout);
    context.cancellationSignal.removeEventListener("abort", onCancellation);
  }
}
