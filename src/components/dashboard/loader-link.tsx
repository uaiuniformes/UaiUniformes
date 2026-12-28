'use client';

import Link, { type LinkProps } from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useLoader } from '@/hooks/use-loader';
import type React from 'react';

interface LoaderLinkProps extends LinkProps {
  children: React.ReactNode;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  style?: React.CSSProperties;
  title?: string;
  target?: string;
  rel?: string;
}

export function LoaderLink({ children, href, className, onClick, ...props }: LoaderLinkProps) {
  const { showLoader, hideLoader } = useLoader();
  const router = useRouter();
  const currentPathname = usePathname();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Executa qualquer callback associado (ex: fechar o sidebar)
    if (onClick) {
      onClick(e);
    }

    const targetHref = href.toString();

    // Dispara o spiderloader globalmente
    showLoader();

    // Se já estiver na mesma página, agenda o hideLoader para feedback visual sem travar
    if (currentPathname === targetHref) {
      setTimeout(() => {
        hideLoader();
      }, 350);
    }

    if (!e.defaultPrevented) {
      e.preventDefault();
      router.push(targetHref);
    }
  };

  return (
    <Link href={href} onClick={handleClick} className={className} {...props}>
      {children}
    </Link>
  );
}
