
export const reservationInclude = {
  customer: true,
  createdBy: {
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
    },
  },
  items: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          unit: true,
          status: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc" as const,
    },
  },
};

export function mapReservation<T>(record: T): T {
  return record;
}

export function mapReservationList<T>(records: T[]): T[] {
  return records.map(mapReservation);
}

export function mapReservationPage<T>(
  result: {
    data: T[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  }
) {
  return {
    ...result,
    data: mapReservationList(result.data),
  };
}
