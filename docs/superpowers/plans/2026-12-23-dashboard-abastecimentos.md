# Dashboard com abastecimentos: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Coletar os abastecimentos de toda a frota e mostrá-los no Dashboard.

**Architecture:** Uma função do Supabase, acionada a cada minuto, consulta poucas placas por vez na API da Neo e grava em tabelas `gpm_*` próprias. O navegador lê essas tabelas e `gpm_saldo_eventos`; os cálculos ficam em funções puras.

**Tech Stack:** Supabase (Postgres 17, pg_cron, pg_net, Edge Functions em Deno), React, TypeScript, React Query 5, Recharts 2, date-fns 3, Vitest 3.

**Spec:** `docs/superpowers/specs/2026-12-23-dashboard-abastecimentos-design.md`

## Global Constraints

- Banco compartilhado por três sites: só acrescentar objetos `gpm_*`; nunca alterar nem gravar em `neo_*`, `gpm_saldo_*` ou `vehicle*`.
- Projeto Supabase: `xsavrqjqiqohqxcnrjes`. Unidade na Neo: `71`.
- Intervalo de 3 s entre chamadas à API; 429 encerra a execução; chave e URL nunca em log ou erro.
- Até 3 placas por execução, no máximo 1 carga inicial. Carga de 365 dias; revisão de 7 dias.
- Saldo baixo: menos de R$ 100. Km/l válido: de 1 a 60. Estimativa: 3 ou mais compras em 30 dias.
- Dias sempre no fuso de Recife (`-03:00`, sem horário de verão).
- Textos, comentários e commits em pt-BR. Commits na `main`; push só com confirmação do usuário.
- Sem dependências novas.

## Review Focus

1. Placa antiga, que a API só reconhece com hífen: usar a placa como a API a devolve (Tarefa 2).
2. Compra perto da meia-noite: contar no dia de Recife, não no UTC (Tarefa 4).
3. Falha na segunda página: não apagar compras já gravadas (Tarefa 2).
4. Duas quedas iguais e uma só compra: exatamente uma vira ajuste (Tarefa 4).
5. Veículo que saiu da frota: compras continuam no consumo da coordenação (Tarefa 5).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `supabase/migrations/20261224120000_gpm_abastecimentos.sql` | Tabelas, permissões, segredo e função de acionamento |
| `supabase/migrations/20261224130000_gpm_abastecimentos_agendar.sql` | Agendamento |
| `supabase/functions/gpm-coletar-abastecimentos/{tipos,normalizar,regras,neo,coleta,repositorio,index}.ts` | Coletor |
| `src/lib/periodo.ts` | Períodos e dias em Recife |
| `src/lib/consumo.ts` | Cálculos puros |
| `src/lib/abastecimentos.ts` | Leitura paginada |
| `src/hooks/useAbastecimentos.ts` | Carga, período e filtro |
| `src/components/dashboard/abastecimentos/*` | Blocos novos |

---

### Tarefa 1: Tabelas e segredo

**Files:** Create: `supabase/migrations/20261224120000_gpm_abastecimentos.sql`

**Interfaces — Produces:** as tabelas abaixo, `gpm_conferir_segredo(p_segredo text) → boolean` e `gpm_acionar_abastecimentos() → bigint`.

- [ ] **Passo 1: Escrever a migração**

```sql
create table public.gpm_abastecimentos (
  id bigint primary key,
  placa text not null,
  data_hora timestamptz not null,
  posto text, endereco text, bairro text, cidade text, uf text,
  lat numeric, lng numeric,
  combustivel text, litros numeric, valor numeric, preco_litro numeric,
  km integer, km_anterior integer,
  condutor text, cartao_final text, cartao_numero text, tipo_venda text,
  criado_em timestamptz not null default now()
);
create index gpm_abastecimentos_data_hora_idx on public.gpm_abastecimentos (data_hora desc);
create index gpm_abastecimentos_placa_data_hora_idx on public.gpm_abastecimentos (placa, data_hora desc);

create table public.gpm_abastecimento_placas (
  placa text primary key,
  placa_api text,               -- como a API a devolve (as antigas têm hífen)
  carga_em timestamptz,         -- nulo: aguarda a carga inicial
  revisado_em timestamptz,
  erro text,
  proxima_tentativa_em timestamptz
);

create table public.gpm_abastecimento_coleta (
  id smallint primary key default 1 check (id = 1),
  ok boolean, verificado_em timestamptz, ultimo_sucesso_em timestamptz,
  erro text, executando_ate timestamptz,
  placas_pendentes integer
);
insert into public.gpm_abastecimento_coleta (id) values (1);
```

Completar o arquivo com:
- RLS ligado nas três tabelas; política de `select` para `anon, authenticated` em `gpm_abastecimentos` e `gpm_abastecimento_coleta`.
- `revoke all` de `anon, authenticated` nas três e `grant select` só nas duas públicas; `grant all` para `service_role`.
- Segredo `gpm_abastecimentos_segredo` no cofre, com `gen_random_uuid()::text || gen_random_uuid()::text`, criado só se não existir.
- `gpm_conferir_segredo`: igual a `neo_conferir_segredo` (`sql`, `stable`, `security definer`, `search_path = ''`), lendo o segredo novo. Execução só para `service_role`.
- `gpm_acionar_abastecimentos`: `net.http_post` para `/functions/v1/gpm-coletar-abastecimentos`, cabeçalho `x-gpm-segredo`, `timeout_milliseconds := 120000`. Execução revogada de `public, anon, authenticated, service_role`.
- Comentário final com os comandos para desfazer.

- [ ] **Passo 2: Aplicar** com `apply_migration`, nome `gpm_abastecimentos`. Renomear o arquivo local se o Supabase registrar outra versão.

- [ ] **Passo 3: Conferir**

```sql
select has_table_privilege('anon','public.gpm_abastecimentos','select') le,
       has_table_privilege('anon','public.gpm_abastecimentos','insert') grava,
       has_table_privilege('anon','public.gpm_abastecimento_placas','select') le_controle,
       has_function_privilege('anon','public.gpm_conferir_segredo(text)','execute') confere,
       has_function_privilege('anon','public.gpm_acionar_abastecimentos()','execute') aciona;
```
Esperado: `true, false, false, false, false`.

- [ ] **Passo 4: Commit** `feat: tabelas de abastecimentos da frota`

---

### Tarefa 2: Regras e coleta

**Files:**
- Create: `supabase/functions/gpm-coletar-abastecimentos/{tipos,normalizar,regras,neo,coleta}.ts`
- Test: `src/test/coletorAbastecimentos.test.ts` (importa por caminho relativo, com extensão `.ts`)

**Interfaces — Produces:**

```ts
// tipos.ts
export type Bruto = Record<string, unknown>;
export interface Abastecimento { id: number; placa: string; data_hora: string; posto: string | null; endereco: string | null;
  bairro: string | null; cidade: string | null; uf: string | null; lat: number | null; lng: number | null;
  combustivel: string | null; litros: number | null; valor: number | null; preco_litro: number | null;
  km: number | null; km_anterior: number | null; condutor: string | null; cartao_final: string | null;
  cartao_numero: string | null; tipo_venda: string | null }
export interface Controle { placa: string; placa_api: string | null; carga_em: string | null; revisado_em: string | null;
  erro: string | null; proxima_tentativa_em: string | null }
export interface Queda { placa: string; em: string }
export interface Repositorio {
  reservar(agora: Date, ate: Date): Promise<boolean>;
  neoOcupadoAte(): Promise<string | null>;           // neo_coleta.executando_ate
  lerPlacas(): Promise<string[]>;                    // neo_disponiveis
  lerControle(): Promise<Controle[]>;
  lerQuedas(desde: Date): Promise<Queda[]>;          // a mais recente de cada placa
  lerAbastecimentos(placa: string, de: string, ate: string): Promise<Abastecimento[]>;
  gravarAbastecimentos(gravar: Abastecimento[], apagarIds: number[]): Promise<void>;
  gravarControle(linhas: Controle[]): Promise<void>;
  concluir(campos: { ok: boolean; erro: string | null; verificado_em: string; ultimo_sucesso_em?: string; placas_pendentes?: number }): Promise<void>; // também libera a vez
}
// normalizar.ts
export class ErroDados extends Error {}
export function placa(v: unknown): string;
export function abastecimento(bruto: Bruto): Abastecimento;
export function dataRecife(d: Date): string;         // 'AAAA-MM-DD'
// regras.ts
export function escolherPlacas(placas: string[], controle: Controle[], quedas: Queda[], agora: Date): string[];
export function inicioDaJanela(c: Controle | undefined, agora: Date): string;
export function diferencas(existentes: Abastecimento[], novos: Abastecimento[]): { gravar: Abastecimento[]; apagarIds: number[] };
// neo.ts
export class ErroNeo extends Error { limite: boolean }  // limite = true no 429
export interface Cliente { veiculos(unidade: string): Promise<Bruto[]>; abastecimentos(placaApi: string, inicio: string, fim: string): Promise<Bruto[]> }
export function criarCliente(o: { codigo: string; chave: string; prazo: number; buscar?: (url: string) => Promise<{ status: number; texto: string }>;
  dormir?: (ms: number) => Promise<void>; agora?: () => number }): Cliente;
export function mascarar(mensagem: string, chave: string): string;
// coleta.ts
export type Resultado = { situacao: 'ok' | 'ocupado' | 'cedeu' | 'erro'; placas: string[]; gravados: number; apagados: number; erro?: string };
export function executar(d: { repo: Repositorio; cliente: Cliente; chave: string; agora: () => Date; dormir: (ms: number) => Promise<void> }): Promise<Resultado>;
```

- [ ] **Passo 1: Escrever os testes de regras.** Com `agora = 2026-12-23T12:00:00Z`:
  - `queda recente vem antes da carga e do rodízio`: placas A (revisada há 1 min, queda há 3 min), B (sem carga), C (revisada há 2 h), D (há 1 h) → `['A','B','C']`.
  - `só uma carga por execução`: B e E sem controle, C e D em dia → `['B','C','D']`.
  - `queda já conferida não repete`: queda às 11:50, revisão às 11:57 → não entra pela queda. Revisão às 11:55 → entra.
  - `placa em espera fica fora`: `proxima_tentativa_em` futura → ausente.
  - `placa fora de neo_disponiveis não é consultada`.
  - `janela`: sem carga → `'2025-12-23'`; revisada hoje → `'2026-12-16'`; revisada em 13/12 → `'2026-12-06'`.
  - `diferencas`: compra igual com `data_hora` em UTC e em `-03:00` → nada a gravar; valor corrigido → grava; ausente → `apagarIds`; id repetido com conteúdo diferente → `ErroDados`.

- [ ] **Passo 2: Escrever os testes de normalização e cliente**
  - `'1.234,56'` litros → `1234.56`; `'09/10/2026'` com `'23:30:00'` → `'2026-10-09T23:30:00-03:00'`; `'None'` → `null`; km `'0'` → `null`; 31/02 → `ErroDados`.
  - condutor `'JOSE DA SILVA'` → `'Jose da Silva'`; cartão `'1234 5678'` → número `'12345678'`, final `'5678'`.
  - duas páginas são unidas, com 3.000 ms de pausa entre as chamadas.
  - 429 → `ErroNeo` com `limite === true` e uma única chamada.
  - erro de rede que cite a URL não contém a chave nem `https://`.
  - prazo vencido → nenhuma chamada.

- [ ] **Passo 3: Escrever os testes de `executar`**, com repositório e cliente falsos
  - `usa a placa como a API devolve`: `neo_disponiveis` tem `KII8770`, a API devolve `KII-8770` → consulta com `'KII-8770'` e grava `placa: 'KII8770'`.
  - `veiculos só é chamado quando falta placa_api`.
  - `falha na segunda página não apaga nem grava`; a placa recebe `erro` e `proxima_tentativa_em` 10 minutos depois; as demais placas continuam.
  - `429 encerra`: as placas seguintes não são consultadas e nenhuma recebe espera.
  - `cede a vez`: `neoOcupadoAte` sempre futuro → `'cedeu'`, zero chamadas e vez liberada.
  - `vez ocupada`: `reservar` falso → `'ocupado'`, sem chamar `concluir`.
  - `placas_pendentes` conta as placas ainda sem `carga_em`.

- [ ] **Passo 4: Rodar** `npx vitest run src/test/coletorAbastecimentos.test.ts`. Esperado: FAIL, módulos inexistentes.

- [ ] **Passo 5: Implementar os cinco arquivos.** Decisões:
  - `normalizar.ts`, `diferencas` e o cliente seguem a função publicada `neo-coletar` (ler com `get_edge_function`), que já conhece os formatos, a paginação (`total_paginas`) e os endereços da API. Diferenças: 429 não é repetido e o tempo limite por chamada é de 15 s.
  - Queda pendente: `revisado_em` nulo ou anterior a `queda.em + 6 min`. `lerQuedas` recebe `agora - 1 h`.
  - Empates e rodízio: `revisado_em` mais antigo primeiro, depois ordem alfabética.
  - Ordem de `executar`: reservar por 120 s; dormir 8 s, para `neo-coletar` reservar a vez dele; reler `neoOcupadoAte` a cada 3 s até 35 s do início; depois, coletar.
  - Placa que a API não devolver em `veiculos`: erro `'placa ausente na Neo'` e espera de 1 h.
  - Toda leitura da API de uma placa termina antes da primeira gravação dela.
  - Sucesso da placa: `revisado_em = agora`, `carga_em` preenchida se nula, erro e espera limpos.
  - `ultimo_sucesso_em` só avança se ao menos uma placa foi revisada.

- [ ] **Passo 6: Rodar** o mesmo comando. Esperado: PASS.
- [ ] **Passo 7: Commit** `feat: regras da coleta de abastecimentos da frota`

---

### Tarefa 3: Publicar o coletor

**Files:**
- Create: `supabase/functions/gpm-coletar-abastecimentos/{repositorio,index}.ts`, `supabase/migrations/20261224130000_gpm_abastecimentos_agendar.sql`
- Modify: `supabase/config.toml` (`[functions.gpm-coletar-abastecimentos]`, `verify_jwt = false`)

**Interfaces:** Consumes: `Repositorio`, `criarCliente`, `executar` (Tarefa 2) e o banco (Tarefa 1). Produces: tabelas preenchidas.

- [ ] **Passo 1: Implementar `criarRepositorio(sb: SupabaseClient): Repositorio`.** `reservar` é um único `update` condicionado a `executando_ate` nulo ou vencido. Leituras paginadas de 1.000 em 1.000, com ordem estável.
- [ ] **Passo 2: Implementar `index.ts`.** Só `POST`; 401 sem `x-gpm-segredo` válido; usa `SISATEC_CODIGO` e `SISATEC_KEY`; prazo de 50 s; registra uma linha JSON com o resultado e a duração; 500 em `'erro'`, 200 nos demais.
- [ ] **Passo 3: Publicar** com `deploy_edge_function` (`verify_jwt: false`).
- [ ] **Passo 4: Conferir a recusa:** `curl -s -o /dev/null -w '%{http_code}' -X POST https://xsavrqjqiqohqxcnrjes.supabase.co/functions/v1/gpm-coletar-abastecimentos`. Esperado: `401`.
- [ ] **Passo 5: Uma execução manual:** `select public.gpm_acionar_abastecimentos();`. Após 1 minuto, `gpm_abastecimento_coleta` deve ter `ok = true` e `erro` nulo. Em erro, parar e corrigir antes de agendar.
- [ ] **Passo 6: Aplicar a migração do agendamento:** `cron.schedule('gpm-coletar-abastecimentos', '* * * * *', $$select public.gpm_acionar_abastecimentos()$$)`, com o `unschedule` em comentário.
- [ ] **Passo 7: Acompanhar.** Aos 10 minutos e ao fim da carga, `neo_coleta.ok` deve ser `true` e `ultimo_sucesso_em` ter menos de 5 minutos. Se `neo_coleta.erro` citar limite de requisições, executar `select cron.unschedule('gpm-coletar-abastecimentos');` e avisar o usuário.
- [ ] **Passo 8: Conferir com o Frota Sul**, quando `placas_pendentes = 0`:

```sql
select count(*) filter (where g.id is null) faltam,
       count(*) filter (where g.id is not null and (g.valor, g.litros, g.data_hora) is distinct from (n.valor, n.litros, n.data_hora)) diferem
from neo_abastecimentos n left join gpm_abastecimentos g using (id)
where n.data_hora < now() - interval '2 hours';
```
Esperado: `0, 0`.

- [ ] **Passo 9: Commit** `feat: coletor de abastecimentos da frota`

---

### Tarefa 4: Períodos e cálculos

**Files:** Create: `src/lib/periodo.ts`, `src/lib/consumo.ts` · Test: `src/test/periodo.test.ts`, `src/test/consumo.test.ts`

**Interfaces — Produces:**

```ts
// periodo.ts
export type PeriodoId = '7d' | '30d' | 'mes' | 'mes-anterior';
export interface Periodo { id: PeriodoId; rotulo: string; inicio: Date; fim: Date }  // inicio <= x < fim
export const PERIODOS: { id: PeriodoId; rotulo: string }[];  // 7 dias, 30 dias, Mês atual, Mês anterior
export function diaRecife(d: Date | string): string;         // 'AAAA-MM-DD'
export function criarPeriodo(id: PeriodoId, agora: Date): Periodo;
export function inicioDaLeitura(agora: Date): Date;          // cobre todos os períodos e os 30 dias, com 1 dia de folga
// consumo.ts
export interface Abastecimento { id: number; placa: string; data_hora: string; posto: string | null; cidade: string | null;
  combustivel: string | null; litros: number | null; valor: number | null; preco_litro: number | null;
  km: number | null; km_anterior: number | null; condutor: string | null; cartao_numero: string | null }
export interface EventoSaldo { id: number; placa: string; em: string; saldo_anterior: number; saldo: number }
export interface Ajuste { id: number; placa: string; em: string; valor: number; saldo: number }
export interface Totais { consumo: number; litros: number; precoMedio: number | null; compras: number }
export interface PorDia { dia: string; consumo: number; recarregado: number }
export interface Grupo { nome: string; cor?: string; consumo: number; litros: number; compras: number }
export interface GrupoPreco { nome: string; combustivel: string; consumo: number; compras: number; precoMedio: number | null }
export interface Rendimento { placa: string; kmPorLitro: number; km: number; litros: number }
export interface Atencao { placa: string; saldo: number; ultimaRecarga: string | null; diasRestantes: number | null }
export function totais(a: Abastecimento[]): Totais;
export function recarregado(e: EventoSaldo[]): number;
export function porDia(a: Abastecimento[], e: EventoSaldo[], p: Periodo, agora: Date): PorDia[];
export function porChave(a: Abastecimento[], chave: (x: Abastecimento) => { nome: string; cor?: string }): Grupo[];
export function porPosto(a: Abastecimento[]): GrupoPreco[];
export function porCombustivel(a: Abastecimento[]): GrupoPreco[];
export function rendimento(a: Abastecimento[]): Rendimento[];
export function ajustes(e: EventoSaldo[], a: Abastecimento[], placasCarregadas: Set<string>, agora: Date): Ajuste[];
export function atencao(saldos: { placa: string; saldo: number }[], a: Abastecimento[], e: EventoSaldo[], agora: Date): Atencao[];
```

- [ ] **Passo 1: Escrever `periodo.test.ts`**

```ts
const agora = new Date('2026-12-24T01:30:00Z'); // 23/12, 22:30 em Recife
expect(diaRecife(agora)).toBe('2026-12-23');
expect(criarPeriodo('mes', agora).inicio.toISOString()).toBe('2026-12-01T03:00:00.000Z');
expect(criarPeriodo('mes', agora).fim.toISOString()).toBe('2026-12-24T03:00:00.000Z');
expect(criarPeriodo('7d', agora).inicio.toISOString()).toBe('2026-12-17T03:00:00.000Z');
const janeiro = criarPeriodo('mes-anterior', new Date('2027-01-05T12:00:00Z'));
expect(janeiro.inicio.toISOString()).toBe('2026-12-01T03:00:00.000Z');
expect(janeiro.fim.toISOString()).toBe('2027-01-01T03:00:00.000Z');
expect(inicioDaLeitura(new Date('2027-03-01T12:00:00Z')).toISOString()).toBe('2027-01-29T03:00:00.000Z');
```

- [ ] **Passo 2: Escrever `consumo.test.ts`**
  - `totais`: R$ 300 / 50 L e R$ 100 / 10 L → consumo `400`, litros `60`, preço médio ≈ `6.667`; lista vazia → `precoMedio` `null`.
  - `preço ignora compra sem litros`: soma mais uma de R$ 90 e `litros: null` → consumo `490`, mesmo preço médio.
  - `porDia`: compra às `2026-12-24T01:00:00Z` cai em `2026-12-23`; dias sem movimento aparecem com zero; dias futuros não aparecem.
  - `recarregado`: 100→400 e 400→100 → `300`.
  - `porPosto`: mesmo posto com diesel e gasolina → duas linhas.
  - `rendimento`: 500 km / 50 L e 13.000 km / 1 L → `10`; `GER0003` e `MAQ0005` → ausentes; `km` nulo → ignorado.
  - `ajustes`: queda de 300 com compra de 300 dois minutos antes → nenhum. Duas quedas de 300 e uma compra → um ajuste, o da queda mais distante da compra. Queda há 5 minutos → nenhum. Placa não carregada → nenhum. Compra de outra placa → não explica.
  - `atencao`: saldo 100 fica fora e 99,99 entra; ordem crescente; saldo 60 com 3 compras somando R$ 900 em 30 dias → `2` dias; com 2 compras → `null`; saldo zero → `0`.

- [ ] **Passo 3: Rodar** `npx vitest run src/test/periodo.test.ts src/test/consumo.test.ts`. Esperado: FAIL.

- [ ] **Passo 4: Implementar.** Regras não determinadas pelos testes:
  - Listas agrupadas em ordem decrescente de consumo; rendimento, do maior para o menor.
  - Compra explica queda se for da mesma placa, com diferença de valor menor que R$ 0,02 e `data_hora` entre `em − 3 h` e `em + 10 min`. Formar todos os pares possíveis, ordenar pela distância no tempo e aceitar cada par cuja queda e compra estejam livres.
  - Dias restantes: `Math.floor(saldo / (consumo de 30 dias / 30))`; saldo zero é sempre `0`.

- [ ] **Passo 5: Rodar** o mesmo comando. Esperado: PASS.
- [ ] **Passo 6: Commit** `feat: cálculos de consumo e ajustes de crédito`

---

### Tarefa 5: Leitura e hook

**Files:**
- Create: `src/lib/abastecimentos.ts`, `src/hooks/useAbastecimentos.ts`
- Modify: `src/integrations/supabase/types.ts` (tabelas `gpm_abastecimentos`, `gpm_abastecimento_coleta`, `gpm_saldo_eventos`), `src/lib/neoFleet.ts`, `src/types/vehicle.ts`, `src/hooks/useDashboardData.ts`
- Test: `src/test/useAbastecimentos.test.tsx`, `src/test/neoFleet.test.ts`

**Interfaces:** Consumes: Tarefa 4 e `useVehicles`. Produces:

```ts
// abastecimentos.ts
export async function lerTudo<T>(pagina: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>, tamanho = 1000): Promise<T[]>;
export interface DadosAbastecimento { compras: Abastecimento[]; eventos: EventoSaldo[];
  coordenacaoPorPlaca: Record<string, { id: string; nome: string; cor: string }>;
  coleta: { ultimoSucessoEm: string | null; pendentes: number | null } }
export async function buscarAbastecimentos(desde: Date): Promise<DadosAbastecimento>;
// useAbastecimentos.ts
export interface PainelAbastecimentos { periodo: Periodo; totais: Totais; recarregado: number; saldoTotal: number; saldoBaixo: number;
  porDia: PorDia[]; porCoordenacao: Grupo[]; porVeiculo: Grupo[]; porPosto: GrupoPreco[]; porCombustivel: GrupoPreco[];
  rendimento: Rendimento[]; atencao: Atencao[]; ajustes: Ajuste[]; compras: Abastecimento[];
  coordenacaoPorPlaca: Record<string, { id: string; nome: string; cor: string }>;
  pendentes: number; desatualizado: boolean }
export function useAbastecimentos(selectedCoordinations: string[], periodoId: PeriodoId):
  { painel: PainelAbastecimentos | null; isLoading: boolean; isError: boolean };
// vehicle.ts: VehicleData ganha  year: string | null
// useDashboardData.ts: DashboardData ganha  byYear: NameCount[]
```

- [ ] **Passo 1: Escrever os testes**
  - `lerTudo`: 1.000 linhas e depois 5 → 1.005 linhas, com faixas `[0, 999]` e `[1000, 1999]`; erro → lança.
  - `filtro inclui veículo que saiu da frota`: placa com compra e cadastro, fora de `neo_disponiveis` → entra no consumo da coordenação selecionada.
  - `placa sem cadastro` → grupo `'Sem coordenação'`, e fica fora quando há filtro.
  - `trocar o período não faz nova consulta`.
  - `desatualizado`: último sucesso há 31 min → `true`; há 29 min → `false`.
  - `ajuste de veículo sem compras`: queda de R$ 41.633 em placa sem nenhuma compra → vira ajuste com `pendentes` 0 e não é classificada com `pendentes` 3 ou `null`.
  - `erro na leitura` → `isError: true` e `painel: null`.
  - `montarFrota` leva `ano` para `year`; `'2026/2027'` conta como `2026` em `byYear`, ausente como `'Não informado'`, em ordem de ano.

- [ ] **Passo 2: Rodar** `npx vitest run src/test/useAbastecimentos.test.tsx src/test/neoFleet.test.ts`. Esperado: FAIL.
- [ ] **Passo 3: Implementar.** Chave `['gpm-abastecimentos']`, `refetchInterval` de 60 s, leitura única desde `inicioDaLeitura(agora)` e filtros em memória. Compras por `data_hora` e `id` decrescentes. Saldos vêm de `useVehicles().allVehicles`. Ajustes são calculados com toda a leitura e só depois recortados pelo período. `placasCarregadas`: com `pendentes === 0`, todas as placas dos eventos; senão, só as que têm compra na leitura. Sem banco configurado, listas vazias. Incluir `year` nos dados de demonstração.
- [ ] **Passo 4: Rodar** `npm test`. Esperado: PASS em todos.
- [ ] **Passo 5: Commit** `feat: leitura dos abastecimentos no painel`

---

### Tarefa 6: Blocos do Dashboard

Usar as skills `dataviz`, `resposividade-premium` e `8px` antes de escrever os componentes.

**Files:**
- Create em `src/components/dashboard/abastecimentos/`: `PainelAbastecimentos.tsx`, `SeletorPeriodo.tsx`, `ConsumoDiarioChart.tsx`, `RankingChart.tsx`, `VeiculosAtencao.tsx`, `ListaAbastecimentos.tsx`
- Modify: `src/pages/Dashboard.tsx`
- Test: `src/test/PainelAbastecimentos.test.tsx`

**Interfaces:** Consumes: `useAbastecimentos`, `StatCard`, `DetailTable`. Produces:

```tsx
export function PainelAbastecimentos(p: { painel: PainelAbastecimentos | null; isLoading: boolean; isError: boolean;
  porAno: { name: string; count: number }[]; periodoId: PeriodoId; onPeriodo: (id: PeriodoId) => void }): JSX.Element;
export function RankingChart(p: { titulo: string; dados: { nome: string; valor: number; cor?: string; detalhe?: string }[];
  formatar: (v: number) => string }): JSX.Element;  // 10 primeiros
```

- [ ] **Passo 1: Escrever os testes**
  - `isError` → `'Não foi possível carregar os abastecimentos'`; o seletor continua visível.
  - `pendentes: 12` → `'Histórico em carregamento: faltam 12 veículos'`; `1` → `'falta 1 veículo'`.
  - sem compras → `'Nenhum abastecimento no período'`.
  - `desatualizado` → `'Abastecimentos desatualizados'`.
  - compra mostra placa, posto, condutor e número do cartão.
  - clicar em `'7 dias'` chama `onPeriodo('7d')`; o botão ativo tem `aria-pressed="true"`.
  - período iniciado antes de 26/11/2026 → `'Recargas e ajustes disponíveis desde 26/11/2026'`.

- [ ] **Passo 2: Rodar** `npx vitest run src/test/PainelAbastecimentos.test.tsx`. Esperado: FAIL.
- [ ] **Passo 3: Implementar.** Ordem e conteúdo dos blocos conforme o esboço da spec, acima dos `StatCard` atuais e dentro de `glass-panel rounded-2xl`. Período inicial `'mes'`. Lista com 20 compras e botão "Mostrar mais"; cartões abaixo de `md`, tabela a partir daí. Gráficos novos com `data-chart-export`.
- [ ] **Passo 4: Rodar** `npm test`, `npm run build` e `npx tsc -p tsconfig.app.json --noEmit`. Esperado: sem erros novos.
- [ ] **Passo 5: Conferir no navegador** com `npm run dev`, em 375, 768 e 1440 px, nos temas claro e escuro: sem rolagem horizontal da página, filtro e período funcionando.
- [ ] **Passo 6: Commit** `feat: abastecimentos no Dashboard`

---

### Tarefa 7: Exportação e documentação

**Files:** Modify: `src/lib/dashboardExport.ts`, `src/pages/Dashboard.tsx`, `README.md` · Test: `src/test/dashboardExport.test.ts`

**Interfaces:** Consumes: `PainelAbastecimentos` (tipo da Tarefa 5). Produces: `ExportOptions.abastecimentos?: PainelAbastecimentos | null` e `export function buildWorkbook(opts: ExportOptions): XLSX.WorkBook`.

- [ ] **Passo 1: Escrever os testes**
  - com painel: a pasta tem as abas `'Consumo'`, `'Abastecimentos'` e `'Ajustes de Crédito'`; `'Abastecimentos'` traz condutor e cartão, e o cartão é célula de texto (`t === 's'`), para o Excel não arredondar.
  - valores e litros são células numéricas (`t === 'n'`).
  - sem painel: as 8 abas atuais, sem as novas.
- [ ] **Passo 2: Rodar** `npx vitest run src/test/dashboardExport.test.ts`. Esperado: FAIL.
- [ ] **Passo 3: Implementar.** Colunas de abastecimentos: Data, Placa, Coordenação, Combustível, Litros, Valor (R$), Preço/L (R$), Posto, Cidade, KM, Condutor, Cartão. Ajustes: Data, Placa, Coordenação, Valor (R$), Saldo após (R$). O PDF ganha as mesmas três seções em páginas próprias. Se a leitura falhou, exportar sem elas e avisar com `toast.warning('Exportado sem os abastecimentos, que não puderam ser carregados')`.
- [ ] **Passo 4: Atualizar o README:** origem dos dados, blocos novos, como desligar o coletor e o aviso de que condutor e cartão são públicos.
- [ ] **Passo 5: Rodar** `npm test` e `npm run build`. Esperado: PASS e build sem erros. Abrir um XLSX e um PDF reais.
- [ ] **Passo 6: Commit** `feat: abastecimentos na exportação do Dashboard`
- [ ] **Passo 7: Pedir confirmação ao usuário** antes do push, que publica o site.
