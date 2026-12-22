/**
 * District & upazila data from the bangladesh-geocode dataset
 * (https://github.com/nuhil/bangladesh-geocode).
 *
 * The downloaded files keep the dataset's pipeline wrapper
 * (`[{type:"header"},{type:"database"},{type:"table",data:[...]}]`), so we
 * unwrap them once here and expose small typed helpers for the district /
 * upazila dropdowns. Values stored in the database stay plain dataset names,
 * so the API and existing records keep working unchanged.
 */
import districtsJson from "./districts.json";
import upazilasJson from "./upazilas.json";

export type District = { id: string; name: string };
export type Upazila = { id: string; districtId: string; name: string };

type GeoRecord = { id?: unknown; name?: unknown; district_id?: unknown };
type GeoEntry = { type?: unknown; name?: unknown; data?: unknown };

/** Unwraps one table entry of the dataset file into its raw records. */
function readTable(raw: unknown, tableName: string): GeoRecord[] {
  if (!Array.isArray(raw)) return [];
  const entries: unknown[] = raw;
  for (const entry of entries) {
    const table = entry as GeoEntry;
    if (
      table?.type === "table" &&
      table.name === tableName &&
      Array.isArray(table.data)
    ) {
      const data: unknown[] = table.data;
      return data as GeoRecord[];
    }
  }
  return [];
}

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** All 64 districts, sorted A→Z. */
export const districts: District[] = readTable(districtsJson, "districts")
  .map((row) => ({ id: readText(row.id), name: readText(row.name) }))
  .filter((district) => district.id !== "" && district.name !== "")
  .sort((a, b) => a.name.localeCompare(b.name));

/** All upazilas, sorted A→Z (grouped per district via the map below). */
const upazilas: Upazila[] = readTable(upazilasJson, "upazilas")
  .map((row) => ({
    id: readText(row.id),
    districtId: readText(row.district_id),
    name: readText(row.name),
  }))
  .filter(
    (upazila) =>
      upazila.id !== "" && upazila.districtId !== "" && upazila.name !== "",
  )
  .sort((a, b) => a.name.localeCompare(b.name));

const districtIdByName = new Map<string, string>(
  districts.map((district) => [district.name.toLowerCase(), district.id]),
);
const canonicalDistrictByName = new Map<string, string>(
  districts.map((district) => [district.name.toLowerCase(), district.name]),
);
const upazilasByDistrictId = new Map<string, Upazila[]>();
for (const upazila of upazilas) {
  const list = upazilasByDistrictId.get(upazila.districtId);
  if (list) list.push(upazila);
  else upazilasByDistrictId.set(upazila.districtId, [upazila]);
}

/**
 * Canonical dataset spelling for a district value (trimmed).
 * Unknown/legacy values are returned trimmed as-is so they still display.
 */
export function canonicalDistrict(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return canonicalDistrictByName.get(trimmed.toLowerCase()) ?? trimmed;
}

/** Upazilas of one district (A→Z). Unknown or empty district -> []. */
export function getUpazilas(district: string): Upazila[] {
  const id = districtIdByName.get(district.trim().toLowerCase());
  if (!id) return [];
  return upazilasByDistrictId.get(id) ?? [];
}

/** Canonical dataset spelling of an upazila within the given district. */
export function canonicalUpazila(district: string, value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const match = getUpazilas(district).find(
    (upazila) => upazila.name.toLowerCase() === trimmed.toLowerCase(),
  );
  return match ? match.name : trimmed;
}

/**
 * District options for a <select>: every dataset district plus the current
 * value when it is not in the dataset, so legacy saved values stay visible.
 */
export function districtOptions(selected: string): string[] {
  const names = districts.map((district) => district.name);
  const trimmed = selected.trim();
  if (
    trimmed &&
    !names.some((name) => name.toLowerCase() === trimmed.toLowerCase())
  ) {
    names.push(trimmed);
  }
  return names;
}

/** Upazila options for one district; keeps an unknown current value visible. */
export function upazilaOptions(district: string, selected: string): string[] {
  const names = getUpazilas(district).map((upazila) => upazila.name);
  const trimmed = selected.trim();
  if (
    trimmed &&
    !names.some((name) => name.toLowerCase() === trimmed.toLowerCase())
  ) {
    names.push(trimmed);
  }
  return names;
}
