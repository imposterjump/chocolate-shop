'use server';

import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { ok } from '@/lib/result';
import { db } from '../../db';
import { Device } from '../../rules/devices';
import { forgetTeamDevice, saveDevice } from '../../services/devices';
import { teamAction } from '../wire';

/** "Notify this device": it hears about every new order, as long as whoever asks for it belongs to the team. */
export const addDevice = teamAction('addDevice', 'staff', Device, async (device, { user }) => {
  await saveDevice(db, device, { userId: user.id }, await getLocale());
  return ok(undefined);
});

export const removeDevice = teamAction(
  'removeDevice',
  'staff',
  z.strictObject({ endpoint: Device.shape.endpoint }),
  async ({ endpoint }) => {
    await forgetTeamDevice(db, endpoint);
    return ok(undefined);
  },
);
