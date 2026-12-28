import { useState, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { AbastecimentosVeiculo } from './AbastecimentosVeiculo';
import { CoordinationBadge } from './CoordinationBadge';
import { CrlvVeiculo } from './CrlvVeiculo';
import { BalanceIndicator } from './BalanceIndicator';
import { MaintenanceModal } from './MaintenanceModal';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { useToast } from '@/hooks/use-toast';
import { useVehicleMaintenance } from '@/hooks/useVehicleMaintenance';
import { useVehicles } from '@/hooks/useVehicles';
import { useCoordinations } from '@/hooks/useCoordinations';
import { Car, MapPin, User, Building2, Calendar, Activity, X, Star, Fuel, Wrench, AlertTriangle, ExternalLink } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import type { VehicleWithDetails } from '@/types/vehicle';
import { cn } from '@/lib/utils';
import { isBalanceMasked } from '@/lib/maskedPlates';
import type { LinkAviso } from '@/lib/linkAviso';
import { InfoTooltip } from '@/components/ui/InfoTooltip';

interface VehicleDetailModalProps {
  vehicle: VehicleWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Preenchido quando o detalhe foi aberto por um aviso push. */
  aviso?: LinkAviso;
}

const FIELD_TOOLTIPS: Record<string, string> = {
  'Tipo de Frota': 'Indica se o veículo é locado ou próprio da empresa.',
  'Combustível': 'Indica o tipo de combustível permitido para o veículo conforme registrado no CRLV.',
  'Fabricante': 'Marca do veículo, como informada pela Neo.',
};

function DetailRow({ icon: Icon, label, value, className }: { icon: React.ElementType; label: string; value: string | null, className?: string }) {
  if (!value) return null;
  return (
    <div className={cn("flex items-center gap-2 p-2 rounded-lg bg-muted/20 border border-border/20 hover:bg-muted/30 transition-colors", className)}>
      <div className="p-2 rounded-md bg-surface-overlay text-primary">
        <Icon className="h-4 w-4 shrink-0" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</p>
          {FIELD_TOOLTIPS[label] && <InfoTooltip text={FIELD_TOOLTIPS[label]} />}
        </div>
        <p className="text-sm font-medium text-foreground truncate">{value}</p>
      </div>
    </div>
  );
}

export function VehicleDetailModal({ vehicle: selecionado, open, onOpenChange, aviso }: VehicleDetailModalProps) {
  const { preferences, toggleFavorite } = useUserPreferences();
  const { toast } = useToast();
  const { records: maintenanceRecords } = useVehicleMaintenance();
  const { allVehicles } = useVehicles();
  // Quem abre guarda o veículo do momento do toque: com o detalhe aberto, o saldo precisa continuar atual.
  const vehicle = (selecionado && allVehicles.find((v) => v.plate === selecionado.plate)) ?? selecionado;
  const { data: coordinations = [] } = useCoordinations();
  const [maintenanceModalOpen, setMaintenanceModalOpen] = useState(false);

  const maintenanceRecord = useMemo(() => {
    if (!vehicle) return null;
    return maintenanceRecords.find(
      (r) => r.plate === vehicle.plate && !!r.workshop_entry_date
    ) ?? null;
  }, [maintenanceRecords, vehicle]);

  if (!vehicle) return null;

  const isFavorite = preferences.favoritePlates?.includes(vehicle.plate);
  const masked = isBalanceMasked(vehicle.plate);
  const isInMaintenance = !!maintenanceRecord;

  const formatDate = (iso: string | null | undefined) => {
    if (!iso) return null;
    try {
      return format(parseISO(iso), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
    } catch {
      return iso;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 gap-0 glass-panel border-border/40 shadow-lg bg-card/95 [&>button]:hidden overflow-visible">
        <DialogDescription className="sr-only">
          Detalhes completos do veículo selecionado
        </DialogDescription>

        {/* Header / Hero Section */}
        <div className="relative h-40 sm:h-48 w-full overflow-hidden rounded-t-lg">
          {/* Explicit Close Button */}
          <div className="absolute top-4 right-4 z-50">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Fechar"
              className="rounded-full bg-surface-elevated hover:bg-surface-interactive text-foreground border border-border/40 transition-all hover:scale-105 active:scale-95"
              onClick={() => onOpenChange(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Background Image/Gradient & Themed Contrast Aura */}
          <div className="absolute inset-0 bg-background/50 z-10" />
          <div
            className="absolute inset-0 pointer-events-none transition-all duration-500 opacity-80 z-10"
            style={{ background: 'var(--vehicle-contrast-bg)' }}
          />
          {vehicle.image_url ? (
            <img
              src={vehicle.image_url}
              alt={`Veículo ${vehicle.plate}`}
              className="vehicle-themed-image h-full w-full object-cover blur-[2px] scale-105 transition-all duration-500"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-background via-card to-surface-overlay" />
          )}

          {/* Hero Content */}
          <div className="absolute inset-0 z-20 flex flex-col justify-end p-4 sm:p-6 bg-gradient-to-t from-background via-background/60 to-transparent">
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                {vehicle.coordination && (
                  <CoordinationBadge
                    coordination={vehicle.coordination}
                    className="mb-2"
                  />
                )}
                <div className="flex items-center gap-2 sm:gap-4 mb-1">
                  <DialogTitle
                    className="font-mono text-2xl sm:text-4xl font-bold tracking-tight text-foreground cursor-pointer hover:text-primary transition-colors active:scale-95"
                    title="Clique para copiar a placa"
                    onClick={() => {
                      navigator.clipboard.writeText(vehicle.plate);
                      toast({ description: `Placa ${vehicle.plate} copiada!` });
                    }}
                  >
                    {vehicle.plate}
                  </DialogTitle>
                  <Button
                    size="icon"
                    variant="ghost" data-guia="detalhe-favoritar"
                    className={cn(
                      "alvo-toque relative shrink-0 h-8 w-8 rounded-full border transition-all",
                      isFavorite
                        ? "bg-accent-favorite/10 border-accent-favorite/50 text-accent-favorite hover:bg-accent-favorite/20"
                        : "bg-muted/20 border-border/40 text-muted-foreground hover:text-accent-favorite hover:bg-muted/30 hover:border-accent-favorite/30"
                    )}
                    aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                    onClick={() => toggleFavorite(vehicle.plate)}
                  >
                    <Star className={cn("h-4 w-4", isFavorite && "fill-current")} />
                  </Button>
                </div>
                <DialogDescription className="text-muted-foreground font-medium flex items-center gap-2">
                  <Car className="w-4 h-4 shrink-0 text-primary" />
                  <span className="line-clamp-2">{[vehicle.manufacturer, vehicle.model].filter(Boolean).join(' ') || 'Modelo não informado'}</span>
                </DialogDescription>
              </div>

              {!masked && (
                <div className="text-right shrink-0" data-guia="detalhe-saldo">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Saldo Atual</p>
                  <BalanceIndicator balance={vehicle.balance} size="lg" className="text-base sm:text-xl px-2 sm:px-4 py-1 whitespace-nowrap" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 min-w-0 max-h-[min(60vh,calc(100dvh-20rem))] sm:max-h-[min(60vh,calc(100dvh-18rem))] overflow-y-auto custom-scrollbar-thin space-y-6">

          {/* Maintenance Alert Section */}
          {isInMaintenance && maintenanceRecord && (
            <div className="rounded-xl border border-yellow-400/40 bg-yellow-400/10 p-4 sm:p-6 shadow-[0_0_24px_-8px_hsl(48_96%_50%/0.4)]">
              <div className="flex items-start gap-2">
                <div className="p-2 rounded-lg bg-yellow-400/20 border border-yellow-400/40 shrink-0">
                  <Wrench className="w-5 h-5 text-yellow-300" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="text-sm font-bold text-yellow-100 uppercase tracking-wider">
                      Veículo em Manutenção
                    </h4>
                    <AlertTriangle className="w-3.5 h-3.5 text-yellow-300" />
                  </div>
                  <p className="text-xs text-yellow-100/80 mb-2">
                    Este veículo está atualmente na oficina e indisponível para operação.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="rounded-lg bg-background/40 border border-yellow-400/20 p-2">
                      <div className="flex items-center gap-2 mb-1">
                        <Calendar className="w-3 h-3 text-yellow-300" />
                        <span className="text-[10px] uppercase tracking-wider text-yellow-200/80 font-semibold">
                          Data de Entrada na Oficina
                        </span>
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {formatDate(maintenanceRecord.workshop_entry_date) ?? '—'}
                      </p>
                    </div>

                    {maintenanceRecord.os_number != null && (
                      <div className="rounded-lg bg-background/40 border border-yellow-400/20 p-2">
                        <div className="flex items-center gap-2 mb-1">
                          <ClipboardIcon />
                          <span className="text-[10px] uppercase tracking-wider text-yellow-200/80 font-semibold">
                            Nº O.S.
                          </span>
                        </div>
                        <p className="text-sm font-mono font-semibold text-foreground">
                          {maintenanceRecord.os_number}
                        </p>
                      </div>
                    )}
                  </div>

                  {maintenanceRecord.identified_problems && (
                    <div className="mt-2 rounded-lg bg-background/40 border border-yellow-400/20 p-2">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertTriangle className="w-3 h-3 text-yellow-300" />
                        <span className="text-[10px] uppercase tracking-wider text-yellow-200/80 font-semibold">
                          Problemas Identificados
                        </span>
                      </div>
                      <p className="text-sm text-foreground/90 whitespace-pre-wrap break-words">
                        {maintenanceRecord.identified_problems}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <AbastecimentosVeiculo key={vehicle.plate} veiculo={vehicle} ocultarSaldo={masked} aviso={aviso} />

          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-widest text-primary flex items-center gap-2">
              <Activity className="w-3 h-3" /> Especificações
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <DetailRow icon={Car} label="Tipo de Frota" value={vehicle.fleet_type} />
              <DetailRow icon={Fuel} label="Combustível" value={vehicle.fuel_type} />
              <DetailRow icon={Building2} label="Fabricante" value={vehicle.manufacturer} />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-surface-overlay border-t border-border/20 flex flex-col sm:flex-row justify-end gap-2">
          <CrlvVeiculo key={vehicle.plate} placa={vehicle.plate} />
          <Button
            variant={isInMaintenance ? 'default' : 'outline'}
            className={cn(
              "gap-2 transition-all",
              isInMaintenance
                ? "bg-yellow-500/90 hover:bg-yellow-500 text-yellow-950 border-yellow-400"
                : "border-border/40"
            )}
            onClick={() => setMaintenanceModalOpen(true)}
          >
            <Wrench className="w-4 h-4" />
            {isInMaintenance ? 'Ver no GPM Manutenção' : 'Abrir GPM Manutenção'}
            <ExternalLink className="w-3 h-3 opacity-70" />
          </Button>
        </div>

      </DialogContent>

      {/* GPM Maintenance Modal */}
      <MaintenanceModal
        open={maintenanceModalOpen}
        onOpenChange={setMaintenanceModalOpen}
        vehicles={allVehicles}
        coordinations={coordinations}
        selectedCoordinations={[]}
        defaultTab={isInMaintenance ? 'panel' : 'request'}
      />
    </Dialog>
  );
}

function ClipboardIcon() {
  return <Wrench className="w-3 h-3 text-yellow-300" />;
}
