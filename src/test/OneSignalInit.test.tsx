import { act, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const registro = vi.hoisted(() => ({ usar: vi.fn() }));
vi.mock('@/hooks/useRegistroPush', () => ({ useRegistroPush: registro.usar }));

import OneSignalInit from '@/components/pwa/OneSignalInit';

afterEach(() => { vi.unstubAllEnvs(); delete window.OneSignalDeferred; });

it('entrega o SDK ao registro sem esperar a resposta ao convite', async () => {
  vi.stubEnv('VITE_ONESIGNAL_APP_ID', 'app');
  // Como no SDK real, uma classe com membros estáticos.
  class OneSignal {
    static User = { PushSubscription: {} };
    static Notifications = { permission: false };
    static Slidedown = { promptPush: () => new Promise<void>(() => {}) };
    static init = async () => {};
  }
  render(<OneSignalInit />);
  await act(async () => {
    void window.OneSignalDeferred![0](OneSignal);
    await Promise.resolve();
  });
  expect(registro.usar).toHaveBeenLastCalledWith(OneSignal);
});
