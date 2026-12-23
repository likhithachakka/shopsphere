import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { buildPaginationMeta, slugify } from '../utils/helpers';

export interface ProductListParams {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  featured?: boolean;
  trending?: boolean;
  newArrival?: boolean;
  inStock?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'rating';
  page: number;
  limit: number;
  includeInactive?: boolean;
}

const PRODUCT_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }] },
  variants: {
    where: { isActive: true },
    include: { inventory: true },
    orderBy: { createdAt: 'asc' as const },
  },
  inventory: true,
};

function formatProduct(p: Prisma.ProductGetPayload<{ include: typeof PRODUCT_INCLUDE }>) {
  const variantInventory = p.variants.reduce((sum, v) => sum + (v.inventory?.quantity ?? 0), 0);
  const productLevelInventory = p.inventory
    .filter((inv) => inv.variantId === null)
    .reduce((sum, inv) => sum + inv.quantity, 0);
  const totalStock = p.variants.length > 0 ? variantInventory : productLevelInventory;
  const lowStockThreshold =
    p.inventory[0]?.lowStockThreshold ?? p.variants[0]?.inventory?.lowStockThreshold ?? 8;

  return {
    id: p.id,
    categoryId: p.categoryId,
    category: p.category,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    brand: p.brand,
    shortDescription: p.shortDescription,
    description: p.description,
    price: Number(p.price),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
    isFeatured: p.isFeatured,
    isTrending: p.isTrending,
    isNewArrival: p.isNewArrival,
    isActive: p.isActive,
    tags: p.tags,
    specifications: p.specifications as Record<string, string> | null,
    averageRating: Number(p.averageRating),
    reviewCount: p.reviewCount,
    salesCount: p.salesCount,
    totalStock,
    lowStockThreshold,
    inStock: totalStock > 0,
    isLowStock: totalStock > 0 && totalStock <= lowStockThreshold,
    primaryImage: p.images[0]?.url ?? null,
    images: p.images,
    variants: p.variants.map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      priceOverride: v.priceOverride ? Number(v.priceOverride) : null,
      attributes: v.attributes as Record<string, string>,
      stock: v.inventory?.quantity ?? 0,
      lowStockThreshold: v.inventory?.lowStockThreshold ?? 8,
      isActive: v.isActive,
    })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

// ============================================================================
// CATEGORIES
// ============================================================================

export async function listCategories(includeInactive = false) {
  const categories = await prisma.category.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: { select: { products: { where: { isActive: true } } } },
    },
  });

  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    imageUrl: c.imageUrl,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    productCount: c._count.products,
  }));
}

export async function getCategoryBySlug(slug: string) {
  const category = await prisma.category.findUnique({
    where: { slug },
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  });
  if (!category) throw NotFoundError('Category not found');
  return { ...category, productCount: category._count.products };
}

export async function createCategory(input: {
  name: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}) {
  const slug = slugify(input.slug || input.name);
  return prisma.category.create({
    data: {
      name: input.name,
      slug,
      description: input.description ?? null,
      imageUrl: input.imageUrl ?? null,
      parentId: input.parentId ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
    },
  });
}

export async function updateCategory(
  id: string,
  input: Partial<{
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    parentId: string | null;
    sortOrder: number;
    isActive: boolean;
  }>,
) {
  return prisma.category.update({
    where: { id },
    data: {
      ...input,
      ...(input.slug ? { slug: slugify(input.slug) } : {}),
    },
  });
}

export async function deleteCategory(id: string) {
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0) {
    throw ConflictError('Cannot delete a category that still contains products');
  }
  await prisma.category.delete({ where: { id } });
}

// ============================================================================
// PRODUCTS
// ============================================================================

export async function listProducts(params: ProductListParams) {
  const where: Prisma.ProductWhereInput = {};

  if (!params.includeInactive) {
    where.isActive = true;
  }

  if (params.q) {
    where.OR = [
      { name: { contains: params.q, mode: 'insensitive' } },
      { shortDescription: { contains: params.q, mode: 'insensitive' } },
      { description: { contains: params.q, mode: 'insensitive' } },
      { brand: { contains: params.q, mode: 'insensitive' } },
      { sku: { contains: params.q, mode: 'insensitive' } },
      { tags: { has: params.q.toLowerCase() } },
    ];
  }

  if (params.category) {
    where.category = { slug: params.category };
  }
  if (params.brand) {
    where.brand = { equals: params.brand, mode: 'insensitive' };
  }
  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    where.price = {
      ...(params.minPrice !== undefined ? { gte: params.minPrice } : {}),
      ...(params.maxPrice !== undefined ? { lte: params.maxPrice } : {}),
    };
  }
  if (params.minRating !== undefined) {
    where.averageRating = { gte: params.minRating };
  }
  if (params.featured !== undefined) where.isFeatured = params.featured;
  if (params.trending !== undefined) where.isTrending = params.trending;
  if (params.newArrival !== undefined) where.isNewArrival = params.newArrival;
  if (params.inStock) {
    where.inventory = { some: { quantity: { gt: 0 } } };
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    params.sort === 'price_asc'
      ? { price: 'asc' }
      : params.sort === 'price_desc'
        ? { price: 'desc' }
        : params.sort === 'popular'
          ? { salesCount: 'desc' }
          : params.sort === 'rating'
            ? { averageRating: 'desc' }
            : { createdAt: 'desc' };

  const skip = (params.page - 1) * params.limit;
  const [total, items] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: PRODUCT_INCLUDE,
      orderBy,
      skip,
      take: params.limit,
    }),
  ]);

  return {
    items: items.map(formatProduct),
    meta: buildPaginationMeta(params.page, params.limit, total),
  };
}

export async function listBrands() {
  const brands = await prisma.product.findMany({
    where: { isActive: true },
    select: { brand: true },
    distinct: ['brand'],
    orderBy: { brand: 'asc' },
  });
  return brands.map((b) => b.brand);
}

export async function getProductBySlug(slug: string) {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: PRODUCT_INCLUDE,
  });

  if (!product || !product.isActive) {
    throw NotFoundError('Product not found');
  }

  const related = await prisma.product.findMany({
    where: {
      isActive: true,
      categoryId: product.categoryId,
      id: { not: product.id },
    },
    include: PRODUCT_INCLUDE,
    orderBy: { salesCount: 'desc' },
    take: 4,
  });

  return {
    ...formatProduct(product),
    relatedProducts: related.map(formatProduct),
  };
}

export async function createProduct(input: {
  categoryId: string;
  name: string;
  slug?: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice?: number | null;
  isFeatured?: boolean;
  isTrending?: boolean;
  isNewArrival?: boolean;
  isActive?: boolean;
  tags?: string[];
  specifications?: Record<string, string> | null;
  stock: number;
  lowStockThreshold?: number;
  images: Array<{ url: string; altText: string; isPrimary?: boolean; cloudinaryPublicId?: string | null }>;
  variants?: Array<{
    name: string;
    sku: string;
    priceOverride?: number | null;
    attributes: Record<string, string>;
    stock: number;
    lowStockThreshold?: number;
    isActive?: boolean;
  }>;
}) {
  const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
  if (!category) throw BadRequestError('Selected category does not exist');

  const slug = slugify(input.slug || input.name);

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        categoryId: input.categoryId,
        name: input.name,
        slug,
        sku: input.sku,
        brand: input.brand,
        shortDescription: input.shortDescription,
        description: input.description,
        price: input.price,
        compareAtPrice: input.compareAtPrice ?? null,
        isFeatured: input.isFeatured ?? false,
        isTrending: input.isTrending ?? false,
        isNewArrival: input.isNewArrival ?? false,
        isActive: input.isActive ?? true,
        tags: input.tags ?? [],
        specifications: input.specifications ?? Prisma.JsonNull,
        images: {
          create: input.images.map((img, index) => ({
            url: img.url,
            altText: img.altText,
            sortOrder: index,
            isPrimary: index === 0 ? true : Boolean(img.isPrimary),
            cloudinaryPublicId: img.cloudinaryPublicId ?? null,
          })),
        },
      },
    });

    if (input.variants && input.variants.length > 0) {
      for (const v of input.variants) {
        const variant = await tx.productVariant.create({
          data: {
            productId: product.id,
            name: v.name,
            sku: v.sku,
            priceOverride: v.priceOverride ?? null,
            attributes: v.attributes,
            isActive: v.isActive ?? true,
          },
        });
        await tx.inventory.create({
          data: {
            productId: product.id,
            variantId: variant.id,
            quantity: v.stock,
            lowStockThreshold: v.lowStockThreshold ?? 8,
          },
        });
      }
    } else {
      await tx.inventory.create({
        data: {
          productId: product.id,
          variantId: null,
          quantity: input.stock,
          lowStockThreshold: input.lowStockThreshold ?? 8,
        },
      });
    }

    const full = await tx.product.findUniqueOrThrow({
      where: { id: product.id },
      include: PRODUCT_INCLUDE,
    });
    return formatProduct(full);
  });
}

export async function updateProduct(
  id: string,
  input: {
    categoryId?: string;
    name?: string;
    slug?: string;
    sku?: string;
    brand?: string;
    shortDescription?: string;
    description?: string;
    price?: number;
    compareAtPrice?: number | null;
    isFeatured?: boolean;
    isTrending?: boolean;
    isNewArrival?: boolean;
    isActive?: boolean;
    tags?: string[];
    specifications?: Record<string, string> | null;
    stock?: number;
    lowStockThreshold?: number;
    images?: Array<{ url: string; altText: string; isPrimary?: boolean; cloudinaryPublicId?: string | null }>;
  },
) {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { variants: true },
  });
  if (!existing) throw NotFoundError('Product not found');

  return prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: {
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: slugify(input.slug) } : {}),
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.brand !== undefined ? { brand: input.brand } : {}),
        ...(input.shortDescription !== undefined ? { shortDescription: input.shortDescription } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.compareAtPrice !== undefined ? { compareAtPrice: input.compareAtPrice } : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        ...(input.isTrending !== undefined ? { isTrending: input.isTrending } : {}),
        ...(input.isNewArrival !== undefined ? { isNewArrival: input.isNewArrival } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.tags !== undefined ? { tags: input.tags } : {}),
        ...(input.specifications !== undefined
          ? { specifications: input.specifications ?? Prisma.JsonNull }
          : {}),
      },
    });

    if (input.images) {
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productImage.createMany({
        data: input.images.map((img, index) => ({
          productId: id,
          url: img.url,
          altText: img.altText,
          sortOrder: index,
          isPrimary: index === 0 ? true : Boolean(img.isPrimary),
          cloudinaryPublicId: img.cloudinaryPublicId ?? null,
        })),
      });
    }

    if (input.stock !== undefined && existing.variants.length === 0) {
      const existingInv = await tx.inventory.findFirst({ where: { productId: id, variantId: null } });
      if (existingInv) {
        await tx.inventory.update({
          where: { id: existingInv.id },
          data: {
            quantity: input.stock,
            ...(input.lowStockThreshold !== undefined
              ? { lowStockThreshold: input.lowStockThreshold }
              : {}),
          },
        });
      } else {
        await tx.inventory.create({
          data: {
            productId: id,
            variantId: null,
            quantity: input.stock,
            lowStockThreshold: input.lowStockThreshold ?? 8,
          },
        });
      }
    }

    const updated = await tx.product.findUniqueOrThrow({
      where: { id },
      include: PRODUCT_INCLUDE,
    });
    return formatProduct(updated);
  });
}

export async function updateProductInventory(
  productId: string,
  input: { variantId?: string | null; quantity: number; lowStockThreshold?: number },
) {
  const existing = await prisma.inventory.findFirst({
    where: { productId, variantId: input.variantId ?? null },
  });

  if (!existing) {
    return prisma.inventory.create({
      data: {
        productId,
        variantId: input.variantId ?? null,
        quantity: input.quantity,
        lowStockThreshold: input.lowStockThreshold ?? 8,
      },
    });
  }

  return prisma.inventory.update({
    where: { id: existing.id },
    data: {
      quantity: input.quantity,
      ...(input.lowStockThreshold !== undefined
        ? { lowStockThreshold: input.lowStockThreshold }
        : {}),
    },
  });
}

export async function deleteProduct(id: string) {
  const orderRefs = await prisma.orderItem.count({ where: { productId: id } });
  if (orderRefs > 0) {
    // Preserve historical order integrity by soft-deleting
    await prisma.product.update({ where: { id }, data: { isActive: false } });
    return { softDeleted: true };
  }
  await prisma.product.delete({ where: { id } });
  return { softDeleted: false };
}
