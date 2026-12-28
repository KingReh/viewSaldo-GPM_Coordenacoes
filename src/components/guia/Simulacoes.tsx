// Treino com dados fictícios. Nada aqui importa funções que gravam, enviam ou leem dados da frota.
import { useId, useState, type ReactNode, type SelectHTMLAttributes } from 'react';
import { FlaskConical, Plus, RotateCcw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { reais } from '@/lib/formato';
import { formatDaysSince } from '@/lib/manutencao';
import { calcularVariacoes, lerValor, problemaDaSolicitacao, type Solicitacao } from '@/lib/transferencia';

const SALDOS: Record<string, number> = { ABC1D23: 300, XYZ4E56: 80 };
const PLACAS = Object.keys(SALDOS);

function Simulacao({ titulo, onReiniciar, children }: { titulo: string; onReiniciar: () => void; children: ReactNode }) {
  return (
    <section aria-label={`Simulação: ${titulo}`} className="rounded-xl border border-dashed border-primary bg-muted/20 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <FlaskConical aria-hidden className="h-4 w-4" /> Simulação: {titulo}
          </p>
          <p className="text-xs text-muted-foreground">Placas e valores fictícios. Nada é gravado nem enviado: pode clicar à vontade.</p>
        </div>
        <Button variant="outline" size="sm" className="h-11 gap-2 text-xs" onClick={onReiniciar}>
          <RotateCcw aria-hidden className="h-4 w-4" /> Recomeçar
        </Button>
      </div>
      {children}
    </section>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{rotulo}</Label>
      {children(id)}
    </div>
  );
}

const Placas = ({ opcoes = PLACAS, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { opcoes?: string[] }) => (
  <select {...props} className="h-11 w-full rounded-md border border-input bg-background px-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm">
    <option value="">Selecione...</option>
    {opcoes.map((p) => <option key={p}>{p}</option>)}
  </select>
);

const entradaData = 'h-11 bg-background text-base sm:text-sm [color-scheme:dark]';

export function SimularManutencao() {
  const vazio = { placa: '', data: '', problemas: '', gad: '', oficina: '' };
  const [etapa, setEtapa] = useState<'solicitacao' | 'painel' | 'confirmar' | 'fim'>('solicitacao');
  const [r, setR] = useState(vazio);
  const mudar = (campo: keyof typeof vazio) => (e: { target: { value: string } }) => setR((a) => ({ ...a, [campo]: e.target.value }));
  const completo = Boolean(r.placa && r.data && r.problemas.trim());

  return (
    <Simulacao titulo="GPM Manutenção" onReiniciar={() => { setR(vazio); setEtapa('solicitacao'); }}>
      {etapa === 'solicitacao' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Veículo">{(id) => <Placas id={id} value={r.placa} onChange={mudar('placa')} />}</Campo>
            <Campo rotulo="Data Solicitada à GAD">{(id) => <Input id={id} type="date" className={entradaData} value={r.data} onChange={mudar('data')} />}</Campo>
          </div>
          <Campo rotulo="Problemas Identificados *">
            {(id) => <Textarea id={id} className="resize-none bg-background text-base sm:text-sm" value={r.problemas} onChange={mudar('problemas')} placeholder="Descreva os problemas encontrados no veículo..." />}
          </Campo>
          <Button className="h-11 w-full gap-2" disabled={!completo} onClick={() => setEtapa('painel')}>
            <Plus aria-hidden className="h-4 w-4" /> Adicionar
          </Button>
        </div>
      )}

      {(etapa === 'painel' || etapa === 'confirmar') && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-4">
          <div>
            <p className="font-mono text-sm font-bold text-foreground">{r.placa}</p>
            <p className="break-words text-xs text-muted-foreground">{r.problemas}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo rotulo="Data Atendimento GAD">{(id) => <Input id={id} type="date" className={entradaData} value={r.gad} onChange={mudar('gad')} />}</Campo>
            <Campo rotulo="Data Entrada Oficina">{(id) => <Input id={id} type="date" className={entradaData} value={r.oficina} onChange={mudar('oficina')} />}</Campo>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <p className="text-xs text-foreground">{r.oficina ? `Em oficina/quebrado há ${formatDaysSince(r.oficina)}` : 'Aguardando entrada na oficina'}</p>
            <Label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              Retorno <Checkbox checked={etapa === 'confirmar'} onCheckedChange={() => setEtapa('confirmar')} />
            </Label>
          </div>
          {etapa === 'confirmar' && (
            <div role="group" aria-label="Confirmar Retorno" className="space-y-4 rounded-lg border border-border bg-background p-4">
              <p className="text-sm text-foreground">
                Você está confirmando o retorno do veículo <strong>{r.placa}</strong> da oficina. Após a confirmação, ele será removido da lista de manutenção.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="h-11" onClick={() => setEtapa('painel')}>Cancelar</Button>
                <Button className="h-11" onClick={() => setEtapa('fim')}>Confirmar Retorno</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {etapa === 'fim' && (
        <p role="status" className="text-sm text-foreground">
          O registro de <strong>{r.placa}</strong> foi apagado da lista, com as datas e os problemas. No painel de verdade, isso não tem volta.
        </p>
      )}
    </Simulacao>
  );
}

export function SimularTransferencia() {
  const vazio = { fromPlate: '', toPlate: '', value: '' };
  const [t, setT] = useState(vazio);
  const [etapa, setEtapa] = useState<'formulario' | 'previa' | 'enviado'>('formulario');
  const pedido: Solicitacao = { querTransferir: true, querSaldo: false, transferencias: [t], pedidos: [] };
  const variacoes = calcularVariacoes(pedido);
  const problema = problemaDaSolicitacao(pedido, SALDOS);
  const mudar = (campo: keyof typeof vazio) => (e: { target: { value: string } }) => setT((a) => ({ ...a, [campo]: e.target.value }));
  const saldo = (placa: string) => (
    <p className="min-h-4 text-xs text-muted-foreground">
      {placa && reais(SALDOS[placa])}
      {placa && Boolean(variacoes[placa]) && <> → <strong className="text-foreground">{reais(SALDOS[placa] + variacoes[placa])}</strong></>}
    </p>
  );

  return (
    <Simulacao titulo="Solicitar Transferência" onReiniciar={() => { setT(vazio); setEtapa('formulario'); }}>
      {etapa === 'formulario' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo rotulo="Origem">{(id) => <><Placas id={id} value={t.fromPlate} onChange={mudar('fromPlate')} />{saldo(t.fromPlate)}</>}</Campo>
            <Campo rotulo="Valor">{(id) => <Input id={id} className="h-11 bg-background text-base sm:text-sm" inputMode="decimal" placeholder="0,00" value={t.value} onChange={mudar('value')} />}</Campo>
            <Campo rotulo="Destino">{(id) => <><Placas id={id} opcoes={PLACAS.filter((p) => p !== t.fromPlate)} value={t.toPlate} onChange={mudar('toPlate')} />{saldo(t.toPlate)}</>}</Campo>
          </div>
          {problema && <p role="status" className="text-xs text-[hsl(var(--balance-medium))]">{problema}</p>}
          <Button className="h-11 w-full" disabled={Boolean(problema)} onClick={() => setEtapa('previa')}>Próximo</Button>
        </div>
      )}
      {etapa === 'previa' && (
        <div className="space-y-4">
          <p className="whitespace-pre-line rounded-lg border border-border bg-background p-4 text-sm text-foreground">
            {`Bom dia, Gestor!\n\nMe chamo Maria da coordenação GPM e gostaria de solicitar uma transferência de combustível para minha frota da seguinte forma:\n\nTransferência entre veículos:\n(${t.fromPlate} = ${reais(lerValor(t.value))}) para ${t.toPlate}`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-11" onClick={() => setEtapa('formulario')}>Voltar</Button>
            <Button className="h-11 gap-2" onClick={() => setEtapa('enviado')}><Send aria-hidden className="h-4 w-4" /> Enviar</Button>
          </div>
        </div>
      )}
      {etapa === 'enviado' && (
        <p role="status" className="text-sm text-foreground">
          No painel de verdade, o WhatsApp ou o e-mail abriria agora com essa mensagem. O pedido só chegaria ao gestor depois que você confirmasse o envio lá.
        </p>
      )}
    </Simulacao>
  );
}
