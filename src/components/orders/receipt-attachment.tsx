'use client';

import React, { useState, useRef, useEffect } from 'react';
import { resolveMediaUrl } from '@/lib/supabase/storage';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Upload,
  Eye,
  Trash2,
  RefreshCw,
  ExternalLink,
  FileText,
  CheckCircle2,
  Image as ImageIcon,
  AlertCircle,
  Download,
} from 'lucide-react';
import { compressImage } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

interface ReceiptAttachmentProps {
  id: string;
  label: string;
  value?: string | null;
  fileName?: string | null;
  onChange?: (dataUrl: string | null, fileName: string | null) => void;
  readOnly?: boolean;
  description?: string;
  variant?: 'default' | 'card';
  accept?: string;
}

export function ReceiptAttachment({
  id,
  label,
  value,
  fileName,
  onChange,
  readOnly = false,
  description,
  variant = 'default',
  accept = 'image/*,application/pdf',
}: ReceiptAttachmentProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(value ?? null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    if (!value) {
      setResolvedUrl(null);
      return;
    }
    if (value.startsWith('supabase://')) {
      setResolvedUrl(null);
      void resolveMediaUrl(value).then((url) => {
        if (active) setResolvedUrl(url);
      });
    } else {
      setResolvedUrl(value);
    }
    return () => {
      active = false;
    };
  }, [value]);

  const displayUrl = resolvedUrl || (value && !value.startsWith('supabase://') ? value : '');
  const isDataUrl = value?.startsWith('data:');
  const isImage =
    value?.startsWith('data:image') ||
    value?.match(/\.(png|jpe?g|webp|gif|svg)($|\?)/i) ||
    fileName?.match(/\.(png|jpe?g|webp|gif|svg)$/i) ||
    (value && !value.includes('.pdf') && !value.startsWith('data:application/pdf') && !fileName?.toLowerCase().endsWith('.pdf'));
  const isPdf =
    value?.startsWith('data:application/pdf') ||
    value?.toLowerCase().endsWith('.pdf') ||
    fileName?.toLowerCase().endsWith('.pdf');

  const processFile = async (file: File) => {
    setIsProcessing(true);
    try {
      let finalDataUrl: string;
      if (file.type.startsWith('image/')) {
        finalDataUrl = await compressImage(file, 1200, 1200, 0.78);
      } else {
        // Para PDFs e outros arquivos suportados
        finalDataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      if (onChange) {
        onChange(finalDataUrl, file.name);
      }

      toast({
        title: `${label} anexado(a)!`,
        description: `Arquivo "${file.name}" anexado e otimizado com sucesso.`,
      });
    } catch (error) {
      console.error('Erro ao processar arquivo:', error);
      toast({
        title: 'Erro ao carregar arquivo',
        description: 'Não foi possível carregar o arquivo. Tente outro formato.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (readOnly) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleRemove = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (onChange) {
      onChange(null, null);
    }
    setIsOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (replaceInputRef.current) replaceInputRef.current.value = '';
    toast({
      title: `${label} removido(a)`,
      description: 'O arquivo foi desvinculado com sucesso.',
    });
  };

  const handleDownload = async () => {
    const target = displayUrl || (value?.startsWith('supabase://') ? await resolveMediaUrl(value) : value);
    if (!target) return;
    try {
      const a = document.createElement('a');
      a.href = target;
      a.target = '_blank';
      a.download = fileName || `${label.toLowerCase().replace(/\s+/g, '_')}_arquivo`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      window.open(target, '_blank');
    }
  };

  const renderModal = () => (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col p-4 sm:p-6 overflow-hidden">
        <DialogHeader className="pb-2 border-b">
          <div className="flex items-center justify-between pr-6">
            <div>
              <DialogTitle className="text-lg font-bold flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-primary" />
                {label}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate max-w-md">
                {fileName || `${label} de referência`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="flex-1 overflow-auto py-4 flex items-center justify-center min-h-[300px] max-h-[65vh] bg-muted/20 rounded-lg p-2">
          {value ? (
            isPdf ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                <FileText className="w-16 h-16 text-primary mb-3" />
                <p className="font-semibold text-sm mb-1">{fileName || 'Documento PDF'}</p>
                <p className="text-xs text-muted-foreground mb-4">
                  Documento em formato PDF pronto para visualização ou download.
                </p>
                <Button onClick={handleDownload} className="gap-2">
                  <Download className="w-4 h-4" />
                  Baixar / Abrir PDF
                </Button>
              </div>
            ) : isImage && displayUrl ? (
              <img
                src={displayUrl}
                alt={label}
                className="max-h-[60vh] max-w-full w-auto object-contain rounded-md shadow border bg-background"
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-6 text-center">
                <AlertCircle className="w-12 h-12 text-amber-500 mb-2" />
                <p className="text-sm font-medium">Arquivo registrado: {value}</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  Para visualizar com zoom completo, anexe o arquivo original.
                </p>
              </div>
            )
          ) : (
            <p className="text-sm text-muted-foreground">Nenhum arquivo disponível.</p>
          )}
        </div>

        {/* Footer with actions */}
        <DialogFooter className="pt-3 border-t flex-col sm:flex-row gap-2 sm:justify-between items-center">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {value && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownload}
                className="gap-1.5 text-xs w-full sm:w-auto"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir / Baixar
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {!readOnly && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => {
                    replaceInputRef.current?.click();
                    setIsOpen(false);
                  }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Substituir
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={handleRemove}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="text-xs"
              onClick={() => setIsOpen(false)}
            >
              Fechar
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  // Hidden file inputs
  const renderInputs = () =>
    !readOnly && (
      <>
        <input
          id={id}
          ref={fileInputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={handleInputChange}
        />
        <input
          id={`${id}-replace`}
          ref={replaceInputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={handleInputChange}
        />
      </>
    );

  // Card Variant (Visual Banner preview + Action Bar)
  if (variant === 'card') {
    return (
      <div className="grid gap-2 w-full">
        <div className="flex items-center justify-between">
          <Label htmlFor={id} className="text-sm font-semibold flex items-center gap-1.5">
            {label}
          </Label>
          {value ? (
            <Badge
              variant="outline"
              className="text-[11px] font-medium bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800 gap-1"
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              Anexado
            </Badge>
          ) : (
            <span className="text-[11px] text-muted-foreground">Opcional</span>
          )}
        </div>

        {renderInputs()}

        {!value ? (
          readOnly ? (
            <div className="border border-dashed rounded-xl p-6 text-center text-xs text-muted-foreground bg-muted/20 min-h-[140px] flex items-center justify-center">
              Nenhuma imagem anexada
            </div>
          ) : (
            <label
              htmlFor={id}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-6 cursor-pointer transition-all duration-200 text-center min-h-[140px] group ${
                isDragging
                  ? 'border-primary bg-primary/10'
                  : 'border-muted-foreground/30 hover:border-primary/60 bg-muted/20 hover:bg-muted/40'
              }`}
            >
              <div className="flex flex-col items-center gap-2 text-primary font-medium text-sm group-hover:scale-105 transition-transform">
                <Upload className="w-6 h-6 text-primary" />
                <span>{isProcessing ? 'Processando imagem...' : `Escolher ${label}`}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1.5">
                Clique ou arraste a imagem aqui
              </p>
              <span className="text-[11px] text-muted-foreground/80 mt-0.5">
                PNG, JPG ou WEBP (otimização automática)
              </span>
            </label>
          )
        ) : (
          <div className="flex flex-col border rounded-xl overflow-hidden bg-card shadow-sm hover:border-primary/40 transition-colors">
            {/* Banner preview */}
            <div
              onClick={() => setIsOpen(true)}
              className="relative w-full h-36 bg-muted/30 overflow-hidden cursor-pointer group flex items-center justify-center border-b"
              title="Clique para ampliar com zoom"
            >
              {isImage && displayUrl ? (
                <img
                  src={displayUrl}
                  alt={label}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <FileText className="w-12 h-12 text-primary/70" />
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-white gap-1">
                <Eye className="w-6 h-6" />
                <span className="text-xs font-medium">Clique para ampliar</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="p-2.5 flex items-center justify-between bg-card gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate text-foreground" title={fileName || label}>
                  {fileName || label}
                </p>
                <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Pronto para produção
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {/* Visualizar */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs gap-1 hover:bg-primary/10 hover:text-primary"
                  onClick={() => setIsOpen(true)}
                  title="Visualizar em tela cheia"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Visualizar</span>
                </Button>

                {!readOnly && (
                  <>
                    {/* Alterar */}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 px-2.5 text-xs gap-1 hover:bg-accent"
                      onClick={() => replaceInputRef.current?.click()}
                      title="Substituir por outra imagem"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="hidden sm:inline">Alterar</span>
                    </Button>

                    {/* Excluir */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={handleRemove}
                      title="Excluir imagem"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Excluir</span>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {description && <p className="text-xs text-muted-foreground">{description}</p>}
        {renderModal()}
      </div>
    );
  }

  // Default Variant (Horizontal list item style - perfect for receipts)
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id} className="text-sm font-semibold flex items-center gap-1.5">
          {label}
        </Label>
        {value ? (
          <Badge
            variant="outline"
            className="text-[11px] font-medium bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800 gap-1"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Anexado
          </Badge>
        ) : (
          <span className="text-[11px] text-muted-foreground">Opcional</span>
        )}
      </div>

      {renderInputs()}

      {/* Card: No file attached */}
      {!value ? (
        readOnly ? (
          <div className="border border-dashed rounded-xl p-4 text-center text-xs text-muted-foreground bg-muted/20">
            Nenhum comprovante anexado
          </div>
        ) : (
          <label
            htmlFor={id}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-4 cursor-pointer transition-all duration-200 text-center min-h-[92px] group ${
              isDragging
                ? 'border-primary bg-primary/10'
                : 'border-muted-foreground/30 hover:border-primary/60 bg-muted/20 hover:bg-muted/40'
            }`}
          >
            <div className="flex items-center gap-2 text-primary font-medium text-sm group-hover:scale-105 transition-transform">
              <Upload className="w-4 h-4 text-primary" />
              <span>{isProcessing ? 'Processando arquivo...' : 'Escolher arquivo'}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              PNG, JPG ou PDF (otimização automática)
            </p>
          </label>
        )
      ) : (
        /* Card: File is attached */
        <div className="flex items-center justify-between p-3 border rounded-xl bg-card shadow-sm hover:border-primary/40 transition-colors gap-3">
          {/* Miniature Thumbnail */}
          <div
            onClick={() => setIsOpen(true)}
            className="relative flex items-center justify-center w-12 h-12 rounded-lg overflow-hidden border bg-muted/50 cursor-pointer shrink-0 hover:opacity-90 group"
            title="Clique para ampliar"
          >
            {isImage && displayUrl ? (
              <img
                src={displayUrl}
                alt={label}
                className="w-full h-full object-cover transition-transform group-hover:scale-110"
              />
            ) : (
              <FileText className="w-6 h-6 text-primary" />
            )}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <Eye className="w-4 h-4 text-white" />
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setIsOpen(true)}>
            <p
              className="text-xs sm:text-sm font-semibold truncate text-foreground hover:text-primary transition-colors"
              title={fileName || `${label} Anexado`}
            >
              {fileName || (isDataUrl ? 'Comprovante anexado' : value)}
            </p>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {isImage ? 'Imagem disponível' : isPdf ? 'Documento PDF' : 'Arquivo disponível'}
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Visualizar */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs gap-1 hover:bg-primary/10 hover:text-primary"
              onClick={() => setIsOpen(true)}
              title="Visualizar Comprovante"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Visualizar</span>
            </Button>

            {!readOnly && (
              <>
                {/* Substituir / Alterar */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs gap-1 hover:bg-accent"
                  onClick={() => replaceInputRef.current?.click()}
                  title="Substituir por outro arquivo"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="hidden sm:inline">Alterar</span>
                </Button>

                {/* Excluir / Apagar */}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={handleRemove}
                  title="Apagar comprovante"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Excluir</span>
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {description && <p className="text-xs text-muted-foreground">{description}</p>}
      {renderModal()}
    </div>
  );
}
