import { vi } from 'vitest';

// Messages go out after the answer, when a test may be over already. So no test sends any by itself: what is told, and to
// whom, is tested in messages.test.ts
vi.mock('@/server/notifications/later', () => ({ tellLater: vi.fn() }));
