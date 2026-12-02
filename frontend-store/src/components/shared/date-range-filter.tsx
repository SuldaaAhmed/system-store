"use client";

import * as React from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { FilterField } from "@/components/shared/filter-bar";
import type { DateRange } from "@/types/common.types";

export interface DateRangeFilterProps {
  value?: DateRange;
  onChange: (range: DateRange | undefined) => void;
  fromLabel?: string;
  toLabel?: string;
}

export function DateRangeFilter({
  value,
  onChange,
  fromLabel = "From",
  toLabel = "To",
}: DateRangeFilterProps) {
  return (
    <>
      <FilterField label={fromLabel}>
        <DatePicker
          value={value?.from}
          onChange={(from) => onChange({ from, to: value?.to })}
          placeholder="Start date"
        />
      </FilterField>
      <FilterField label={toLabel}>
        <DatePicker
          value={value?.to}
          onChange={(to) => onChange({ from: value?.from, to })}
          placeholder="End date"
          fromDate={value?.from}
        />
      </FilterField>
    </>
  );
}