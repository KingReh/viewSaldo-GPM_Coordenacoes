# Detalhe do veículo com abastecimentos

Data: 23/12/2026 · Situação: aprovado pelo usuário em 23/12/2026

## Intenção

Abrir um veículo e entender para onde foi o crédito e se o saldo vai durar, sem procurar a placa no Dashboard. O objetivo foi presumido por quem escreveu e aceito pelo usuário junto com o desenho.

## Fora do escopo

Mudanças no banco, no coletor, nos outros dois sites e no Dashboard.

## O que não pode acontecer

- Números diferentes dos do Dashboard para a mesma placa e o mesmo período.
- Falha nos abastecimentos impedir o uso do resto do detalhe.
- Dado incompleto aparecer como completo.

## Abordagens

| | Vantagem | Custo |
|---|---|---|
| **A. Ler só a placa, ao abrir o detalhe (escolhida)** | Leve; reaproveita os cálculos do Dashboard | Uma consulta por veículo aberto |
| B. Carregar a frota inteira a cada abertura | Reaproveita a leitura atual sem mudança | Mais lento, para usar uma placa só |
| C. Link para o Dashboard | Quase sem código | Não enriquece o detalhe |

## Tela

```
[ foto · placa · saldo atual                        ]
[ alerta de manutenção, se houver                   ]
[7 dias | 30 dias | Mês atual | Mês anterior]
[Consumo] [Litros] [Preço médio/L] [Rendimento km/l]
Previsão de saldo · Última recarga: data e valor
[ gráfico: consumo e recargas por dia               ]
Abastecimentos: data, valor, litros, preço/L, posto,
                km, condutor, cartão    [Mostrar mais]
Ajustes de crédito (só se houver)
[ especificações, como hoje                         ]
```

- **Período**: abre em 30 dias. Dias no fuso de Recife.
- **Previsão**: saldo dividido pelo consumo diário dos últimos 30 dias, para qualquer veículo com 3 ou mais compras nesse prazo. Não depende do período escolhido.
- **Rendimento**: não aparece para máquinas e geradores (`MAQ`, `GER`), que usam horímetro.
- **Saldo oculto**: placa com saldo oculto também não mostra previsão, recargas nem ajustes.
- **Recargas e ajustes**: existem desde 26/11/2026; período anterior a isso mostra o aviso do Dashboard.
- **Carregando, sem compras, falha ou dados desatualizados**: aviso só nesta parte; o resto do detalhe continua funcionando.
- **Celular**: uma coluna, com os abastecimentos em cartões.

## Privacidade

Condutor e cartão aparecem também aqui. O site não tem login; o usuário autorizou a publicação no Dashboard em 23/12/2026 e foi lembrado disso ao aprovar este desenho.

## Testes

Leitura restrita à placa, previsão com saldo alto, equipamento sem rendimento, saldo oculto, falha isolada, troca de período e de veículo.

## A cargo de quem constrói

Divisão de arquivos, nomes internos e detalhes visuais dentro do estilo atual.
