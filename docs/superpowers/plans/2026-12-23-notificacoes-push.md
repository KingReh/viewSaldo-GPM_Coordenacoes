# Notificações push por coordenação: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** avisar abastecimentos, recargas e estornos a cada aparelho, só dos veículos das coordenações marcadas nele.

**Architecture:** o banco registra cada operação uma vez em `gpm_notificacoes`. A função `gpm-notificar`, chamada a cada minuto, aplica filtro e agrupamento, grava os envios com destinatários e chave de idempotência e só então chama a OneSignal. O painel registra a inscrição e o seletor por uma função do banco e abre o veículo indicado no link do aviso.

**Tech Stack:** Supabase (Postgres 17, pg_cron, pg_net, Edge Functions em Deno), OneSignal, React, TypeScript, Vitest; PGlite (nova, só de desenvolvimento) para testar o SQL sem Docker.

**Spec:** `docs/superpowers/specs/2026-12-23-notificacoes-push-design.md`

## Global Constraints

- Banco compartilhado por três sites: só criar objetos `gpm_*`. Não alterar `neo_*`, `gpm_saldo_*`, `neo-notificar` nem os outros sites.
- App OneSignal `18bb0c47-0bc7-4b2e-8e62-95207f14a59a`; chave só no segredo `ONESIGNAL_GPM_REST_API_KEY`, nunca em código, log ou conversa.
- Não mudar domínio, caminho, escopo nem conteúdo de `public/OneSignalSDKWorker.js`. Não criar, apagar nem alterar inscrições na OneSignal.
- Agrupar 3 min · lote a partir de 3 cartões · 8 linhas · silêncio 22:00–06:00 de Recife (UTC−3 fixo) · abastecimento vale 24 h · retenção: libera com revisão 6 min após o aumento, ou aos 20 min · 8 avisos por aparelho em 15 min · 5 tentativas (esperas de 2, 5, 10 e 30 min) · histórico de 90 dias.
- Textos em pt-BR, exatamente como na tabela "Os avisos" do desenho. Sem condutor nem cartão.
- Commits na `main`, por caminho. **Push, migration, publicação de função, segredo e envio real só com confirmação do usuário (Tarefa 8).**
- Funções puras não importam nada de Deno, para o Vitest rodá-las.

## Review Focus

- Aparelho cuja única coordenação foi excluída do cadastro: não recebe nada, em vez de toda a frota (Tarefas 2 e 4).
- Compra de GNV: quantidade em m³, não em litros (Tarefa 1).
- Compra às 23h30 de Recife: a data do estorno é a do dia local, não a de UTC (Tarefa 1).
- Queda da função depois de a OneSignal aceitar e antes de gravar: a repetição usa a mesma chave e o mesmo corpo (Tarefa 3).
- Inscrição cujo ID só fica disponível depois da abertura: é registrada quando aparecer (Tarefa 6).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `supabase/functions/gpm-notificar/tipos.ts`, `config.ts` | Tipos e constantes |
| `…/texto.ts` | Textos e links |
| `…/regras.ts` | Silêncio, retenção, filtro, agrupamento |
| `…/onesignal.ts` | Uma chamada de envio e a leitura da resposta |
| `…/envio.ts` | Uma passada: colher, planejar, gravar, enviar |
| `…/repositorio.ts`, `index.ts` | Banco e entrada HTTP |
| `supabase/migrations/20261224024719_gpm_notificacoes.sql` | Tabelas, gatilhos e funções |
| `supabase/migrations/20261224025416_gpm_notificacoes_agendar.sql` | Agendamentos |
| `supabase/migrations/20261224122000_gpm_desligar_aviso_antigo.sql` | Só na ativação |
| `src/lib/push.ts`, `src/hooks/useRegistroPush.ts` | Registro do aparelho |
| `src/lib/linkAviso.ts`, `src/components/frota/VeiculoDoAviso.tsx` | Abertura pelo toque |

---

### Tarefa 1: tipos e textos

**Files:** Create `supabase/functions/gpm-notificar/{tipos,config,texto}.ts` · Test `src/test/notificacoesTexto.test.ts`

**Interfaces — Produces:**

```ts
export type Tipo = 'abastecimento' | 'recarga' | 'estorno';
export type Compra = { placa: string; valor: number | null; litros: number | null; combustivel: string | null;
  posto: string | null; cidade: string | null; data_hora: string };
export type Recarga = { placa: string; valor: number; saldo: number; em: string; compra_id: number | null };
type Base = { id: number; chave: string; criado_em: string };
export type Notificacao = Base & (
  | { tipo: 'abastecimento' | 'estorno'; payload: Compra } | { tipo: 'recarga'; payload: Recarga });
export type Mensagem = { titulo: string; corpo: string; url: string; topico: string };
// texto.ts
deAbastecimento(id: string, c: Compra): Mensagem
deEstorno(id: string, c: Compra): Mensagem
deRecarga(r: Recarga): Mensagem
deLote(rs: Recarga[]): Mensagem   // recebe um item por placa
```

`chave` é o id da compra (abastecimento e estorno) ou o id de `gpm_saldo_eventos` (recarga). `config.ts` exporta os valores das Global Constraints e `PAINEL_URL = 'https://frotagpm.vercel.app'`.

- [ ] **1. Testes que falham:**

```ts
expect(deAbastecimento('14418', compra)).toEqual({
  titulo: 'RZO3G50 abasteceu R$ 300,00',
  corpo: '39,6 L de Diesel S10 · Posto Santo Antônio — Cabo de Santo Agostinho',
  url: 'https://frotagpm.vercel.app/?placa=RZO3G50&abastecimento=14418', topico: 'gpm-abastecimento' });
expect(deEstorno('14418', { ...compra, data_hora: '2026-10-21T02:30:00Z' })).toEqual({
  titulo: 'Abastecimento cancelado — RZO3G50', corpo: 'R$ 300,00 de 20/10 · o saldo foi devolvido ao cartão',
  url: 'https://frotagpm.vercel.app/?placa=RZO3G50&abastecimento=14418&cancelado=1', topico: 'gpm-estorno' });
expect(deRecarga(recarga)).toEqual({ titulo: 'MAQ0003 recebeu R$ 150,00 da gestão', corpo: 'Saldo atual: R$ 152,36',
  url: 'https://frotagpm.vercel.app/', topico: 'gpm-recarga' });
expect(deAbastecimento('1', { ...compra, combustivel: 'GNV', litros: 12.34 }).corpo).toMatch(/^12,3 m³ de GNV · /);
expect(deAbastecimento('1', { ...compra, combustivel: 'ALCOOL' }).corpo).toMatch(/^39,6 L de Álcool · /);
expect(deAbastecimento('1', { ...compra, litros: null, cidade: null }).corpo).toBe('Diesel S10 · Posto Santo Antônio');
expect(deAbastecimento('1', { ...compra, valor: null }).titulo).toBe('RZO3G50 abasteceu');
expect(deAbastecimento('1', semNenhumCampoOpcional).corpo).toBe('Abastecimento registrado no cartão');
```

  Lote: 5 recargas fora de ordem dão título `5 cartões recarregados:` e linhas `PLACA — R$ 0,00` em ordem de placa, unidas por `\n`; 8 mostram 8 linhas; 10 mostram 8 e `e mais 2`; R$ 1.234,50 sai com ponto de milhar.
- [ ] **2.** `npx vitest run src/test/notificacoesTexto.test.ts` → falha por módulo inexistente.
- [ ] **3. Implementar** partindo de `texto.ts` do `neo-notificar` (ler com `get_edge_function`, projeto `xsavrqjqiqohqxcnrjes`), sem `emprestado` nem avisos técnicos. Acrescentar aos dicionários de acentos: `VITORIA DE SANTO ANTAO`, `SAO LOURENCO DA MATA`, `NAZARE DA MATA`, `GRAVATA`, `TIMBAUBA`, `POSTO BR VITORIA`, `AUTO POSTO SAO LUCAS`, `AUTO POSTO SAO PEDRO`, `POSTO MAURICEA`, `POSTO SAO JANUARIO`, `ALCOOL` e `GNV`. Nome fora do dicionário sai com iniciais maiúsculas.
- [ ] **4.** Rodar de novo → passa.
- [ ] **5. Commit:** `feat: textos das notificações de abastecimento, recarga e estorno`.

### Tarefa 2: regras de filtro e agrupamento

**Files:** Create `supabase/functions/gpm-notificar/regras.ts` · Modify `tipos.ts` · Test `src/test/notificacoesRegras.test.ts`

**Interfaces — Consumes:** Tarefa 1. **Produces:**

```ts
export type Modo = 'silencioso' | 'teste' | 'ativo';
export type Config = { modo: Modo; modo_desde: string; aparelhos_teste: string[]; silencio_de: string; silencio_ate: string };
export type Aparelho = { inscricao_id: string; coordenacoes: string[] };
export type Estado = {
  pendentes: Notificacao[];              // mais antigas primeiro
  estornadas: string[];                  // chaves de todo estorno registrado nos últimos 7 dias
  revisoes: Record<string, string>;      // placa → revisado_em
  coordenacoes: Record<string, string>;  // placa → coordination_id
  aparelhos: Aparelho[];                 // só os ativos
};
export type NovoEnvio = { tipo: Tipo; notificacoes: number[]; destinatarios: string[]; mensagem: Mensagem; expira_em: string | null };
export type Plano = { envios: NovoEnvio[]; resolvidas: { id: number; motivo: string | null }[] };
emSilencio(agora: Date, config: Config): boolean
planejar(estado: Estado, config: Config, agora: Date): Plano
```

`motivo` nulo quer dizer "incluída em envio". Motivos: `anterior à ativação`, `mais de 24 horas`, `cancelado antes do aviso`, `explicada por estorno`, `nenhum aparelho acompanha`.

- [ ] **1. Testes que falham** (nome → resultado):
  - silêncio: 21:59 não; 22:00 sim; 05:59 sim; 06:00 não (Recife).
  - filtro: aparelho `[CMA SUL]` recebe só CMA SUL; `[CMA SUL, GPM]` recebe as duas; `[]` recebe tudo, inclusive placa sem coordenação; aparelho com coordenação inexistente não recebe nada.
  - modo `teste`: só entram inscrições de `aparelhos_teste`, e o filtro delas continua valendo.
  - abastecimento: um envio com todos os interessados; `expira_em` = `data_hora` + 24 h; com 24 h e 1 min é descartado; se a chave está em `estornadas`, é descartado e sai só o estorno.
  - recargas aos 2 min 59 s: nada sai. Aos 3 min, com outra de 1 min: as duas saem.
  - 5 recargas, aparelho A acompanha todas e B só 2: A recebe um lote de 5, B recebe duas individuais.
  - 3 recargas na mesma placa: um cartão, valor somado, saldo da última, aviso individual.
  - retenção (`compra_id` preenchido): sem revisão fica pendente e fora do lote; compra em `estornadas` descarta; `revisado_em` ≥ `em` + 6 min libera; aos 20 min libera.
  - notificação com `criado_em` < `modo_desde` é descartada.
  - sem aparelho interessado: resolvida, sem envio.
- [ ] **2.** Rodar o arquivo → falha.
- [ ] **3. Implementar.** Ordem: descartes, retenção, abastecimentos e estornos, recargas. Para recargas: somar por placa entre as do aparelho, decidir lote ou individual e juntar em um só envio os aparelhos com a mesma mensagem. A idade da recarga conta de `payload.em`.
- [ ] **4.** Rodar → passa.
- [ ] **5. Commit:** `feat: filtro por coordenação e agrupamento dos avisos`.

### Tarefa 3: envio, repetição e função

**Files:** Create `supabase/functions/gpm-notificar/{onesignal,envio,repositorio,index}.ts` · Modify `tipos.ts`, `supabase/config.toml` (`[functions.gpm-notificar] verify_jwt = false`) · Test `src/test/notificacoesEnvio.test.ts`

**Interfaces — Consumes:** `planejar`, `emSilencio`. **Produces:**

```ts
export type Envio = NovoEnvio & { id: number; chave_idempotencia: string; tentativas: number };
export type Entrega =
  | { situacao: 'aceito'; id: string; invalidos: string[] }
  | { situacao: 'rejeitado'; motivo: string; invalidos: string[] }
  | { situacao: 'repetir'; motivo: string; espera_ms?: number };
export type Desfecho = { situacao: 'aceito' | 'rejeitado' | 'falha' | 'pendente'; onesignal_id?: string; erro?: string; proxima_tentativa_em?: string };
export interface Repositorio {
  reservar(agora: Date, ate: Date): Promise<Config | null>;
  colherRecargas(): Promise<void>;                               // rpc gpm_colher_recargas
  lerEstado(agora: Date): Promise<Estado>;
  gravarPlano(p: Plano, simulado: boolean): Promise<void>;       // rpc gpm_gravar_plano
  lerEnvios(agora: Date): Promise<Envio[]>;                      // pendentes e vencidos, mais antigos primeiro, até 20
  recentes(desde: Date): Promise<Record<string, number>>;        // inscrição → tentativas de envio desde então
  desativar(inscricoes: string[]): Promise<void>;
  registrar(envio: Envio, d: Desfecho, agora: Date): Promise<void>;  // também soma 1 em tentativas, se houve chamada
  concluir(): Promise<void>;
}
criarCliente(o: { chave: string; prazo: number; buscar?: typeof fetch }): { enviar(e: Envio): Promise<Entrega> }
executar(d: { repo: Repositorio; cliente: { enviar(e: Envio): Promise<Entrega> } | null; agora: () => Date }): Promise<Resultado>
```

- [ ] **1. Testes que falham:**
  - corpo enviado: `app_id`, `include_subscription_ids`, `idempotency_key`, `headings.en`, `contents.en`, `url`, `web_push_topic`, `chrome_web_icon` e `chrome_web_badge` atuais, `ttl: 86400`, `priority: 10`; sem `included_segments` nem `filters`.
  - respostas: 200 com id → aceito, com `invalidos` de `errors.invalid_player_ids`; 200 sem id ou com id vazio → rejeitado; 400 → rejeitado; 401, 403, 5xx e falha de rede → repetir; 429 com `Retry-After: 100` → repetir com `espera_ms` 100000. Nenhuma mensagem contém a chave.
  - silêncio: colhe recargas, mas não planeja nem envia.
  - modo `silencioso`: `gravarPlano(plano, true)` e nenhuma chamada ao cliente, mesmo com envio pendente de outro modo.
  - o plano é gravado antes da primeira chamada; se gravar falhar, nada é enviado.
  - `registrar` falha depois do aceite: a passada seguinte chama com a mesma chave e o mesmo corpo.
  - 1ª, 2ª, 3ª e 4ª falhas agendam 2, 5, 10 e 30 min; a 5ª vira `falha`.
  - um envio que falha não impede o seguinte; inválidos são passados a `desativar`.
  - envio com destinatário que já teve 8 em 15 min fica pendente, sem gastar tentativa; o envio inteiro espera.
  - envio com `expira_em` vencido vira `rejeitado` com erro `mais de 24 horas`, sem chamada.
  - vez ocupada → `{ situacao: 'ocupado' }`; `concluir` é chamado também em erro.
- [ ] **2.** Rodar → falha.
- [ ] **3. Implementar** no estilo de `gpm-coletar-abastecimentos`. `index.ts` exige `x-gpm-segredo`, conferido por `gpm_conferir_segredo` (já existente, sem criar outro segredo). Reserva de 60 s; nenhuma chamada nova após 25 s; tempo limite por chamada igual ao que resta até 45 s. Sem `ONESIGNAL_GPM_REST_API_KEY`, `cliente` é nulo: o modo silencioso funciona e os outros devolvem erro sem gastar tentativa. Log de uma linha com contagens, sem IDs de inscrição. `lerEstado` lê a coordenação em `vehicles`.
- [ ] **4.** Rodar o arquivo e `npm test` → tudo passa.
- [ ] **5. Commit:** `feat: envio das notificações com repetição segura`.

### Tarefa 4: banco

**Files:** Create `supabase/migrations/20261224024719_gpm_notificacoes.sql`, `20261224025416_gpm_notificacoes_agendar.sql` · Modify `package.json` (`@electric-sql/pglite` em devDependencies), `src/integrations/supabase/types.ts` (`gpm_registrar_aparelho` em `Functions`) · Test `src/test/notificacoesBanco.test.ts` (`// @vitest-environment node`)

**Interfaces — Produces:**

```sql
gpm_push_aparelhos(inscricao_id uuid primary key, coordenacoes uuid[] not null, ativo boolean not null default true,
  criado_em timestamptz not null default now(), registrado_em timestamptz not null default now())
gpm_notificacoes(id bigint identity primary key, tipo text check (3 tipos), chave text, payload jsonb not null,
  criado_em timestamptz not null default now(), resolvida_em timestamptz, motivo text, unique (tipo, chave))
gpm_notificacao_envios(id bigint identity primary key, chave_idempotencia uuid not null unique default gen_random_uuid(),
  tipo text, notificacoes bigint[] not null, destinatarios uuid[] not null, mensagem jsonb not null, expira_em timestamptz,
  situacao text check (in 'pendente','simulado','aceito','rejeitado','falha'), tentativas smallint not null default 0,
  ultima_tentativa_em timestamptz, proxima_tentativa_em timestamptz, onesignal_id text, erro text,
  criado_em timestamptz not null default now())
gpm_notificacao_config(id smallint primary key default 1 check (id = 1), modo text default 'silencioso',
  modo_desde timestamptz default now(), aparelhos_teste uuid[] default '{}', silencio_de time default '22:00',
  silencio_ate time default '06:00', ultimo_evento_saldo bigint not null, executando_ate timestamptz)

gpm_registrar_aparelho(p_inscricao uuid, p_coordenacoes uuid[], p_ativo boolean default true) returns void  -- anon
gpm_colher_recargas() returns void                                  -- service_role
gpm_gravar_plano(p_plano jsonb, p_simulado boolean) returns void    -- service_role
gpm_definir_modo_avisos(p_modo text, p_aparelhos uuid[] default '{}') returns void  -- só o administrador
gpm_acionar_notificacoes() returns bigint                           -- só o agendamento
```

Regras que os testes não deixam óbvias:
- Funções `security definer` com `search_path = ''`; `revoke` de `public, anon, authenticated` antes de cada `grant`. RLS ligada, sem políticas; `revoke all` das tabelas para `anon, authenticated`.
- `gpm_registrar_aparelho`: guarda as coordenações como vieram, sem retirar as inexistentes (retirar deixaria a lista vazia, que é toda a frota). Recusa nulo e mais de 50 coordenações. Acima de 500 aparelhos ativos, só atualiza os já registrados. `p_ativo = false` só desativa quem existe.
- `gpm_colher_recargas`: insere e avança `ultimo_evento_saldo` na mesma transação. `compra_id` é a compra mais recente da placa com o mesmo valor, nas 24 h anteriores.
- `gpm_gravar_plano`: tudo em uma transação; ignora notificação já resolvida.
- Gatilhos em `gpm_abastecimentos`: `after insert` por linha, se a placa já tem `carga_em` e a compra tem até 24 h; `after delete` por instrução, com até 5 linhas removidas e compra de até 7 dias. O corpo captura qualquer exceção com `raise warning`: aviso nunca derruba a coleta.
- `ultimo_evento_saldo` começa no maior id de `gpm_saldo_eventos`.
- Índices parciais: notificações com `resolvida_em is null` e envios `pendente`.
- Agendamentos: `gpm-notificar` a cada minuto e `gpm-limpar-notificacoes` (`57 3 * * *`), que apaga o que foi resolvido ou encerrado há mais de 90 dias. Comentário final de cada migration: como desfazer.

- [ ] **1.** `npm install -D @electric-sql/pglite`.
- [ ] **2. Testes que falham.** Antes da migration, criar no PGlite os papéis `anon`, `authenticated`, `service_role` e versões mínimas de `gpm_abastecimentos`, `gpm_abastecimento_placas` e `gpm_saldo_eventos`. Casos:
  - `anon`: `select` em cada tabela nova falha; `gpm_colher_recargas`, `gpm_gravar_plano` e `gpm_definir_modo_avisos` falham; `gpm_registrar_aparelho` funciona e atualiza no segundo registro.
  - coordenação inexistente é mantida; 51 coordenações são recusadas; desativar desconhecido não cria linha.
  - compra nova gera 1 notificação; gravada de novo por upsert, continua 1; na carga inicial ou com 25 h, nenhuma.
  - apagar 1 compra gera estorno; apagar 6 juntas, nenhum; compra de 8 dias, nenhum.
  - erro forçado no gatilho (tabela de notificações renomeada): a compra é gravada mesmo assim.
  - colher duas vezes não duplica; queda não gera recarga; `compra_id` preenchido só com valor igual em até 24 h.
  - `gpm_gravar_plano` repetido não cria segundo envio.
- [ ] **3.** Rodar → falha. **4.** Implementar. **5.** Rodar → passa; `npm test` → passa.
- [ ] **6.** Revisar a migration com a skill `backend-design:review-migration` e corrigir o que for confirmado.
- [ ] **7. Commit:** `feat: fila e registro de aparelhos das notificações`. **Não aplicar em produção.**

### Tarefa 5: coletor confere possível estorno

**Files:** Modify `supabase/functions/gpm-coletar-abastecimentos/repositorio.ts`, `tipos.ts`, `coleta.ts` · Test `src/test/coletorAbastecimentos.test.ts`

**Interfaces — Consumes:** `gpm_notificacoes` pendentes com `payload.compra_id`. **Produces:** `Repositorio.lerRetidas(): Promise<Queda[]>` e, em `regras.ts`, `juntarConferencias(quedas: Queda[], retidas: Queda[]): Queda[]`, que mantém o instante mais recente de cada placa. `escolherPlacas` não muda: ele já consulta a placa até 6 minutos depois do instante.

- [ ] **1. Testes que falham:** `juntarConferencias` fica com o mais recente; placa retida é consultada antes do rodízio; `lerRetidas` com erro não impede a coleta nem marca a execução como falha.
- [ ] **2.** Rodar → falha. **3.** Implementar; o erro de `lerRetidas` vai só para o log. **4.** `npm test` → passa, com os testes atuais do coletor intactos.
- [ ] **5. Commit:** `feat: coletor confere recarga que pode ser estorno`.

### Tarefa 6: registro do aparelho no painel

**Files:** Create `src/lib/push.ts`, `src/hooks/useRegistroPush.ts` · Modify `src/components/pwa/OneSignalInit.tsx`, `src/components/pwa/InstallPrompt.tsx` · Test `src/test/useRegistroPush.test.tsx`, `src/test/InstallPrompt.test.tsx`

**Interfaces — Produces:** `registrarAparelho(inscricao: string, coordenacoes: string[], ativo: boolean): Promise<void>` (lança em erro); `useRegistroPush(oneSignal: OneSignalSDK | null): void`, com `OneSignalSDK` tipando só `User.PushSubscription` (`id`, `optedIn`, `addEventListener`, `removeEventListener`). `OneSignalInit` guarda o SDK em estado depois do `init`, sem esperar a resposta ao convite.

- [ ] **1. Testes que falham:**
  - já inscrito, com CMA SUL marcada: registra uma vez, com o ID e `[CMA SUL]`.
  - `id` nulo na abertura: nada; quando `change` traz o ID, registra.
  - trocas seguidas no seletor em menos de 1 s: um registro, com a última seleção.
  - limpar o seletor registra `[]`.
  - `optedIn` falso com ID: registra `ativo = false`.
  - falha do registro: não mostra erro na tela; o evento `online` tenta de novo.
  - iPhone: o convite de instalação contém "No iPhone, os avisos só funcionam com o painel instalado na Tela de Início."
- [ ] **2.** Rodar → falha. **3.** Implementar, lendo o seletor por `useUserPreferences`. O convite atual de permissão não muda. **4.** Rodar, `npm test`, `npm run lint` e `npm run build` → sem erros novos.
- [ ] **5. Commit:** `feat: registra no servidor as coordenações do aparelho`.

### Tarefa 7: toque no aviso

**Files:** Create `src/lib/linkAviso.ts`, `src/components/frota/VeiculoDoAviso.tsx` · Modify `src/pages/Index.tsx`, `VehicleDetailModal.tsx`, `AbastecimentosVeiculo.tsx`, `ListaAbastecimentos.tsx`, `README.md` · Test `src/test/VeiculoDoAviso.test.tsx`, `src/test/AbastecimentosVeiculo.test.tsx`

**Interfaces — Produces:** `LinkAviso = { placa: string; abastecimentoId: number | null; cancelado: boolean }`; `lerLinkAviso(params: URLSearchParams): LinkAviso | null`; prop opcional `aviso?: LinkAviso` em `VehicleDetailModal` e `AbastecimentosVeiculo`; `destaqueId?: number` em `ListaAbastecimentos`.

- [ ] **1. Testes que falham:**
  - `?placa=RZO3G50&abastecimento=14418` abre o detalhe da placa, mesmo fora do seletor atual, e rola até a compra, marcada com `aria-current="true"`.
  - compra na posição 25 da lista também aparece e é destacada.
  - `&cancelado=1` mostra "Este abastecimento foi cancelado e o saldo voltou ao cartão".
  - compra ausente sem `cancelado` mostra "Este abastecimento não está mais na lista".
  - fechar remove os parâmetros do endereço sem criar entrada no histórico; o seletor não muda.
  - placa fora da frota: mensagem "Veículo RZO3G50 não encontrado na frota" e parâmetros removidos; enquanto a frota carrega, nada disso aparece.
  - parâmetro `abastecimento` não numérico é ignorado, e o veículo abre.
- [ ] **2.** Rodar → falha. **3.** Implementar com as skills de design do projeto (`8px`, `resposividade-premium`); `VeiculoDoAviso` usa `allVehicles` e tem o próprio `VehicleDetailModal`. **4.** Atualizar no README a seção de notificações, o diagrama, RF-13, CT-10 e os segredos. **5.** `npm test`, lint e build; conferir no navegador em 375 px e 1280 px.
- [ ] **6. Commit:** `feat: aviso abre o abastecimento do veículo`.

### Tarefa 8: ativação em produção

**Files:** Create `supabase/migrations/20261224122000_gpm_desligar_aviso_antigo.sql`. Cada item marcado com **[confirmar]** só acontece com o "sim" do usuário para ele.

- [ ] **1. [confirmar]** Aplicar a migration das tabelas. Conferir: `gpm_abastecimento_coleta` com `ok = true` nos 5 minutos seguintes; `get_advisors` sem alerta novo de segurança.
- [ ] **2. [confirmar]** Publicar o painel (`git push` da `main`, com os commits de abastecimentos ainda locais). Conferir o site no ar; o usuário abre o painel e o aparelho dele aparece em `gpm_push_aparelhos` com o seletor certo.
- [ ] **3. [confirmar]** Publicar `gpm-notificar` e o coletor alterado e aplicar a migration dos agendamentos, em modo `silencioso`. Conferir: chamada sem segredo e com a chave pública → 401; nenhuma mensagem nova na OneSignal.
- [ ] **4.** Depois de pelo menos um dia útil, comparar os envios `simulado` com `gpm_abastecimentos` e `gpm_saldo_eventos`: nenhuma operação faltando, repetida ou fora do filtro. Apresentar o resultado, com quantas das 13 inscrições se registraram.
- [ ] **5. [confirmar]** O usuário grava `ONESIGNAL_GPM_REST_API_KEY` nos segredos do Supabase, sem colá-la na conversa. Passar ao modo `teste` com os aparelhos indicados: `select public.gpm_definir_modo_avisos('teste', array['<ID>']::uuid[])`.
- [ ] **6.** Com o usuário, em Android, computador e iPhone instalado: receber cada tipo (operações reais ou notificações de exemplo só para os aparelhos de teste), conferir texto e ícone, substituição só dentro do mesmo tipo e toque com o painel aberto e fechado. Confirmar por `view_message` que só os IDs de teste foram alvo.
- [ ] **7. [confirmar]** Ativar: na mesma transação, `cron.unschedule('gpm-notificar-saldos')` e `gpm_definir_modo_avisos('ativo')`, que renova `modo_desde`. Acompanhar o primeiro dia: falhas, repetições e inscrições desativadas.
- [ ] **8. [confirmar]** Uma semana depois, verificar se os outros dois sites gravam em `vehicle_data` ou chamam `send-push-notification`. Se não, remover o gatilho `on_vehicle_data_update`, `notify_fuel_balance_update()`, `gpm_notificar_saldos()` e o segredo `gpm_anon_key`, e publicar `send-push-notification` respondendo 410. Manter `push_notifications_log`.
- [ ] **9.** Relatório final com os itens da Etapa 5 do pedido.

**Voltar atrás:** `select public.gpm_definir_modo_avisos('silencioso')` e reagendar `gpm-notificar-saldos` (`* * * * *`, `select public.gpm_notificar_saldos()`), possível até o item 8.
