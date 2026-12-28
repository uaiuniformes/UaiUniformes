'use client';

import { useRouter } from 'next/navigation';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { User, LogOut, Settings, Cloud } from 'lucide-react';
import { LoaderLink } from './loader-link';
import { useAuth } from '@/components/auth/auth-provider';

export function UserNav() {
  const router = useRouter();
  const { user, isAdmin, signOut, syncStatus } = useAuth();

  const displayEmail = user?.email || 'Modo Local';
  const displayName = user ? (isAdmin ? 'Admin Supabase' : 'Usuário Supabase') : 'Admin Local';
  const initials = displayEmail.slice(0, 2).toUpperCase();

  const handleLogout = async () => {
    await signOut();
    router.push('/');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-10 w-10 rounded-full hover:ring-2 hover:ring-red-500/20 transition-all">
          <Avatar className="h-10 w-10 border border-border">
            <AvatarImage src="/avatars/01.png" alt="Usuário" />
            <AvatarFallback className="bg-red-50 text-red-700 font-bold">{initials}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-semibold leading-none">{displayName}</p>
            <p className="text-xs leading-none text-muted-foreground truncate">
              {displayEmail}
            </p>
            <p className="text-[11px] text-muted-foreground pt-1">
              {syncStatus.state === 'synced' && '🟢 Sincronizado na nuvem'}
              {syncStatus.state === 'syncing' && '🔄 Sincronizando...'}
              {syncStatus.state === 'missing_tables' && '🟡 Tabelas SQL pendentes'}
              {syncStatus.state === 'unauthenticated' && '⚪ Modo local (offline)'}
              {syncStatus.state === 'forbidden' && '🔴 Sem permissão admin'}
              {syncStatus.state === 'error' && '🔴 Erro de sincronização'}
              {syncStatus.state === 'disconnected' && '⚪ Supabase não configurado'}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <LoaderLink href="/dashboard/profile">
          <DropdownMenuItem className="cursor-pointer">
            <User className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>Meu Perfil</span>
          </DropdownMenuItem>
        </LoaderLink>
        <LoaderLink href="/dashboard/settings?tab=supabase">
          <DropdownMenuItem className="cursor-pointer">
            <Cloud className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>Nuvem / Supabase</span>
          </DropdownMenuItem>
        </LoaderLink>
        <LoaderLink href="/dashboard/settings">
          <DropdownMenuItem className="cursor-pointer">
            <Settings className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>Configurações</span>
          </DropdownMenuItem>
        </LoaderLink>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleLogout}
          className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950/40"
        >
          <LogOut className="mr-2 h-4 w-4 text-red-600" />
          <span>Sair do Sistema</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
