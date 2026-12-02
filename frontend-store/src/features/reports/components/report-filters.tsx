"use client";

import * as React from "react";
import { FilterBar, FilterField } from "@/components/shared/filter-bar";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { rangeToParams } from "@/lib/date-utils";
import type { DateRange } from "@/types/common.types";
import type { ReportFilters as ReportFiltersType } from "../types/report.types";

export interface ReportFiltersProps {
  value: ReportFiltersType;
  onChange: (filters: ReportFiltersType) => void;
  statusOptions?: Array<{ label: string; value: string }>;
  showSearch?: boolean;
}

export function ReportFilters({
  value,
  onChange,
  statusOptions,
  showSearch = true,
}: ReportFiltersProps) {
  const [range, setRange] = React.useState<DateRange | undefined>({
    from: value.startDate ? new Date(value.startDate) : undefined,
    to: value.endDate ? new Date(value.endDate) : undefined,
  });
  const [search, setSearch] = React.useState(value.search ?? "");
  const [status, setStatus] = React.useState(value.status ?? "");

  const apply = () => {
    onChange({
      ...value,
      ...rangeToParams(range),
      search: search || undefined,
      status: status || undefined,
      page: 1,
    });
  };

  const reset = () => {
    setRange(undefined);
    setSearch("");
    setStatus("");
    onChange({ page: 1, limit: value.limit });
  };

  return (
    <FilterBar onReset={reset}>
      <DateRangeFilter value={range} onChange={setRange} />
      {showSearch ? (
        <FilterField label="Search">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search..."
            onKeyDown={(event) => event.key === "Enter" && apply()}
          />
        </FilterField>
      ) : null}
      {statusOptions?.length ? (
        <FilterField label="Status">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger>
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
      ) : null}
      <Button type="button" onClick={apply}>
        Apply filters
      </Button>
    </FilterBar>
  );
}