import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// @testing-library/react checks globalThis.jest to flush its 0ms drain timer
// when Vitest fake timers are active.
(globalThis as Record<string, unknown>).jest = {
    advanceTimersByTime: vi.advanceTimersByTime.bind(vi),
};

afterEach(() => {
    cleanup();
});
