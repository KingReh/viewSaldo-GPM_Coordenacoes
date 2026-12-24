import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SyncStatus } from '@/components/layout/SyncStatus';

describe('SyncStatus', () => {
  it('mostra online e o horário da última coleta', () => {
    const agora = new Date();
    agora.setHours(9, 5);
    render(<SyncStatus isSynced lastUpdated={agora} />);
    expect(screen.getByText('VOCÊ ESTÁ ONLINE')).toBeInTheDocument();
    expect(screen.getByText('Atualizado às 09:05')).toBeInTheDocument();
  });

  it('avisa que os saldos estão desatualizados, em vez de dizer que está online', () => {
    render(<SyncStatus isSynced isOutdated lastUpdated={new Date()} />);
    expect(screen.getByText('SALDOS DESATUALIZADOS')).toBeInTheDocument();
    expect(screen.queryByText('VOCÊ ESTÁ ONLINE')).not.toBeInTheDocument();
  });
});
