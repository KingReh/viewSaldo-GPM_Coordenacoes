import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NavSecoes } from '@/components/layout/NavSecoes';

describe('NavSecoes', () => {
  it.each(['/', '/guia', '/dashboard'])('em %s, mostra as três seções e destaca só a atual, que some no topo', (tela) => {
    render(<MemoryRouter initialEntries={[tela]}><NavSecoes /></MemoryRouter>);
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/', '/guia', '/dashboard']);
    const atuais = links.filter((l) => l.getAttribute('aria-current') === 'page');
    expect(atuais.map((l) => l.getAttribute('href'))).toEqual([tela]);
    expect(links.filter((l) => l.classList.contains('hidden'))).toEqual(atuais);
    expect(atuais[0]).toHaveClass('lg:flex');
  });
});
