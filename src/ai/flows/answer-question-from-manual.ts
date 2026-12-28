'use server';

/**
 * @fileOverview Fluxo inteligente para interpretação e resposta de perguntas sobre o sistema da Uai Uniformes.
 * 
 * - Suporta execução com Gemini 2.0 Flash via Genkit se houver chave configurada.
 * - Possui Motor Semântico Local de Alta Precisão (PLN em Português) para interpretar qualquer pergunta
 *   do usuário, identificar a intenção, cruzar com a base de conhecimento do sistema e fornecer
 *   o passo a passo exato.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const AnswerQuestionInputSchema = z.object({
  question: z.string().describe('The user\'s question about the system.'),
  manual: z.string().describe('The full text content of the system manual.'),
  userRole: z.enum(['Administrador', 'Gerente', 'Vendedor', 'Cortadeira']).describe('The permission level of the user asking the question.'),
});
export type AnswerQuestionInput = z.infer<typeof AnswerQuestionInputSchema>;

const AnswerQuestionOutputSchema = z.object({
  answer: z.string().describe('The generated answer in markdown format.'),
});
export type AnswerQuestionOutput = z.infer<typeof AnswerQuestionOutputSchema>;

// Entrada principal do assistente
export async function answerQuestionFromManual(input: AnswerQuestionInput): Promise<AnswerQuestionOutput> {
  const query = (input.question || '').trim();
  if (!query) {
    return {
      answer: 'Por favor, digite sua dúvida sobre o sistema (ex: "como trocar um tamanho?", "como calcular DTF?", "como cadastrar cliente?").',
    };
  }

  // 1. Se houver chave da Google AI / Gemini configurada no ambiente, tenta executar pelo Genkit
  if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENAI_API_KEY) {
    try {
      const result = await answerQuestionFlow(input);
      if (result && result.answer && result.answer.trim().length > 10) {
        return result;
      }
    } catch (err) {
      console.warn('[AI Assistant] Tentativa Genkit/Gemini falhou, acionando Motor Semântico do Sistema:', err);
    }
  }

  // 2. Motor Semântico e Interpretador de Linguagem Natural do Sistema Uai Uniformes
  const interpretedAnswer = interpretQuestionLocally(query, input.userRole);
  return { answer: interpretedAnswer };
}

/* =========================================================================================
   BASE DE CONHECIMENTO COMPLETA DO SISTEMA UAI UNIFORMES
   ========================================================================================= */

interface KnowledgeItem {
  id: string;
  title: string;
  tags: string[];
  intents: {
    actions: string[];
    targets: string[];
  };
  content: (q: string, role: string) => string;
}

const KNOWLEDGE_BASE: KnowledgeItem[] = [
  // 1. TAMANHOS / GRADE / QUANTIDADE DE PEÇAS
  {
    id: 'tamanhos-grade',
    title: 'Grade de Tamanhos e Quantidades',
    tags: [
      'tamanho', 'tamanhos', 'grade', 'quantidade', 'quantidades', 'qtd', 'trocar', 'mudar', 'alterar',
      'editar', 'corrigir', 'ajustar', 'p', 'm', 'g', 'gg', 'xg', 'exg', 'diminuir', 'aumentar',
      'peca', 'pecas', 'babylook', 'infantil', 'tradicional', 'adicionar tamanho', 'novo tamanho'
    ],
    intents: {
      actions: ['trocar', 'mudar', 'alterar', 'editar', 'corrigir', 'ajustar', 'adicionar', 'aumentar', 'diminuir', 'ver'],
      targets: ['tamanho', 'grade', 'quantidade', 'peca', 'babylook', 'infantil', 'tradicional'],
    },
    content: (q) => {
      const isConfigNewSize = q.includes('cadastrar') || q.includes('criar') || (q.includes('novo') && q.includes('tamanho'));

      if (isConfigNewSize) {
        return `### ⚙️ Como Cadastrar um Novo Tamanho no Sistema
Para adicionar uma nova opção de tamanho na lista padrão do sistema:
1. Abra o **Menu Lateral** clicando na logo da **UAI** no topo esquerdo;
2. Acesse a página **Configurações**;
3. Localize a categoria de **Tamanhos** ou **Modelos de Peça**;
4. Clique no botão **'+ Adicionar Item'**;
5. Digite o nome do novo tamanho (ex: *XGG*, *Infantil 10*, *Especial*) e confirme. Ele estará disponível imediatamente em todos os formulários.`;
      }

      return `### 👕 Como Trocar ou Alterar Tamanhos em um Pedido
Para trocar o tamanho de uma camisa ou ajustar as quantidades de um pedido já criado:

1. Acesse **Produção Geral** pelo Menu Lateral (\`/dashboard/orders\`);
2. Localize o pedido desejado (você pode digitar o número do pedido ou o nome do cliente no campo de busca);
3. No final da linha do pedido, clique no botão de opções **\`...\`** (três pontos) e selecione **\`Editar\`**;
4. Na página de edição do pedido, role até a seção **Grade de Tamanhos**;
5. Altere as quantidades nos campos dos tamanhos desejados (ex: P, M, G, GG, XG, Infantil ou Babylook);
6. O sistema atualizará em tempo real o **Total de Peças**, o **Valor Total** e o **Custo de Produção (CPV)**;
7. Clique no botão **\`Salvar Alterações\`** e confirme no diálogo.

> **💡 Dica Importante:** Caso o pedido já esteja nas bancadas de **Corte** ou **Costura**, comunique a cortadeira ou o responsável da produção sobre a alteração do tamanho.`;
    },
  },

  // 2. SILK SCREEN E CALCULADORA DE DTF
  {
    id: 'silk-dtf',
    title: 'Estamparia: Silk Screen e Calculadora de DTF',
    tags: [
      'silk', 'dtf', 'estampa', 'estampas', 'estamparia', 'estampagem', 'metro', 'rolo', '58cm',
      'frete', 'calculadora', 'calcular', 'rateio', 'frente', 'costas', 'manga', 'mangas', 'r$ 8',
      '8 reais', '8,00', '50 reais', '50,00', 'sublimacao', 'bordado'
    ],
    intents: {
      actions: ['calcular', 'saber', 'ver', 'editar', 'alterar', 'configurar', 'quanto', 'preco', 'custo'],
      targets: ['silk', 'dtf', 'estampa', 'estamparia', 'estampagem', 'metro', 'rolo', 'frete'],
    },
    content: () => `### 🎨 Regras de Silk Screen e Calculadora de DTF
A estamparia da Uai Uniformes possui regras automáticas integradas:

- **Silk Screen (R$ 8,00 por peça)**:
  - Considera o valor fixo base de **R$ 8,00 por peça**, independente de ser apenas frente, frente e costas ou frente, costas e mangas;
  - Se você negociou outro valor com o cliente ou estampador, basta clicar no ícone 🧮 na seção de **Estamparia / DTF** do pedido e alterar o valor unitário.

- **Calculadora Inteligente de DTF (R$ 50/metro no rolo de 58cm)**:
  - Clique no ícone de calculadora 🧮 ao lado da estampa no formulário do pedido;
  - Informe quantos **metros lineares** de DTF a arte consumirá e o **valor do frete** do rolo;
  - O sistema calcula automaticamente: \`(Metros × R$ 50 + Frete) ÷ Quantidade de Peças\`, encontrando o custo unitário exato por camisa.`,
  },

  // 3. CUSTOS & PRECIFICAÇÃO (CPV / CMV / TECIDOS / MÃO DE OBRA)
  {
    id: 'custos-cpv',
    title: 'Custos, Precificação e Margem de Lucro (CPV/CMV)',
    tags: [
      'custo', 'custos', 'precificacao', 'precificar', 'preco', 'precos', 'lucro', 'margem', 'cpv', 'cmv',
      'tecido', 'tecidos', 'malha', 'malhas', 'pp', 'pv', 'piquet', 'dryfit', 'oxford', 'ribanna',
      'mao de obra', 'costureira', 'cortador', 'embalagem', '0,45', 'imposto', 'taxa', 'cartao'
    ],
    intents: {
      actions: ['editar', 'alterar', 'mudar', 'ver', 'configurar', 'cadastrar', 'calcular', 'lucrar', 'onde'],
      targets: ['custo', 'precificacao', 'tecido', 'malha', 'mao de obra', 'cpv', 'cmv', 'lucro', 'margem'],
    },
    content: () => `### 💰 Gestão de Custos e Precificação (CPV / CMV)
Para visualizar ou alterar a tabela de custos base da confecção:

1. Acesse o **Menu Lateral > Configurações**;
2. Clique na aba **💰 Custos & Precificação (CPV)**;
3. Nela você pode configurar:
   - **Tecidos e Malhas**: Custo unitário por modelo/peça (PP Branco R$ 34,99, PV R$ 37,15, Piquet PA R$ 42,56, Dryfit R$ 38,70, etc.);
   - **Mão de Obra**: Custo de confecção por modelo (Costureira parceira + Corte terceirizado);
   - **Estamparia Base**: Silk Screen (R$ 8,00), DTF, Sublimação e Bordado;
   - **Aviamentos e Taxas**: Embalagem individual (R$ 0,45), linha e percentuais de imposto fiscal e taxa de cartão.

> **💡 Atalho no Pedido:** Em qualquer pedido (ao criar ou editar), o card de rentabilidade possui o botão **'Editar Custos Base'** para você consultar ou ajustar esses valores rapidamente.`,
  },

  // 4. COMPROVANTES E FOTOS DE LAYOUT (ANEXOS)
  {
    id: 'comprovantes-fotos',
    title: 'Comprovantes de Pagamento e Fotos do Layout',
    tags: [
      'comprovante', 'comprovantes', 'anexo', 'anexos', 'anexar', 'foto', 'fotos', 'layout', 'arte',
      'imagem', 'imagens', 'recibo', 'pagamento', 'sinal', 'entrada', 'restante', 'ver foto',
      'trocar foto', 'apagar foto', 'excluir anexo', 'visualizar', 'download', 'zoom'
    ],
    intents: {
      actions: ['anexar', 'visualizar', 'ver', 'alterar', 'trocar', 'excluir', 'apagar', 'remover', 'baixar'],
      targets: ['comprovante', 'recibo', 'foto', 'layout', 'arte', 'imagem', 'anexo', 'pagamento'],
    },
    content: () => `### 📎 Como Gerenciar Comprovantes e Fotos do Layout
Todos os campos de anexo do sistema contam com 3 ações dedicadas:

- **1. Visualizar (Ícone de Olho 👁️)**:
  - Abre o comprovante ou foto em tela cheia com zoom ampliado e botão de download.
- **2. Alterar / Substituir (Ícone de Lápis ✏️)**:
  - Permite escolher outro arquivo para substituir o anexo atual com compressão automática rápida.
- **3. Excluir (Ícone de Lixeira 🗑️)**:
  - Remove o comprovante ou imagem caso tenha sido anexado por engano.

**Onde você usa:**
- **Fotos do Layout**: Na seção de *Layout* do pedido (até 3 imagens da frente, costas e detalhes).
- **Comprovantes**: No formulário do pedido (comprovante de sinal/entrada) e na confirmação de entrega (comprovante do saldo restante).`,
  },

  // 5. CRIAR NOVO PEDIDO
  {
    id: 'criar-pedido',
    title: 'Criar Novo Pedido',
    tags: [
      'novo pedido', 'criar pedido', 'fazer pedido', 'adicionar pedido', 'cadastrar pedido', 'venda',
      'abrir pedido', 'gerar pedido', 'formulario de pedido', 'como criar'
    ],
    intents: {
      actions: ['criar', 'novo', 'fazer', 'cadastrar', 'adicionar', 'abrir', 'como'],
      targets: ['pedido', 'venda'],
    },
    content: () => `### 📦 Como Criar um Novo Pedido Passo a Passo
1. Clique no botão vermelho **'+ Novo Pedido'** no topo do painel ou pelo Menu Lateral;
2. **Cliente e Responsável**: Selecione a empresa/cliente cadastrado e quem está atendendo;
3. **Produto e Grade de Tamanhos**: Escolha o modelo da peça, o tecido/malha e preencha as quantidades por tamanho;
4. **Layout**: Anexe as fotos de arte/layout de referência para a estampa;
5. **Estamparia**: Escolha Silk Screen, DTF, Sublimação ou Bordado (o sistema calcula o custo automaticamente);
6. **Financeiro**: Defina o prazo de entrega, valor de venda, forma de pagamento e anexe o comprovante de entrada;
7. **Rentabilidade**: Veja na hora o Custo de Produção (CPV) e seu Lucro Líquido Real;
8. Clique em **'Salvar Pedido'** e confirme o diálogo.`,
  },

  // 6. EDITAR PEDIDO EXISTENTE
  {
    id: 'editar-pedido',
    title: 'Editar Pedido Existente',
    tags: [
      'editar pedido', 'alterar pedido', 'mudar pedido', 'corrigir pedido', 'modificar pedido',
      'editar dados', 'mudar cliente', 'mudar cor', 'mudar modelo', 'mudar tecido'
    ],
    intents: {
      actions: ['editar', 'alterar', 'mudar', 'corrigir', 'modificar'],
      targets: ['pedido', 'dados', 'cliente', 'cor', 'modelo', 'tecido'],
    },
    content: () => `### ✏️ Como Editar um Pedido Existente
1. Acesse a página de **Produção Geral** no Menu Lateral (\`/dashboard/orders\`);
2. Encontre o pedido na lista usando o campo de busca (pelo nome do cliente ou número do pedido);
3. Na coluna de ações no final da linha do pedido, clique no botão **\`...\`** (três pontos);
4. Clique em **\`Editar\`**;
5. Modifique qualquer dado necessário (tamanhos, modelo, tecido, cores, fotos, prazos ou valores);
6. Clique em **\`Salvar Alterações\`** para atualizar o pedido.`,
  },

  // 7. AVANÇAR ETAPAS DE PRODUÇÃO E CHECKLIST
  {
    id: 'avancar-etapa',
    title: 'Fluxo de Produção: Avançar Pedido e Checklists',
    tags: [
      'avancar', 'avanco', 'passar', 'mover', 'etapa', 'etapas', 'fase', 'fases', 'proxima etapa',
      'concluir', 'finalizar', 'checklist', 'check', 'aprovacao', 'fluxo', 'bancada'
    ],
    intents: {
      actions: ['avancar', 'passar', 'mover', 'concluir', 'finalizar', 'proxima'],
      targets: ['etapa', 'fase', 'producao', 'checklist', 'fluxo'],
    },
    content: () => `### 🔄 Como Avançar um Pedido de Etapa
O fluxo produtivo segue a ordem: **Corte ➔ Estampagem ➔ Costura ➔ Separação ➔ Arremate ➔ Finalizado ➔ Entregue**.

1. Acesse a página da etapa onde o pedido está atualmente (ex: **Corte**, **Estampa**, **Costura**, etc.);
2. Na tabela de pedidos, clique no botão com ícone de **Check (✓)** na linha do pedido;
3. **Checklists Obrigatórios**:
   - Na etapa de **Separação**: confira a lista de itens (grades, aviamentos, botões) antes de avançar;
   - Na etapa de **Arremate**: confira a conferência final de fios, limpeza e embalagem;
   - Na etapa de **Finalizado**: ao clicar em avançar, o sistema abrirá a **Confirmação de Entrega** (informando quem retirou e anexando o comprovante do restante do pagamento).`,
  },

  // 8. IMPRIMIR FICHA DE PRODUÇÃO (PDF / PAPEL)
  {
    id: 'imprimir-ficha',
    title: 'Impressão da Ficha Técnica do Pedido',
    tags: [
      'imprimir', 'impressao', 'ficha', 'ficha tecnica', 'folha', 'papel', 'pdf', 'qrcode',
      'levar para fabrica', 'imprimir pedido'
    ],
    intents: {
      actions: ['imprimir', 'gerar', 'tirar', 'baixar'],
      targets: ['ficha', 'impressao', 'pdf', 'folha', 'pedido', 'qrcode'],
    },
    content: () => `### 🖨️ Como Imprimir a Ficha Técnica de Produção
O sistema gera uma ficha técnica limpa e diagramada em **1 folha única A4** para acompanhar o corte e a costura:

1. Acesse **Produção Geral** ou qualquer página de etapa;
2. Localize o pedido e clique no menu de opções **\`...\`** no final da linha;
3. Selecione a opção **\`Imprimir\`**;
4. O sistema abrirá uma visualização otimizada com a grade de tamanhos, especificações de tecido, layout da estampa e QR Code de identificação rápida;
5. Pressione \`Ctrl + P\` ou clique em Imprimir no navegador.`,
  },

  // 9. CORES DA TABELA E PRAZOS (ALERTAS)
  {
    id: 'cores-prazos',
    title: 'Cores e Alertas de Prazos na Tabela',
    tags: [
      'cor', 'cores', 'amarelo', 'vermelho', 'vermelho forte', 'vermelho claro', 'azul',
      'alerta', 'atraso', 'atrasado', 'prazo', 'prioridade', 'urgente', 'dias', 'tempo'
    ],
    intents: {
      actions: ['saber', 'significar', 'ver', 'entender', 'por que', 'marcar'],
      targets: ['cor', 'cores', 'amarelo', 'vermelho', 'azul', 'alerta', 'prazo', 'prioridade'],
    },
    content: () => `### 🎨 Significado das Cores na Tabela de Produção
As cores destacam pedidos que precisam de atenção imediata:

- **Azul**: Pedido com **Prioridade Alta** (marcado como urgente pela gestão);
- **Amarelo**: Pedido em produção entre **15 e 30 dias** (atenção ao prazo de entrega);
- **Vermelho Claro**: Pedido em produção entre **30 e 45 dias** (risco de atraso iminente);
- **Vermelho Forte**: Pedido com **mais de 45 dias** em produção (atraso crítico na fábrica);
- **Linha sem cor (padrão)**: Pedido recente com menos de 15 dias de produção.

> **Como marcar prioridade:** Clique no menu **\`...\`** da linha do pedido e selecione **'Marcar Prioridade'**.`,
  },

  // 10. CANCELADOS E LIXEIRA (RESTAURAR)
  {
    id: 'cancelar-lixeira',
    title: 'Pedidos Cancelados e Lixeira (Restaurar)',
    tags: [
      'cancelar', 'cancelado', 'cancelados', 'lixeira', 'deletar', 'deletados', 'excluir',
      'excluidos', 'apagar', 'restaurar', 'recuperar', 'reativar', 'voltar pedido'
    ],
    intents: {
      actions: ['cancelar', 'excluir', 'apagar', 'deletar', 'restaurar', 'recuperar', 'reativar'],
      targets: ['cancelado', 'deletado', 'lixeira', 'pedido'],
    },
    content: () => `### 🗑️ Pedidos Cancelados e Lixeira Segura
Nenhum dado é perdido permanentemente no sistema:

- **Pedidos Cancelados**:
  - Para cancelar: clique em **\`...\` > 'Cancelar Pedido'** e informe o motivo.
  - Para reativar: abra a página **Cancelados** pelo Menu Lateral e clique no botão de **Reativar** para que ele volte ao fluxo de produção.

- **Pedidos Excluídos (Lixeira)**:
  - Para excluir: clique em **\`...\` > 'Excluir'**.
  - O pedido vai para a página **Deletados**. Caso tenha sido um engano, acesse **Deletados** no menu lateral e clique em **Restaurar**.`,
  },

  // 11. BACKUP E EXPORTAÇÃO PARA EXCEL
  {
    id: 'backup-excel',
    title: 'Backup Completo e Planilha Excel (CSV)',
    tags: [
      'backup', 'excel', 'csv', 'planilha', 'exportar', 'baixar', 'salvar dados', 'restaurar backup',
      'copia de seguranca', 'relatorio excel'
    ],
    intents: {
      actions: ['fazer', 'baixar', 'exportar', 'salvar', 'restaurar', 'abrir'],
      targets: ['backup', 'excel', 'csv', 'planilha', 'dados'],
    },
    content: () => `### 💾 Backup e Exportação para Excel
1. Abra o **Menu Lateral > Configurações**;
2. Clique na aba **💾 Backup e Exportação**;
3. Opções disponíveis:
   - **Exportar Planilha de Pedidos (CSV / Excel)**: Gera um arquivo com todos os pedidos, clientes, valores e etapas para abrir no Microsoft Excel ou Google Planilhas;
   - **Baixar Backup Completo (JSON)**: Salva todos os pedidos, clientes, custos e configurações em um único arquivo de segurança;
   - **Restaurar Backup**: Permite carregar um arquivo JSON salvo anteriormente para recuperar informações.`,
  },

  // 12. GESTÃO DE CLIENTES
  {
    id: 'clientes',
    title: 'Cadastro e Histórico de Clientes',
    tags: [
      'cliente', 'clientes', 'empresa', 'cnpj', 'cpf', 'telefone', 'contato', 'cadastrar cliente',
      'novo cliente', 'historico', 'compras'
    ],
    intents: {
      actions: ['cadastrar', 'criar', 'editar', 'ver', 'buscar'],
      targets: ['cliente', 'clientes', 'empresa', 'cnpj', 'cpf', 'historico'],
    },
    content: () => `### 👥 Gestão e Cadastro de Clientes
1. Acesse **Clientes** pelo Menu Lateral (\`/dashboard/customers\`);
2. **Novo Cliente**: Clique no botão '+ Novo Cliente' no topo e informe Nome/Razão Social, CNPJ ou CPF, telefone e endereço;
3. **Histórico de Pedidos**: Na lista de clientes, clique na ficha do cliente para ver todos os pedidos já feitos por ele na história da confecção;
4. **Edição**: É possível alterar dados de contato a qualquer momento pelo botão de lápis.`,
  },

  // 13. MENU LATERAL RETRÁTIL E NAVEGAÇÃO
  {
    id: 'menu-sidebar',
    title: 'Menu Lateral Retrátil e Navegação',
    tags: [
      'menu', 'sidebar', 'lateral', 'barra', 'abrir menu', 'fechar menu', 'navegacao', 'logo', 'uai'
    ],
    intents: {
      actions: ['abrir', 'fechar', 'onde', 'acessar'],
      targets: ['menu', 'sidebar', 'lateral', 'logo'],
    },
    content: () => `### 🧭 Como Navegar pelo Sistema (Menu Lateral)
- **Abrir e Fechar**: Basta clicar na **Logo da UAI** no canto superior esquerdo da tela.
- **Acessos rápidos**: O menu lateral reúne todas as páginas da fábrica organizadas em:
  - Central de Comando (Dashboard, Produção Geral, Clientes);
  - Fases de Produção (Corte, Estampa, Costura, Separação, Arremate, Finalizados, Entregues);
  - Tratativas (Correção, Cancelados, Deletados);
  - Gestão Avançada (Custos CPV, Backup, Configurações de Categorias).`,
  },

  // 14. CORREÇÃO E REPOSIÇÃO DE CORTE
  {
    id: 'correcao-reposicao',
    title: 'Correção e Reposição de Peças com Defeito',
    tags: [
      'correcao', 'reposicao', 'defeito', 'perda', 'danificada', 'recortar', 'conserto', 'repor'
    ],
    intents: {
      actions: ['registrar', 'fazer', 'repor', 'consertar', 'ver'],
      targets: ['correcao', 'reposicao', 'defeito', 'perda', 'corte'],
    },
    content: () => `### 🛠️ Correção e Reposição de Peças
Quando uma peça do pedido é danificada ou precisa ser recortada:
1. Acesse a página **Correção** pelo Menu Lateral;
2. Na página de **Corte**, você também tem uma aba dedicada à **Reposição de Corte**, permitindo que a cortadeira veja com urgência quais peças precisam ser cortadas novamente para não travar a costura;
3. Na página de **Estampa**, você pode registrar perdas de estamparia para controle do estoque de tecidos.`,
  },
];

/* =========================================================================================
   PROCESSADOR DE LINGUAGEM NATURAL E INTERPRETAÇÃO DE INTENÇÃO (PLN)
   ========================================================================================= */

function normalizeText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^\w\s]/gi, ' ') // remove pontuações
    .replace(/\s+/g, ' ')
    .trim();
}

// Remove sufixos verbais e plurais comuns em Português
function stemWord(word: string): string {
  if (word.length <= 3) return word;

  let w = word;

  // Plurais
  if (w.endsWith('oes')) w = w.slice(0, -3) + 'ao';
  else if (w.endsWith('res')) w = w.slice(0, -2);
  else if (w.endsWith('zes')) w = w.slice(0, -2);
  else if (w.endsWith('ns')) w = w.slice(0, -2) + 'm';
  else if (w.endsWith('is')) w = w.slice(0, -2) + 'l';
  else if (w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);

  // Verbos comuns (trocar, mudando, alterei, etc.)
  const verbSuffixes = [
    'amento', 'amentos', 'acao', 'acoes', 'ando', 'endo', 'indo', 'aram', 'eram', 'iram',
    'asse', 'esse', 'isse', 'aria', 'eria', 'iria', 'arei', 'erei', 'irei', 'ara', 'era', 'ira',
    'ava', 'aria', 'aria', 'ando', 'amos', 'emos', 'imos', 'aram', 'avam', 'ando',
    'ar', 'er', 'ir', 'ou', 'eu', 'iu', 'ei'
  ];

  for (const suf of verbSuffixes) {
    if (w.length > suf.length + 3 && w.endsWith(suf)) {
      w = w.slice(0, -suf.length);
      break;
    }
  }

  return w;
}

const STOP_WORDS = new Set([
  'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'da', 'do', 'das', 'dos',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'pela', 'pelo', 'para', 'pra', 'com', 'sem',
  'que', 'qual', 'quais', 'quem', 'como', 'onde', 'quando', 'quanto', 'quantos', 'quantas',
  'eu', 'tu', 'ele', 'ela', 'nos', 'eles', 'elas', 'voce', 'voces', 'se', 'ja', 'so',
  'quero', 'queria', 'gostaria', 'preciso', 'posso', 'pode', 'faco', 'fazer', 'saber',
  'consigo', 'dar', 'teria', 'sendo', 'vai', 'vou', 'estou', 'esta', 'estao', 'sistema',
  'sobre', 'me', 'te', 'lhe', 'nos'
]);

function extractKeywordsAndStems(query: string): { originalWords: string[]; stems: string[] } {
  const normalized = normalizeText(query);
  const words = normalized.split(' ').filter(w => w.length > 1 && !STOP_WORDS.has(w));
  const stems = words.map(stemWord);
  return { originalWords: words, stems };
}

function interpretQuestionLocally(question: string, userRole: string): string {
  const normQuery = normalizeText(question);
  const { originalWords, stems } = extractKeywordsAndStems(question);

  // Restrição de perfil Cortadeira
  if (userRole === 'Cortadeira' && !normQuery.includes('corte') && !normQuery.includes('login')) {
    return 'Como seu perfil é de **Cortadeira**, você tem acesso exclusivo à fila de **Corte** (`/dashboard/cutting`) para gerenciar as bancadas e avançar pedidos cortados.';
  }

  // 1. Matriz de Pontuação para cada KnowledgeItem
  let bestItem: KnowledgeItem | null = null;
  let highestScore = 0;
  const scoredItems: { item: KnowledgeItem; score: number }[] = [];

  for (const item of KNOWLEDGE_BASE) {
    let score = 0;

    // Normaliza tags do item
    const normTags = item.tags.map(normalizeText);
    const stemTags = normTags.map(stemWord);

    // Correspondência de Frase Exata / Substring
    for (const tag of normTags) {
      if (normQuery.includes(tag)) {
        score += tag.split(' ').length >= 2 ? 8 : 4;
      }
    }

    // Correspondência de Palavras Originais
    for (const word of originalWords) {
      if (normTags.includes(word)) {
        score += 3;
      }
      if (item.title.toLowerCase().includes(word)) {
        score += 4;
      }
    }

    // Correspondência de Radicais (Stems)
    for (const stem of stems) {
      if (stemTags.includes(stem)) {
        score += 2.5;
      }
    }

    // Correspondência de Intenção (Ação + Alvo)
    let actionMatched = false;
    let targetMatched = false;

    for (const act of item.intents.actions) {
      const actNorm = normalizeText(act);
      const actStem = stemWord(actNorm);
      if (normQuery.includes(actNorm) || stems.includes(actStem)) {
        actionMatched = true;
        break;
      }
    }

    for (const tgt of item.intents.targets) {
      const tgtNorm = normalizeText(tgt);
      const tgtStem = stemWord(tgtNorm);
      if (normQuery.includes(tgtNorm) || stems.includes(tgtStem)) {
        targetMatched = true;
        break;
      }
    }

    if (actionMatched && targetMatched) {
      score += 10; // Grande bônus para casamento ação + objeto
    } else if (targetMatched) {
      score += 4;
    } else if (actionMatched) {
      score += 1.5;
    }

    scoredItems.push({ item, score });

    if (score > highestScore) {
      highestScore = score;
      bestItem = item;
    }
  }

  // 2. Se a maior pontuação for relevante (score >= 4), retorna a resposta estruturada
  if (bestItem && highestScore >= 4) {
    let mainAnswer = bestItem.content(normQuery, userRole);

    // Verifica se há outro tópico relevante para sugerir como "Veja também"
    const secondaryItems = scoredItems
      .filter(s => s.item.id !== bestItem!.id && s.score >= 5)
      .sort((a, b) => b.score - a.score);

    if (secondaryItems.length > 0) {
      const relatedTitle = secondaryItems[0].item.title;
      mainAnswer += `\n\n---\n*💡 Dúvida relacionada: Você também pode consultar detalhes sobre **${relatedTitle}**.*`;
    }

    return mainAnswer;
  }

  // 3. Resposta inteligente quando o termo é vago ou incomum
  return `### 🔍 Ajuda Uai Uniformes: "${question}"
Não encontrei uma instrução exata com essas palavras, mas aqui estão as principais ações relacionadas:

1. **Alterar dados ou tamanhos de um pedido**: Acesse **Produção Geral > Menu '...' > Editar**;
2. **Consultar ou editar custos de tecidos e mão de obra**: Acesse **Configurações > Custos & Precificação (CPV)**;
3. **Cálculo de Silk ou DTF**: No pedido, clique no ícone de calculadora 🧮 na seção de estampa;
4. **Ver, trocar ou apagar fotos/comprovantes**: No pedido, use os botões de Olho, Lápis e Lixeira do anexo;
5. **Avançar etapa de produção**: Na tela da etapa (Corte, Estampa, etc.), clique no botão de **Check (✓)** na linha do pedido.

*Se preferir, clique em uma das **Perguntas Rápidas** acima ou consulte o menu de **Perguntas Frequentes (FAQ)** abaixo.*`;
}

/* =========================================================================================
   PROMPT E FLOW GENKIT (QUANDO GEMINI_API_KEY FOR CONFIGURADA)
   ========================================================================================= */

const prompt = ai.definePrompt({
  name: 'answerQuestionFromManualPrompt',
  input: { schema: AnswerQuestionInputSchema },
  output: { schema: AnswerQuestionOutputSchema },
  prompt: `
Você é o assistente inteligente da Uai Uniformes, especializado no Sistema de Gerenciamento de Produção de Confecção.
Sua missão é responder com máxima clareza, empatia e objetividade a dúvida do usuário: "{{question}}".

REGRAS:
1. Baseie-se no Manual Operacional e nas regras da fábrica fornecidas abaixo.
2. Seja direto e forneça passo a passo com cliques e caminhos claros (ex: Menu Lateral > Produção Geral > ... > Editar).
3. Considere o papel do usuário ({{userRole}}). Se for 'Cortadeira', lembre que ela tem acesso restrito à tela de Corte.
4. Formate a resposta com Markdown bonito (títulos curtos, negritos, listas numeradas e dicas).

Manual Operacional:
---
{{{manual}}}
---
`,
});

const answerQuestionFlow = ai.defineFlow(
  {
    name: 'answerQuestionFlow',
    inputSchema: AnswerQuestionInputSchema,
    outputSchema: AnswerQuestionOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);
