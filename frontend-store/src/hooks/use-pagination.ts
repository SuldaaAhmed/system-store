"use client";

import * as React from "react";
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from "@/lib/constants";
import type { ListParams } from "@/types/api.types";

export interface UsePaginationOptions {
  initialPage?: number;
  initialLimit?: number;
  initialSearch?: string;
  initialSortBy?: string;
  initialSortOrder?: "asc" | "desc";
}

export function usePagination(options: UsePaginationOptions = {}) {
  const [page, setPage] = React.useState(options.initialPage ?? DEFAULT_PAGE);
  const [limit, setLimit] = React.useState(options.initialLimit ?? DEFAULT_PAGE_SIZE);
  const [search, setSearch] = React.useState(options.initialSearch ?? "");
  const [sortBy, setSortBy] = React.useState(options.initialSortBy ?? "createdAt");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">(
    options.initialSortOrder ?? "desc",
  );
  const [total, setTotal] = React.useState(0);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const canNextPage = page < totalPages;
  const canPreviousPage = page > 1;

  const nextPage = React.useCallback(() => {
    setPage((current) => (current < totalPages ? current + 1 : current));
  }, [totalPages]);

  const previousPage = React.useCallback(() => {
    setPage((current) => Math.max(1, current - 1));
  }, []);

  const resetPage = React.useCallback(() => setPage(DEFAULT_PAGE), []);

  const params: ListParams = React.useMemo(
    () => ({ page, limit, search: search || undefined, sortBy, sortOrder }),
    [page, limit, search, sortBy, sortOrder],
  );

  return {
    page,
    limit,
    search,
    sortBy,
    sortOrder,
    total,
    totalPages,
    canNextPage,
    canPreviousPage,
    setPage,
    setLimit,
    setSearch,
    setSortBy,
    setSortOrder,
    setTotal,
    nextPage,
    previousPage,
    resetPage,
    params,
  };
}