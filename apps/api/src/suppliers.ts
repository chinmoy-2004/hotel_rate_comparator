import type { Request, Response } from "express";
import type { Supplier, SupplierHotel, SupplierMode } from "./model";

const failTwiceAttempts = new Map<string, number>();
const modes: SupplierMode[] = ["normal", "fail", "empty", "slow", "fail-twice"];

function isSupplierMode(value: unknown): value is SupplierMode {
  return typeof value === "string" && modes.includes(value as SupplierMode);
}

export function supplierEndpoint(supplier: Supplier) {
  return (req: Request, res: Response): void => {
    const { city, checkIn, checkOut, searchId } = req.query;
    if (
      typeof city !== "string" ||
      typeof checkIn !== "string" ||
      typeof checkOut !== "string" ||
      typeof searchId !== "string"
    ) {
      res.status(400).json({ error: "city, checkIn, checkOut, and searchId are required." });
      return;
    }

    const mode = isSupplierMode(req.query.mode) ? req.query.mode : "normal";
    if (mode === "fail") {
      res.status(503).json({ error: `${supplier} is temporarily unavailable.` });
      return;
    }

    if (mode === "fail-twice") {
      const attemptKey = `${searchId}:${supplier}`;
      const attempts = (failTwiceAttempts.get(attemptKey) ?? 0) + 1;
      if (attempts <= 2) {
        failTwiceAttempts.set(attemptKey, attempts);
        res.status(503).json({ error: `${supplier} temporary failure.` });
        return;
      }
      failTwiceAttempts.delete(attemptKey);
    }

    const sendHotels = (): void => {
      if (res.destroyed) return;
      if (mode === "empty") {
        res.json({ hotels: [] satisfies SupplierHotel[] });
        return;
      }

      const hotels: SupplierHotel[] =
        supplier === "Supplier A"
          ? [
              { hotelId: "central-inn", name: "Central Inn", price: 128 },
              { hotelId: "riverside-hotel", name: "Riverside Hotel", price: 176 },
            ]
          : [
              { hotelId: "central-inn", name: "Central Inn", price: 119 },
              { hotelId: "garden-suites", name: "Garden Suites", price: 142 },
            ];
      res.json({ hotels });
    };

    if (mode === "slow") {
      const timer = setTimeout(sendHotels, 6000);
      res.once("close", () => clearTimeout(timer));
      return;
    }

    sendHotels();
  };
}
