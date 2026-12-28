
export const manualContent = `
# Manual do Sistema de Gerenciamento de Produção - Uai Uniformes

## 1. Visão Geral
Este documento serve como o guia operacional completo do Sistema de Gerenciamento de Produção da Uai Uniformes. O sistema foi desenvolvido para acompanhar todos os pedidos desde a venda, corte, estamparia, costura e arremate até a entrega final ao cliente, integrando custos de produção (CPV/CMV) e lucratividade líquida em tempo real.

## 2. Manual do Usuário

### 2.1. Login e Acesso
- **Acesso**: Insira seu e-mail e senha cadastrados no sistema.
- **Níveis de Acesso**: Administrador, Gerente, Vendedor e Cortadeira possuem permissões personalizadas.

### 2.2. Dashboard Principal
O painel inicial é o centro de controle da fábrica:
- **Ações Rápidas**: Atalhos para 'Novo Cliente', 'Novo Pedido' e 'Fluxo de Caixa'.
- **Cards de Etapas da Produção**: Indicadores visuais com a quantidade exata de pedidos em cada fase:
  - Produção Geral, Corte, Estampa, Separação, Costura, Arremate, Correção, Finalizados e Entregues.
  - Clicar em qualquer card leva diretamente à fila de trabalho daquela etapa.
- **Gráficos Analíticos**:
  - Produção por Responsável (volume por vendedor/gestor).
  - Desempenho de Corte (peças cortadas por cortadeira).
  - Distribuição por Etapa (visão geral do fluxo da fábrica).

### 2.3. Gestão de Pedidos e Produção

#### 2.3.1. Tela de Produção Geral ('/dashboard/orders')
- Lista todos os pedidos em andamento com filtros por etapa, data, cliente e cortadeira.
- **Código de Cores das Linhas**:
  - **Azul**: Prioridade alta.
  - **Vermelho Forte**: Atraso crítico (+45 dias).
  - **Vermelho Claro**: Atraso (30-45 dias).
  - **Amarelo**: Atenção (15-30 dias).
- **Ações Rápidas**:
  - Visualizar Ficha Completa com dados técnicos, grade e comprovantes.
  - Menu de Opções ('...'): Editar, Imprimir (layout otimizado com QR Code em 1 folha), Marcar Prioridade, Cancelar e Mover para a Lixeira.

#### 2.3.2. Fases Específicas de Produção
- **Corte ('/dashboard/cutting')**: Controle de corte por profissional, com abas para Fila Normal, Reposição e Lotes de Facção.
- **Estampa ('/dashboard/printing')**: Fila de estamparia (Silk, DTF, Sublimação, Bordado) com botão para registrar perdas.
- **Separação & Arremate**: Exige conferência de checklist antes de avançar para a próxima etapa.
- **Costura ('/dashboard/sewing')**: Acompanhamento de facções e costureiras parceiras.

#### 2.3.3. Criar e Editar Pedidos ('/dashboard/orders/new')
- Formulário intuitivo dividido em blocos:
  1. **Cliente e Responsável**: Vínculo com cadastro de clientes.
  2. **Produto e Grade de Tamanhos**: Modelo, tecido, gola, manga e grade completa (Tradicional, Babylook, Infantil).
  3. **Layout e Fotos de Referência**: 3 slots para anexar artes do pedido com opções de Visualizar (zoom), Alterar e Excluir.
  4. **Financeiro e Comprovantes**: Prazos, valores unitários e anexo de comprovantes de pagamento (Entrada e Restante) com compressão automática.
  5. **Custos & Rentabilidade do Pedido (CPV/CMV)**: Mostra em tempo real o valor de venda, custo de produção, lucro líquido real e margem de lucro.
     - **Silk Screen**: Fixado no padrão de R$ 8,00 por peça (frente/costas/mangas), com campo para editar se houver negociação.
     - **Calculadora Inteligente de DTF**: Calcula automaticamente pelo consumo em metros (rolo 58cm a R$ 50/m) + frete rateado pelo total de peças.
     - **Atalho 'Editar Custos Base'**: Acesso direto para ajustar os custos da fábrica.

### 2.4. Custos Base e Formação de Preço ('/dashboard/settings?tab=cost-rates')
- Permite configurar todos os custos unitários que formam o Custo do Produto Vendido (CPV):
  - **Tecidos / Malhas**: Custo por peça (PP, PV, Piquet PA, Dryfit, Oxford, etc.).
  - **Mão de Obra**: Custo de confecção por modelo (Costura + Corte).
  - **Estamparia**: Tabela de Silk (R$ 8,00), DTF, Sublimação e Bordado.
  - **Aviamentos & Impostos**: Embalagem individual (R$ 0,45), linha, botões e alíquotas de Imposto e Taxa de Cartão.

### 2.5. Clientes ('/dashboard/customers')
- Cadastro completo de empresas, contatos, CNPJ, CPF, endereço e histórico de compras.

### 2.6. Configurações e Backup ('/dashboard/settings')
- **Categorias com Ícones**: Modelos, Materiais, Cores, Golas, Mangas, Cortadeiras, Costureiras e Formas de Pagamento.
- **Reordenação Inteligente**: Arraste os itens para alterar a ordem em que aparecem nos formulários.
- **Backup e Exportação**:
  - Download de cópia completa do sistema em formato JSON.
  - Exportação da planilha completa de pedidos em formato CSV (compatível com Excel).
  - Restauração de backups salvos anteriormente.

### 2.7. Fluxo de Caixa Diário ('/dashboard/financial/cash-flow')
- Registro de entradas e saídas por data, fechamento de caixa e acompanhamento financeiro.
`;
