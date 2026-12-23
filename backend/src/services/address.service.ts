import { prisma } from '../config/prisma';
import { NotFoundError } from '../utils/errors';

export async function listAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createAddress(
  userId: string,
  input: {
    label: string;
    fullName: string;
    phone: string;
    streetLine1: string;
    streetLine2?: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    isDefault?: boolean;
  },
) {
  return prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    const makeDefault = input.isDefault || count === 0;
    if (makeDefault) {
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    return tx.address.create({
      data: {
        userId,
        label: input.label,
        fullName: input.fullName,
        phone: input.phone,
        streetLine1: input.streetLine1,
        streetLine2: input.streetLine2 ?? null,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
        isDefault: makeDefault,
      },
    });
  });
}

export async function updateAddress(
  userId: string,
  addressId: string,
  input: Partial<{
    label: string;
    fullName: string;
    phone: string;
    streetLine1: string;
    streetLine2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    isDefault: boolean;
  }>,
) {
  const existing = await prisma.address.findFirst({ where: { id: addressId, userId } });
  if (!existing) throw NotFoundError('Address not found');

  return prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    return tx.address.update({ where: { id: addressId }, data: input });
  });
}

export async function setDefaultAddress(userId: string, addressId: string) {
  const existing = await prisma.address.findFirst({ where: { id: addressId, userId } });
  if (!existing) throw NotFoundError('Address not found');

  return prisma.$transaction(async (tx) => {
    await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.address.update({ where: { id: addressId }, data: { isDefault: true } });
  });
}

export async function deleteAddress(userId: string, addressId: string) {
  const deleted = await prisma.address.deleteMany({ where: { id: addressId, userId } });
  if (deleted.count === 0) throw NotFoundError('Address not found');
}
