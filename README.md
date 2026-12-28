# Frota GPM — COMPESA

Sistema PWA mobile-first de consulta de saldo de combustível e gestão de abastecimento para condutores e coordenadores da frota COMPESA-GPM. O aplicativo permite visualizar em tempo real o saldo disponível de cada veículo, acompanhar métricas consolidadas da frota e solicitar transferências de crédito entre veículos.

---

## Sumário

- [Visão Geral](#visão-geral)
- [Funcionalidades](#funcionalidades)
- [Arquitetura e Stack Tecnológica](#arquitetura-e-stack-tecnológica)
- [Requisitos Funcionais](#requisitos-funcionais)
- [Casos de Teste de Software](#casos-de-teste-de-software)
- [Requisitos de Infraestrutura](#requisitos-de-infraestrutura)
- [Desenvolvimento Local](#desenvolvimento-local)
- [Scripts Disponíveis](#scripts-disponíveis)
- [Licença](#licença)

---

## Visão Geral

O **Frota GPM** é uma aplicação web progressiva (PWA) desenvolvida para atender condutores e gestores de frota da COMPESA. O sistema consome dados do banco de dados Supabase — alimentado automaticamente, a cada minuto, pela API da Neo Frota — e apresenta informações como saldo de combustível, modelo, fabricante e tipo de frota para cada veículo.

O app funciona 100% no navegador, pode ser instalado na tela inicial de smartphones (iOS/Android) e envia **notificações push** via OneSignal de abastecimentos, recargas e estornos, só dos veículos das coordenações que cada aparelho acompanha.

---

## Funcionalidades

### 1. Consulta de Saldo de Combustível
- Exibição do saldo atual por veículo, com cor conforme o valor disponível.
- Badge de coordenação com cores dinâmicas.

### 2. Modos de Visualização
- **Cards** — layout em grid responsivo com cards individuais por veículo.
- **Tabela** — visão tabular compacta para análise rápida.
- **Carrossel** — navegação horizontal entre veículos (ideal para mobile).

### 3. Filtros e Ordenação
- Filtro por coordenação (múltipla seleção).
- Busca por placa ou modelo.
- Ordenação por placa, saldo ou coordenação (ascendente/descendente).

### 4. Abas de Frota
- **Frota Geral** — veículos vinculados a coordenações.
- **Indefinidos** — veículos sem coordenação definida.
- **Favoritos** — veículos marcados pelo usuário (persistidos localmente).

### Detalhe do Veículo
- Aberto ao tocar em um veículo, em qualquer modo de visualização.
- Consumo, litros, preço médio e rendimento por período, com previsão de quando o saldo acaba e última recarga.
- Consumo e recargas por dia, abastecimentos (posto, km, condutor e cartão) e ajustes de crédito do veículo. Tocar em um abastecimento mostra o endereço e o mapa do posto.
- **CRLV** — visualização e compartilhamento do documento, buscado pela placa na planilha da CGF que alimenta o Nexus Frota BI. Veículo novo ou link trocado na planilha aparece sozinho, em geral em até 10 minutos.
  - `GET /api/crlv?placa=` informa se há documento; `GET /api/crlv/arquivo?placa=` entrega o PDF. São Vercel Functions, em `api/`.
  - A planilha fica 5 minutos em cache no Runtime Cache da Vercel. Se ela falhar, vale a última cópia válida, enquanto a Vercel não a descartar: esse cache é regional e não é permanente.

### 5. Dashboard — Central de Inteligência (`/dashboard`)
- Abastecimentos de toda a frota por período (7 dias, 30 dias, mês atual ou anterior): consumo, litros, preço médio, valor recarregado e veículos com saldo baixo.
- Consumo e recargas por dia, consumo por coordenação e por veículo, postos, preço por combustível, rendimento (km/l) e frota por ano.
- Últimos abastecimentos, com posto, condutor, cartão e, ao tocar na linha, o mapa do posto, e ajustes de crédito (quedas de saldo sem compra correspondente).
- **Para conferir** — abastecimentos fora do padrão, com o motivo e filtro por tipo. São indícios, não prova de irregularidade:
  - **Hodômetro**: voltou, quase não avançou (menos de 1 km/l) ou saltou (mais de 60 km/l).
  - **Compras próximas**: mesmo veículo e combustível em até 6 horas. GNV fica fora, pois é reabastecido mais de uma vez por dia.
  - **Rendimento**: média das 3 últimas compras abaixo de 70% do normal do próprio veículo, com ao menos 6 leituras e um só combustível.
  - **Preço**: mais de 10% acima do usual em toda a frota, para o mesmo combustível, 15 dias antes ou depois.
- 8 cards de resumo: total de veículos, saldo total, veículos com saldo zero, veículos com saldo positivo, entre outros.
- Gráficos interativos (Recharts): distribuição por tipo de frota, tipo de combustível, coordenação, modelo e fabricante.
- Gráfico de linhas de saldo por coordenação.
- Tabela detalhada exportável.
- Exportação para **XLSX**, **ODS** e **PDF**.

### 6. Solicitação de Transferência de Saldo
- Modal wizard de dois passos acessível via FAB Menu.
- Seleção de veículos de origem/destino com feedback de saldo em tempo real.
- Validação de saldo disponível (impede transferência superior ao saldo).
- Envio via **WhatsApp** (prioritário) ou **E-mail** ao gestor de frota.
- Prévia editável da mensagem com opção de restaurar texto original.
- Reordenação manual de blocos (drag-and-drop em desktop, setas em mobile).

### 7. FAB Menu (Floating Action Button)
- Acesso rápido a:
  - GAD Manutenção (dashboard Power BI).
  - Solicitação de transferência de saldo.
  - **Onde Abastecer**: postos usados pela frota nos últimos 30 dias, por combustível, com o preço da última compra, em ordem de preço ou de distância (em linha reta), e rota no Google Maps. A localização só é pedida ao tocar em "Mais perto" e não é enviada ao servidor.

### 8. Notificações Push
- Integração com **OneSignal** para push notifications via web.
- Quatro avisos: **abastecimento**, **recarga**, **recargas em lote** (três ou mais cartões em 3 minutos) e **estorno**.
- Cada aparelho recebe só os veículos das coordenações marcadas no seletor da página inicial. Nenhuma marcada: toda a frota. O painel registra a seleção ao abrir e a cada mudança.
- Tocar em um abastecimento ou estorno abre o veículo com a compra em destaque; em uma recarga, a página inicial.
- Nada é enviado das 22h às 6h: o que ficou pendente sai depois das 6h.
- Recarga de mesmo valor que uma compra das últimas 24 horas espera a conferência na Neo (até 20 minutos), para um estorno não sair como recarga.

### 9. Dica do Dia
- Edge Function (`get-driving-tips`) busca dicas de direção segura de uma Google Sheets.
- Exibida como toast flutuante na interface.

### 10. PWA (Progressive Web App)
- Instalação na tela inicial (iOS e Android).
- Prompt de instalação customizado.
- Detecção e prompt de atualização automática.
- Manifest com ícones, shortcuts e categorias.

### 11. Exportação de Saldo
- Gera texto formatado com saldo por veículo e totais por coordenação.
- Mobile: compartilhamento via Web Share API.
- Desktop: cópia para área de transferência.

### 12. Sincronização em Tempo Real
- Realtime subscription via Supabase para atualização automática dos dados, sem botão nem reload.
- Aviso com som só em recargas; abastecimentos atualizam a tela em silêncio.
- Nova tentativa automática a cada 30 segundos quando o carregamento falha.
- Aviso "Saldos desatualizados" quando a última coleta da Neo tem mais de 10 minutos.
- Faixa na página inicial e no Dashboard que explica a interrupção (serviço de dados da NEO sem resposta, limite de consultas ou falha nossa), desde quando, e some sozinha quando a coleta volta; começa recolhida.
- Indicador visual de status de sincronização na barra de navegação (lateral no computador, no topo em telas menores).
- Selo de última atualização.

### 13. Guia para Iniciantes (`/guia`)
- Aberto pelo botão **Guia**, na barra de navegação da página inicial e do Dashboard, e pelo convite do primeiro acesso.
- Tópicos por seção, busca em linguagem natural, simulações com dados fictícios e tutoriais que destacam os elementos nas telas reais. O guia não grava nem envia nada: só o próprio progresso, em `localStorage`.
- Para incluir um tópico, acrescente um item em `src/guia/conteudo.ts` e registre o recurso em `src/guia/cobertura.ts`. Para destacar um elemento, dê a ele um `data-guia="nome"` e use o nome em `alvo`. `src/test/guia.test.tsx` confere links, alvos e buscas.
- Ao mudar um rótulo da interface, atualize o texto do guia.

---

## Diagrama de Arquitetura

```mermaid
graph TB
    subgraph Cliente ["Frontend (PWA)"]
        APP["React App\n(Vite + TypeScript)"]
        RQ["TanStack\nReact Query"]
        SW["Service Worker\n(OneSignal SDK)"]
    end

    subgraph Supabase ["Supabase"]
        DB["PostgreSQL\n(neo_disponiveis, neo_coleta,\nvehicles, coordinations)"]
        RT["Realtime\n(WebSocket)"]
        COL["Edge Function\nneo-coletar (Frota Sul)"]
        CAB["Edge Function\ngpm-coletar-abastecimentos"]
        FILA["Fila de avisos e aparelhos\n(gpm_notificacoes, gpm_push_aparelhos)"]
        EF1["Edge Function\ngpm-notificar"]
        EF2["Edge Function\nget-driving-tips"]
    end

    subgraph Externos ["Servicos Externos"]
        OS["OneSignal\n(Web Push API)"]
        NEO["API Neo Frota"]
        GS["Google Sheets\n(Dicas de Direcao)"]
    end

    subgraph Dispositivo ["Dispositivo do Usuario"]
        PUSH["Notificacao Push"]
    end

    APP -- "Queries REST" --> DB
    RQ -- "Cache e refetch" --> APP
    DB -- "Realtime changes" --> RT
    RT -- "Atualizacao automatica" --> APP

    COL -- "Consulta a cada minuto" --> NEO
    COL -- "Grava saldos" --> DB
    CAB -- "Até 3 placas por minuto" --> NEO
    CAB -- "Grava abastecimentos" --> DB
    APP -- "Coordenações do aparelho" --> FILA
    DB -- "Compras, recargas e estornos" --> FILA
    FILA -- "A cada minuto" --> EF1
    EF1 -- "POST /notifications" --> OS
    OS -- "Web Push" --> SW
    SW -- "Exibe" --> PUSH

    APP -- "Invoke" --> EF2
    EF2 -- "Fetch CSV" --> GS
    EF2 -- "Dica aleatoria" --> APP

    APP -- "WhatsApp / Email" --> WA["WhatsApp\ndo Gestor"]
```

---

## Arquitetura e Stack Tecnológica

| Camada | Tecnologia |
|---|---|
| **Framework** | React 18 + Vite 5 |
| **Linguagem** | TypeScript |
| **Estilização** | Tailwind CSS + shadcn/ui |
| **Animações** | Framer Motion |
| **Gráficos** | Recharts |
| **Banco de Dados** | Supabase (PostgreSQL) |
| **Realtime** | Supabase Realtime (WebSocket) |
| **Edge Functions** | Supabase Edge Functions (Deno) |
| **Push Notifications** | OneSignal (Web Push) |
| **Roteamento** | React Router v6 |
| **Estado Servidor** | TanStack React Query |
| **Exportação** | jsPDF, jspdf-autotable, xlsx |
| **Deploy** | Vercel |

### Estrutura de Diretórios

```
src/
├── components/
│   ├── dashboard/       # Gráficos e cards do dashboard
│   ├── frota/           # Componentes da tela principal (veículos)
│   ├── layout/          # Header, Footer, DashboardLayout
│   ├── pwa/             # InstallPrompt, UpdatePrompt, OneSignal
│   └── ui/              # Componentes base (shadcn/ui)
├── hooks/               # Custom hooks (useVehicles, useCoordinations, etc.)
├── integrations/        # Cliente Supabase e tipos gerados
├── lib/                 # Utilitários (balance, fuel, whatsapp, export)
├── pages/               # Páginas (Index, Dashboard, NotFound)
├── types/               # Tipos TypeScript (vehicle.ts)
└── test/                # Configuração e testes

supabase/
└── functions/
    ├── gpm-coletar-abastecimentos/  # Abastecimentos de toda a frota, da API da Neo
    ├── gpm-notificar/            # Avisos push por coordenação, via OneSignal
    ├── send-push-notification/   # Aviso antigo de saldo, até a ativação de gpm-notificar
    └── get-driving-tips/         # Edge Function de dicas de direção
```

---

## Requisitos Funcionais

| ID | Requisito | Prioridade |
|---|---|---|
| RF-01 | O sistema deve exibir o saldo de combustível em tempo real para cada veículo da frota. | Alta |
| RF-02 | O sistema deve permitir filtrar veículos por coordenação (seleção múltipla). | Alta |
| RF-03 | O sistema deve permitir buscar veículos por placa ou modelo. | Alta |
| RF-04 | O sistema deve oferecer três modos de visualização: cards, tabela e carrossel. | Média |
| RF-05 | O sistema deve separar veículos em abas: Frota Geral, Indefinidos e Favoritos. | Média |
| RF-06 | O sistema deve permitir marcar/desmarcar veículos como favoritos com persistência local. | Média |
| RF-07 | O sistema deve ordenar veículos por placa, saldo ou coordenação (asc/desc). | Média |
| RF-08 | O sistema deve exibir um dashboard com métricas consolidadas: total de veículos, saldo total, distribuição por tipo, fabricante, modelo e coordenação. | Alta |
| RF-09 | O sistema deve permitir exportar dados do dashboard em XLSX, ODS e PDF. | Média |
| RF-10 | O sistema deve permitir solicitar transferência de saldo entre veículos via modal wizard. | Alta |
| RF-11 | O sistema deve enviar a solicitação de transferência via WhatsApp (prioritário) ou E-mail ao gestor de frota. | Alta |
| RF-12 | O sistema deve validar que o valor de transferência não exceda o saldo disponível do veículo de origem. | Alta |
| RF-13 | O sistema deve enviar notificações push de abastecimentos, recargas e estornos, a cada dispositivo só dos veículos das coordenações marcadas nele. | Alta |
| RF-14 | O sistema deve exibir uma dica de direção segura aleatória (obtida de planilha externa). | Baixa |
| RF-15 | O sistema deve funcionar como PWA instalável em iOS e Android. | Alta |
| RF-16 | O sistema deve atualizar os dados automaticamente via Supabase Realtime (sem necessidade de reload manual). | Alta |
| RF-17 | O sistema deve exibir indicadores visuais de status de sincronização e timestamp da última atualização. | Média |
| RF-18 | O sistema deve permitir exportar/compartilhar o saldo da frota em formato texto (Web Share API no mobile, clipboard no desktop). | Média |
| RF-19 | O sistema deve sinalizar por cor o nível de saldo de cada veículo. | Média |
| RF-20 | O sistema deve persistir preferências do usuário (modo de visualização, filtros, aba ativa, favoritos) em localStorage. | Média |

---

## Casos de Teste de Software

### CT-01 — Carregamento Inicial de Veículos
| Item | Detalhe |
|---|---|
| **Pré-condição** | Tabela `neo_disponiveis` populada; Supabase acessível. |
| **Passos** | 1. Acessar a URL raiz (`/`). |
| **Resultado Esperado** | Lista de veículos é carregada com saldo, modelo e coordenação. Skeletons são exibidos durante o carregamento. Indicador de sincronização fica ativo e, ao concluir, muda para "sincronizado". |

### CT-02 — Filtro por Coordenação
| Item | Detalhe |
|---|---|
| **Pré-condição** | Veículos carregados com múltiplas coordenações. |
| **Passos** | 1. Clicar em um chip de coordenação. 2. Clicar em outro chip. 3. Clicar em "Limpar filtros". |
| **Resultado Esperado** | Apenas veículos da(s) coordenação(ões) selecionada(s) são exibidos. Ao limpar, todos voltam. |

### CT-03 — Busca por Placa
| Item | Detalhe |
|---|---|
| **Pré-condição** | Veículos carregados. |
| **Passos** | 1. Digitar parte de uma placa no campo de busca (ex: "ABC"). |
| **Resultado Esperado** | Apenas veículos cuja placa contém "ABC" são exibidos. Ao apagar o texto, todos voltam. |

### CT-04 — Alternância de Modo de Visualização
| Item | Detalhe |
|---|---|
| **Pré-condição** | Veículos carregados. |
| **Passos** | 1. Clicar no ícone de tabela. 2. Clicar no ícone de carrossel. 3. Clicar no ícone de cards. |
| **Resultado Esperado** | A visualização alterna corretamente entre tabela, carrossel e cards. Preferência é persistida ao recarregar a página. |

### CT-05 — Marcar/Desmarcar Favorito
| Item | Detalhe |
|---|---|
| **Pré-condição** | Veículos carregados; aba "Frota Geral" ativa. |
| **Passos** | 1. Clicar no ícone de estrela de um veículo. 2. Navegar para aba "Favoritos". 3. Clicar novamente na estrela para remover. |
| **Resultado Esperado** | Veículo aparece/desaparece na aba Favoritos. O contador no badge é atualizado. A seleção persiste após reload. |

### CT-06 — Dashboard: Cards de Resumo
| Item | Detalhe |
|---|---|
| **Pré-condição** | Dados de veículos carregados. |
| **Passos** | 1. Navegar para `/dashboard`. |
| **Resultado Esperado** | 8 cards de resumo exibem dados corretos: total de veículos, saldo total, veículos com saldo zero e positivo, etc. |

### CT-07 — Dashboard: Exportação
| Item | Detalhe |
|---|---|
| **Pré-condição** | Dashboard carregado com dados. |
| **Passos** | 1. Clicar no botão de exportação. 2. Selecionar formato XLSX. 3. Repetir para ODS e PDF. |
| **Resultado Esperado** | Arquivo é gerado e baixado no formato selecionado sem erros. Toast de feedback é exibido. |

### CT-08 — Solicitação de Transferência de Saldo
| Item | Detalhe |
|---|---|
| **Pré-condição** | Gestor de frota cadastrado no banco (`gestor_frota`); veículos com saldo > 0. |
| **Passos** | 1. Abrir FAB Menu. 2. Clicar em "Transferência". 3. Preencher nome do solicitante. 4. Selecionar veículo de origem e destino. 5. Informar valor dentro do saldo disponível. 6. Avançar para passo 2. 7. Revisar prévia da mensagem. 8. Enviar via WhatsApp. |
| **Resultado Esperado** | Modal abre com feedback de saldo em tempo real. Validação impede valor > saldo. WhatsApp é aberto com mensagem pré-formatada. |

### CT-09 — Transferência: Validação de Saldo Insuficiente
| Item | Detalhe |
|---|---|
| **Pré-condição** | Veículo de origem com saldo de R$ 100,00. |
| **Passos** | 1. No modal de transferência, informar valor R$ 150,00. |
| **Resultado Esperado** | Sistema exibe feedback visual de saldo insuficiente e impede o avanço. |

### CT-10 — Notificações Push
| Item | Detalhe |
|---|---|
| **Pré-condição** | Dispositivo inscrito no OneSignal e registrado, com uma coordenação marcada; `gpm-notificar` em modo `ativo`; entre 6h e 22h. |
| **Passos** | 1. Recarregar o cartão de um veículo da coordenação e o de outra. 2. Aguardar cerca de 5 minutos. |
| **Resultado Esperado** | Uma notificação com a placa, o valor e o saldo do veículo da coordenação marcada; nenhuma do outro. Ao tocar, abre a página inicial. |

### CT-11 — Instalação PWA (iOS)
| Item | Detalhe |
|---|---|
| **Pré-condição** | Acessar a aplicação via Safari no iOS. |
| **Passos** | 1. Aguardar o prompt de instalação customizado. 2. Seguir instruções (Compartilhar → Adicionar à Tela de Início). |
| **Resultado Esperado** | App é instalado na tela inicial com ícone e nome corretos. Abre em modo standalone. |

### CT-12 — Exportar/Compartilhar Saldo em Texto
| Item | Detalhe |
|---|---|
| **Pré-condição** | Veículos carregados. |
| **Passos** | 1. Clicar no botão "Enviar/Copiar". |
| **Resultado Esperado** | Mobile: Web Share API abre com texto formatado. Desktop: texto é copiado para clipboard com toast de confirmação. |

### CT-13 — Atualização em Tempo Real (Realtime)
| Item | Detalhe |
|---|---|
| **Pré-condição** | App aberto em um dispositivo; Supabase Realtime ativo. |
| **Passos** | 1. Abastecer ou recarregar um veículo na Neo Frota. 2. Aguardar a coleta seguinte (até 1 minuto). |
| **Resultado Esperado** | O saldo é atualizado automaticamente na interface sem reload. Em caso de recarga, há aviso com som e o indicador de "atualizado recentemente"; abastecimento não gera aviso. |

### CT-14 — Dica do Dia
| Item | Detalhe |
|---|---|
| **Pré-condição** | Edge Function `get-driving-tips` ativa; Google Sheets acessível. |
| **Passos** | 1. Acessar a aplicação. |
| **Resultado Esperado** | Uma dica de direção segura aleatória é exibida como toast flutuante. |

### CT-15 — Persistência de Preferências
| Item | Detalhe |
|---|---|
| **Pré-condição** | App carregado. |
| **Passos** | 1. Alterar modo de visualização para "Tabela". 2. Selecionar uma coordenação. 3. Recarregar a página. |
| **Resultado Esperado** | Modo de visualização permanece "Tabela" e coordenação permanece selecionada após reload. |

---

## Requisitos de Infraestrutura

### Ambiente de Produção

| Componente | Especificação |
|---|---|
| **Hosting** | Vercel (static site / SPA) |
| **CDN** | Incluso no Vercel (edge caching global) |
| **SSL/TLS** | Certificado HTTPS automático (Let's Encrypt) |
| **Domínio** | `frotagpm.vercel.app` (produção) |

### Supabase

| Componente | Especificação |
|---|---|
| **Projeto** | `xsavrqjqiqohqxcnrjes` |
| **Banco de Dados** | PostgreSQL 15+ gerenciado pelo Supabase |
| **Tabelas Principais** | `neo_disponiveis` e `neo_coleta` (somente leitura; gravadas pela função `neo-coletar`, do Frota Sul), `gpm_saldo_eventos` (do Gestão Frota), `gpm_abastecimentos` e `gpm_abastecimento_coleta` (gravadas pela função `gpm-coletar-abastecimentos`), `gpm_push_aparelhos`, `gpm_notificacoes`, `gpm_notificacao_envios` e `gpm_notificacao_config` (avisos push, sem acesso público), `vehicles`, `coordinations`, `vehicle_images`, `gestor_frota`, `push_notifications_log`, `push_subscriptions`, `user_preferences`, `bd_ativo` |
| **Realtime** | Habilitado para `neo_disponiveis` e `neo_coleta` |
| **Edge Functions** | `gpm-coletar-abastecimentos`, `gpm-notificar`, `get-driving-tips` e, até a ativação dos novos avisos, `send-push-notification` |
| **Row Level Security** | RLS habilitado nas tabelas sensíveis |
| **Agendamentos** | `gpm-coletar-abastecimentos` e `gpm-notificar` (a cada minuto); `gpm-limpar-notificacoes` (diário, histórico de 90 dias); `gpm-notificar-saldos` (aviso antigo, até a ativação dos novos) |

### Coletor de Abastecimentos

A função `gpm-coletar-abastecimentos` consulta a API da Neo e grava em `gpm_abastecimentos`. Veículo novo na Neo entra sozinho, com até 1 ano de histórico. A cada minuto ela verifica, nesta ordem, quem acabou de gastar saldo, uma carga inicial e o veículo há mais tempo sem revisão.

- **Situação:** `select * from gpm_abastecimento_coleta;` e, por placa, `select * from gpm_abastecimento_placas where erro is not null;`
- **Desligar:** `select cron.unschedule('gpm-coletar-abastecimentos');`. Faça isso se `neo_coleta.erro` citar limite de requisições: o limite da Neo é dividido com o coletor de saldos, que atende outros sites.
- **Privacidade:** o site não tem login. Condutor, número do cartão, posto e horário podem ser lidos por qualquer pessoa com o endereço.

### Avisos push

A função `gpm-notificar` tem três modos: `silencioso` (só registra o que enviaria), `teste` (só os aparelhos indicados) e `ativo`. O que aconteceu antes da troca de modo não é enviado.

- **Trocar de modo:** `select gpm_definir_modo_avisos('ativo');` ou `select gpm_definir_modo_avisos('teste', array['<ID da inscrição>']::uuid[]);`
- **Situação dos envios:** `select situacao, count(*) from gpm_notificacao_envios group by 1;`. Aceito pela OneSignal não quer dizer entregue no aparelho.
- **Descartados:** `select tipo, motivo, count(*) from gpm_notificacoes where motivo is not null group by 1, 2;`
- **Aparelhos registrados:** `select ativo, count(*), max(registrado_em) from gpm_push_aparelhos group by 1;`. O registro é público, como o painel, e para em 500 linhas. Se encher, `delete from gpm_push_aparelhos where registrado_em < now() - interval '180 days';` libera espaço sem tocar nas inscrições da OneSignal: quem abrir o painel de novo volta a ser registrado.

### Edge Functions — Variáveis de Ambiente (Secrets)

| Variável | Descrição |
|---|---|
| `ONESIGNAL_GPM_REST_API_KEY` | Chave da REST API do app "Frota GPM COMPESA", usada por `gpm-notificar` |
| `ONESIGNAL_APP_ID` e `ONESIGNAL_REST_API_KEY` | Usadas só pelo aviso antigo (`send-push-notification`) |
| `SISATEC_CODIGO` e `SISATEC_KEY` | Acesso à API da Neo (compartilhado com `neo-coletar`) |
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_ANON_KEY` | Chave anônima do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de service role (usada na Edge Function de push) |

### OneSignal (Push Notifications)

| Componente | Especificação |
|---|---|
| **Plataforma** | Web Push (Safari, Chrome, Firefox, Edge) |
| **Service Worker** | `OneSignalSDKWorker.js` na raiz pública |
| **Destinatários** | Inscrições indicadas uma a uma, conforme as coordenações de cada aparelho |
| **Tópicos** | `gpm-abastecimento`, `gpm-recarga` e `gpm-estorno`: um aviso novo substitui na bandeja só o anterior do mesmo tipo |

### Requisitos do Navegador

| Requisito | Detalhe |
|---|---|
| **Navegadores Suportados** | Chrome 80+, Safari 16.4+ (iOS), Firefox 100+, Edge 80+ |
| **Service Worker** | Necessário para PWA e push notifications |
| **JavaScript** | ES2020+ (módulos ESM) |
| **HTTPS** | Obrigatório para Service Worker e Web Push |

### Requisitos de Build

| Componente | Versão Mínima |
|---|---|
| **Node.js** | 18.x |
| **npm** | 9.x |
| **Vite** | 5.x |
| **TypeScript** | 5.x |

---

## Desenvolvimento Local

```sh
# 1. Clone o repositório
git clone <URL_DO_REPOSITORIO>
cd frota-gpm

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente
cp .env.example .env
# Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY

# 4. Inicie o servidor de desenvolvimento
npm run dev
```

## Scripts Disponíveis

| Script | Descrição |
|---|---|
| `npm run dev` | Inicia o servidor de desenvolvimento (Vite) |
| `npm run build` | Gera build de produção otimizado |
| `npm run build:dev` | Gera build em modo desenvolvimento |
| `npm run preview` | Serve o build de produção localmente |
| `npm run lint` | Executa verificação ESLint |
| `npm run test` | Executa testes unitários (Vitest) |
| `npm run test:watch` | Executa testes em modo watch |

---

## Licença

Este projeto é de uso exclusivo da **COMPESA** — Companhia Pernambucana de Saneamento.
