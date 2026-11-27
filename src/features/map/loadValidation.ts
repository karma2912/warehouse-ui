import type { LoadRequest } from "../../api/types";

// Client-side checks that mirror the API's LoadSerializer, so most mistakes are
// caught before sending. The API still validates everything (and its errors are shown).
export const MAX_QUANTITY = 100_000;
export const DEMO_PREFIX = "PLT-DEMO-";

export interface LoadFormValues {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: string; // kept as typed text; converted on submit
  location: string;
}

export type LoadFormErrors = Partial<Record<keyof LoadFormValues, string>>;

function checkCode(value: string, label: string, maxLength: number): string | undefined {
  if (!value) return `Enter a ${label}.`;
  if (/\s/.test(value)) return "Must not contain spaces.";
  if (value.length > maxLength) return `At most ${maxLength} characters.`;
  return undefined;
}

export function validateLoad(values: LoadFormValues, freeCodes: string[]): LoadFormErrors {
  const errors: LoadFormErrors = {};

  const palletNumber = values.pallet_number.trim();
  errors.pallet_number = checkCode(palletNumber, "pallet number", 50);
  if (!errors.pallet_number && palletNumber.toUpperCase().startsWith(DEMO_PREFIX)) {
    errors.pallet_number = `Numbers starting with ${DEMO_PREFIX} are reserved for demo data.`;
  }

  errors.barcode = checkCode(values.barcode.trim(), "barcode", 64);

  const product = values.product_name.trim();
  if (!product) errors.product_name = "Enter the product name.";
  else if (product.length > 200) errors.product_name = "At most 200 characters.";

  const quantity = values.quantity.trim();
  if (!quantity) errors.quantity = "Enter a quantity.";
  else if (!/^\d+$/.test(quantity)) errors.quantity = "Whole number only (no decimals, signs or spaces).";
  else if (Number(quantity) < 1) errors.quantity = "Must be at least 1.";
  else if (Number(quantity) > MAX_QUANTITY) errors.quantity = `At most ${MAX_QUANTITY.toLocaleString("en")}.`;

  if (!values.location) errors.location = "Choose a destination.";
  else if (!freeCodes.includes(values.location)) {
    errors.location = `${values.location} is no longer free — choose another location.`;
  }

  // Drop the fields that passed.
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as LoadFormErrors;
}

export function toLoadRequest(values: LoadFormValues): LoadRequest {
  return {
    pallet_number: values.pallet_number.trim(),
    barcode: values.barcode.trim(),
    product_name: values.product_name.trim(),
    quantity: Number(values.quantity.trim()),
    location: values.location,
  };
}
