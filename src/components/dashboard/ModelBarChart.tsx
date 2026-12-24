import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface ModelBarChartProps {
  data: { name: string; count: number }[];
}

export function ModelBarChart({ data }: ModelBarChartProps) {
  const top10 = data.slice(0, 10);

  return (
    <div data-chart-export className="glass-panel rounded-2xl p-4 animate-in fade-in slide-in-from-bottom-3" style={{ animationDelay: '500ms', animationFillMode: 'backwards' }}>
      <h3 className="text-xs uppercase tracking-[0.15em] text-muted-foreground font-medium mb-4">Modelos mais Frequentes</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={top10} margin={{ left: 0, right: 10, top: 5, bottom: 5 }}>
          <XAxis
            dataKey="name"
            tick={{ fontSize: 10, fill: 'hsl(215, 20%, 65%)' }}
            axisLine={false}
            tickLine={false}
            interval={0}
            angle={-35}
            textAnchor="end"
            height={60}
          />
          <YAxis tick={{ fontSize: 11, fill: 'hsl(215, 20%, 65%)' }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: '12px', fontSize: '12px', color: 'hsl(var(--popover-foreground))' }}
            formatter={(value: number) => [`${value} veículos`]}
            labelStyle={{ color: 'hsl(var(--popover-foreground))', fontWeight: 600 }}
          />
          <Bar dataKey="count" fill="hsl(207, 100%, 35%)" radius={[6, 6, 0, 0]} animationDuration={800} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
