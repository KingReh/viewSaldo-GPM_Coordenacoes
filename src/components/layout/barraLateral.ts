// A partir de 1024 px (lg), o cabeçalho das três telas vira uma barra lateral fixa à esquerda.
// Abaixo disso, continua no topo. A largura (15rem) se repete no recuo do conteúdo e na Dica do Dia.

/** Vai no <header>. */
export const BARRA_LATERAL =
  'lg:right-auto lg:h-dvh lg:w-60 lg:flex-col lg:items-stretch lg:justify-start lg:gap-8 lg:overflow-y-auto lg:border-y-0 lg:border-l-0 lg:border-r lg:px-4 lg:py-8';

/** Vai no grupo de botões do cabeçalho. */
export const ACOES_DA_BARRA = 'lg:flex-1 lg:flex-col lg:items-stretch';

/** Botão que ocupa a largura da barra, com ícone e nome alinhados à esquerda. */
export const BOTAO_DA_BARRA = 'lg:w-full lg:justify-start';

/** Vai no contêiner do conteúdo, para ele não ficar embaixo da barra. */
export const RECUO_DA_BARRA = 'lg:pl-60';
