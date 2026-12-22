"use client";

import {
  canonicalDistrict,
  canonicalUpazila,
  districtOptions,
  upazilaOptions,
} from "@/app/lib/bangladesh-geocode";

type DistrictSelectProps = {
  /** Optional — only needed when a <label htmlFor> points at the field. */
  id?: string;
  /** Selected district name (raw stored value; canonicalized for display). */
  value: string;
  onChange: (value: string) => void;
  /** Classes for the <select> so each page keeps its existing styling. */
  className?: string;
  disabled?: boolean;
  /** Label of the empty "nothing selected" option. */
  placeholder?: string;
};

/**
 * District dropdown built from the bangladesh-geocode dataset (64 districts).
 * A saved value that is not in the dataset (legacy free text) is kept as an
 * option so it still displays instead of silently showing blank.
 */
export function DistrictSelect({
  id,
  value,
  onChange,
  className,
  disabled,
  placeholder = "Select district",
}: DistrictSelectProps) {
  const selected = canonicalDistrict(value);

  return (
    <select
      id={id}
      value={selected}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className={className}
    >
      <option value="">{placeholder}</option>
      {districtOptions(selected).map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
}

type UpazilaSelectProps = DistrictSelectProps & {
  /** The district whose upazilas should be listed. */
  district: string;
};

/**
 * Upazila dropdown filtered by the selected district. The parent resets the
 * value when the district changes; this component only shows the options
 * that belong to the current district (and disables itself until one is
 * chosen, because an upazila always belongs to a district).
 */
export function UpazilaSelect({
  id,
  district,
  value,
  onChange,
  className,
  disabled,
  placeholder = "Select upazila",
}: UpazilaSelectProps) {
  const hasDistrict = district.trim() !== "";
  const selected = canonicalUpazila(district, value);

  return (
    <select
      id={id}
      value={selected}
      disabled={disabled || !hasDistrict}
      onChange={(event) => onChange(event.target.value)}
      className={className}
    >
      <option value="">
        {hasDistrict ? placeholder : "Select a district first"}
      </option>
      {upazilaOptions(district, selected).map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
}
