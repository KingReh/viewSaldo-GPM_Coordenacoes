// Conteúdo do guia. Para incluir um tópico, acrescente um item em TOPICOS: a central, a busca e o tutorial
// o leem daqui. Os nomes em negrito são os que aparecem na tela; ao mudar um rótulo no sistema, mude aqui.
// Alvos são atributos `data-guia` nos elementos reais. src/test/guia.test.tsx confere tudo isso.
import type { Passo, Secao, Topico } from './tipos';

export const SECOES: Secao[] = [
  { id: 'primeiros-passos', titulo: 'Primeiros passos', resumo: 'O que é o painel, como ele se organiza e como começar.' },
  { id: 'interface', titulo: 'Conhecendo a interface', resumo: 'O que significam a barra de navegação, o menu, os avisos e os ícones.' },
  { id: 'telas', titulo: 'Conhecendo cada tela', resumo: 'Para que serve cada tela e o que dá para fazer nela.' },
  { id: 'na-pratica', titulo: 'Aprendendo na prática', resumo: 'Tutoriais que acompanham você nas telas reais.' },
  { id: 'recursos', titulo: 'Recursos e funcionalidades', resumo: 'Filtros, ordenação, gráficos, temas e outros recursos.' },
  { id: 'duvidas', titulo: 'Dúvidas frequentes', resumo: 'Respostas diretas para as perguntas mais comuns.' },
];

const ABRIR_MENU: Passo = {
  titulo: 'Abra o menu',
  texto: 'Clique no botão redondo do canto inferior direito. Ele abre o **Acesso Rápido**.',
  alvo: 'menu-rapido',
  clique: true,
};

const ABRIR_VEICULO: Passo = {
  titulo: 'Abra o veículo',
  texto: 'Na tabela e nos cards, clique no veículo desejado. No carrossel, clique no ícone **i** do cartão. Os detalhes abrem em uma janela.',
  alvo: 'veiculo',
  clique: true,
  ausente: 'Nenhum veículo está listado agora. Limpe a busca e o filtro de coordenação para a lista voltar.',
};

const ABRIR_MANUTENCAO: Passo = {
  titulo: 'Entre em GPM Manutenção',
  texto: 'Clique em **GPM Manutenção**. A janela abre na aba **Solicitação**.',
  alvo: 'menu-manutencao',
  clique: true,
  ausente: 'O menu está fechado. Clique no botão redondo do canto inferior direito para abri-lo.',
};

const ABRIR_PAINEL: Passo = {
  titulo: 'Abra o Painel Geral',
  texto: 'Clique na aba **Painel Geral**. Ela lista os veículos em manutenção.',
  alvo: 'manut-aba-painel',
  clique: true,
  ausente: 'Abra antes a janela GPM Manutenção, pelo menu do canto inferior direito.',
};

const SEM_REGISTRO = 'Este item só aparece quando há pelo menos um veículo no Painel Geral. Se a lista estiver vazia, treine na simulação deste tópico.';

export const TOPICOS: Topico[] = [
  // ─── Primeiros passos ───
  {
    id: 'o-que-e',
    secao: 'primeiros-passos',
    titulo: 'O que é o Frota GPM',
    resumo: 'Um painel para consultar o saldo de combustível e acompanhar os veículos da frota.',
    corpo: `Cada veículo da frota tem um cartão de combustível com um saldo em reais. O **Frota GPM** mostra quanto resta em cada cartão, sem você precisar entrar no sistema da NEO, a empresa que administra os cartões.

Com ele você pode:

- ver o saldo de qualquer veículo;
- saber quanto cada veículo consumiu, onde abasteceu e quando o saldo deve acabar;
- pedir transferência de saldo ao gestor da frota;
- registrar veículos que precisam de manutenção;
- encontrar o posto com o menor preço.

Não há senha: todos que abrem o endereço veem as mesmas informações. Os saldos se atualizam sozinhos, sem botão de atualizar.`,
    caminho: ['Página inicial'],
    rota: '/',
    termos: ['sistema', 'painel', 'site', 'aplicativo', 'neo', 'senha', 'login', 'compesa', 'finalidade'],
    perguntas: ['Para que serve este sistema?', 'Preciso de senha para entrar?'],
    relacionados: ['como-se-organiza', 'consultar-saldo', 'posso-estragar'],
  },
  {
    id: 'como-se-organiza',
    secao: 'primeiros-passos',
    titulo: 'Como o painel se organiza',
    resumo: 'São duas telas principais e um menu com as outras ferramentas.',
    corpo: `- **Página inicial**: a lista da frota com o saldo de cada veículo. É onde você passará a maior parte do tempo.
- **Dashboard**: números e gráficos de toda a frota. Abre pelo botão **Dashboard**.
- **Acesso Rápido**: o botão redondo no canto inferior direito, presente nas duas telas. Reúne manutenção, transferência, postos e temas.
- **Guia**: este guia, com explicações e tutoriais.

Os botões **Início**, **Guia** e **Dashboard** ficam na barra de navegação de todas as telas: à esquerda no computador, no alto no celular. No computador, o botão da tela em que você está fica destacado. No celular, aparecem só os das outras duas telas, apenas com o ícone: casa, chapéu de formatura e gráfico.

Ao abrir um veículo, os detalhes dele aparecem em uma janela por cima da lista. Para voltar, feche a janela no **X**.`,
    caminho: ['Página inicial'],
    rota: '/',
    termos: ['menu', 'navegação', 'telas', 'estrutura', 'mapa'],
    perguntas: ['Quais telas existem?', 'Onde fica cada coisa?'],
    relacionados: ['tela-frota', 'tela-dashboard', 'menu-rapido'],
    demos: ['mapa-inicio'],
  },
  {
    id: 'como-usar-guia',
    secao: 'primeiros-passos',
    titulo: 'Como usar este guia',
    resumo: 'Siga a ordem sugerida ou busque direto o que precisa.',
    corpo: `Para abrir o guia, clique em **Guia**, na barra à esquerda da página inicial ou do Dashboard. No celular, a barra fica no alto e o botão mostra só o chapéu de formatura.

- **Ler**: cada tópico explica um assunto. No fim, clique em **Marcar como lido**.
- **Iniciar tutorial**: o guia leva você à tela real e destaca onde clicar. Quem clica é sempre você: **Avançar** só muda a explicação.
- **Mostrar na tela**: aponta onde o recurso fica.
- **Buscar**: escreva como falaria, por exemplo "quanto tem no carro".

Você pode sair de um tutorial a qualquer momento e continuar depois do mesmo passo. O progresso fica guardado só neste navegador.

Passos marcados com **Ação real** gravam ou enviam algo de verdade. Alguns tópicos têm uma **Simulação** com dados fictícios, para treinar sem risco.

No teclado, durante um tutorial: **F6** alterna entre o balão do guia e o item destacado, e **Esc** no balão encerra o tutorial.`,
    caminho: ['Barra de navegação', 'Guia'],
    rota: '/',
    alvo: 'abrir-guia',
    termos: ['ajuda', 'manual', 'tutorial', 'progresso', 'simulação', 'teclado', 'atalho'],
    perguntas: ['Como funciona o tutorial?', 'Como volto para o guia?'],
    relacionados: ['como-se-organiza', 'posso-estragar'],
  },
  {
    id: 'instalar-app',
    secao: 'primeiros-passos',
    titulo: 'Instalar no celular ou no computador',
    resumo: 'Deixa o painel com um ícone próprio, como um aplicativo.',
    corpo: `**No Android e no computador (Chrome ou Edge):** quando o convite **Instalar App** aparecer, clique em **Instalar Agora** e confirme.

**No iPhone:** abra o painel no Safari, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.

Se você fechar o convite, ele volta a ser oferecido depois de 7 dias. Quem já instalou não vê o convite.

No iPhone, os avisos no celular só funcionam com o painel instalado na Tela de Início.`,
    caminho: ['Convite Instalar App'],
    termos: ['aplicativo', 'app', 'iphone', 'android', 'ícone', 'tela de início', 'atalho', 'celular', 'baixar'],
    perguntas: ['Como instalo o aplicativo?', 'Tem aplicativo para celular?'],
    relacionados: ['avisos-celular'],
  },

  // ─── Conhecendo a interface ───
  {
    id: 'situacao-dados',
    secao: 'interface',
    titulo: 'Saber se os saldos estão atualizados',
    resumo: 'A barra de navegação mostra a situação dos dados e o horário da última atualização.',
    corpo: `Olhe o fim da barra à esquerda, em qualquer uma das duas telas. No celular, olhe o canto superior direito:

- **Você está online** (no celular, **Online**), em verde: os saldos estão em dia.
- **Sincronizando...**: o painel está buscando os dados. Aguarde alguns segundos.
- **Saldos desatualizados** (no celular, **Desatualizado**), em amarelo: faz mais de 10 minutos que a NEO não envia dados novos.

Logo abaixo, o relógio mostra quando foi a última atualização. Você não precisa recarregar a página: os saldos mudam sozinhos.`,
    caminho: ['Barra de navegação', 'Situação dos dados'],
    rota: '/',
    alvo: 'situacao-dados',
    termos: ['online', 'sincronizando', 'horário', 'última atualização', 'tempo real', 'atualizar', 'recarregar'],
    perguntas: ['O saldo que vejo é o de agora?', 'Como atualizo a página?'],
    relacionados: ['aviso-desatualizado'],
    demos: ['situacao-dados'],
  },
  {
    id: 'aviso-desatualizado',
    secao: 'interface',
    titulo: 'O aviso "Os saldos deste site estão desatualizados"',
    resumo: 'Uma faixa amarela explica por que os saldos pararam de atualizar e o que fazer.',
    corpo: `A faixa aparece no alto das duas telas quando o painel deixa de receber os saldos. Ela mostra a **última atualização** e uma orientação curta. Clique nela para ver as explicações completas.

Enquanto a faixa estiver visível, o saldo na tela pode não ser o de agora. Para saber o saldo certo, fale com a GPM.

Ela some sozinha quando os saldos voltam a atualizar. Não é possível fechá-la antes disso.`,
    caminho: ['Página inicial', 'Faixa amarela no alto'],
    rota: '/',
    termos: ['faixa', 'amarelo', 'parado', 'fora do ar', 'neo', 'errado', 'antigo'],
    perguntas: ['Por que o saldo está errado?', 'O saldo não mudou depois que abasteci, o que faço?'],
    relacionados: ['situacao-dados'],
  },
  {
    id: 'menu-rapido',
    secao: 'interface',
    titulo: 'O menu Acesso Rápido',
    resumo: 'O botão redondo no canto inferior direito reúne as ferramentas do painel.',
    corpo: `Clique no botão para abrir o menu e de novo, no **X**, para fechá-lo. As opções são:

- **Ordens de Manutenção GAD** e **AutoVision**: abrem outros sistemas, em uma nova aba;
- **GPM Manutenção**: controle dos veículos em manutenção;
- **Solicitar Transferência**: pedido de saldo ao gestor;
- **Onde Abastecer**: postos por preço e distância;
- **Personalizar Tema**: cores do painel.`,
    caminho: ['Canto inferior direito'],
    rota: '/',
    alvo: 'menu-rapido',
    termos: ['botão redondo', 'botão flutuante', 'opções', 'ferramentas', 'três riscos'],
    perguntas: ['Onde fica o menu?', 'Para que serve o botão redondo?'],
    relacionados: ['outros-sistemas', 'tela-manutencao', 'solicitar-transferencia', 'onde-abastecer', 'temas'],
  },
  {
    id: 'icones',
    secao: 'interface',
    titulo: 'Ícones e gestos úteis',
    resumo: 'Copiar a placa, favoritar e ler as explicações escondidas.',
    corpo: `- **Placa**: clique na placa para copiá-la. Depois é só colar onde precisar.
- **Estrela**: marca o veículo como favorito.
- **Letra i dentro de um círculo**, no veículo: abre os detalhes. Ao lado de um número ou título: explica o que ele significa. No **Painel Geral** da manutenção: mostra os problemas do veículo.
- **Chave de ferramenta amarela**: o veículo está na oficina. No modo de cards, clique nela para ver há quanto tempo.
- **Seta para baixo**: há mais detalhes. Clique para abrir ou recolher.`,
    caminho: ['Página inicial'],
    rota: '/',
    termos: ['copiar placa', 'símbolo', 'botão', 'interrogação', 'chave', 'informação', 'inoperante'],
    perguntas: ['O que significa a chave amarela?', 'Como copio a placa?', 'Para que serve este botão?'],
    relacionados: ['favoritar', 'tela-veiculo'],
  },

  // ─── Conhecendo cada tela ───
  {
    id: 'tela-frota',
    secao: 'telas',
    titulo: 'Página inicial: a lista da frota',
    resumo: 'Mostra todos os veículos com o saldo de cada um.',
    corpo: `De cima para baixo, você encontra:

- o filtro por coordenação, que é o setor responsável pelo veículo;
- a soma dos saldos da frota;
- a barra de controle, com abas, modo de visualização, ordenação, envio e busca;
- a lista de veículos.

Suas escolhas de filtro, aba, visualização e ordenação ficam guardadas neste navegador e voltam na próxima visita. O texto da busca, não.`,
    caminho: ['Página inicial'],
    rota: '/',
    termos: ['início', 'home', 'principal', 'lista', 'veículos'],
    perguntas: ['Onde vejo todos os veículos?'],
    relacionados: ['consultar-saldo', 'filtrar-coordenacao', 'somatorio', 'abas'],
  },
  {
    id: 'tela-veiculo',
    secao: 'telas',
    titulo: 'Detalhes do veículo',
    resumo: 'Reúne saldo, consumo, abastecimentos, documento e manutenção de um veículo.',
    corpo: `Na tabela e nos cards, clique no veículo para abrir. No carrossel, clique no ícone **i** do cartão. A janela mostra:

- placa, modelo, coordenação e **Saldo Atual**;
- a caixa **Veículo em Manutenção**, se ele estiver na oficina;
- **Consumo e abastecimentos**, com o período que você escolher;
- **Especificações**: tipo de frota (próprio ou locado), combustível e fabricante;
- os botões **Visualizar CRLV** e **Abrir GPM Manutenção**.

O **CRLV** é o documento do veículo. O botão só aparece quando há documento cadastrado para a placa.`,
    caminho: ['Página inicial', 'Abra um veículo'],
    rota: '/',
    termos: ['ficha', 'informações', 'modelo', 'fabricante', 'especificações', 'próprio', 'locado', 'janela'],
    perguntas: ['Onde vejo os dados do veículo?', 'Como sei se o veículo é locado?'],
    relacionados: ['consumo-veiculo', 'crlv', 'favoritar'],
  },
  {
    id: 'tela-dashboard',
    secao: 'telas',
    titulo: 'Dashboard: a visão geral da frota',
    resumo: 'Números, gráficos e listas de abastecimentos de toda a frota.',
    corpo: `Use para responder perguntas sobre o conjunto: quanto a frota gastou no mês, quais veículos estão quase sem saldo, qual coordenação consome mais.

A tela tem duas partes. A de cima trata dos **abastecimentos** e obedece ao período escolhido. A de baixo descreve a **frota**: quantidade de veículos, tipos, modelos e saldos.

O filtro de coordenação daqui é separado do filtro da página inicial e não fica guardado. Para voltar à lista de veículos, clique em **Início**, na barra de navegação.`,
    caminho: ['Barra de navegação', 'Dashboard'],
    rota: '/',
    alvo: 'link-dashboard',
    termos: ['gráfico', 'indicadores', 'painel de inteligência', 'estatística', 'gestão', 'números'],
    perguntas: ['Onde vejo os gráficos?', 'Quanto a frota gastou no mês?'],
    relacionados: ['periodo', 'graficos', 'conferir-abastecimentos', 'exportar-dashboard'],
  },
  {
    id: 'tela-manutencao',
    secao: 'telas',
    titulo: 'GPM Manutenção: veículos na oficina',
    resumo: 'Registra e acompanha os veículos que precisam de conserto.',
    corpo: `A janela tem duas abas:

- **Solicitação**: formulário para incluir um veículo na lista;
- **Painel Geral**: lista dos veículos incluídos, com as datas de cada etapa.

Cada veículo passa por quatro etapas, na ordem do diagrama abaixo. **GAD** é a área que atende os pedidos de manutenção.

A lista é a mesma para todos que usam o painel. O que você incluir ou alterar aparece para as outras pessoas. Se houver coordenação marcada no filtro da tela, a lista mostra só os veículos dela.`,
    caminho: ['Acesso Rápido', 'GPM Manutenção'],
    rota: '/',
    termos: ['oficina', 'conserto', 'quebrado', 'gad', 'ordem de serviço', 'os'],
    perguntas: ['Onde vejo os veículos em manutenção?'],
    relacionados: ['registrar-manutencao', 'acompanhar-manutencao', 'registrar-retorno'],
    demos: ['fluxo-manutencao'],
  },

  // ─── Aprendendo na prática ───
  {
    id: 'consultar-saldo',
    secao: 'na-pratica',
    titulo: 'Consultar o saldo de um veículo',
    resumo: 'Encontre o veículo pela placa ou pelo modelo e veja quanto resta.',
    corpo: `A cor ajuda a perceber quem precisa de atenção. Nas listas, o saldo baixo fica em vermelho e o médio em amarelo. Nos detalhes do veículo, o saldo alto aparece em verde.`,
    caminho: ['Página inicial', 'Buscar placa ou modelo'],
    rota: '/',
    termos: ['combustível', 'gasolina', 'cartão', 'quanto tem', 'valor', 'placa', 'pesquisar', 'vermelho', 'amarelo', 'verde'],
    perguntas: ['Quanto tem de saldo no carro?', 'Como encontro um veículo pela placa?', 'O que significam as cores do saldo?'],
    relacionados: ['filtrar-coordenacao', 'consumo-veiculo', 'veiculo-nao-aparece'],
    demos: ['cores-saldo'],
    resultado: 'Você já sabe encontrar um veículo e ler o saldo dele.',
    passos: [
      { titulo: 'Digite a placa', texto: 'Escreva a placa ou parte dela em **Buscar placa ou modelo**. Com ou sem hífen, funciona. A lista diminui enquanto você digita.', alvo: 'busca' },
      { titulo: 'Leia o saldo', texto: 'O valor em reais no veículo é o saldo do cartão. Em vermelho, resta menos de R$ 100.', alvo: 'saldo-veiculo', ausente: 'Nenhum veículo corresponde à busca. Confira a placa ou apague o texto da busca.' },
      ABRIR_VEICULO,
      { titulo: 'Confira o Saldo Atual', texto: 'O **Saldo Atual** fica no alto da janela e muda sozinho se o veículo abastecer. Para sair, clique no **X**.', alvo: 'detalhe-saldo', ausente: 'Esta parte aparece com os detalhes de um veículo abertos. Volte um passo e abra um veículo.' },
    ],
  },
  {
    id: 'filtrar-coordenacao',
    secao: 'na-pratica',
    titulo: 'Ver só os veículos da sua coordenação',
    resumo: 'O filtro esconde os veículos dos outros setores.',
    corpo: `Você pode marcar mais de uma coordenação. Sem nenhuma marcada, aparecem todas.

A escolha fica guardada neste navegador e também vale para a soma dos saldos, para a lista de manutenção e para o nome da coordenação no pedido de transferência. A aba **Indefinidos** não muda, pois seus veículos não têm coordenação.`,
    caminho: ['Página inicial', 'Filtrar por Coordenação'],
    rota: '/',
    termos: ['filtro', 'setor', 'equipe', 'unidade', 'limpar'],
    perguntas: ['Como uso o filtro?', 'Como vejo só os carros do meu setor?', 'Como limpo o filtro?'],
    relacionados: ['abas', 'veiculo-nao-aparece'],
    resultado: 'Você já sabe mostrar só os veículos que interessam.',
    passos: [
      { titulo: 'Abra o filtro', texto: 'Clique em **Filtrar por Coordenação**. Se já houver uma escolha, o botão mostra o nome dela.', alvo: 'filtro-coordenacao', clique: true },
      { titulo: 'Marque a coordenação', texto: 'Clique no nome da sua coordenação. **Selecionar todas** marca ou desmarca tudo de uma vez.', alvo: 'filtro-lista', ausente: 'A lista de coordenações se fechou, o que acontece depois de cada escolha. Para marcar outra, abra o filtro de novo.' },
      { titulo: 'Confira e limpe', texto: 'O botão passa a mostrar sua escolha. Para voltar a ver todos, clique em **Limpar filtros**, ao lado dele.', alvo: 'filtro-coordenacao' },
    ],
  },
  {
    id: 'favoritar',
    secao: 'na-pratica',
    titulo: 'Marcar um veículo como favorito',
    resumo: 'Deixe à mão os veículos que você consulta sempre.',
    corpo: `Os favoritos ficam guardados só neste navegador: outras pessoas não veem os seus, e eles não aparecem em outro aparelho.

Nos modos de cards e carrossel, a estrela também aparece no próprio veículo. Na tabela, ela fica à esquerda da placa, no computador.`,
    caminho: ['Página inicial', 'Abra um veículo', 'Estrela'],
    rota: '/',
    termos: ['estrela', 'salvar', 'preferido', 'marcar', 'desmarcar'],
    perguntas: ['Como salvo um veículo nos favoritos?', 'Como tiro um veículo dos favoritos?'],
    relacionados: ['abas', 'preferencias-sumiram'],
    resultado: 'Você já sabe montar sua lista de favoritos.',
    passos: [
      ABRIR_VEICULO,
      { titulo: 'Clique na estrela', texto: 'A estrela ao lado da placa fica dourada quando o veículo é favorito. Clique de novo para desmarcar.', alvo: 'detalhe-favoritar', ausente: 'A estrela aparece com os detalhes de um veículo abertos. Volte um passo e abra um veículo.' },
      { titulo: 'Veja seus favoritos', texto: 'Feche a janela no **X** e clique na aba com a estrela: **Favoritos** (no celular, **Fav**). O número mostra quantos são.', alvo: 'abas' },
    ],
  },
  {
    id: 'consumo-veiculo',
    secao: 'na-pratica',
    titulo: 'Ver o consumo e os abastecimentos de um veículo',
    resumo: 'Quanto gastou, onde abasteceu e quando o saldo deve acabar.',
    corpo: `O que cada informação significa:

- **Consumo**: soma, em reais, das compras do período;
- **Litros** e **Preço médio/L**: quantidade comprada e valor médio do litro;
- **Rendimento**: quilômetros por litro, calculado pelo hodômetro, o marcador de quilometragem. Não aparece para máquinas e geradores;
- **Previsão de saldo**: em quantos dias o saldo deve acabar, pelo consumo dos últimos 30 dias. **Sem estimativa** significa que há poucas compras para calcular;
- **Última recarga**: data e valor do último crédito recebido.`,
    caminho: ['Página inicial', 'Abra um veículo', 'Consumo e abastecimentos'],
    rota: '/',
    termos: ['gasto', 'litros', 'histórico', 'rendimento', 'km por litro', 'previsão', 'recarga', 'média'],
    perguntas: ['Quando o saldo do carro vai acabar?', 'Onde o veículo abasteceu?', 'Quantos km por litro o carro faz?'],
    relacionados: ['periodo', 'detalhe-abastecimento', 'tela-veiculo'],
    resultado: 'Você já sabe acompanhar o gasto de um veículo.',
    passos: [
      ABRIR_VEICULO,
      { titulo: 'Encontre o consumo', texto: 'A parte **Consumo e abastecimentos** começa nos últimos 30 dias.', alvo: 'detalhe-consumo', ausente: 'Esta parte aparece com os detalhes de um veículo abertos. Volte um passo e abra um veículo.' },
      { titulo: 'Troque o período', texto: 'Escolha entre **7 dias**, **30 dias**, **Mês atual** e **Mês anterior**. Todos os números mudam juntos.', alvo: 'periodo', ausente: 'Os períodos aparecem com os detalhes de um veículo abertos.' },
      { titulo: 'Veja cada compra', texto: 'Em **Abastecimentos**, clique em uma linha para ver o posto, o condutor e o mapa.', alvo: 'lista-abastecimentos', ausente: 'Este veículo não tem abastecimentos no período. Escolha outro período ou outro veículo.' },
    ],
  },
  {
    id: 'crlv',
    secao: 'na-pratica',
    titulo: 'Ver e compartilhar o CRLV',
    resumo: 'O documento do veículo, direto na tela, para mostrar ou enviar.',
    corpo: `O **CRLV** é o documento do veículo. Se o botão **Visualizar CRLV** não aparecer nos detalhes, ainda não há documento cadastrado para aquela placa: avise a GPM.

Se aparecer **CRLV não verificado. Tentar novamente**, houve falha na consulta. Clique para tentar outra vez.`,
    caminho: ['Página inicial', 'Abra um veículo', 'Visualizar CRLV'],
    rota: '/',
    termos: ['documento', 'licenciamento', 'pdf', 'blitz', 'papel', 'drive'],
    perguntas: ['Onde vejo o documento do carro?', 'Como mando o documento do veículo?'],
    relacionados: ['tela-veiculo'],
    resultado: 'Você já sabe abrir e enviar o documento de um veículo.',
    passos: [
      ABRIR_VEICULO,
      { titulo: 'Abra o documento', texto: 'Clique em **Visualizar CRLV**, na parte de baixo da janela.', alvo: 'detalhe-crlv', clique: true, ausente: 'Este veículo não tem CRLV cadastrado, ou a consulta ainda não terminou. O botão ficaria na parte de baixo dos detalhes. Tente com outro veículo.' },
      { titulo: 'Use o documento', texto: 'Clique na imagem para ampliar. **Compartilhar** abre as opções de envio do aparelho, **Abrir no Drive** mostra o original e **Voltar aos detalhes** fecha o documento.', alvo: 'crlv-acoes', ausente: 'Os botões aparecem com o documento aberto. Volte um passo e clique em Visualizar CRLV.' },
    ],
  },
  {
    id: 'onde-abastecer',
    secao: 'na-pratica',
    titulo: 'Encontrar onde abastecer',
    resumo: 'Compare os postos usados pela frota por preço ou distância.',
    corpo: `A lista traz os postos em que a frota abasteceu nos últimos 30 dias, com o preço da compra mais recente. O preço pode ter mudado desde então.

**Mais perto** pede acesso à sua localização. Ela é usada só no seu aparelho, para calcular a distância em linha reta, e não é enviada ao sistema.`,
    caminho: ['Acesso Rápido', 'Onde Abastecer'],
    rota: '/',
    termos: ['posto', 'preço', 'barato', 'perto', 'rota', 'mapa', 'gps', 'localização', 'gasolina', 'etanol', 'diesel', 'gnv'],
    perguntas: ['Qual o posto mais barato?', 'Qual o posto mais perto de mim?'],
    relacionados: ['detalhe-abastecimento'],
    resultado: 'Você já sabe escolher o posto pelo preço ou pela distância.',
    passos: [
      ABRIR_MENU,
      { titulo: 'Entre em Onde Abastecer', texto: 'Clique em **Onde Abastecer**.', alvo: 'menu-postos', clique: true, ausente: 'O menu está fechado. Clique no botão redondo do canto inferior direito para abri-lo.' },
      { titulo: 'Escolha o combustível', texto: 'Clique no combustível do veículo. O painel lembra sua escolha na próxima vez.', alvo: 'postos-combustivel', ausente: 'Não há postos para mostrar: ou a lista ainda está carregando, ou não houve abastecimento nos últimos 30 dias.' },
      { titulo: 'Escolha a ordem', texto: '**Menor preço** começa pelo mais barato. **Mais perto** começa pelo mais próximo e pede sua localização.', alvo: 'postos-ordem', ausente: 'Esta opção aparece quando há postos na lista.' },
      { titulo: 'Trace a rota', texto: 'Clique na seta ao lado do posto para abrir o caminho no Google Maps, em outra aba.', alvo: 'postos-lista', ausente: 'A lista aparece quando há abastecimentos recentes do combustível escolhido.' },
    ],
  },
  {
    id: 'solicitar-transferencia',
    secao: 'na-pratica',
    titulo: 'Solicitar transferência ou saldo novo',
    resumo: 'O painel monta a mensagem do pedido e abre o WhatsApp ou o e-mail do gestor.',
    corpo: `O painel **não transfere saldo**: ele escreve o pedido para você enviar ao gestor da frota, que faz a transferência. O saldo só muda depois disso.

Há dois tipos de pedido, e você pode usar os dois juntos:

- **Transferência entre veículos**: tira saldo de um veículo e passa para outro;
- **Solicitação de novo saldo**: pede crédito novo para um veículo.

Se **Próximo** estiver apagado, confira se seu nome está preenchido e leia a mensagem amarela acima do botão: ela diz o que falta. O valor não pode deixar o veículo de origem com saldo negativo.

Se aparecer **Gestor indisponível**, faça o pedido da maneira tradicional, fora do painel.`,
    caminho: ['Acesso Rápido', 'Solicitar Transferência'],
    rota: '/',
    termos: ['whatsapp', 'gestor', 'crédito', 'recarga', 'recarregar', 'pedir saldo', 'mensagem', 'e-mail', 'colocar saldo'],
    perguntas: ['Como peço mais saldo?', 'Como passo saldo de um carro para outro?', 'Por que o botão Próximo está apagado?'],
    relacionados: ['consultar-saldo', 'filtrar-coordenacao'],
    demos: ['fluxo-transferencia', 'simular-transferencia'],
    resultado: 'Você já sabe montar um pedido de saldo completo.',
    passos: [
      ABRIR_MENU,
      { titulo: 'Entre em Solicitar Transferência', texto: 'Clique em **Solicitar Transferência**.', alvo: 'menu-transferencia', clique: true, ausente: 'O menu está fechado. Clique no botão redondo do canto inferior direito para abri-lo.' },
      { titulo: 'Escreva seu nome', texto: 'O nome entra na mensagem ao gestor. O painel o guarda para o próximo pedido.', alvo: 'transf-nome', ausente: 'O formulário não está aberto. Se apareceu "Gestor indisponível", o pedido precisa ser feito fora do painel.' },
      { titulo: 'Escolha o tipo', texto: 'Marque **Transferência entre veículos**, **Solicitação de novo saldo** ou as duas.', alvo: 'transf-tipo', ausente: 'Esta parte aparece no formulário Solicitar Transferência.' },
      { titulo: 'Preencha origem, valor e destino', texto: '**Origem** é o veículo que cede o saldo, e **Destino**, o que recebe. Abaixo de cada placa você vê o saldo atual e como ele ficaria.', alvo: 'transf-bloco', ausente: 'Este bloco aparece quando Transferência entre veículos está marcada. Para saldo novo, preencha só Veículo e Valor.' },
      { titulo: 'Avance para a mensagem', texto: 'Clique em **Próximo** para ver a mensagem pronta. Nada é enviado ainda.', alvo: 'transf-proximo', clique: true, ausente: 'Este botão fica no fim do formulário Solicitar Transferência.' },
      { titulo: 'Revise a mensagem', texto: 'Leia a **Prévia da mensagem** e corrija o texto, se precisar. **Restaurar original** desfaz suas mudanças.', alvo: 'transf-previa', ausente: 'A prévia aparece depois de preencher o formulário e clicar em Próximo.' },
      { titulo: 'Envie ao gestor', texto: '**Enviar** abre o WhatsApp (ou o e-mail) com a mensagem escrita. **Copiar** só copia o texto. **Voltar** retorna ao formulário.', alvo: 'transf-acoes', acaoReal: 'Enviar abre uma conversa com o gestor de verdade. O pedido só chega a ele quando você confirma o envio no WhatsApp ou no e-mail. Se está treinando, não envie.', ausente: 'Os botões aparecem junto com a prévia da mensagem.' },
    ],
  },
  {
    id: 'enviar-saldos',
    secao: 'na-pratica',
    titulo: 'Enviar a lista de saldos',
    resumo: 'Gera um texto com o saldo de cada veículo e o total por coordenação.',
    corpo: `O texto contém exatamente os veículos listados: respeita a aba, o filtro e a busca. Com a aba **Frota** aberta e sem filtro de coordenação, os indefinidos também entram, identificados como **IND**.`,
    caminho: ['Página inicial', 'Enviar/Copiar'],
    rota: '/',
    termos: ['whatsapp', 'compartilhar', 'copiar', 'mandar', 'texto', 'grupo'],
    perguntas: ['Como mando os saldos no grupo?', 'Como copio os saldos?'],
    relacionados: ['filtrar-coordenacao', 'exportar-dashboard'],
    resultado: 'Você já sabe compartilhar os saldos em texto.',
    passos: [
      { titulo: 'Escolha os veículos', texto: 'Use o filtro para deixar na lista só os veículos que quer enviar. Para enviar todos, siga sem filtrar.', alvo: 'filtro-coordenacao' },
      { titulo: 'Gere o texto', texto: 'Clique em **Enviar/Copiar** (no celular, só o ícone). No computador, o texto é copiado: cole no WhatsApp ou no e-mail. No celular, abrem-se as opções de compartilhar.', alvo: 'enviar-copiar' },
    ],
  },
  {
    id: 'registrar-manutencao',
    secao: 'na-pratica',
    titulo: 'Registrar um veículo para manutenção',
    resumo: 'Inclui o veículo na lista de manutenção da gerência.',
    corpo: `Antes de começar, tenha em mãos a placa, a data em que o pedido foi feito à GAD e a descrição do problema. Para veículo próprio, há também o campo do número da **OS** (Ordem de Serviço gerada no Alpha), que não é obrigatório.

Se a placa não aparecer na escolha, o veículo já está na lista de manutenção ou é de uma coordenação que o filtro da tela escondeu.`,
    caminho: ['Acesso Rápido', 'GPM Manutenção', 'Solicitação'],
    rota: '/',
    termos: ['oficina', 'conserto', 'quebrou', 'defeito', 'gad', 'os', 'ordem de serviço', 'cadastrar', 'problema'],
    perguntas: ['O carro quebrou, como registro?', 'Como cadastro um veículo na manutenção?'],
    relacionados: ['acompanhar-manutencao', 'tela-manutencao'],
    demos: ['simular-manutencao'],
    resultado: 'Você já sabe incluir um veículo na lista de manutenção.',
    passos: [
      ABRIR_MENU,
      ABRIR_MANUTENCAO,
      { titulo: 'Escolha o veículo', texto: 'Em **Veículo**, selecione a placa.', alvo: 'manut-veiculo', ausente: 'Este campo fica na aba Solicitação da janela GPM Manutenção.' },
      { titulo: 'Informe a data', texto: 'Em **Data Solicitada à GAD**, escolha no calendário o dia em que o pedido foi feito.', alvo: 'manut-data', ausente: 'Este campo fica na aba Solicitação da janela GPM Manutenção.' },
      { titulo: 'Descreva os problemas', texto: 'Escreva o que há de errado, com palavras simples. Exemplo: "Freio fazendo barulho e pneu dianteiro gasto".', alvo: 'manut-problemas', ausente: 'Este campo fica na aba Solicitação da janela GPM Manutenção.' },
      { titulo: 'Adicione à lista', texto: 'O botão **Adicionar** acende quando veículo, data e problemas estão preenchidos. Depois dele, o **Painel Geral** abre com o novo registro.', alvo: 'manut-adicionar', acaoReal: 'Adicionar grava o registro, e todos que usam o painel passam a vê-lo. Se está treinando, não clique.', ausente: 'Este botão fica no fim da aba Solicitação.' },
    ],
  },
  {
    id: 'acompanhar-manutencao',
    secao: 'na-pratica',
    titulo: 'Atualizar as datas e os problemas da manutenção',
    resumo: 'Informe quando a GAD atendeu e quando o veículo entrou na oficina.',
    corpo: `As duas datas são gravadas **assim que você escolhe o dia**, sem botão de salvar. Clicar de novo no dia já marcado apaga a data.

É a **Data Entrada Oficina** que faz o veículo aparecer como em manutenção na página inicial e começa a contar o tempo parado. Antes dela, o registro mostra **Aguardando entrada na oficina**.`,
    caminho: ['Acesso Rápido', 'GPM Manutenção', 'Painel Geral'],
    rota: '/',
    termos: ['data', 'entrada', 'atendimento', 'editar problemas', 'tempo parado', 'inoperante', 'corrigir'],
    perguntas: ['Como informo que o carro entrou na oficina?', 'Como edito os problemas do veículo?'],
    relacionados: ['registrar-manutencao', 'registrar-retorno'],
    demos: ['simular-manutencao'],
    resultado: 'Você já sabe manter um registro de manutenção em dia.',
    passos: [
      ABRIR_MENU,
      ABRIR_MANUTENCAO,
      ABRIR_PAINEL,
      { titulo: 'Informe as datas', texto: 'Clique em **Data Atendimento GAD** ou em **Data Entrada Oficina** e escolha o dia.', alvo: 'manut-datas', acaoReal: 'A data é gravada para todos no momento em que você clica no dia. Se está treinando, não escolha nenhum.', ausente: SEM_REGISTRO },
      { titulo: 'Corrija os problemas', texto: 'Clique no **i** ao lado da placa para ler os problemas. Para mudar o texto, clique em **Editar** e depois em **Salvar**.', alvo: 'manut-info', acaoReal: 'Salvar troca o texto para todos, e o texto anterior não fica guardado.', ausente: SEM_REGISTRO },
    ],
  },
  {
    id: 'registrar-retorno',
    secao: 'na-pratica',
    titulo: 'Registrar o retorno da oficina',
    resumo: 'Tira da lista o veículo que voltou do conserto.',
    corpo: `**Atenção:** ao confirmar o retorno, o registro é apagado, com as datas, os problemas e o número da OS. Não há como desfazer pelo painel. Se precisar guardar o histórico, exporte a lista antes.

O tutorial mostra onde fica a opção. Para treinar a confirmação, use a simulação.`,
    caminho: ['Acesso Rápido', 'GPM Manutenção', 'Painel Geral', 'Retorno'],
    rota: '/',
    termos: ['voltou', 'pronto', 'consertado', 'finalizar', 'excluir', 'apagar', 'histórico', 'remover da lista'],
    perguntas: ['O carro voltou da oficina, o que faço?', 'Como excluo um registro de manutenção?'],
    relacionados: ['exportar-manutencao', 'acompanhar-manutencao'],
    demos: ['simular-manutencao'],
    resultado: 'Você já sabe encerrar um registro de manutenção e o que se perde ao fazer isso.',
    passos: [
      ABRIR_MENU,
      ABRIR_MANUTENCAO,
      ABRIR_PAINEL,
      { titulo: 'Encontre a opção Retorno', texto: 'Ao marcar **Retorno**, o painel pergunta se você confirma. **Cancelar** mantém o registro. **Confirmar Retorno** o apaga.', alvo: 'manut-retorno', acaoReal: 'Confirmar Retorno exclui o registro para todos, sem volta. Só faça isso se o veículo realmente saiu da oficina.', ausente: SEM_REGISTRO },
    ],
  },
  {
    id: 'conferir-abastecimentos',
    secao: 'na-pratica',
    titulo: 'Conferir abastecimentos fora do padrão',
    resumo: 'A lista "Para conferir" aponta compras que merecem uma olhada.',
    corpo: `São **indícios, não prova de irregularidade**. Muitas vezes a causa é um erro de digitação da quilometragem. Os motivos são:

- **Hodômetro**: a quilometragem voltou, quase não avançou ou saltou demais;
- **Compras próximas**: segunda compra do mesmo veículo em até 6 horas;
- **Rendimento**: o veículo passou a fazer menos de 70% do que costuma por litro;
- **Preço**: litro mais de 10% acima do usual na frota.`,
    caminho: ['Dashboard', 'Para conferir'],
    rota: '/dashboard',
    termos: ['irregularidade', 'fraude', 'suspeito', 'fora do padrão', 'hodômetro', 'erro', 'auditoria', 'fiscalizar'],
    perguntas: ['Como vejo abastecimentos suspeitos?', 'Que compras preciso verificar?'],
    relacionados: ['detalhe-abastecimento', 'periodo'],
    resultado: 'Você já sabe achar e examinar as compras fora do padrão.',
    passos: [
      { titulo: 'Escolha o período', texto: 'O período define quais compras são analisadas. O Dashboard começa em **Mês atual**.', alvo: 'periodo' },
      { titulo: 'Filtre pelo motivo', texto: 'Cada botão mostra um motivo e quantas compras há nele. **Todos** volta à lista completa.', alvo: 'conferir-motivos', ausente: 'Nenhum abastecimento fora do padrão no período, ou os dados ainda estão carregando. Tente outro período.' },
      { titulo: 'Examine a compra', texto: 'O motivo aparece escrito em cada item. Clique nele para ver posto, condutor, cartão, quilometragem e mapa.', alvo: 'conferir-lista', ausente: 'A lista aparece quando há abastecimentos fora do padrão no período.' },
    ],
  },
  {
    id: 'exportar-dashboard',
    secao: 'na-pratica',
    titulo: 'Exportar os dados do Dashboard',
    resumo: 'Baixe um relatório em planilha ou PDF.',
    corpo: `- **XLSX**: planilha para o Excel;
- **ODS**: planilha para o LibreOffice;
- **PDF**: relatório pronto para ler ou imprimir.

O arquivo traz resumo, coordenações, saldo por veículo, tipos, modelos, fabricantes, manutenção e os abastecimentos do período. Se aparecer **Exportado sem…**, parte dos dados não pôde ser carregada: espere um pouco e exporte de novo.`,
    caminho: ['Dashboard', 'Exportar'],
    rota: '/dashboard',
    termos: ['relatório', 'excel', 'planilha', 'pdf', 'baixar', 'imprimir', 'libreoffice'],
    perguntas: ['Como gero um relatório?', 'Como baixo a planilha?', 'Como imprimo os dados?'],
    relacionados: ['exportar-manutencao', 'enviar-saldos'],
    resultado: 'Você já sabe gerar um relatório da frota.',
    passos: [
      { titulo: 'Filtre, se quiser', texto: 'O arquivo contém o que o filtro de coordenação permitir. Sem filtro, vai a frota inteira.', alvo: 'filtro-coordenacao' },
      { titulo: 'Escolha o período', texto: 'O período vale para os abastecimentos do relatório.', alvo: 'periodo' },
      { titulo: 'Abra as opções', texto: 'Clique em **Exportar**.', alvo: 'exportar-dashboard', clique: true },
      { titulo: 'Escolha o formato', texto: 'Clique em **Exportar XLSX**, **Exportar ODS** ou **Exportar PDF**. O arquivo vai para a pasta de downloads do aparelho.', alvo: 'exportar-lista', ausente: 'As opções estão fechadas. Clique em Exportar para abri-las.' },
    ],
  },

  // ─── Recursos ───
  {
    id: 'somatorio',
    secao: 'recursos',
    titulo: 'Somatório da frota e saldo por coordenação',
    resumo: 'Os quadros no alto da página inicial somam os saldos.',
    corpo: `- **Somatório da Frota GPM**: total de todos os veículos. Não muda com filtro nem busca.
- **Saldo dos veículos listados**: soma só do que está na lista agora.
- **Saldo por Coordenação**: um quadro por coordenação, com total e quantidade de veículos. Se houver muitos, role para o lado.`,
    caminho: ['Página inicial', 'Somatório da Frota GPM'],
    rota: '/',
    alvo: 'somatorio',
    termos: ['total', 'soma', 'geral', 'reserva'],
    perguntas: ['Qual o saldo total da frota?', 'Quanto minha coordenação tem de saldo?'],
    relacionados: ['filtrar-coordenacao', 'tela-frota'],
  },
  {
    id: 'abas',
    secao: 'recursos',
    titulo: 'Abas Frota, Indefinidos e Favoritos',
    resumo: 'Separam os veículos em três grupos.',
    corpo: `- **Frota**: veículos com coordenação definida.
- **Indefinidos**: veículos ainda sem coordenação.
- **Favoritos** (no celular, **Fav**): os que você marcou com a estrela. Com filtro de coordenação ativo, só aparecem os favoritos daquela coordenação e os indefinidos.

O número ao lado do nome mostra quantos veículos há na aba.`,
    caminho: ['Página inicial', 'Barra de controle'],
    rota: '/',
    alvo: 'abas',
    termos: ['sem coordenação', 'grupo', 'fav', 'separação'],
    perguntas: ['O que são veículos indefinidos?'],
    relacionados: ['favoritar', 'filtrar-coordenacao'],
  },
  {
    id: 'visualizacoes',
    secao: 'recursos',
    titulo: 'Tabela, cards ou carrossel',
    resumo: 'Três formas de ver a mesma lista de veículos.',
    corpo: `Passe de um modo a outro pelos três ícones da barra de controle. O painel lembra sua escolha.`,
    caminho: ['Página inicial', 'Barra de controle'],
    rota: '/',
    alvo: 'visualizacoes',
    termos: ['modo', 'visualização', 'grade', 'layout', 'foto', 'lista'],
    perguntas: ['Como mudo o jeito de ver a lista?'],
    relacionados: ['ordenar', 'tela-frota'],
    demos: ['visualizacoes'],
  },
  {
    id: 'ordenar',
    secao: 'recursos',
    titulo: 'Ordenar a lista de veículos',
    resumo: 'Coloque primeiro os maiores ou menores saldos, por exemplo.',
    corpo: `O painel começa em **Saldo (Maior)**. Para achar quem precisa de recarga, use **Saldo (Menor para maior)**.`,
    caminho: ['Página inicial', 'Barra de controle', 'Ordenar por'],
    rota: '/',
    termos: ['ordem', 'classificar', 'alfabética', 'maior', 'menor'],
    perguntas: ['Como vejo primeiro quem tem menos saldo?'],
    relacionados: ['visualizacoes', 'consultar-saldo'],
    resultado: 'Você já sabe mudar a ordem da lista.',
    passos: [
      { titulo: 'Abra a ordenação', texto: 'O botão mostra a ordem atual. Clique nele.', alvo: 'ordenar', clique: true },
      { titulo: 'Escolha a ordem', texto: 'Ordene por saldo, placa ou coordenação, nos dois sentidos. A lista muda na hora.', alvo: 'ordenar-lista', ausente: 'As opções estão fechadas. Clique no botão de ordenação para abri-las.' },
    ],
  },
  {
    id: 'periodo',
    secao: 'recursos',
    titulo: 'Escolher o período dos abastecimentos',
    resumo: 'Quatro botões definem os dias considerados.',
    corpo: `**7 dias** e **30 dias** contam até hoje, incluindo hoje. **Mês atual** começa no dia 1º, e **Mês anterior** traz o mês fechado.

O Dashboard começa em **Mês atual**, e os detalhes do veículo, em **30 dias**. Recargas e ajustes de crédito só existem a partir de 26/11/2026: antes disso, um aviso lembra você.`,
    caminho: ['Dashboard', 'Período'],
    rota: '/dashboard',
    alvo: 'periodo',
    termos: ['data', 'mês', 'semana', 'dias', 'intervalo', 'filtrar por data'],
    perguntas: ['Como vejo o consumo do mês passado?'],
    relacionados: ['consumo-veiculo', 'tela-dashboard'],
  },
  {
    id: 'indicadores',
    secao: 'recursos',
    titulo: 'Números do Dashboard',
    resumo: 'O que significa cada quadro numérico.',
    corpo: `Sobre os abastecimentos:

- **Saldo total**: disponível agora, somando os veículos;
- **Consumo**, **Litros** e **Preço médio/L**: compras do período;
- **Recarregado**: créditos recebidos no período;
- **Saldo baixo**: veículos com menos de R$ 100 agora. A lista **Precisam de atenção** mostra quais são e em quantos dias o saldo deve acabar.

Sobre a frota: total de veículos, próprios, locados, modelos, combustíveis, fabricantes, **Saldo Zero** e **Saldo Positivo**.`,
    caminho: ['Dashboard'],
    rota: '/dashboard',
    alvo: 'dash-resumo',
    termos: ['kpi', 'quadro', 'saldo zero', 'saldo baixo', 'precisam de atenção', 'recarregado', 'quantidade'],
    perguntas: ['Quais veículos estão quase sem saldo?', 'Quantos veículos tem a frota?'],
    relacionados: ['graficos', 'tela-dashboard'],
  },
  {
    id: 'graficos',
    secao: 'recursos',
    titulo: 'Gráficos e tabelas do Dashboard',
    resumo: 'Comparam coordenações, veículos, postos e modelos.',
    corpo: `Sobre os abastecimentos: **Consumo e recargas por dia**, **Consumo por coordenação**, **Maiores consumidores**, **Postos**, **Preço médio por combustível**, **Rendimento** e **Frota por ano**.

Sobre a frota: tipo de frota, combustível, veículos e saldo por coordenação, modelos e fabricantes. As tabelas do fim da página trazem os mesmos números por escrito.

**Ajustes de crédito** são quedas de saldo sem compra correspondente, como retirada ou correção de crédito. Eles não entram no consumo.`,
    caminho: ['Dashboard'],
    rota: '/dashboard',
    alvo: 'dash-graficos',
    termos: ['gráfico', 'ranking', 'comparar', 'maiores consumidores', 'ajuste de crédito', 'tabela', 'fabricante', 'modelo'],
    perguntas: ['Qual veículo gasta mais?', 'O que é ajuste de crédito?'],
    relacionados: ['indicadores', 'periodo'],
  },
  {
    id: 'detalhe-abastecimento',
    secao: 'recursos',
    titulo: 'Detalhes e mapa de um abastecimento',
    resumo: 'Clique em uma compra para ver posto, condutor, cartão e localização.',
    corpo: `Funciona em três lugares: **Últimos abastecimentos** e **Para conferir**, no Dashboard, e **Abastecimentos**, nos detalhes do veículo.

O item se abre e mostra o mapa, o endereço, o condutor, o número do cartão, o preço por litro e o odômetro (a quilometragem informada). **Abrir no Google Maps** mostra o posto no mapa completo. **Mostrar mais** traz compras mais antigas.`,
    caminho: ['Dashboard', 'Últimos abastecimentos'],
    rota: '/dashboard',
    alvo: 'lista-abastecimentos',
    termos: ['compra', 'posto', 'condutor', 'motorista', 'cartão', 'endereço', 'quem abasteceu', 'odômetro'],
    perguntas: ['Quem abasteceu o veículo?', 'Em qual posto foi a compra?'],
    relacionados: ['consumo-veiculo', 'conferir-abastecimentos'],
  },
  {
    id: 'exportar-manutencao',
    secao: 'recursos',
    titulo: 'Exportar a lista de manutenção',
    resumo: 'Baixe os veículos em manutenção em PDF ou planilha.',
    corpo: `O arquivo respeita o filtro de coordenação da tela e ignora a busca do **Painel Geral**. O botão fica apagado quando não há veículo em manutenção.`,
    caminho: ['Acesso Rápido', 'GPM Manutenção', 'Exportar'],
    rota: '/',
    termos: ['relatório', 'oficina', 'pdf', 'excel', 'planilha', 'histórico'],
    perguntas: ['Como gero o relatório de manutenção?'],
    relacionados: ['tela-manutencao', 'exportar-dashboard'],
    resultado: 'Você já sabe baixar a lista de manutenção.',
    passos: [
      ABRIR_MENU,
      ABRIR_MANUTENCAO,
      { titulo: 'Exporte', texto: 'Clique em **Exportar** e escolha **PDF**, **Excel (.xlsx)** ou **LibreOffice (.ods)**.', alvo: 'manut-exportar', ausente: 'Este botão fica no alto da janela GPM Manutenção.' },
    ],
  },
  {
    id: 'temas',
    secao: 'recursos',
    titulo: 'Mudar as cores do painel',
    resumo: 'Escolha um dos temas disponíveis. Só muda no seu navegador.',
    corpo: `Mudar o tema altera apenas a aparência. O mesmo quadro abre pelo **Acesso Rápido**, em **Personalizar Tema**.`,
    caminho: ['Barra de navegação', 'Tema'],
    rota: '/',
    termos: ['aparência', 'cor', 'escuro', 'personalizar', 'paleta', 'visual'],
    perguntas: ['Como mudo a cor do sistema?'],
    relacionados: ['menu-rapido'],
    resultado: 'Você já sabe personalizar as cores.',
    passos: [
      { titulo: 'Abra os temas', texto: 'Clique em **Tema**, na barra à esquerda (no celular, o ícone de paleta, no alto da tela).', alvo: 'tema', clique: true },
      { titulo: 'Escolha um tema', texto: 'Clique em um tema para aplicá-lo na hora. **Restaurar padrão** volta às cores originais e **Concluído** fecha o quadro.', alvo: 'tema-opcoes', ausente: 'O quadro de temas está fechado. Clique em Tema, na barra de navegação.' },
    ],
  },
  {
    id: 'avisos-celular',
    secao: 'recursos',
    titulo: 'Receber avisos no aparelho',
    resumo: 'O painel pode enviar notificações sobre a frota.',
    corpo: `Na primeira visita, o painel pergunta se pode enviar notificações. Aceite para recebê-las neste aparelho. Se recusou, libere as notificações deste site nas configurações do navegador.

As coordenações marcadas no filtro da página inicial são registradas junto com o aparelho, para direcionar os avisos. Por isso, deixe marcadas só as que você acompanha.

No iPhone, é preciso antes instalar o painel na Tela de Início.`,
    caminho: ['Configurações do navegador', 'Notificações'],
    termos: ['notificação', 'push', 'alerta', 'permissão', 'mensagem', 'sino'],
    perguntas: ['Como ativo as notificações?', 'Por que não recebo avisos?'],
    relacionados: ['instalar-app', 'filtrar-coordenacao'],
  },
  {
    id: 'dica-do-dia',
    secao: 'recursos',
    titulo: 'A Dica do Dia',
    resumo: 'Uma dica curta de direção segura e economia.',
    corpo: `Aparece no rodapé da tela alguns segundos depois de abrir o painel. No celular, toque em **Dica do Dia** para ler o texto inteiro e pedir **Outra dica**. No computador, use as setas circulares para trocar de dica e o **X** para fechar.`,
    caminho: ['Rodapé da tela'],
    rota: '/',
    alvo: 'dica-do-dia',
    termos: ['segurança', 'direção', 'fechar dica', 'faixa de baixo', 'conselho'],
    perguntas: ['Como fecho a dica do dia?'],
    relacionados: ['icones'],
  },
  {
    id: 'outros-sistemas',
    secao: 'recursos',
    titulo: 'Atalhos para outros sistemas',
    resumo: 'Ordens de Manutenção GAD e AutoVision abrem em nova aba.',
    corpo: `- **Ordens de Manutenção GAD**: painel com as ordens de serviço da GAD Veículos.
- **AutoVision**: sistema de monitoramento de veículos.

São sistemas separados, que este guia não cobre e que podem pedir acesso próprio. Para voltar, feche a aba que se abriu.`,
    caminho: ['Acesso Rápido'],
    rota: '/',
    termos: ['autovision', 'rastreador', 'rastreamento', 'power bi', 'gad', 'link', 'monitoramento'],
    perguntas: ['Onde acesso o AutoVision?', 'Como vejo as ordens de serviço da GAD?'],
    relacionados: ['menu-rapido', 'tela-manutencao'],
    resultado: 'Você já sabe onde ficam os atalhos para outros sistemas.',
    passos: [
      ABRIR_MENU,
      { titulo: 'Escolha o sistema', texto: 'Os dois primeiros itens, **Ordens de Manutenção GAD** e **AutoVision**, abrem em outra aba.', alvo: 'menu-lista', ausente: 'O menu está fechado. Clique no botão redondo do canto inferior direito para abri-lo.' },
    ],
  },

  // ─── Dúvidas frequentes ───
  {
    id: 'posso-estragar',
    secao: 'duvidas',
    titulo: 'Posso alterar algo sem querer?',
    resumo: 'Consultar é sempre seguro. Só a manutenção muda dados de todos.',
    corpo: `Clicar em veículos, filtrar, buscar, ordenar, trocar o tema e exportar não altera nenhum dado da frota.

O que muda informação para todos fica em **GPM Manutenção**: **Adicionar**, escolher uma data, **Salvar** os problemas e **Confirmar Retorno**, que apaga o registro.

Em **Solicitar Transferência**, o pedido só sai quando você o envia no WhatsApp ou no e-mail. Nenhum saldo muda pelo painel.`,
    caminho: ['Página inicial'],
    termos: ['medo', 'errado', 'segurança', 'desfazer', 'risco', 'quebrar', 'perigo'],
    perguntas: ['Posso estragar alguma coisa?', 'O que acontece se eu clicar errado?'],
    relacionados: ['registrar-retorno', 'solicitar-transferencia'],
  },
  {
    id: 'veiculo-nao-aparece',
    secao: 'duvidas',
    titulo: 'Por que um veículo não aparece na lista?',
    resumo: 'Quase sempre é a busca, o filtro ou a aba.',
    corpo: `Verifique nesta ordem:

- apague o texto em **Buscar placa ou modelo**;
- clique em **Limpar filtros**, ao lado do filtro de coordenação;
- olhe a aba **Indefinidos**: o veículo pode estar sem coordenação.

Se ainda assim ele não aparecer, fale com a GPM: o veículo pode não estar cadastrado.`,
    caminho: ['Página inicial'],
    rota: '/',
    alvo: 'busca',
    termos: ['sumiu', 'não encontro', 'nenhum veículo encontrado', 'lista vazia', 'faltando'],
    perguntas: ['Meu carro sumiu da lista, por quê?', 'O que fazer com "Nenhum veículo encontrado"?'],
    relacionados: ['filtrar-coordenacao', 'abas'],
  },
  {
    id: 'preferencias-sumiram',
    secao: 'duvidas',
    titulo: 'Por que meus favoritos não aparecem em outro aparelho?',
    resumo: 'Eles ficam guardados só no navegador em que você os marcou.',
    corpo: `O mesmo vale para o filtro de coordenação, a ordenação, o tema, seu nome no pedido de transferência e o progresso deste guia.

Em outro celular, outro navegador ou janela anônima, será preciso escolher de novo. Limpar os dados do navegador também apaga essas escolhas. Os dados da frota não são afetados.`,
    caminho: ['Página inicial', 'Favoritos'],
    termos: ['perdi', 'sumiram', 'outro celular', 'preferências', 'configurações', 'computador', 'guardado'],
    perguntas: ['Perdi meus favoritos, e agora?'],
    relacionados: ['favoritar'],
  },
  {
    id: 'corrigir-manutencao',
    secao: 'duvidas',
    titulo: 'Registrei a manutenção errada. Como corrijo?',
    resumo: 'Datas da GAD e da oficina e problemas podem ser alterados. O resto exige refazer o registro.',
    corpo: `- **Problemas, atendimento da GAD ou entrada na oficina errados**: altere no **Painel Geral**.
- **Veículo, número da OS ou data solicitada errados**: esses campos não têm edição. É preciso remover o registro pelo **Retorno** e incluí-lo de novo. Anote antes o que estiver certo, pois tudo é apagado.`,
    caminho: ['Acesso Rápido', 'GPM Manutenção', 'Painel Geral'],
    termos: ['erro', 'editar', 'excluir', 'refazer', 'placa errada', 'os errada', 'engano'],
    perguntas: ['Como edito um registro de manutenção?', 'Coloquei a placa errada na manutenção'],
    relacionados: ['acompanhar-manutencao', 'registrar-retorno', 'registrar-manutencao'],
  },
];

export const topicoPorId = (id: string | null | undefined): Topico | undefined => TOPICOS.find((t) => t.id === id);

/** Mostrados quando a busca não encontra nada e na abertura da central. */
export const POPULARES = ['consultar-saldo', 'solicitar-transferencia', 'onde-abastecer', 'registrar-manutencao'];
