import React from 'react';
import { Palette } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface ThemeToggleButtonProps {
  className?: string;
  showLabel?: boolean;
}

export function ThemeToggleButton({ className, showLabel = false }: ThemeToggleButtonProps) {
  const { openThemeSelector, themeConfig } = useTheme();

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={openThemeSelector}
          className={cn(
            'flex items-center justify-center gap-2 h-10 min-w-10 px-2 sm:px-4 shrink-0 rounded-xl',
            'bg-muted/40 border border-border/70 hover:bg-primary/15 hover:border-primary/40 hover:shadow-[0_0_12px_hsl(var(--primary)/0.2)]',
            'text-foreground/80 hover:text-primary transition-all duration-300 group',
            'active:scale-95 shadow-sm',
            className
          )}
          aria-label={`Trocar Tema (Atual: ${themeConfig.name})`}
        >
          <div className="relative flex items-center justify-center">
            <Palette className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors duration-300" />
            <span
              className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-card shadow-xs transition-colors duration-300"
              style={{ backgroundColor: themeConfig.previewColors.primary }}
            />
          </div>
          {showLabel && (
            <span className="text-xs font-semibold text-foreground/90 group-hover:text-primary transition-colors hidden sm:inline">
              Tema
            </span>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs font-mono font-medium">
        Tema: <span className="font-bold text-primary">{themeConfig.name}</span>
      </TooltipContent>
    </Tooltip>
  );
}
