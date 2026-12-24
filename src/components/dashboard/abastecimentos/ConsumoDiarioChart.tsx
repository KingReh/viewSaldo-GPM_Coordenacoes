import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PorDia } from '@/lib/consumo';
import { diaCurto, reais, reaisCurto } from '@/lib/formato';
import { Bloco } from './Bloco';

// Par conferido para daltonismo e contraste sobre as superfícies clara e escura.
const CONSUMO = '#3987e5';
const RECARREGADO = '#199e70';
const eixo = { fontSize: 11, fill: 'hsl(var(--muted-foreground))' };

export function ConsumoDiarioChart({ dados, className }: { dados: PorDia[]; className?: string }) {
  const semMovimento = dados.every((d) => d.consumo === 0 && d.recarregado === 0);
  return (
    <Bloco titulo="Consumo e recargas por dia" className={className} vazio={semMovimento && 'Nenhum abastecimento no período'}
      dica="Consumo é a soma das compras. Recarregado é a soma dos créditos recebidos.">
      <ResponsiveContainer width="100%" height={288}>
        <BarChart data={dados} margin={{ left: 0, right: 0, top: 8, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.6} />
          <XAxis dataKey="dia" tickFormatter={diaCurto} tick={eixo} axisLine={false} tickLine={false} minTickGap={16} />
          <YAxis tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000} mil` : String(v))} tick={eixo} axisLine={false} tickLine={false} width={48} />
          <Tooltip
            cursor={{ fill: 'hsl(var(--muted))', fillOpacity: 0.4 }}
            contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: '12px', fontSize: '12px' }}
            labelStyle={{ color: 'hsl(var(--popover-foreground))', fontWeight: 600 }}
            itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
            labelFormatter={diaCurto}
            formatter={(v: number, nome: string) => [reais(v), nome]}
          />
          <Legend iconType="square" iconSize={8} formatter={(nome: string) => <span className="text-xs text-muted-foreground">{nome}</span>} />
          <Bar dataKey="consumo" name="Consumo" fill={CONSUMO} radius={[4, 4, 0, 0]} maxBarSize={16} />
          <Bar dataKey="recarregado" name="Recarregado" fill={RECARREGADO} radius={[4, 4, 0, 0]} maxBarSize={16} />
        </BarChart>
      </ResponsiveContainer>
      <p className="sr-only">
        Total de consumo: {reaisCurto(dados.reduce((s, d) => s + d.consumo, 0))}. Total recarregado: {reaisCurto(dados.reduce((s, d) => s + d.recarregado, 0))}.
      </p>
    </Bloco>
  );
}
