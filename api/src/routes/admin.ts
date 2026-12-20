import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../lib/errors';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { generateUniqueTrackingNumber } from '../lib/tracking';
import { generateToken, sha256 } from '../lib/crypto';
import { writeAudit } from '../services/audit';

const router = Router();

// Every route below requires a valid admin JWT.
router.use(requireAuth, requireAdmin);

const deliveryStatusEnum = z.enum([
  'SCHEDULED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'ON_HOLD',
  'DELIVERED',
  'EXCEPTION',
]);

const roleEnum = z.enum(['ADMIN', 'STAFF']);
const packageTypeEnum = z.enum(['DOCUMENT', 'PARCEL', 'FRAGILE', 'PERISHABLE', 'OTHER']);
const serviceTypeEnum = z.enum(['STANDARD', 'EXPRESS', 'SAME_DAY']);

// Form fields arrive as strings; normalise blank values before validating.
const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;
const blankToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

const optionalText = (max: number) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max).optional());
const optionalEmail = z.preprocess(
  blankToUndefined,
  z.string().trim().email().max(200).optional(),
);
const clearableText = (max: number) =>
  z.preprocess(blankToNull, z.string().trim().max(max).nullable().optional());
const clearableEmail = z.preprocess(
  blankToNull,
  z.string().trim().email().max(200).nullable().optional(),
);
const optionalWeight = z.coerce.number().positive().max(1000000).optional();
const optionalValue = z.coerce.number().min(0).max(1000000000).optional();

// Timestamps are stored in UTC. Clients send ISO-8601 with "Z" or an offset;
// naive date/time strings (no zone) are interpreted as UTC.
const utcDate = z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return `${trimmed}T00:00:00Z`;
  const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`;
}, z.coerce.date());

// Timeline event timestamps may be backdated, but not set in the future
// (small allowance for clock skew).
const eventDate = utcDate.refine(
  (date) => date.getTime() <= Date.now() + 5 * 60 * 1000,
  { message: 'Event date cannot be in the future' },
);
const optionalEventDate = z.preprocess(blankToUndefined, eventDate.optional());

// Create an order + its linked delivery (with a generated tracking number).
const orderBaseSchema = z.object({
  senderName: z.string().trim().min(1).max(150),
  senderPhone: optionalText(40),
  senderEmail: optionalEmail,
  pickupAddress: z.string().trim().min(1).max(300),
  pickupNote: optionalText(300),
  receiverName: z.string().trim().min(1).max(150),
  receiverPhone: optionalText(40),
  receiverEmail: optionalEmail,
  deliveryAddress: z.string().trim().min(1).max(300),
  deliveryNote: optionalText(300),
  packageDescription: z.string().trim().min(1).max(200),
  packageType: packageTypeEnum.optional(),
  quantity: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(1).max(10000).default(1),
  ),
  weightKg: z.preprocess(blankToUndefined, optionalWeight),
  declaredValue: z.preprocess(blankToUndefined, optionalValue),
  packageNote: optionalText(500),
  referenceNumber: optionalText(100),
  serviceType: serviceTypeEnum.optional(),
});

const createOrderSchema = orderBaseSchema.extend({
  eta: z.preprocess(blankToUndefined, utcDate.optional()),
  initialStatus: deliveryStatusEnum.optional(),
  currentLocation: optionalText(200),
  initialEventAt: optionalEventDate,
});

// Edit order details after creation. Explicitly-emptied fields are cleared (null).
const updateOrderSchema = z.object({
  senderName: z.string().trim().min(1).max(150).optional(),
  senderPhone: clearableText(40),
  senderEmail: clearableEmail,
  pickupAddress: z.string().trim().min(1).max(300).optional(),
  pickupNote: clearableText(300),
  receiverName: z.string().trim().min(1).max(150).optional(),
  receiverPhone: clearableText(40),
  receiverEmail: clearableEmail,
  deliveryAddress: z.string().trim().min(1).max(300).optional(),
  deliveryNote: clearableText(300),
  packageDescription: z.string().trim().min(1).max(200).optional(),
  packageType: z.preprocess(blankToNull, packageTypeEnum.nullable().optional()),
  quantity: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(10000).optional()),
  weightKg: z.preprocess(blankToNull, z.coerce.number().positive().max(1000000).nullable().optional()),
  declaredValue: z.preprocess(blankToNull, z.coerce.number().min(0).max(1000000000).nullable().optional()),
  packageNote: clearableText(500),
  referenceNumber: clearableText(100),
  serviceType: z.preprocess(blankToNull, serviceTypeEnum.nullable().optional()),
});

// Timeline events: add a manual entry, edit an existing one, or delete one.
const patchEventSchema = z.object({
  status: deliveryStatusEnum.optional(),
  location: clearableText(200),
  note: clearableText(500),
  createdAt: optionalEventDate,
});
const createEventSchema = z.object({
  status: deliveryStatusEnum.optional(),
  location: optionalText(200),
  note: optionalText(500),
  createdAt: optionalEventDate,
});

// The latest event is the source of truth for the delivery's current status/location.
async function syncDeliveryWithLatestEvent(
  tx: Prisma.TransactionClient,
  deliveryId: string,
): Promise<void> {
  const latest = await tx.deliveryEvent.findFirst({
    where: { deliveryId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  if (!latest) return;

  await tx.delivery.update({
    where: { id: deliveryId },
    data: {
      status: latest.status,
      ...(latest.location ? { currentLocation: latest.location } : {}),
    },
  });
}

router.post('/orders', async (req, res) => {
  const data = createOrderSchema.parse(req.body);
  const {
    eta,
    initialStatus: requestedStatus,
    currentLocation,
    initialEventAt,
    ...orderData
  } = data;
  const trackingNumber = await generateUniqueTrackingNumber();
  const initialStatus = requestedStatus ?? 'SCHEDULED';
  const initialLocation = currentLocation ?? orderData.pickupAddress;

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({ data: orderData });

    const delivery = await tx.delivery.create({
      data: {
        orderId: order.id,
        trackingNumber,
        status: initialStatus,
        currentLocation: initialLocation,
        eta: data.eta ?? null,
      },
    });

    await tx.deliveryEvent.create({
      data: {
        deliveryId: delivery.id,
        status: initialStatus,
        location: initialLocation,
        note: 'Delivery created',
        createdById: req.user!.id,
        ...(initialEventAt ? { createdAt: initialEventAt } : {}),
      },
    });

    return { order, delivery };
  });

  await writeAudit({
    userId: req.user!.id,
    action: 'order.create',
    target: result.order.id,
    details: { trackingNumber },
  });

  res.status(201).json({ status: true, data: result });
});

// List deliveries with search/filter.
const listSchema = z.object({
  status: deliveryStatusEnum.optional(),
  q: z.string().trim().min(1).optional(),
});

router.get('/deliveries', async (req, res) => {
  const { status, q } = listSchema.parse({
    status: req.query.status || undefined,
    q: req.query.q || undefined,
  });

  const where: any = {};
  if (status) where.status = status;
  if (q) {
    where.OR = [
      { trackingNumber: { contains: q, mode: 'insensitive' } },
      { order: { senderName: { contains: q, mode: 'insensitive' } } },
      { order: { senderPhone: { contains: q, mode: 'insensitive' } } },
      { order: { receiverName: { contains: q, mode: 'insensitive' } } },
      { order: { receiverPhone: { contains: q, mode: 'insensitive' } } },
      { order: { referenceNumber: { contains: q, mode: 'insensitive' } } },
    ];
  }

  const deliveries = await prisma.delivery.findMany({
    where,
    include: { order: true },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ status: true, data: deliveries });
});

router.get('/deliveries/:id', async (req, res) => {
  const delivery = await prisma.delivery.findUnique({
    where: { id: req.params.id },
    include: {
      order: true,
      events: {
        include: { createdBy: { select: { id: true, email: true } } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      },
    },
  });

  if (!delivery) throw new AppError(404, 'Delivery not found');
  res.json({ status: true, data: delivery });
});

const patchSchema = z.object({
  status: deliveryStatusEnum.optional(),
  currentLocation: z.string().trim().max(200).optional(),
  eta: z.preprocess(blankToNull, utcDate.nullable().optional()),
  location: z.string().trim().max(200).optional(),
  note: z.string().trim().max(500).optional(),
  eventCreatedAt: optionalEventDate,
});

// Update a delivery; if a status is supplied, append a delivery_event.
router.patch('/deliveries/:id', async (req, res) => {
  const data = patchSchema.parse(req.body);

  const existing = await prisma.delivery.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new AppError(404, 'Delivery not found');

  const updated = await prisma.$transaction(async (tx) => {
    const delivery = await tx.delivery.update({
      where: { id: existing.id },
      data: {
        status: data.status ?? existing.status,
        currentLocation: data.currentLocation ?? existing.currentLocation,
        eta: data.eta === undefined ? existing.eta : data.eta,
      },
    });

    if (data.status) {
      await tx.deliveryEvent.create({
        data: {
          deliveryId: delivery.id,
          status: data.status,
          location: data.location ?? data.currentLocation ?? delivery.currentLocation ?? null,
          note: data.note ?? null,
          createdById: req.user!.id,
          ...(data.eventCreatedAt ? { createdAt: data.eventCreatedAt } : {}),
        },
      });
      // A backdated status event may not be the newest event chronologically.
      await syncDeliveryWithLatestEvent(tx, delivery.id);
      return (await tx.delivery.findUniqueOrThrow({ where: { id: delivery.id } }));
    }

    return delivery;
  });

  await writeAudit({
    userId: req.user!.id,
    action: 'delivery.update',
    target: updated.id,
    details: data,
  });

  res.json({ status: true, data: updated });
});

router.delete('/deliveries/:id', async (req, res) => {
  const existing = await prisma.delivery.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new AppError(404, 'Delivery not found');

  await prisma.delivery.delete({ where: { id: existing.id } });
  await writeAudit({
    userId: req.user!.id,
    action: 'delivery.delete',
    target: existing.id,
    details: { trackingNumber: existing.trackingNumber },
  });

  res.json({ status: true, message: 'Delivery deleted' });
});

// Fix sender/receiver/package details after the order was created.
router.patch('/deliveries/:id/order', async (req, res) => {
  const data = updateOrderSchema.parse(req.body);
  const existing = await prisma.delivery.findUnique({
    where: { id: req.params.id },
    select: { id: true, orderId: true },
  });
  if (!existing) throw new AppError(404, 'Delivery not found');

  const changes = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );

  const order = await prisma.order.update({
    where: { id: existing.orderId },
    data: changes,
  });

  await writeAudit({
    userId: req.user!.id,
    action: 'order.update',
    target: existing.orderId,
    details: { deliveryId: existing.id, ...changes },
  });

  res.json({ status: true, data: { order } });
});

// Append a manual timeline event. Status defaults to the current delivery status.
router.post('/deliveries/:id/events', async (req, res) => {
  const data = createEventSchema.parse(req.body);
  const existing = await prisma.delivery.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new AppError(404, 'Delivery not found');

  const event = await prisma.$transaction(async (tx) => {
    const created = await tx.deliveryEvent.create({
      data: {
        deliveryId: existing.id,
        status: data.status ?? existing.status,
        location: data.location ?? existing.currentLocation ?? null,
        note: data.note ?? null,
        createdById: req.user!.id,
        ...(data.createdAt ? { createdAt: data.createdAt } : {}),
      },
    });
    await syncDeliveryWithLatestEvent(tx, existing.id);
    return created;
  });

  await writeAudit({
    userId: req.user!.id,
    action: 'event.create',
    target: existing.id,
    details: {
      eventId: event.id,
      status: event.status,
      location: event.location,
      note: event.note,
      createdAt: event.createdAt,
    },
  });

  res.status(201).json({ status: true, data: event });
});

// Edit a timeline event (status/location/note).
router.patch('/deliveries/:id/events/:eventId', async (req, res) => {
  const data = patchEventSchema.parse(req.body);
  const event = await prisma.deliveryEvent.findFirst({
    where: { id: req.params.eventId, deliveryId: req.params.id },
  });
  if (!event) throw new AppError(404, 'Timeline event not found');

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.deliveryEvent.update({
      where: { id: event.id },
      data: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.location !== undefined ? { location: data.location } : {}),
        ...(data.note !== undefined ? { note: data.note } : {}),
        ...(data.createdAt !== undefined ? { createdAt: data.createdAt } : {}),
      },
      include: { createdBy: { select: { id: true, email: true } } },
    });
    await syncDeliveryWithLatestEvent(tx, req.params.id);
    return saved;
  });

  await writeAudit({
    userId: req.user!.id,
    action: 'event.update',
    target: req.params.id,
    details: {
      eventId: event.id,
      ...Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)),
    },
  });

  res.json({ status: true, data: updated });
});

// Delete a timeline event. The only remaining event cannot be removed.
router.delete('/deliveries/:id/events/:eventId', async (req, res) => {
  const event = await prisma.deliveryEvent.findFirst({
    where: { id: req.params.eventId, deliveryId: req.params.id },
  });
  if (!event) throw new AppError(404, 'Timeline event not found');

  const count = await prisma.deliveryEvent.count({ where: { deliveryId: req.params.id } });
  if (count <= 1) {
    throw new AppError(400, 'Cannot delete the only timeline event');
  }

  await prisma.$transaction(async (tx) => {
    await tx.deliveryEvent.delete({ where: { id: event.id } });
    await syncDeliveryWithLatestEvent(tx, req.params.id);
  });

  await writeAudit({
    userId: req.user!.id,
    action: 'event.delete',
    target: req.params.id,
    details: { eventId: event.id, status: event.status, location: event.location, note: event.note },
  });

  res.json({ status: true, message: 'Timeline event deleted' });
});

// Create a one-time invite (raw token returned once).
const inviteSchema = z.object({
  email: z.string().trim().email(),
  role: roleEnum.default('STAFF'),
});

router.post('/invites', async (req, res) => {
  const { email, role } = inviteSchema.parse(req.body);

  const rawToken = generateToken(32);
  const expiresAt = new Date(Date.now() + env.INVITE_TTL_HOURS * 60 * 60 * 1000);

  const invite = await prisma.invite.create({
    data: { tokenHash: sha256(rawToken), email, role, expiresAt },
  });

  await writeAudit({
    userId: req.user!.id,
    action: 'invite.create',
    target: invite.id,
    details: { email, role },
  });

  res.status(201).json({
    status: true,
    data: {
      id: invite.id,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt,
      token: rawToken,
    },
  });
});

// Audit log (most recent first).
router.get('/audit', async (req, res) => {
  const take = Math.min(Number(req.query.limit) || 100, 500);
  const logs = await prisma.auditLog.findMany({
    include: { user: { select: { id: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take,
  });
  res.json({ status: true, data: logs });
});

export default router;
