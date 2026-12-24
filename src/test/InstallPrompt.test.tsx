import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import InstallPrompt from '@/components/pwa/InstallPrompt';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('no iPhone, explica que os avisos dependem da instalação', () => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)');
  render(<InstallPrompt />);
  act(() => { vi.advanceTimersByTime(3000); });
  expect(screen.getByText('No iPhone, os avisos só funcionam com o painel instalado na Tela de Início.')).toBeInTheDocument();
});
