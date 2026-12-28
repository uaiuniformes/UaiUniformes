'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Logo } from '@/components/logo';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth/auth-provider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { Loader2, Eye, EyeOff, Cloud, HardDrive } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, loading: authLoading, isConfigured, signIn } = useAuth();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  React.useEffect(() => {
    if (!authLoading && user) {
      router.replace('/dashboard');
    }
  }, [authLoading, user, router]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsLoading(true);

    // 1. Tenta autenticar no Supabase quando configurado
    if (isConfigured) {
      const result = await signIn(email, password);
      if (result.ok) {
        toast({
          title: 'Conectado ao Supabase!',
          description: 'Redirecionando para o painel de produção...',
        });
        router.push('/dashboard');
        return;
      }

      // Compatibilidade: credencial local legada para acesso offline
      if (email.toLowerCase() === 'admin@uai.com' && password === '@Uai2026') {
        toast({
          title: 'Acesso em modo local',
          description: 'Para sincronizar com o site e a nuvem, entre com sua conta admin do Supabase.',
        });
        router.push('/dashboard');
        return;
      }

      toast({
        variant: 'destructive',
        title: 'Erro de Login',
        description: result.error || 'Email ou senha inválidos. Verifique suas credenciais.',
      });
      setIsLoading(false);
      return;
    }

    // 2. Fallback local se variáveis Supabase não estiverem configuradas
    if (email.toLowerCase() === 'admin@uai.com' && password === '@Uai2026') {
      toast({
        title: 'Login local realizado!',
        description: 'Redirecionando para o dashboard...',
      });
      router.push('/dashboard');
    } else {
      toast({
        variant: 'destructive',
        title: 'Erro de Login',
        description: 'Email ou senha inválidos. Por favor, tente novamente.',
      });
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      toast({
        title: 'Informe seu e-mail',
        description: 'Digite seu e-mail no campo acima para receber o link de recuperação.',
      });
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      toast({
        variant: 'destructive',
        title: 'Supabase não configurado',
        description: 'Configure as variáveis de ambiente para recuperar a senha.',
      });
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) {
      toast({
        variant: 'destructive',
        title: 'Erro ao enviar e-mail',
        description: error.message,
      });
      return;
    }
    toast({
      title: 'Link enviado!',
      description: `Enviamos instruções de recuperação para ${email.trim()}.`,
    });
  };

  const isButtonDisabled = !email || !password || isLoading;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="mx-auto w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mb-4 flex justify-center">
            <Logo className="h-28" />
          </div>
          <CardDescription>Acesse sua conta para gerenciar a produção</CardDescription>
          <div className="pt-2 flex justify-center">
            {isConfigured ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300">
                <Cloud className="h-3 w-3" />
                Nuvem Supabase conectada
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
                <HardDrive className="h-3 w-3" />
                Modo local (sem Supabase)
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder={isConfigured ? 'uaiuniformesbr@gmail.com' : 'admin@uai.com'}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center">
                <Label htmlFor="password">Senha</Label>
                <button
                  type="button"
                  onClick={handleResetPassword}
                  className="ml-auto inline-block text-sm underline text-muted-foreground hover:text-foreground"
                >
                  Esqueceu a senha?
                </button>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute inset-y-0 right-0 h-full px-3"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  <span className="sr-only">{showPassword ? 'Ocultar senha' : 'Mostrar senha'}</span>
                </Button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={isButtonDisabled}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Entrar
            </Button>
            {isConfigured && (
              <p className="text-[11px] text-center text-muted-foreground">
                Use a mesma conta administradora do painel do site para sincronizar pedidos e orçamentos.
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
