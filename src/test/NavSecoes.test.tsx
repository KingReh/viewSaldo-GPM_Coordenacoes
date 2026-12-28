import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NavSecoes } from '@/components/layout/NavSecoes';

describe('NavSecoes', () => {
  it.each([
    ['/', ['/guia', '/dashboard']],
    ['/dashboard', ['/', '/guia']],
    ['/guia', ['/', '/dashboard']],
  ])('em %s, mostra as outras seções', (tela, destinos) => {
    render(<MemoryRouter initialEntries={[tela]}><NavSecoes /></MemoryRouter>);
    expect(screen.getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(destinos);
  });
});
