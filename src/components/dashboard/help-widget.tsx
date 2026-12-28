'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { LogoIcon } from '@/components/logo';
import { Textarea } from '../ui/textarea';
import { Send, Loader2, Bot, Sparkles, HelpCircle, X, Check, RefreshCw } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../ui/accordion';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { useToast } from '@/hooks/use-toast';
import { answerQuestionFromManual } from '@/ai/flows/answer-question-from-manual';
import { manualContent } from '@/lib/manual';

const quickSuggestions = [
  { label: '💰 Custos & Precificação', query: 'Como funciona a tela de custos e precificação (CPV)?' },
  { label: '🎨 Silk e DTF', query: 'Como é calculada a estampa de Silk Screen e o DTF?' },
  { label: '📦 Criar Pedido', query: 'Como criar um novo pedido passo a passo?' },
  { label: '📎 Comprovantes & Fotos', query: 'Como anexar, visualizar, alterar ou excluir comprovantes e fotos?' },
  { label: '💾 Backup & Excel', query: 'Como fazer backup ou exportar pedidos para Excel?' },
  { label: '⏱️ Cores e Prazos', query: 'O que significam as cores na tabela de produção?' },
];

const faqItems = [
  {
    question: "Como funciona a tela de Custos e Precificação (CPV)?",
    answer: "Acesse o Menu Lateral > Configurações > aba '💰 Custos & Precificação (CPV)'. Nela você pode configurar os custos unitários de tecidos (PP, PV, Piquet, Dryfit, etc.), mão de obra de costureiras e corte, estamparia e taxas de impostos. Nos pedidos, o sistema calcula o Custo Real e a Margem Líquida automaticamente com base nesses valores."
  },
  {
    question: "Como é calculado o valor de Silk Screen e a Calculadora de DTF?",
    answer: "O Silk Screen possui valor base de R$ 8,00 por peça (independente de ser frente, costas ou mangas), podendo ser editado caso você negocie outro valor. Já o DTF possui calculadora integrada (R$ 50/metro em rolo de 58cm): basta informar os metros lineares gastos e o frete para ratear o custo unitário exato por peça."
  },
  {
    question: "Como visualizar, alterar ou excluir comprovantes e fotos do layout?",
    answer: "Nos formulários de pedidos e comprovantes de entrega, cada arquivo anexado possui 3 botões dedicados: Olho (para visualizar em tamanho ampliado com zoom e download), Lápis (para alterar o arquivo mantendo compressão rápida) e Lixeira (para remover o anexo)."
  },
  {
    question: "Como eu crio um novo pedido no sistema?",
    answer: "Clique no botão '+ Novo Pedido' no topo do painel ou pelo menu lateral. Preencha os dados do cliente, escolha o modelo, tecido, cores e a grade de tamanhos por quantidade. Em seguida, anexe as fotos do layout, selecione a estamparia, defina a forma de pagamento e anexe o comprovante de sinal."
  },
  {
    question: "O que significam as cores na tabela de produção?",
    answer: "As cores indicam o tempo e a prioridade: Azul identifica pedidos de Prioridade Alta (urgentes). Amarelo indica pedidos entre 15 e 30 dias em produção. Vermelho claro indica de 30 a 45 dias, e vermelho forte alerta para pedidos há mais de 45 dias em produção (críticos)."
  },
  {
    question: "Como avanço um pedido de uma etapa para outra?",
    answer: "Dentro de cada página de etapa (Corte, Estampagem, Costura, Separação, Arremate), clique no botão com ícone de 'Check' (✓) na linha do pedido. Em etapas com checklist de qualidade (Separação e Arremate), responda aos itens de conferência antes de confirmar o avanço."
  },
  {
    question: "É possível reativar um pedido cancelado ou excluído?",
    answer: "Sim! Pedidos cancelados ficam guardados na página 'Cancelados' e podem ser reativados a qualquer momento. Já os pedidos excluídos vão para a página 'Deletados' (lixeira segura) e podem ser restaurados para o fluxo de produção caso tenham sido excluídos por engano."
  },
  {
    question: "Como fazer backup ou exportar a lista de pedidos para o Excel?",
    answer: "Acesse o Menu Lateral > Configurações > aba '💾 Backup e Exportação'. Lá você pode gerar uma planilha CSV/Excel com todos os pedidos e valores cadastrados ou fazer o download do arquivo de backup completo em JSON para guardar com segurança."
  }
];

/**
 * Converte Markdown simples para HTML seguro e legível
 */
function formatMarkdown(text: string): string {
  if (!text) return '';
  
  // Escape HTML básico
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const lines = html.split('\n');
  const formattedLines: string[] = [];
  let inList = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    
    if (!rawLine) {
      if (inList) {
        formattedLines.push('</ul>');
        inList = false;
      }
      formattedLines.push('<div class="h-1.5"></div>');
      continue;
    }

    // Título h3 (###)
    if (rawLine.startsWith('### ')) {
      if (inList) { formattedLines.push('</ul>'); inList = false; }
      formattedLines.push(`<h4 class="text-sm font-bold text-foreground mt-2 mb-1 flex items-center gap-1.5">${rawLine.replace('### ', '')}</h4>`);
      continue;
    }
    // Título h2 (##)
    if (rawLine.startsWith('## ')) {
      if (inList) { formattedLines.push('</ul>'); inList = false; }
      formattedLines.push(`<h3 class="text-base font-bold text-foreground mt-2.5 mb-1.5">${rawLine.replace('## ', '')}</h3>`);
      continue;
    }

    // Lista com bullets (- ou *)
    if (rawLine.startsWith('- ') || rawLine.startsWith('* ')) {
      if (!inList) {
        formattedLines.push('<ul class="list-disc pl-5 space-y-1 my-1 text-xs sm:text-sm text-foreground/90">');
        inList = true;
      }
      const itemContent = rawLine.substring(2);
      formattedLines.push(`<li>${itemContent}</li>`);
      continue;
    }

    // Lista numerada (1. 2.)
    const numMatch = rawLine.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      if (inList) { formattedLines.push('</ul>'); inList = false; }
      formattedLines.push(
        `<div class="flex items-start gap-2 text-xs sm:text-sm text-foreground/90 my-1">
          <span class="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/10 text-primary font-bold text-[10px] shrink-0 mt-0.5">${numMatch[1]}</span>
          <span>${numMatch[2]}</span>
        </div>`
      );
      continue;
    }

    if (inList) {
      formattedLines.push('</ul>');
      inList = false;
    }

    formattedLines.push(`<p class="text-xs sm:text-sm text-foreground/90 my-1 leading-relaxed">${rawLine}</p>`);
  }

  if (inList) {
    formattedLines.push('</ul>');
  }

  let result = formattedLines.join('');

  // Negrito **texto**
  result = result.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-foreground">$1</strong>');
  
  // Itálico *texto*
  result = result.replace(/\*(.*?)\*/g, '<em class="text-muted-foreground italic">$1</em>');

  // Código em linha `código`
  result = result.replace(/`(.*?)`/g, '<code class="bg-muted px-1.5 py-0.5 rounded text-xs font-mono text-primary font-medium">$1</code>');

  return result;
}

export function HelpWidget() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = React.useState(false);
  const [question, setQuestion] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [aiResponse, setAiResponse] = React.useState('');

  const executeAsk = async (queryText: string) => {
    if (!queryText.trim()) return;
    setIsLoading(true);
    setAiResponse('');

    try {
      const userRole = 'Administrador'; 
      const result = await answerQuestionFromManual({
        question: queryText,
        manual: manualContent,
        userRole,
      });
      setAiResponse(result.answer);
    } catch (error: any) {
      console.error(error);
      const errorMessage = error.message || 'Ocorreu um erro desconhecido.';
      
      if (errorMessage.includes('503') || errorMessage.toLowerCase().includes('model overloaded')) {
        toast({
          title: "Assistente Ocupado",
          description: "O serviço está com alta demanda no momento. Por favor, tente novamente em alguns instantes.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Erro ao Consultar Assistente",
          description: "Não foi possível obter uma resposta. Verifique sua conexão ou tente novamente mais tarde.",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleAskAssistant = () => {
    executeAsk(question);
  };

  const handleSuggestionClick = (queryText: string) => {
    setQuestion(queryText);
    executeAsk(queryText);
  };

  const handleClear = () => {
    setQuestion('');
    setAiResponse('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAskAssistant();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {/* Botão Flutuante Circular com a Logo da UAI no Canto Inferior Direito */}
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Manual e Dúvidas do Sistema"
          className="fixed bottom-6 right-6 h-16 w-16 rounded-full shadow-lg transition-transform hover:scale-110 cursor-pointer overflow-hidden border border-border bg-black focus:outline-none focus:ring-2 focus:ring-red-500/50 z-50 p-0"
        >
          <LogoIcon className="h-full w-full" />
        </button>
      </DialogTrigger>

      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0 gap-0">
        <DialogHeader className="p-5 pb-3 border-b bg-slate-50/70 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">Manual e Dúvidas do Sistema — Uai Uniformes</DialogTitle>
              <DialogDescription className="text-xs sm:text-sm">
                Consulte o manual da fábrica ou tire dúvidas operacionais sobre o sistema.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Sugestões de Dúvidas Rápidas */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              Perguntas Rápidas
            </div>
            <div className="flex flex-wrap gap-1.5">
              {quickSuggestions.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSuggestionClick(item.query)}
                  disabled={isLoading}
                  className="text-xs px-2.5 py-1 rounded-full bg-secondary hover:bg-primary/10 hover:text-primary transition-colors border border-border/60 text-foreground cursor-pointer font-medium disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Campo de Pergunta do Usuário */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="help-question-input" className="text-sm font-semibold text-foreground">
                Qual sua dúvida?
              </label>
              {(question || aiResponse) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClear}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Nova Consulta
                </Button>
              )}
            </div>

            <Textarea
              id="help-question-input"
              placeholder="Ex: Como eu faço para calcular o DTF ou alterar o custo do tecido?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              rows={3}
              className="resize-none text-sm"
            />

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-muted-foreground hidden sm:inline">
                Pressione <kbd className="px-1 py-0.5 rounded bg-muted text-[10px] font-mono border">Enter</kbd> para enviar
              </span>
              <Button
                onClick={handleAskAssistant}
                disabled={isLoading || !question.trim()}
                className="w-full sm:w-auto"
                size="sm"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Consultando Manual...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Perguntar ao Assistente
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Resposta do Assistente com Renderização de Markdown Formatada */}
          {aiResponse && (
            <Alert className="border-primary/20 bg-primary/5 dark:bg-primary/10">
              <Bot className="h-4 w-4 text-primary" />
              <AlertTitle className="text-sm font-bold text-primary flex items-center justify-between">
                <span>Resposta do Assistente</span>
                <span className="text-[11px] font-normal text-muted-foreground">Manual Operacional Uai Uniformes</span>
              </AlertTitle>
              <AlertDescription className="mt-2">
                <div
                  className="prose prose-sm max-w-none text-foreground"
                  dangerouslySetInnerHTML={{ __html: formatMarkdown(aiResponse) }}
                />
              </AlertDescription>
            </Alert>
          )}

          {/* Seção de Perguntas Frequentes (FAQ) */}
          <div className="pt-2 border-t">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="faq" className="border-none">
                <AccordionTrigger className="text-sm font-bold text-foreground hover:no-underline py-2">
                  <span className="flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-primary" />
                    Perguntas Frequentes (FAQ)
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pt-2">
                  <Accordion type="single" collapsible className="w-full space-y-1">
                    {faqItems.map((item, index) => (
                      <AccordionItem
                        value={`faq-${index}`}
                        key={index}
                        className="border rounded-lg px-3 py-0.5 bg-muted/20"
                      >
                        <AccordionTrigger className="text-left text-xs sm:text-sm font-medium py-2.5 hover:no-underline">
                          {item.question}
                        </AccordionTrigger>
                        <AccordionContent className="text-xs sm:text-sm text-muted-foreground pl-2 pb-3 border-l-2 border-primary/40 ml-1 leading-relaxed">
                          {item.answer}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
