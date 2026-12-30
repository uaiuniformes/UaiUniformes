'use client';

import * as React from 'react';
import { FileText, ExternalLink } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { getDrivePreviewUrl, isExternalDocUrl } from '@/lib/order-links';
import { ResolvedImage } from './resolved-image';

interface OrderLayoutCellProps {
  imageUrls?: string[];
  model: string;
  customerName: string;
}

export function OrderLayoutCell({ imageUrls, model, customerName }: OrderLayoutCellProps) {
  const firstUrl = imageUrls?.[0];
  const hasLinksOrImages = Boolean(imageUrls && imageUrls.length > 0);
  const items = hasLinksOrImages ? imageUrls! : ['https://placehold.co/800x400.png'];

  return (
    <Dialog>
      <DialogTrigger asChild>
        {isExternalDocUrl(firstUrl) ? (
          <button
            type="button"
            className="w-10 h-10 rounded-md border bg-red-50 text-red-600 flex items-center justify-center hover:bg-red-100 cursor-pointer"
            title="Ver ficha / layout (Link Externo)"
          >
            <FileText className="h-5 w-5" />
          </button>
        ) : (
          <div className="w-10 h-10 cursor-pointer">
            <ResolvedImage
              src={firstUrl || 'https://placehold.co/40x40.png'}
              alt={model}
              className="w-10 h-10 object-cover rounded-md border"
            />
          </div>
        )}
      </DialogTrigger>
      <DialogContent className="w-[95vw] max-w-4xl p-4 flex flex-col gap-3">
        <DialogTitle className="text-base">
          Layout do Pedido {customerName} - {model}
        </DialogTitle>
        <Carousel className="w-full">
          <CarouselContent>
            {items.map((url, index) => {
              if (isExternalDocUrl(url)) {
                return (
                  <CarouselItem key={index}>
                    <div className="flex flex-col gap-2 h-[72vh]">
                      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                        <span className="truncate">Link / Arquivo {index + 1}</span>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-primary hover:underline shrink-0"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Abrir em nova aba
                        </a>
                      </div>
                      <iframe
                        src={getDrivePreviewUrl(url)}
                        title={`${model} - Link ${index + 1}`}
                        className="w-full flex-1 rounded-md border bg-background"
                        allow="autoplay"
                      />
                    </div>
                  </CarouselItem>
                );
              }
              return (
                <CarouselItem key={index} className="flex items-center justify-center">
                  <ResolvedImage
                    src={url}
                    alt={`${model} - Imagem ${index + 1}`}
                    className="rounded-md max-h-[72vh] w-auto object-contain"
                  />
                </CarouselItem>
              );
            })}
          </CarouselContent>
          {items.length > 1 && (
            <>
              <CarouselPrevious className="left-2" />
              <CarouselNext className="right-2" />
            </>
          )}
        </Carousel>
      </DialogContent>
    </Dialog>
  );
}
