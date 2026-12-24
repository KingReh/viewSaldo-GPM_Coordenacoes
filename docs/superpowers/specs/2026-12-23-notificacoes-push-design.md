# Notificações push por coordenação

Data: 23/12/2026 · Situação: aprovado pelo usuário em 23/12/2026

## Intenção

Trocar o aviso genérico "saldo atualizado", enviado a todos, por avisos de abastecimento, recarga e estorno que digam o veículo, a operação e o valor. Cada aparelho recebe só os veículos das coordenações marcadas no seletor do topo da página inicial.

## Situação atual (medida em 23/12/2026)

- **OneSignal**: organização `6611659c-29d3-413a-870e-054c94e6cb9d`, app "Frota GPM COMPESA" (`18bb0c47-0bc7-4b2e-8e62-95207f14a59a`). São 13 inscrições: 3 no segmento de ativas e 10 no de inativas. O site não grava tags nem identificação nelas.
- **Envio**: o agendamento `gpm-notificar-saldos` chama `gpm_notificar_saldos()`, que chama a função `send-push-notification`, que envia ao segmento "Total Subscriptions". Essa função aceita a chave pública do site; portanto, qualquer visitante consegue dispará-la.
- **Filtro**: `selectedCoordinations`, em `frota-gpm-preferences-v2`, no `localStorage`. O servidor não o conhece.
- **Sistema parecido**: `neo-notificar` e as tabelas `neo_notificac*` são do Frota Sul (14 veículos, outro app). As contagens do pedido, 110 e 149, são de lá.
- **Banco**: compartilhado por três sites em produção.
- **Publicação**: a versão no ar ainda não tem a tela de abastecimentos.

## Fora do escopo

- Avisos técnicos (coleta ou rastreio parados).
- Aviso de queda de saldo sem compra correspondente, como transferência entre cartões.
- Filtro do Dashboard, favoritos e busca: não influenciam os avisos.
- Qualquer mudança no Frota Sul ou no Gestão Frota.

## O que não pode acontecer

- Um aparelho receber aviso de veículo fora das coordenações marcadas nele.
- Perder ou recriar uma inscrição, ou pedir nova permissão a quem já autorizou.
- A mesma operação gerar dois avisos no mesmo aparelho.
- Devolução de compra cancelada sair como recarga da gestão, quando a Neo já mostra o cancelamento.
- Falha nos avisos atrapalhar a coleta ou o registro de saldos.

## Abordagens

| | Vantagem | Custo |
|---|---|---|
| **A. Tabela no Supabase com inscrição e coordenações (escolhida)** | Monta o lote de cada aparelho; o filtro e o envio ficam no mesmo lugar | Uma tabela e um registro feito pelo painel |
| B. Tags na OneSignal | Sem tabela de aparelhos | Lotes por pessoa ficam complicados; depende do limite de tags do plano |

## Quem recebe

| Seletor no aparelho | Recebe |
|---|---|
| Uma ou mais coordenações | Só os veículos delas |
| Nenhuma | Toda a frota, inclusive veículo sem coordenação |
| Ainda não registrado | Nada, até abrir o painel atualizado uma vez |

- O painel registra a inscrição e o filtro ao abrir, quando o seletor muda e quando a inscrição muda. Se falhar, tenta de novo na próxima abertura ou quando a internet voltar.
- A coordenação do veículo é a do cadastro (`vehicles.coordination_id`) no momento do envio.
- Cada aparelho ou navegador é uma inscrição, com filtro próprio.
- Coordenação excluída do cadastro é ignorada. Se era a única marcada, o aparelho não recebe nada: nunca passa a receber toda a frota por isso.

## Os avisos

| Tipo | Título | Corpo | Ao tocar |
|---|---|---|---|
| Abastecimento | `RZO3G50 abasteceu R$ 300,00` | `39,6 L de Diesel S10 · Posto Santo Antônio — Cabo de Santo Agostinho` | Abastecimentos do veículo, com a compra em destaque |
| Recarga | `MAQ0003 recebeu R$ 150,00 da gestão` | `Saldo atual: R$ 152,36` | Visão Geral |
| Recargas em lote | `5 cartões recarregados:` | `RZO3G50 — R$ 150,00`, uma linha por cartão, até 8, e `e mais N` | Visão Geral |
| Estorno | `Abastecimento cancelado — RZO3G50` | `R$ 300,00 de 20/10 · o saldo foi devolvido ao cartão` | Abastecimentos do veículo, com aviso de que a compra foi cancelada |

- GNV é medido em m³; os demais combustíveis, em litros.
- Campo ausente some do texto, junto com o separador. Nada é presumido.
- Condutor e número do cartão não entram: o aviso aparece na tela bloqueada.
- No lote, a ordem é a da placa. O mesmo cartão recarregado duas vezes aparece em uma linha, com a soma, e conta como um cartão.
- "Visão Geral" é a página inicial. "Seção de Abastecimentos" é a parte de abastecimentos do detalhe do veículo.
- O toque abre o veículo mesmo que o seletor tenha mudado depois do envio.

## Regras de envio

1. **Origem dos eventos**
   - Abastecimento: linha nova em `gpm_abastecimentos`, exceto na carga inicial da placa.
   - Recarga: aumento registrado em `gpm_saldo_eventos`. A tabela é do Gestão Frota: só é lida, sem gatilho nela.
   - Estorno: compra dos últimos 7 dias que sumiu da Neo e foi apagada de `gpm_abastecimentos`. Mais de 5 apagadas na mesma operação é limpeza, não estorno.
2. **Frequência**: a fila é verificada a cada minuto.
3. **Agrupamento**: quando a recarga mais antiga completa 3 minutos, todas as que não estejam retidas (regra 4) saem juntas. Para cada aparelho contam só os veículos dele: 3 cartões ou mais viram lote; 1 ou 2 saem individualmente.
4. **Possível estorno**: recarga igual a uma compra da mesma placa nas últimas 24 horas fica retida. O coletor consulta essa placa com prioridade.
   - A compra sumiu da Neo: sai o estorno e a recarga é descartada.
   - A compra continua lá 6 minutos depois do aumento: sai como recarga.
   - Sem resposta da Neo em 20 minutos: sai como recarga. Um estorno descoberto depois ainda é avisado.
   - Histórico: 25 de 159 recargas (16%) teriam sido retidas, nas 44 placas já carregadas.
5. **Silêncio**: das 22h às 6h, horário de Recife, nada sai. Os pendentes saem depois das 6h.
6. **Validade**: abastecimento com mais de 24 horas no momento do envio é descartado. Recarga não tem valor mínimo.
7. **Compra cancelada antes do aviso**: sai só o estorno.
8. **Bandeja**: cada tipo substitui apenas o anterior do mesmo tipo (`web_push_topic` próprio; recarga individual e em lote usam o mesmo). Duas recargas individuais seguidas deixam visível só a última.
9. **Limite da OneSignal**: acima de 10 mensagens por inscrição em 15 minutos, o app é desativado temporariamente. O envio para em 8 por aparelho nesse prazo; o resto espera. O maior pico registrado foi de 7 quedas de saldo em 15 minutos.

## Falhas e repetição

- O conteúdo, os destinatários e uma `idempotency_key` são gravados **antes** da chamada. A repetição usa exatamente os mesmos, e a OneSignal reconhece a chave por 30 dias.
- Até 5 tentativas, com espera crescente (2, 5, 10 e 30 minutos). Em erro 429 vale o `Retry-After`.
- Situação de cada envio: pendente, aceito, rejeitado (a OneSignal recusou ou não havia inscrito válido) ou falha (esgotou as tentativas). Aceito não quer dizer entregue.
- Inscrição apontada como inválida é desativada na nossa tabela, nunca na OneSignal. Ela volta ao abrir o painel.
- Uma falha em um envio não segura os outros.

## Dados

Tudo novo, com prefixo `gpm_`, RLS ligada e sem leitura pública:

| Tabela | Guarda |
|---|---|
| `gpm_push_aparelhos` | ID da inscrição, coordenações marcadas, último registro, ativo |
| `gpm_notificacoes` | Um registro por operação, único por tipo e identificador; situação e motivo do descarte |
| `gpm_notificacao_envios` | Operações incluídas, destinatários, texto, situação, tentativas, erro e ID da OneSignal |
| `gpm_notificacao_config` | Modo, aparelhos de teste, silêncio, último evento de saldo lido e reserva da vez |

- O histórico é mantido por 90 dias, como no Frota Sul.
- O painel grava só por uma função do banco que recebe ID e coordenações, valida os dois, limita o total de registros e não devolve dados de ninguém.
- O site não tem login. Quem conhecesse o ID de uma inscrição, que é aleatório, poderia mudar o filtro dela, mas não ler nada.
- A função de envio exige segredo próprio do agendamento; a chave pública não serve.
- A chave da OneSignal fica só nos segredos do Supabase, com o nome `ONESIGNAL_GPM_REST_API_KEY`, para não depender da chave atual, que pode ser de outro app.

## Inscrições existentes

As 13 são preservadas: mesmo app, mesmo domínio, mesmo `OneSignalSDKWorker.js` e mesmo escopo. O painel lê o ID que o SDK já tem no navegador. Quem nunca autorizou continua vendo o convite atual. No iPhone, a orientação de instalar na Tela de Início passa a dizer que isso é necessário para receber avisos.

As inativas podem ser de navegadores abandonados. Só o registro dos aparelhos mostrará quantas ainda são usadas.

## Ativação

Cada passo no banco de produção, publicação e envio real tem confirmação do usuário.

1. Publicar o painel, com a tela de abastecimentos e o registro do filtro.
2. Criar as estruturas em modo **silencioso**: registra o que enviaria e a quem, sem chamar a OneSignal. O aviso antigo continua.
3. Conferir por pelo menos um dia útil os textos e destinatários simulados contra as operações reais.
4. Modo **teste**: envia só aos aparelhos indicados pelo usuário.
5. Modo **ativo**. No mesmo passo, desligar `gpm-notificar-saldos`. Eventos anteriores à ativação não são enviados.
6. Depois de estável, remover `gpm_notificar_saldos()` e o segredo `gpm_anon_key`, e desativar `send-push-notification`. O gatilho antigo de `vehicle_data` também a chama: só é removido depois de conferir se os outros sites o usam. `push_notifications_log` permanece como histórico.

Para voltar atrás: modo silencioso e religar o agendamento antigo.

## Testes

- **Automáticos**: todos os itens da seção 9 do pedido que não dependem de aparelho. Inclui filtros diferentes, filtro vazio, lote por aparelho, mais de 8 cartões, retenção e liberação de possível estorno, virada do silêncio, 24 horas, repetição após falha com a mesma chave e o teto de 15 minutos.
- **No banco**: chave pública sem leitura das tabelas e sem acesso ao envio.
- **Em aparelho real, com o usuário**: Android, navegador no computador e iPhone instalado; recebimento, texto, substituição na bandeja e toque com o painel aberto e fechado.

## Limitações

- A confirmação de entrega não está disponível no plano atual; só a aceitação.
- A Neo pode demorar até 5 minutos para listar uma compra; o aviso sai depois disso.
- Estorno sem aumento de saldo percebido só aparece quando o rodízio do coletor revisar a placa.
- Quem está inscrito aqui e no Frota Sul recebe os dois avisos dos 14 veículos de lá.
- Placas sem carga inicial (29 na medição) não avisam abastecimento nem estorno até serem carregadas.

## A cargo de quem constrói

Divisão de arquivos, nomes internos, índices e o visual do destaque, dentro do estilo atual. As regras e os textos do `neo-notificar` servem de base, copiados para uma função própria.
