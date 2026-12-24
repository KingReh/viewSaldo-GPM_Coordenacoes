# Dashboard com abastecimentos de toda a frota

Data: 23/12/2026 · Situação: aguardando aprovação

Itens marcados com **(proposta)** são escolhas de quem escreveu, ainda não discutidas com o usuário.

## Intenção

Enriquecer o Dashboard com o que a Neo oferece. Hoje ele mostra só a composição da frota e o saldo atual. O detalhe de cada abastecimento (litros, preço, posto, km, condutor) existe apenas para 14 dos 66 veículos, os do Frota Sul.

Objetivo presumido **(proposta)**: acompanhar o uso do crédito e agir antes que um veículo fique sem saldo.

## Objetivos

- Detalhe de abastecimento para todos os veículos que a Neo lista na unidade.
- Veículo novo entra sozinho, com o histórico, sem mudança de código nem de cadastro.
- Dashboard com consumo real, preço, postos, condutores e veículos que precisam de atenção.

## Fora do escopo

- Mapa, posição e trajetos: o rastreador cobre 8 veículos e está com erro.
- Alterar os outros dois sites ou criar novas notificações.
- Login e restrição de acesso.

## O que não pode acontecer

- Parar ou atrasar a coleta de saldos, que atende outros sites.
- Gerar aviso no Frota Sul por causa de veículo deste site.
- Apresentar ajuste de crédito como consumo, ou dado incompleto como completo.

## Situação atual

- A função `neo-coletar` roda a cada minuto. Ela lê os veículos da unidade e grava os saldos em `neo_disponiveis`, mas só busca abastecimentos das placas fixas do Frota Sul.
- `gpm_registrar_saldos` registra cada mudança de saldo em `gpm_saldo_eventos`, desde 26/11/2026.
- Nas placas com detalhe, 49 de 60 quedas de saldo tinham compra de mesmo valor. As demais parecem ajustes.
- A compra mais antiga já coletada é de 17/09/2026.
- A API recusou 14 chamadas em 6 segundos e aceitou 12 com intervalo de 3 segundos. Não foi encontrada documentação pública dela.

## Abordagens

| | Vantagem | Custo |
|---|---|---|
| **A. Coletor e tabela próprios (escolhida)** | Não altera nada dos outros sites | Mais um serviço; divide o limite da API |
| B. Ampliar `neo-coletar` | Um só coletor | Muda o Frota Sul em produção; uma falha pararia os saldos dos três sites |
| C. Cadastrar a frota em `neo_emprestados` | Quase sem código | Colocaria a frota inteira no painel e nos avisos do Frota Sul |

O usuário aprovou a A em 23/12/2026, com cartão e condutor incluídos.

## Banco

Só acréscimos, todos com prefixo `gpm_`. Nenhum objeto existente é alterado.

- **`gpm_abastecimentos`**: `id` (código da Neo, chave primária), placa, data e hora, posto, endereço, bairro, cidade, UF, latitude, longitude, combustível, litros, valor, preço por litro, km, km anterior, condutor, número e final do cartão, tipo de venda e `criado_em`. Índices por data e por placa com data.
- **`gpm_abastecimento_placas`**: controle por placa, com carga inicial concluída, última revisão, último erro e próxima tentativa. Sem leitura pública.
- **`gpm_abastecimento_coleta`**: uma linha com a situação geral: última verificação, último sucesso, erro, reserva da vez e quantas placas ainda aguardam a carga.
- **Permissões**: `anon` e `authenticated` apenas leem `gpm_abastecimentos` e `gpm_abastecimento_coleta`. Só a chave de serviço grava.
- **Segredo próprio** no cofre e agendamento `gpm-coletar-abastecimentos`, a cada minuto.

A migração traz, em comentário, os comandos para desfazer tudo.

## Coletor

Função `gpm-coletar-abastecimentos`, neste repositório. Usa as credenciais da Neo já guardadas no servidor e recusa chamadas sem o segredo.

Em cada execução:

1. Reserva a vez, para não haver duas execuções juntas. A reserva expira sozinha.
2. Aguarda `neo-coletar` terminar. Se ele não liberar a tempo, encerra e tenta no minuto seguinte.
3. Escolhe até 3 placas de `neo_disponiveis`, nesta ordem **(proposta)**:
   1. com queda de saldo ainda não conferida, até 6 minutos após a queda;
   2. sem carga inicial, no máximo uma por execução;
   3. a que está há mais tempo sem revisão.
4. Busca os abastecimentos: 365 dias na carga inicial; depois, 7 dias antes da última revisão.
5. Compara com o banco e grava o que mudou. Compra que sumiu da Neo dentro da janela é apagada, pois foi cancelada.

Regras:

- Intervalo de 3 segundos entre chamadas e nenhuma chamada nova no fim do minuto.
- Resposta 429 encerra a execução, sem insistir.
- A placa só é gravada depois de todas as páginas chegarem. Falha não apaga nem marca como revisada.
- Placa com erro espera antes de tentar de novo, para não travar a fila.
- Chave da API e URL nunca aparecem em log ou mensagem de erro.
- Veículo que sai da frota deixa de ser consultado, mas mantém o histórico.

Prazos esperados: compra visível em até cerca de 6 minutos, revisão completa da frota em pouco mais de 1 hora e carga inicial de 1 a 2 horas.

## Dashboard

Tudo respeita o filtro de coordenação. Os gráficos e tabelas atuais permanecem, abaixo do conteúdo novo.

```
[Coordenações v]  [7 dias | 30 dias | Mês atual | Mês anterior]
[Saldo total] [Consumo] [Litros] [Preço médio/L] [Recarregado] [Saldo baixo]
[ Consumo e recargas por dia              ] [ Precisam de atenção     ]
[ Consumo por coordenação ] [ Maiores consumidores ] [ Postos         ]
[ Preço médio por combustível ] [ Rendimento km/l ] [ Frota por ano   ]
[ Últimos abastecimentos: data, placa, valor, litros, posto, condutor,
  cartão ]
[ Ajustes de crédito ]
[ ...gráficos e tabelas atuais... ]
```

- **Período**: abre em "Mês atual" **(proposta)**. Dias no fuso de Recife.
- **Consumo**: soma do valor das compras, nunca das quedas de saldo.
- **Preço médio**: valor total dividido pelos litros.
- **Recarregado**: soma dos aumentos de saldo, disponível desde 26/11/2026. Inclui créditos depois retirados, que aparecem em ajustes.
- **Precisam de atenção**: saldo abaixo de R$ 100, do menor para o maior, com última recarga e dias estimados até zerar. A estimativa usa o consumo dos últimos 30 dias e só aparece com 3 ou mais compras **(proposta)**.
- **Postos**: valor, compras e preço médio por combustível, pois diesel e gasolina não são comparáveis.
- **Rendimento**: soma dos km dividida pela soma dos litros. Usa só trechos em que o hodômetro avançou e o resultado fica entre 1 e 60 km/l **(proposta)**. Na amostra, 120 de 133 registros de veículos passam. Equipamentos (`MAQ`, `GER`) ficam fora.
- **Ajustes de crédito**: queda sem compra correspondente da mesma placa e valor. Cada compra explica uma só queda. Quedas com menos de 10 minutos, ou de placa ainda sem carga, não são classificadas.
- **Limite conhecido**: recarga e compra no mesmo minuto se misturam em um único evento de saldo e podem aparecer como ajuste.
- **Exportação**: XLSX, ODS e PDF passam a trazer indicadores, abastecimentos e ajustes do período, com condutor e cartão **(proposta)**.

### Estados da tela

- Durante a carga inicial: "Histórico em carregamento: faltam N veículos".
- Sem compras no período: mensagem no lugar do gráfico vazio.
- Falha na leitura: erro nos blocos novos; saldos e gráficos atuais continuam funcionando.
- Coleta de abastecimentos sem sucesso há mais de 30 minutos: aviso de dados desatualizados **(proposta)**.
- Celular: uma coluna, com a lista de abastecimentos em cartões.

A tela relê os dados a cada minuto e busca todas as páginas, pois o Supabase devolve no máximo 1.000 linhas por consulta.

## Privacidade

O site não tem login: qualquer pessoa com o endereço poderá ler condutor, número completo do cartão, posto e horário. O usuário foi informado e autorizou a publicação em 23/12/2026.

## Testes

- **Coletor**: escolha de placas, janelas, comparação com o banco, 429, falha no meio da paginação, veículo novo e chave fora das mensagens de erro.
- **Dashboard**: período no fuso de Recife, consumo, preço médio, rendimento, ajustes, paginação e filtro de coordenação.
- **Conferência real**: as compras das 14 placas do Frota Sul devem ser iguais em `gpm_abastecimentos` e `neo_abastecimentos`, no período comum.

## Implantação

1. Migração, sem o agendamento.
2. Função publicada e uma execução manual conferida.
3. Agendamento ligado, acompanhando a carga e os erros de `neo-coletar`.
4. Conferência com o Frota Sul.
5. Publicação do Dashboard.

Se `neo-coletar` passar a receber 429, o agendamento novo é desligado imediatamente.

## A cargo de quem constrói

Divisão de arquivos e componentes, tipos de gráfico e detalhes visuais dentro do estilo atual, nomes internos e tempo de espera após erro.
