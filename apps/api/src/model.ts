export type Supplier = "Supplier A" | "Supplier B";

export type SupplierMode = "normal" | "fail" | "empty" | "slow" | "fail-twice";

export interface SearchInput {
  city: string;
  checkIn: string;
  checkOut: string;
  modes?: Partial<Record<Supplier, SupplierMode>>;
}

export interface SupplierHotel {
  hotelId: string;
  name: string;
  price: number;
}

export interface HotelRate extends SupplierHotel {
  supplier: Supplier;
}

export interface SupplierSearchInput extends SearchInput {
  searchId: string;
  supplier: Supplier;
  mode: SupplierMode;
}

export function chooseBestHotel(hotels: HotelRate[]): HotelRate | null {
  if (hotels.length === 0) return null;

  return hotels.reduce((best, hotel) => {
    if (hotel.price < best.price) return hotel;
    if (
      hotel.price === best.price &&
      hotel.supplier === "Supplier A" &&
      best.supplier === "Supplier B"
    ) {
      return hotel;
    }
    return best;
  });
}
