import { Router } from 'express';
import prisma from '../lib/prisma';
import { AppError } from '../lib/errors';

const router = Router();

// Mask the middle digits of a phone number before exposing it publicly,
// keeping the first and last three digits so it stays recognisable.
function maskPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length <= 6) return raw.replace(/\d/g, '•');

  const total = digits.length;
  let seen = 0;
  return raw.replace(/\d/g, (digit) => {
    seen += 1;
    return seen <= 3 || seen > total - 3 ? digit : '•';
  });
}

// Public: returns only safe tracking fields for customers.
router.get('/:trackingNumber', async (req, res) => {
  const { trackingNumber } = req.params;

  const delivery = await prisma.delivery.findUnique({
    where: { trackingNumber },
    include: {
      order: true,
      events: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { status: true, location: true, note: true, createdAt: true },
      },
    },
  });

  if (!delivery) {
    throw new AppError(404, 'Tracking number not found');
  }

  const { order } = delivery;

  res.json({
    status: true,
    data: {
      trackingNumber: delivery.trackingNumber,
      status: delivery.status,
      currentLocation: delivery.currentLocation,
      eta: delivery.eta,
      sender: {
        name: order.senderName,
        phone: maskPhone(order.senderPhone),
        address: order.pickupAddress,
      },
      receiver: {
        name: order.receiverName,
        phone: maskPhone(order.receiverPhone),
        address: order.deliveryAddress,
        note: order.deliveryNote,
      },
      package: {
        description: order.packageDescription,
        type: order.packageType,
        quantity: order.quantity,
        weightKg: order.weightKg,
        serviceType: order.serviceType,
      },
      timeline: delivery.events.map((event) => ({
        status: event.status,
        location: event.location,
        note: event.note,
        date: event.createdAt,
      })),
    },
  });
});

export default router;
