# Detalhe do veículo com abastecimentos: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** mostrar consumo, previsão de saldo, abastecimentos e ajustes no detalhe de cada veículo.

**Architecture:** a leitura existente ganha um filtro opcional por placa. Um hook novo lê só a placa aberta e passa os dados por `montarPainel`, o mesmo cálculo do Dashboard. Uma seção nova, isolada, reúne os componentes já existentes dentro do modal.

**Tech Stack:** React, TypeScript, TanStack Query, Supabase, Tailwind, Recharts, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-detalhe-veiculo-abastecimentos-design.md`

## Global Constraints

- Sem mudanças no banco, no coletor, nos outros sites nem no visual do Dashboard.
- Textos em pt-BR; dias no fuso de Recife; espaçamentos em múltiplos de 8px (4px só em ajustes finos).
- Período inicial `30d`. Previsão exige 3 compras em 30 dias.
- Só começar depois que a outra sessão commitar `revisoes`/`atrasados`: as tarefas partem dessa versão.
- Commits direto na `main`, por caminho. Sem push.

## Review Focus

- Placa ainda não consultada na Neo: informar que não há histórico carregado, e não mostrar R$ 0 (Tarefa 2).
- Trocar de veículo com o modal montado: período volta a 30 dias e não aparecem dados do anterior (Tarefa 3).
- Saldo zerado: "Sem saldo", mesmo sem compras (Tarefa 1).
- Saldo oculto: sem previsão, recargas nem ajustes (Tarefa 2).
- Falha ao reler com dados já na tela: os dados permanecem (Tarefa 1).

---

### Tarefa 1: leitura e cálculos por placa

**Files:** Modify `src/lib/consumo.ts`, `src/lib/abastecimentos.ts` · Create `src/hooks/useAbastecimentosVeiculo.ts` · Test `src/test/consumo.test.ts`, `src/test/useAbastecimentosVeiculo.test.tsx`

**Interfaces — Produces:**
- `diasDeSaldo(saldo: number, compras: Abastecimento[], agora: Date): number | null` (extraída de `atencao`, que passa a usá-la)
- `ultimaRecarga(eventos: EventoSaldo[]): { em: string; valor: number } | null`
- `ehEquipamento(placa: string): boolean` (exportar)
- `buscarAbastecimentos(desde: Date, placa?: string): Promise<DadosAbastecimento>`: com placa, compras, eventos, cadastro e revisões usam `.eq`
- `useAbastecimentosVeiculo(veiculo: VehicleWithDetails, periodoId: PeriodoId): { detalhe: DetalheAbastecimentos | null; isLoading: boolean; isError: boolean }`
- `DetalheAbastecimentos = { painel: PainelAbastecimentos; diasRestantes: number | null; ultimaRecarga: { em: string; valor: number } | null; carregado: boolean }`; `carregado` é haver revisão da placa

- [ ] Testes que falham: `diasDeSaldo(3000, 3 compras de 300, agora)` = 100; com 2 compras = `null`; com saldo 0 = 0; compra de 31 dias atrás não conta; `ultimaRecarga` devolve a mais recente com `valor` = saldo − anterior e ignora quedas; o hook chama `buscar` com a placa, não consulta de novo ao trocar o período, expõe `carregado: false` sem revisão, devolve `isError` na falha inicial e mantém `detalhe` na falha posterior.
- [ ] Rodar `npx vitest run src/test/consumo.test.ts src/test/useAbastecimentosVeiculo.test.tsx`: falha por exportação inexistente.
- [ ] Implementar. Chave `['gpm-abastecimentos', placa]`, releitura a cada minuto; painel por `montarPainel(dados, [veiculo], [], periodo, agora)`.
- [ ] Rodar `npm test`: tudo passa, inclusive os testes atuais de `atencao`.
- [ ] Commit: `feat: leitura de abastecimentos por veículo`.

### Tarefa 2: seção de abastecimentos do veículo

**Files:** Create `src/components/dashboard/abastecimentos/Aviso.tsx` (movido de `PainelAbastecimentos.tsx`, com `INICIO_SALDOS`), `src/components/frota/AbastecimentosVeiculo.tsx` · Modify `ListaAbastecimentos.tsx`, `ListaAjustes.tsx`, `PainelAbastecimentos.tsx` · Test `src/test/AbastecimentosVeiculo.test.tsx`

**Interfaces — Consumes:** hook da Tarefa 1. **Produces:** `AbastecimentosVeiculo({ veiculo, ocultarSaldo }: { veiculo: VehicleWithDetails; ocultarSaldo: boolean })`; `ListaAbastecimentos` e `ListaAjustes` aceitam `doVeiculo?: boolean`. Na primeira, ele troca a coluna Placa por Preço/L e Km e o título por "Abastecimentos"; na segunda, omite a placa.

- [ ] Testes que falham, com `buscarAbastecimentos` simulado: "30 dias" começa pressionado; aparecem consumo, litros, preço médio e rendimento; `MAQ001` não tem "Rendimento"; previsão "≈ 100 dias de saldo", "Sem saldo" e "Sem estimativa"; última recarga com data e valor; `ocultarSaldo` remove previsão, recarga e ajustes; "Ajustes de crédito" só existe com itens; sem revisão mostra "O histórico deste veículo ainda não foi carregado" e nenhum indicador; falha mostra "Não foi possível carregar os abastecimentos"; compra mostra preço por litro e km.
- [ ] Rodar o arquivo de teste: falha por módulo inexistente.
- [ ] Implementar. Indicadores com `StatCard compact` em `grid-cols-2 lg:grid-cols-4`. `ocultarSaldo` também zera as recargas do gráfico.
- [ ] Rodar `npm test`: tudo passa.
- [ ] Commit: `feat: seção de abastecimentos do veículo`.

### Tarefa 3: encaixe no modal

**Files:** Modify `src/components/frota/VehicleDetailModal.tsx`, `README.md` · Test `src/test/VehicleDetailModal.test.tsx`

**Interfaces — Consumes:** `AbastecimentosVeiculo`.

- [ ] Testes que falham: o modal aberto mostra a seção antes de "Especificações"; com falha na leitura, placa, especificações e botão de manutenção continuam; ao trocar `vehicle` depois de escolher "7 dias", "30 dias" volta a ficar pressionado e a leitura usa a nova placa; fechado, não lê nada.
- [ ] Rodar o arquivo de teste: falha por ausência da seção.
- [ ] Implementar: `<AbastecimentosVeiculo key={vehicle.plate} …>` entre a manutenção e as especificações; `min-w-0` no corpo para a tabela não alargar o modal; altura do conjunto dentro da tela no celular; citar a novidade no README.
- [ ] Rodar `npm test`, `npm run build`, `npx eslint` nos arquivos alterados e `npx tsc --noEmit -p tsconfig.app.json` (só os 3 erros anteriores a este trabalho).
- [ ] Conferir no navegador, em 1280px e 375px: veículo com compras, máquina e saldo zerado; comparar o consumo de uma placa com o Dashboard no mesmo período.
- [ ] Commit: `feat: abastecimentos no detalhe do veículo`.
