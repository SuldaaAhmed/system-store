"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { reservationsService } from "@/services/reservations.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateReservationInput,
  UpdateReservationInput,
} from "../types/reservation.types";

export const reservationsKeys = {
  all: ["reservations"] as const,
  lists: () => [...reservationsKeys.all, "list"] as const,
  list: (params?: ListParams) => [...reservationsKeys.lists(), params ?? {}] as const,
  details: () => [...reservationsKeys.all, "detail"] as const,
  detail: (id: string) => [...reservationsKeys.details(), id] as const,
};

export function useReservations(params?: ListParams) {
  return useQuery({
    queryKey: reservationsKeys.list(params),
    queryFn: () => reservationsService.list(params),
  });
}

export function useReservation(id?: string) {
  return useQuery({
    queryKey: reservationsKeys.detail(id ?? ""),
    queryFn: () => reservationsService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateReservationInput) => reservationsService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reservationsKeys.all });
      toast.success("Reservation created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateReservationInput }) =>
      reservationsService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: reservationsKeys.all });
      queryClient.invalidateQueries({ queryKey: reservationsKeys.detail(variables.id) });
      toast.success("Reservation updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => reservationsService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reservationsKeys.all });
      toast.success("Reservation deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
