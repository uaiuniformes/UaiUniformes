'use client';

import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useInventory } from '@/lib/data-store';
import { useAuth } from '@/components/auth/auth-provider';
import type { InventoryItem, InventoryCategory, InventoryMovement } from '@/lib/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Plus, Search, Trash2, Pencil } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { format, parseISO } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

const categories: InventoryCategory[] = [
  'Malha PV',
  'Malha PP',
  'Piquet',
  'Dryfit',
  'Moletom',
  'Outros',
];

function InventoryMovementDialog({
  item,
  type,
  onConfirm,
}: {
  item: InventoryItem;
  type: 'Entrada' | 'Saída';
  onConfirm: (movement: Omit<InventoryMovement, 'id' | 'itemId'>) => void;
}) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isOpen, setIsOpen] = React.useState(false);
  const [quantity, setQuantity] = React.useState<string>('');
  const [notes, setNotes] = React.useState('');

  const handleConfirm = () => {
    const qty = Number(quantity);
    if (!qty || qty <= 0) {
      toast({
        title: 'Quantidade inválida',
        description: 'Insira uma quantidade positiva.',
        variant: 'destructive',
      });
      return;
    }

    onConfirm({
      type,
      quantity: qty,
      date: new Date().toISOString(),
      responsible: user?.email || 'Admin',
      notes,
    });

    toast({
      title: `${type} registrada!`,
      description: `${qty}kg de ${item.name} (${item.color}) atualizados.`,
    });
    setIsOpen(false);
    setQuantity('');
    setNotes('');
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          title={`Registrar ${type}`}
          className={type === 'Entrada' ? 'text-green-600' : 'text-red-600'}
        >
          {type === 'Entrada' ? (
            <ArrowLeft className="h-4 w-4" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar {type} de Estoque</DialogTitle>
          <DialogDescription>
            {item.name} - {item.color} (Atual: {item.quantity}kg)
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="quantity">Quantidade (kg)</Label>
            <Input
              id="quantity"
              type="number"
              step="0.1"
              min="0.1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Observações (Opcional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Material para pedido"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm}>Confirmar {type}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InventoryItemDialog({
  editing,
  defaultCategory,
  onSave,
  trigger,
}: {
  editing?: InventoryItem;
  defaultCategory: InventoryCategory;
  onSave: (data: Partial<InventoryItem>) => void;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const [category, setCategory] = React.useState<InventoryCategory>(
    editing?.category || defaultCategory
  );
  const [name, setName] = React.useState(editing?.name || '');
  const [color, setColor] = React.useState(editing?.color || '');
  const [quantity, setQuantity] = React.useState(String(editing?.quantity ?? ''));
  const [supplier, setSupplier] = React.useState(editing?.supplier || '');

  React.useEffect(() => {
    if (!open) return;
    setCategory(editing?.category || defaultCategory);
    setName(editing?.name || '');
    setColor(editing?.color || '');
    setQuantity(editing ? String(editing.quantity) : '');
    setSupplier(editing?.supplier || '');
  }, [open, editing, defaultCategory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: editing?.id,
      category,
      name: name.trim(),
      color: color.trim(),
      quantity: Math.max(0, Number(quantity) || 0),
      supplier: supplier.trim(),
    });
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? 'Editar Material' : 'Novo Material em Estoque'}</DialogTitle>
          <DialogDescription>
            Cadastre o tecido ou material para controle de estoque em kg.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="grid gap-1.5">
            <Label>Categoria</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as InventoryCategory)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Material</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Malha PV 24/1"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Cor</Label>
              <Input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Ex.: Branco"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Quantidade Inicial (kg)</Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Fornecedor</Label>
              <Input
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Nome do fornecedor"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">{editing ? 'Salvar' : 'Cadastrar Material'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function InventoryPage() {
  const { toast } = useToast();
  const { items, saveItem, deleteItem, addMovement } = useInventory();
  const [activeCategory, setActiveCategory] = React.useState<InventoryCategory>('Malha PV');
  const [searchTerm, setSearchTerm] = React.useState('');

  const handleSave = (data: Partial<InventoryItem>) => {
    saveItem(data);
    toast({
      title: data.id ? 'Material atualizado!' : 'Material cadastrado!',
      description: `${data.name} salvo no estoque.`,
    });
  };

  const handleDelete = (item: InventoryItem) => {
    deleteItem(item.id);
    toast({
      title: 'Material excluído',
      description: `${item.name} foi removido do estoque.`,
      variant: 'destructive',
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle>Controle de Estoque</CardTitle>
            <CardDescription>
              Gerencie os tecidos e materiais em kg sincronizados com o Supabase.
            </CardDescription>
          </div>
          <InventoryItemDialog
            defaultCategory={activeCategory}
            onSave={handleSave}
            trigger={
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Novo Material
              </Button>
            }
          />
        </CardHeader>
      </Card>

      <Tabs
        value={activeCategory}
        onValueChange={(v) => setActiveCategory(v as InventoryCategory)}
      >
        <TabsList className="flex flex-wrap h-auto">
          {categories.map((cat) => (
            <TabsTrigger key={cat} value={cat}>
              {cat} ({items.filter((i) => i.category === cat).length})
            </TabsTrigger>
          ))}
        </TabsList>

        {categories.map((category) => {
          const filtered = items.filter(
            (item) =>
              item.category === category &&
              (item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.color.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.supplier.toLowerCase().includes(searchTerm.toLowerCase()))
          );

          return (
            <TabsContent key={category} value={category} className="space-y-4">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Buscar material nesta aba..."
                  className="pl-8 w-full sm:w-64"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Material</TableHead>
                        <TableHead>Cor</TableHead>
                        <TableHead>Fornecedor</TableHead>
                        <TableHead className="text-center">Quantidade (Kg)</TableHead>
                        <TableHead>Últ. Atualização</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.length > 0 ? (
                        filtered.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell>{item.color || '—'}</TableCell>
                            <TableCell>{item.supplier || '—'}</TableCell>
                            <TableCell className="text-center font-mono font-bold">
                              {item.quantity.toFixed(1)} kg
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {item.lastUpdated
                                ? format(parseISO(item.lastUpdated), 'dd/MM/yyyy')
                                : '—'}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-0.5">
                                <InventoryMovementDialog
                                  item={item}
                                  type="Entrada"
                                  onConfirm={(m) => addMovement(item.id, m)}
                                />
                                <InventoryMovementDialog
                                  item={item}
                                  type="Saída"
                                  onConfirm={(m) => addMovement(item.id, m)}
                                />
                                <InventoryItemDialog
                                  editing={item}
                                  defaultCategory={category}
                                  onSave={handleSave}
                                  trigger={
                                    <Button variant="ghost" size="icon" title="Editar">
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                  }
                                />
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="text-destructive hover:text-destructive"
                                      title="Excluir"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Excluir material?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Deseja remover &ldquo;{item.name}&rdquo; ({item.color}) do estoque?
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => handleDelete(item)}
                                        className="bg-destructive text-destructive-foreground"
                                      >
                                        Excluir
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                            Nenhum material cadastrado nesta categoria.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
