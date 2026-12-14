import { prisma } from "@/lib/prisma";
import type {
  ProductListQuery,
  CreateProductInput,
  UpdateProductInput,
} from "./product.types";

const productInclude = {
  category: {
    select: {
      id: true,
      name: true,
    },
  },
  inventory: {
    select: {
      currentQuantity: true,
    },
  },
};

export const productRepository = {
  async list(query: ProductListQuery) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      ...(query.search
        ? {
            name: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          }
        : {}),

      ...(query.categoryId
        ? { categoryId: query.categoryId }
        : {}),

      ...(query.status
        ? { status: query.status }
        : {}),
    };

    const [data, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: {
          name: "asc",
        },
        skip,
        take: limit,
      }),

      prisma.product.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async get(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: productInclude,
    });

    if (!product) {
      throw new Error("Product not found.");
    }

    return product;
  },

  async findByName(
    name: string,
    excludeId?: string
  ) {
    return prisma.product.findFirst({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
        ...(excludeId
          ? {
              NOT: { id: excludeId },
            }
          : {}),
      },
    });
  },

  async findActiveCategory(categoryId: string) {
    return prisma.category.findFirst({
      where: {
        id: categoryId,
        status: "ACTIVE",
      },
    });
  },

  async create(data: CreateProductInput) {
    return prisma.product.create({
      data: {
        name: data.name,
        categoryId: data.categoryId,
        unit: data.unit ?? "Piece",
        minimumStock: data.minimumStock ?? 5,
      },
      include: productInclude,
    });
  },

  async update(
    id: string,
    data: UpdateProductInput
  ) {
    return prisma.product.update({
      where: { id },
      data,
      include: productInclude,
    });
  },

  async deactivate(id: string) {
    return prisma.product.update({
      where: { id },
      data: {
        status: "INACTIVE",
      },
      include: productInclude,
    });
  },
};