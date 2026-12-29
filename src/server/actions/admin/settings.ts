'use server';

import { refresh } from 'next/cache';
import { ok } from '@/lib/result';
import { SettingsInput } from '@/lib/settings';
import { db } from '../../db';
import * as settings from '../../services/settings';
import { teamAction } from '../wire';

export const saveSettings = teamAction('saveSettings', 'owner', SettingsInput, async (input) => {
  await settings.saveSettings(db, input);
  refresh();
  return ok(undefined);
});
