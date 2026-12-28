import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className="relative" data-guia="busca">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="text"
        placeholder="Buscar placa ou modelo"
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        className={cn(value ? "pr-10" : "pr-2", "pl-10 h-10 text-base sm:text-sm bg-surface-overlay border-border/40 rounded-lg placeholder:text-muted-foreground/50 focus-visible:ring-primary/30 focus-visible:border-primary/40")}
      />
      {value && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Limpar busca"
          className="absolute right-0 top-1/2 -translate-y-1/2 h-10 w-10 text-muted-foreground hover:text-foreground"
          onClick={() => onChange('')}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
