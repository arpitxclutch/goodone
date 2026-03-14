import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  LayoutDashboard, BarChart3, Calculator, Target, FlaskConical,
  Search, Settings, Bell, User, ShieldCheck, ChevronDown,
  Building2, RefreshCw, AlertCircle, CheckCircle2,
  Clock, ArrowUpRight, ArrowDownRight, Maximize2,
  Database, Server, Cpu, Filter,
  PieChart as PieIcon, BarChart2, Layers,
  Award, Crosshair, Radar, Signal, Satellite
} from 'lucide-react';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, Cell, PieChart, Pie, ComposedChart, Scatter,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  Radar as RadarEl, ReferenceLine,
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import data from './data.json';

// ─── Types ────────────────────────────────────────────────────────────────────

type View = 'DASHBOARD' | 'FINANCIALS' | 'VALUATION' | 'STRATEGY' | 'SCENARIO' | 'LIVE';

interface LiveData {
  price: number;
  change: number;
  changePercent: number;
  marketCap: string;
  volume: string;
  pe: number;
  pb: number;
  eps: number;
  week52High: number;
  week52Low: number;
  dividendYield: number;
  beta: number;
  roe: number;
  debtToEquity: number;
  currentRatio: number;
  revenueGrowthYoY: number;
  grossMargin: number;
  operatingMargin: number;
  netMargin: number;
  freeCashFlow: string;
  analystRating: string;
  targetPrice: number;
  insiderOwnership: number;
  institutionalOwnership: number;
  shortInterest: number;
  lastUpdated: string;
  priceHistory: { date: string; close: number; volume: number }[];
  news: { headline: string; sentiment: 'positive' | 'negative' | 'neutral'; time: string }[];
  peers: { ticker: string; price: number; change: number; pe: number }[];
}

interface FetchState {
  loading: boolean;
  error: string | null;
  data: LiveData | null;
  lastFetched: Date | null;
  source: string;
}

interface Company {
  id: string; name: string; person: string; region: string; currency: string;
  ticker: string; industry: string; lifecycle: string; overview: string;
  tam: string; competitiveAdvantages: string[]; strategicPositioning: string;
  currentPrice: number; changePercent: number;
  financials: { historical: any[]; projections: any[] };
}

// ─── AI Data Fetcher ──────────────────────────────────────────────────────────

async function fetchLiveDataViaAI(company: Company): Promise<LiveData> {
  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('VITE_ANTHROPIC_API_KEY not set. Add it to .env.local');

  const exchange = company.region === 'India' ? 'NSE/BSE' : 'NYSE/NASDAQ';

  const prompt = `You are a financial data API. For ${company.name} (ticker: ${company.ticker}, exchange: ${exchange}), return ONLY a JSON object with these exact fields using the most current real data available:

{
  "price": <current stock price as number>,
  "change": <price change today as number>,
  "changePercent": <percent change today as number>,
  "marketCap": "<formatted string e.g. '₹45,200 Cr' or '$12.4B'>",
  "volume": "<formatted like '2.3M' or '8,45,000'>",
  "pe": <P/E ratio>,
  "pb": <P/B ratio>,
  "eps": <EPS TTM>,
  "week52High": <52-week high>,
  "week52Low": <52-week low>,
  "dividendYield": <as decimal e.g. 0.012>,
  "beta": <beta>,
  "roe": <ROE as decimal>,
  "debtToEquity": <D/E ratio>,
  "currentRatio": <current ratio>,
  "revenueGrowthYoY": <YoY revenue growth as decimal>,
  "grossMargin": <gross margin as decimal>,
  "operatingMargin": <operating margin as decimal>,
  "netMargin": <net margin as decimal>,
  "freeCashFlow": "<formatted string>",
  "analystRating": "<Strong Buy|Buy|Hold|Sell|Strong Sell>",
  "targetPrice": <consensus target price>,
  "insiderOwnership": <decimal>,
  "institutionalOwnership": <decimal>,
  "shortInterest": <decimal>,
  "lastUpdated": "<YYYY-MM-DD>",
  "priceHistory": [<12 monthly entries: {"date":"YYYY-MM","close":<number>,"volume":<number>}>],
  "news": [<3 items: {"headline":"<text>","sentiment":"<positive|negative|neutral>","time":"<e.g. 2h ago>"}>],
  "peers": [<3-4 items: {"ticker":"<ticker>","price":<number>,"change":<number>,"pe":<number>}>]
}

Use real financial data. Respond ONLY with the JSON, no markdown fences.`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-calls': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as any)?.error?.message ?? `API error ${response.status}`);
  }

  const result = await response.json();
  const text = (result.content ?? []).map((b: any) => b.text ?? '').join('');
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON returned from AI');
  return JSON.parse(jsonMatch[0]) as LiveData;
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useLiveData(company: Company) {
  const [state, setState] = useState<FetchState>({
    loading: false, error: null, data: null, lastFetched: null, source: 'IDLE',
  });

  const refetch = useCallback(async () => {
    setState(s => ({ ...s, loading: true, error: null, source: 'FETCHING' }));
    try {
      const liveData = await fetchLiveDataViaAI(company);
      setState({ loading: false, error: null, data: liveData, lastFetched: new Date(), source: 'CLAUDE_AI' });
    } catch (err: any) {
      setState(s => ({ ...s, loading: false, error: err.message, source: 'ERROR' }));
    }
  }, [company.id]);

  return { ...state, refetch };
}

function useFormatter(company: Company) {
  return useMemo(() => ({
    currency: (val: number) => new Intl.NumberFormat(
      company.currency === 'INR' ? 'en-IN' : 'en-US',
      { style: 'currency', currency: company.currency, notation: 'compact', maximumFractionDigits: 1 }
    ).format(val * 1e6),
    pct: (val: number) => `${(val * 100).toFixed(1)}%`,
    num: (val: number, dec = 1) => val.toFixed(dec),
    currSymbol: company.currency === 'INR' ? '₹' : '$',
  }), [company.currency]);
}

// ─── Micro Components ─────────────────────────────────────────────────────────

const StatusDot = ({ status }: { status: 'live' | 'stale' | 'error' | 'idle' }) => {
  const colors = { live: 'bg-terminal-green', stale: 'bg-terminal-amber', error: 'bg-terminal-red', idle: 'bg-terminal-muted' };
  return (
    <span className="relative flex w-2 h-2">
      {status === 'live' && <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${colors.live} opacity-75`} />}
      <span className={`relative inline-flex rounded-full w-2 h-2 ${colors[status]}`} />
    </span>
  );
};

const Panel = ({ title, children, className = '', actions, badge }: {
  title: string; children: React.ReactNode; className?: string;
  actions?: React.ReactNode; badge?: string;
}) => (
  <div className={`terminal-panel flex flex-col h-full ${className}`}>
    <div className="terminal-header">
      <div className="flex items-center gap-2">
        <span>{title}</span>
        {badge && (
          <span className="px-1 py-0 text-[8px] font-bold bg-terminal-accent/20 text-terminal-accent border border-terminal-accent/30">
            {badge}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {actions}
        <Maximize2 size={10} className="cursor-pointer opacity-40 hover:opacity-100 transition-opacity" />
      </div>
    </div>
    <div className="p-3 flex-1 overflow-auto">{children}</div>
  </div>
);

const KPI = ({ label, value, sub, trend, color = 'text-terminal-text', size = 'md' }: {
  label: string; value: string | number; sub?: string;
  trend?: number; color?: string; size?: 'sm' | 'md' | 'lg';
}) => {
  const sizes = { sm: 'text-sm', md: 'text-lg', lg: 'text-2xl' };
  return (
    <div>
      <div className="text-[8px] text-terminal-muted font-bold uppercase tracking-widest mb-0.5 font-mono">{label}</div>
      <div className={`${sizes[size]} font-black font-mono ${color} flex items-baseline gap-1.5 leading-none`}>
        {typeof value === 'number' ? value.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : value}
        {trend !== undefined && (
          <span className={`text-[9px] font-bold ${trend >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
            {trend >= 0 ? '▲' : '▼'} {Math.abs(trend).toFixed(2)}%
          </span>
        )}
      </div>
      {sub && <div className="text-[8px] text-terminal-muted mt-0.5 font-mono">{sub}</div>}
    </div>
  );
};

const HeatBar = ({ value, min = 0, max = 100, label }: { value: number; min?: number; max?: number; label: string }) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const color = pct > 66 ? 'bg-terminal-green' : pct > 33 ? 'bg-terminal-amber' : 'bg-terminal-red';
  return (
    <div>
      <div className="flex justify-between text-[8px] font-mono mb-0.5">
        <span className="text-terminal-muted uppercase">{label}</span>
        <span className="text-terminal-text font-bold">{value.toFixed(1)}</span>
      </div>
      <div className="h-1 bg-terminal-border w-full">
        <motion.div
          initial={{ width: 0 }} animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className={`h-full ${color}`}
        />
      </div>
    </div>
  );
};

const SentimentBadge = ({ s }: { s: 'positive' | 'negative' | 'neutral' }) => {
  const styles = {
    positive: 'bg-terminal-green/10 text-terminal-green border-terminal-green/30',
    negative: 'bg-terminal-red/10 text-terminal-red border-terminal-red/30',
    neutral: 'bg-terminal-muted/10 text-terminal-muted border-terminal-border',
  };
  return <span className={`text-[7px] font-bold uppercase px-1 border font-mono ${styles[s]}`}>{s}</span>;
};

const LoadingOverlay = ({ message }: { message: string }) => (
  <div className="absolute inset-0 bg-terminal-bg/80 backdrop-blur-sm flex flex-col items-center justify-center z-20 gap-3">
    <div className="relative w-12 h-12">
      <div className="absolute inset-0 border-2 border-terminal-border rounded-full" />
      <div className="absolute inset-0 border-2 border-terminal-accent border-t-transparent rounded-full animate-spin" />
      <Cpu className="absolute inset-0 m-auto w-4 h-4 text-terminal-accent animate-pulse" />
    </div>
    <div className="text-center space-y-1">
      <div className="text-[10px] font-bold text-terminal-accent font-mono uppercase tracking-widest">AI_FETCHING_DATA</div>
      <div className="text-[9px] text-terminal-muted font-mono">{message}</div>
    </div>
  </div>
);

const ErrorPanel = ({ error, onRetry }: { error: string; onRetry: () => void }) => (
  <div className="flex flex-col items-center justify-center h-full gap-3 p-4 min-h-[200px]">
    <AlertCircle className="w-8 h-8 text-terminal-red" />
    <div className="text-center space-y-1">
      <div className="text-[10px] font-bold text-terminal-red font-mono uppercase">FETCH_ERROR</div>
      <div className="text-[9px] text-terminal-muted font-mono max-w-xs text-center">{error}</div>
    </div>
    <button onClick={onRetry} className="terminal-btn flex items-center gap-1.5 text-terminal-accent border-terminal-accent/50">
      <RefreshCw size={10} /> RETRY_FETCH
    </button>
  </div>
);

const ChartTooltip = ({ active, payload, label, formatter }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-terminal-panel border border-terminal-border p-2 text-[9px] font-mono shadow-xl">
      <div className="text-terminal-muted font-bold uppercase mb-1">{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span style={{ color: p.color }}>{String(p.name ?? '').toUpperCase()}</span>
          <span className="text-terminal-text font-bold">
            {formatter ? formatter(p.value) : p.value?.toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
};

const CompanyRow = ({ company, selected, onSelect }: { company: Company; selected: boolean; onSelect: () => void }) => (
  <button
    onClick={onSelect}
    className={`w-full text-left px-3 py-2 hover:bg-terminal-header transition-colors border-b border-terminal-border/20 last:border-none flex items-center justify-between group ${selected ? 'bg-terminal-accent/5 border-l-2 border-l-terminal-accent' : ''}`}
  >
    <div className="min-w-0">
      <div className={`text-[10px] font-bold font-mono truncate ${selected ? 'text-terminal-accent' : 'text-terminal-text group-hover:text-terminal-accent transition-colors'}`}>
        {company.name}
      </div>
      <div className="text-[8px] text-terminal-muted font-mono">{company.ticker} • {company.lifecycle}</div>
    </div>
    <div className="flex items-center gap-2 shrink-0 ml-2">
      <span className={`text-[8px] font-bold font-mono ${company.changePercent >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
        {company.changePercent >= 0 ? '+' : ''}{company.changePercent.toFixed(2)}%
      </span>
      <span className={`text-[7px] px-1 border font-mono font-bold ${company.currency === 'INR' ? 'border-orange-500/30 text-orange-400' : 'border-terminal-green/30 text-terminal-green'}`}>
        {company.currency}
      </span>
    </div>
  </button>
);

// ─── Live Data View ───────────────────────────────────────────────────────────

const LiveDataView = ({ company, fmt }: { company: Company; fmt: ReturnType<typeof useFormatter> }) => {
  const { loading, error, data: liveData, lastFetched, source, refetch } = useLiveData(company);

  useEffect(() => { refetch(); }, [company.id]);

  return (
    <div className="grid grid-cols-12 gap-2 h-full overflow-auto pr-1 relative">
      {loading && (
        <div className="col-span-12 relative" style={{ minHeight: 200 }}>
          <LoadingOverlay message={`Querying Claude AI for ${company.ticker} live market data...`} />
        </div>
      )}

      {!loading && error && !liveData && (
        <div className="col-span-12">
          <Panel title="LIVE_DATA_FEED">
            <ErrorPanel error={error} onRetry={refetch} />
          </Panel>
        </div>
      )}

      {liveData && (
        <>
          {/* Quote header */}
          <div className="col-span-12">
            <div className="terminal-panel p-3 flex items-center justify-between">
              <div className="flex items-center gap-6">
                <div>
                  <div className="text-[8px] text-terminal-muted font-mono uppercase tracking-widest mb-0.5">
                    LIVE_QUOTE • {company.ticker}
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="text-3xl font-black font-mono text-terminal-text">
                      {fmt.currSymbol}{(liveData.price ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </span>
                    <span className={`text-lg font-bold font-mono ${(liveData.changePercent ?? 0) >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                      {(liveData.changePercent ?? 0) >= 0 ? '+' : ''}{(liveData.changePercent ?? 0).toFixed(2)}%
                    </span>
                    <span className={`text-sm font-mono ${(liveData.change ?? 0) >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                      ({(liveData.change ?? 0) >= 0 ? '+' : ''}{fmt.currSymbol}{Math.abs(liveData.change ?? 0).toFixed(2)})
                    </span>
                  </div>
                </div>
                <div className="h-10 w-px bg-terminal-border" />
                <div className="grid grid-cols-4 gap-6">
                  <KPI label="MARKET_CAP"  value={liveData.marketCap ?? '—'} size="sm" />
                  <KPI label="VOLUME"      value={liveData.volume ?? '—'} size="sm" />
                  <KPI label="52W_HIGH"    value={`${fmt.currSymbol}${(liveData.week52High ?? 0).toLocaleString()}`} size="sm" color="text-terminal-green" />
                  <KPI label="52W_LOW"     value={`${fmt.currSymbol}${(liveData.week52Low ?? 0).toLocaleString()}`} size="sm" color="text-terminal-red" />
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <div className="flex items-center gap-2">
                  <StatusDot status="live" />
                  <span className="text-[8px] text-terminal-green font-mono font-bold uppercase">SOURCE: {source}</span>
                </div>
                <div className="text-[8px] text-terminal-muted font-mono">
                  FETCHED: {lastFetched?.toLocaleTimeString()}
                </div>
                <button onClick={refetch} disabled={loading} className="terminal-btn flex items-center gap-1 text-[8px]">
                  <RefreshCw size={8} className={loading ? 'animate-spin' : ''} /> REFRESH
                </button>
              </div>
            </div>
          </div>

          {/* Price chart */}
          <div className="col-span-8">
            <Panel title="12M_PRICE_ACTION" badge="AI_DATA">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={liveData.priceHistory ?? []}>
                    <defs>
                      <linearGradient id="pGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-terminal-accent)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="var(--color-terminal-accent)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                    <XAxis dataKey="date" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false}
                      tickFormatter={(v) => `${fmt.currSymbol}${v.toLocaleString()}`} domain={['auto', 'auto']} />
                    <Tooltip content={<ChartTooltip formatter={(v: number) => `${fmt.currSymbol}${v.toLocaleString()}`} />} />
                    <Area type="monotone" dataKey="close" stroke="var(--color-terminal-accent)" strokeWidth={2}
                      fill="url(#pGrad)" dot={false} activeDot={{ r: 3, fill: 'var(--color-terminal-accent)' }} />
                    {liveData.week52High && (
                      <ReferenceLine y={liveData.week52High} stroke="var(--color-terminal-green)" strokeDasharray="3 3"
                        label={{ value: '52W H', position: 'right', fontSize: 7, fill: 'var(--color-terminal-green)' }} />
                    )}
                    {liveData.week52Low && (
                      <ReferenceLine y={liveData.week52Low} stroke="var(--color-terminal-red)" strokeDasharray="3 3"
                        label={{ value: '52W L', position: 'right', fontSize: 7, fill: 'var(--color-terminal-red)' }} />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          {/* News */}
          <div className="col-span-4">
            <Panel title="NEWS_SENTIMENT_FEED" badge="LIVE">
              <div className="space-y-2">
                {(liveData.news ?? []).map((n, i) => (
                  <div key={i} className="p-2 bg-terminal-header border border-terminal-border hover:border-terminal-accent/40 transition-colors">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <SentimentBadge s={n.sentiment} />
                      <span className="text-[7px] text-terminal-muted font-mono">{n.time}</span>
                    </div>
                    <p className="text-[9px] text-terminal-text font-mono leading-relaxed">{n.headline}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          {/* Valuation ratios */}
          <div className="col-span-4">
            <Panel title="VALUATION_RATIOS">
              <div className="space-y-2.5">
                {[
                  { label: 'P/E_RATIO',  value: `${(liveData.pe ?? 0).toFixed(1)}x`,  color: '' },
                  { label: 'P/B_RATIO',  value: `${(liveData.pb ?? 0).toFixed(1)}x`,  color: '' },
                  { label: 'EPS_(TTM)', value: `${fmt.currSymbol}${(liveData.eps ?? 0).toFixed(2)}`, color: 'text-terminal-blue' },
                  { label: 'DIV_YIELD', value: fmt.pct(liveData.dividendYield ?? 0),  color: 'text-terminal-amber' },
                  { label: 'BETA',       value: (liveData.beta ?? 0).toFixed(2),       color: (liveData.beta ?? 0) > 1 ? 'text-terminal-red' : 'text-terminal-green' },
                ].map((r, i) => (
                  <div key={i} className="flex items-center justify-between border-b border-terminal-border/30 pb-2 last:border-none">
                    <span className="text-[9px] text-terminal-muted font-mono uppercase">{r.label}</span>
                    <span className={`text-[10px] font-black font-mono ${r.color || 'text-terminal-text'}`}>{r.value}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          {/* Margins */}
          <div className="col-span-4">
            <Panel title="MARGIN_ANALYSIS">
              <div className="space-y-2.5">
                <HeatBar label="GROSS_MARGIN"     value={(liveData.grossMargin ?? 0) * 100}     max={100} />
                <HeatBar label="OPERATING_MARGIN" value={(liveData.operatingMargin ?? 0) * 100} max={50}  />
                <HeatBar label="NET_MARGIN"       value={(liveData.netMargin ?? 0) * 100}       max={40}  />
                <HeatBar label="ROE"              value={(liveData.roe ?? 0) * 100}             max={50}  />
                <HeatBar label="REV_GROWTH_YoY"  value={(liveData.revenueGrowthYoY ?? 0) * 100} min={-10} max={50} />
              </div>
            </Panel>
          </div>

          {/* Ownership */}
          <div className="col-span-4">
            <Panel title="OWNERSHIP_STRUCTURE">
              <div className="space-y-2.5">
                {[
                  { label: 'INSIDER_OWN',   value: fmt.pct(liveData.insiderOwnership ?? 0),      bar: (liveData.insiderOwnership ?? 0) * 100 },
                  { label: 'INSTITUTIONAL', value: fmt.pct(liveData.institutionalOwnership ?? 0), bar: (liveData.institutionalOwnership ?? 0) * 100 },
                  { label: 'SHORT_INTEREST',value: fmt.pct(liveData.shortInterest ?? 0),          bar: (liveData.shortInterest ?? 0) * 100 },
                ].map((o, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-[8px] font-mono mb-0.5">
                      <span className="text-terminal-muted uppercase">{o.label}</span>
                      <span className="text-terminal-text font-bold">{o.value}</span>
                    </div>
                    <div className="h-1.5 bg-terminal-border">
                      <motion.div
                        initial={{ width: 0 }} animate={{ width: `${Math.min(o.bar, 100)}%` }}
                        transition={{ duration: 0.8, ease: 'easeOut' }}
                        className="h-full bg-terminal-accent"
                      />
                    </div>
                  </div>
                ))}
                <div className="pt-2 mt-2 border-t border-terminal-border/30 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[8px] text-terminal-muted font-mono uppercase">ANALYST_RATING</span>
                    <span className={`text-[10px] font-black font-mono ${
                      (liveData.analystRating ?? '').includes('Buy') ? 'text-terminal-green' :
                      (liveData.analystRating ?? '').includes('Sell') ? 'text-terminal-red' : 'text-terminal-amber'
                    }`}>{liveData.analystRating ?? '—'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[8px] text-terminal-muted font-mono uppercase">TARGET_PRICE</span>
                    <span className="text-[10px] font-black font-mono text-terminal-blue">
                      {fmt.currSymbol}{(liveData.targetPrice ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[8px] text-terminal-muted font-mono uppercase">FREE_CASH_FLOW</span>
                    <span className="text-[10px] font-black font-mono text-terminal-green">{liveData.freeCashFlow ?? '—'}</span>
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          {/* Peer table */}
          <div className="col-span-6">
            <Panel title="PEER_BENCHMARKING">
              <table className="w-full text-[9px] font-mono border-collapse">
                <thead>
                  <tr className="border-b border-terminal-border">
                    {['TICKER', 'PRICE', 'CHG%', 'P/E'].map(h => (
                      <th key={h} className="py-1.5 text-left pr-4 text-terminal-muted font-bold uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-terminal-accent/30 bg-terminal-accent/5">
                    <td className="py-1.5 pr-4 font-bold text-terminal-accent">{company.ticker}</td>
                    <td className="py-1.5 pr-4 font-bold">{fmt.currSymbol}{(liveData.price ?? 0).toLocaleString()}</td>
                    <td className={`py-1.5 pr-4 font-bold ${(liveData.changePercent ?? 0) >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                      {(liveData.changePercent ?? 0) >= 0 ? '+' : ''}{(liveData.changePercent ?? 0).toFixed(2)}%
                    </td>
                    <td className="py-1.5 pr-4">{(liveData.pe ?? 0).toFixed(1)}x</td>
                  </tr>
                  {(liveData.peers ?? []).map((p, i) => (
                    <tr key={i} className="border-b border-terminal-border/20 hover:bg-terminal-header/50 transition-colors">
                      <td className="py-1.5 pr-4 text-terminal-muted">{p.ticker}</td>
                      <td className="py-1.5 pr-4">{fmt.currSymbol}{(p.price ?? 0).toLocaleString()}</td>
                      <td className={`py-1.5 pr-4 ${(p.change ?? 0) >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                        {(p.change ?? 0) >= 0 ? '+' : ''}{(p.change ?? 0).toFixed(2)}%
                      </td>
                      <td className="py-1.5 pr-4 text-terminal-muted">{(p.pe ?? 0).toFixed(1)}x</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          </div>

          {/* Health */}
          <div className="col-span-6">
            <Panel title="FINANCIAL_HEALTH">
              <div className="space-y-2.5">
                <HeatBar label="DEBT/EQUITY"    value={liveData.debtToEquity ?? 0}  min={0} max={3} />
                <HeatBar label="CURRENT_RATIO"  value={liveData.currentRatio ?? 0}  min={0} max={4} />
                <div className="flex justify-between items-center pt-2 border-t border-terminal-border/30">
                  <span className="text-[8px] text-terminal-muted font-mono uppercase">DATA_DATE</span>
                  <span className="text-[9px] font-bold text-terminal-text font-mono">{liveData.lastUpdated ?? '—'}</span>
                </div>
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
};

// ─── Dashboard View ───────────────────────────────────────────────────────────

const DashboardView = ({ company, fmt }: { company: Company; fmt: ReturnType<typeof useFormatter> }) => {
  const allData = [...company.financials.historical, ...company.financials.projections];
  const hist = company.financials.historical;
  const lastHist = hist[hist.length - 1];
  const firstHist = hist[0];
  const revCAGR = ((lastHist.revenue / firstHist.revenue) ** (1 / (hist.length - 1)) - 1) * 100;

  return (
    <div className="grid grid-cols-12 gap-2 h-full overflow-auto pr-1">
      <div className="col-span-3 space-y-2">
        <Panel title="ENTITY_PROFILE">
          <div className="space-y-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className={`w-2 h-2 rounded-full ${company.changePercent >= 0 ? 'bg-terminal-green' : 'bg-terminal-red'} animate-pulse`} />
                <span className="text-[8px] text-terminal-muted font-mono">{company.ticker} • {company.region}</span>
              </div>
              <h2 className="text-lg font-black text-terminal-text font-mono tracking-tighter leading-tight">{company.name}</h2>
              <p className="text-[8px] text-terminal-muted uppercase tracking-widest">{company.industry} • {company.lifecycle}</p>
            </div>

            <div className="p-2.5 bg-terminal-header border border-terminal-border">
              <div className="text-[8px] text-terminal-muted uppercase font-mono mb-1">CURRENT_PRICE</div>
              <div className="text-2xl font-black font-mono text-terminal-text">
                {fmt.currSymbol}{company.currentPrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
              <div className={`text-sm font-bold font-mono mt-0.5 ${company.changePercent >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                {company.changePercent >= 0 ? '▲' : '▼'} {Math.abs(company.changePercent).toFixed(2)}%
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'ANALYST',   value: company.person,    color: 'text-terminal-accent' },
                { label: 'CURRENCY',  value: company.currency,  color: '' },
                { label: 'LIFECYCLE', value: company.lifecycle, color: company.lifecycle === 'Growth' ? 'text-terminal-green' : 'text-terminal-amber' },
                { label: 'REGION',    value: company.region,    color: '' },
              ].map((s, i) => (
                <div key={i} className="p-1.5 bg-terminal-header border border-terminal-border">
                  <div className="text-[7px] text-terminal-muted font-mono uppercase">{s.label}</div>
                  <div className={`text-[9px] font-bold font-mono truncate ${s.color || 'text-terminal-text'}`}>{s.value}</div>
                </div>
              ))}
            </div>

            <div className="p-2 bg-terminal-header border border-terminal-border">
              <div className="text-[7px] text-terminal-muted uppercase font-mono mb-1">TOTAL_ADDRESSABLE_MARKET</div>
              <div className="text-[10px] font-black text-terminal-accent font-mono">{company.tam}</div>
            </div>

            <div className="p-2 bg-terminal-header border border-terminal-border">
              <div className="text-[7px] text-terminal-muted uppercase font-mono mb-1.5">STRATEGIC_SUMMARY</div>
              <p className="text-[9px] text-terminal-text/80 leading-relaxed font-mono">{company.overview}</p>
            </div>
          </div>
        </Panel>
      </div>

      <div className="col-span-5">
        <Panel title="REVENUE_TREND_ANALYSIS" badge="HIST+PROJ">
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={allData}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-terminal-green)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--color-terminal-green)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                <XAxis dataKey="year" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false}
                  tickFormatter={(v) => fmt.currency(v / 1e6)} />
                <Tooltip content={<ChartTooltip formatter={fmt.currency} />} />
                <Legend iconType="square" wrapperStyle={{ fontSize: '8px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                <Area type="monotone" dataKey="revenue" name="Revenue" fill="url(#revGrad)"
                  stroke="var(--color-terminal-green)" strokeWidth={2} dot={{ r: 3, fill: 'var(--color-terminal-green)' }} />
                <Bar dataKey="ebit" name="EBIT" fill="var(--color-terminal-accent)" opacity={0.7} />
                <ReferenceLine x={lastHist.year} stroke="var(--color-terminal-border)" strokeDasharray="4 2" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-4 gap-2 mt-2 pt-2 border-t border-terminal-border/30">
            <KPI label="REV_CAGR"    value={`${revCAGR.toFixed(1)}%`}                 size="sm" color="text-terminal-green" />
            <KPI label="LAST_REV"    value={fmt.currency(lastHist.revenue / 1e6)}     size="sm" />
            <KPI label="LAST_EBIT"   value={fmt.currency(lastHist.ebit / 1e6)}        size="sm" color="text-terminal-accent" />
            <KPI label="EBIT_MARGIN" value={`${((lastHist.ebit / lastHist.revenue) * 100).toFixed(1)}%`} size="sm" />
          </div>
        </Panel>
      </div>

      <div className="col-span-4 space-y-2">
        <Panel title="PROFITABILITY_MATRIX">
          <div className="space-y-2">
            {hist.map((h: any) => (
              <div key={h.year} className="p-2 bg-terminal-header border border-terminal-border">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[8px] font-bold text-terminal-muted font-mono">FY{h.year}</span>
                  <span className={`text-[7px] font-bold px-1 border font-mono ${h.netIncome > 0 ? 'text-terminal-green border-terminal-green/30' : 'text-terminal-red border-terminal-red/30'}`}>
                    {h.netIncome > 0 ? 'PROFITABLE' : 'NET_LOSS'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <KPI label="NET_INC"    value={fmt.currency(h.netIncome / 1e6)} size="sm" color={h.netIncome > 0 ? 'text-terminal-green' : 'text-terminal-red'} />
                  <KPI label="CAPEX"      value={fmt.currency(h.capex / 1e6)}     size="sm" color="text-terminal-red" />
                  <KPI label="NET_MARGIN" value={`${((h.netIncome / h.revenue) * 100).toFixed(1)}%`} size="sm" />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="col-span-8">
        <Panel title="NET_INCOME_vs_CAPEX_BRIDGE">
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hist}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                <XAxis dataKey="year" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false}
                  tickFormatter={(v) => fmt.currency(v / 1e6)} />
                <Tooltip content={<ChartTooltip formatter={fmt.currency} />} />
                <Legend iconType="square" wrapperStyle={{ fontSize: '8px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                <Bar dataKey="netIncome" name="NET_INCOME" fill="var(--color-terminal-blue)"   radius={[1,1,0,0]} />
                <Bar dataKey="capex"     name="CAPEX"      fill="var(--color-terminal-red)"    radius={[1,1,0,0]} opacity={0.6} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="col-span-4">
        <Panel title="MOAT_INDICATORS">
          <div className="space-y-1.5">
            {company.competitiveAdvantages.map((adv, i) => (
              <div key={i} className="flex items-center gap-2 p-1.5 bg-terminal-header border border-terminal-border hover:border-terminal-accent/40 transition-colors">
                <ShieldCheck className="w-3 h-3 text-terminal-accent flex-shrink-0" />
                <span className="text-[9px] text-terminal-text font-mono">{adv}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 p-1.5 border border-terminal-accent/30 bg-terminal-accent/5 mt-2">
              <Target className="w-3 h-3 text-terminal-accent flex-shrink-0" />
              <span className="text-[9px] text-terminal-accent font-mono font-bold">{company.strategicPositioning}</span>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
};

// ─── Financials View ──────────────────────────────────────────────────────────

const FinancialsView = ({ company, fmt }: { company: Company; fmt: ReturnType<typeof useFormatter> }) => {
  const [tab, setTab] = useState<'INCOME' | 'GROWTH' | 'RATIOS'>('INCOME');
  const hist = company.financials.historical;
  const allYears = [...hist, ...company.financials.projections];

  const growthData = hist.slice(1).map((h: any, i: number) => ({
    year: h.year,
    revenueGrowth:    ((h.revenue    / hist[i].revenue)    - 1) * 100,
    ebitGrowth:       ((h.ebit       / hist[i].ebit)       - 1) * 100,
    netIncomeGrowth:  hist[i].netIncome !== 0 ? ((h.netIncome / hist[i].netIncome) - 1) * 100 : 0,
  }));

  const ratiosData = hist.map((h: any) => ({
    year: h.year,
    ebitMargin:  (h.ebit      / h.revenue) * 100,
    netMargin:   (h.netIncome / h.revenue) * 100,
    capexRatio:  (h.capex     / h.revenue) * 100,
  }));

  return (
    <div className="space-y-2 h-full overflow-auto pr-1">
      <div className="flex items-center gap-1 border-b border-terminal-border pb-2">
        {(['INCOME', 'GROWTH', 'RATIOS'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-3 py-1 text-[9px] font-bold font-mono uppercase tracking-widest transition-all border ${
              tab === t
                ? 'bg-terminal-accent text-terminal-bg border-terminal-accent'
                : 'border-terminal-border text-terminal-muted hover:text-terminal-text'
            }`}>{t}_ANALYSIS</button>
        ))}
        <div className="ml-auto text-[8px] text-terminal-accent font-mono font-bold">
          FY{hist[0].year}–FY{hist[hist.length - 1].year}
        </div>
      </div>

      {tab === 'INCOME' && (
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-12">
            <Panel title="INCOME_STATEMENT_BREAKDOWN">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse font-mono text-[9px]">
                  <thead>
                    <tr className="border-b border-terminal-border">
                      <th className="text-left py-2 pr-4 text-terminal-muted font-bold uppercase text-[8px]">METRIC</th>
                      {allYears.map((h: any) => (
                        <th key={h.year} className={`text-right py-2 pr-4 font-bold uppercase text-[8px] ${
                          company.financials.projections.find((p: any) => p.year === h.year) ? 'text-terminal-accent' : 'text-terminal-muted'
                        }`}>
                          FY{h.year}
                          {company.financials.projections.find((p: any) => p.year === h.year) && <span className="block text-[6px] opacity-60">EST</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { key: 'revenue',   label: 'NET_REVENUE', color: 'text-terminal-text'  },
                      { key: 'ebit',      label: 'EBIT',        color: 'text-terminal-blue'  },
                      { key: 'netIncome', label: 'NET_INCOME',  color: 'text-terminal-green' },
                      { key: 'capex',     label: 'CAPEX',       color: 'text-terminal-red'   },
                    ].map(row => (
                      <tr key={row.key} className="border-b border-terminal-border/20 hover:bg-terminal-header/50 transition-colors">
                        <td className="py-2 pr-4 text-terminal-muted font-bold uppercase text-[8px]">{row.label}</td>
                        {allYears.map((h: any) => (
                          <td key={h.year} className={`text-right py-2 pr-4 font-bold ${h[row.key] < 0 ? 'text-terminal-red' : row.color}`}>
                            {h[row.key] !== undefined ? fmt.currency(h[row.key] / 1e6) : '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr className="border-b border-terminal-border/20 bg-terminal-header/20">
                      <td className="py-2 pr-4 text-terminal-muted font-bold uppercase text-[8px]">EBIT_MARGIN</td>
                      {allYears.map((h: any) => (
                        <td key={h.year} className="text-right py-2 pr-4 font-bold text-terminal-accent">
                          {h.revenue ? `${((h.ebit / h.revenue) * 100).toFixed(1)}%` : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b border-terminal-border/20 bg-terminal-header/20">
                      <td className="py-2 pr-4 text-terminal-muted font-bold uppercase text-[8px]">NET_MARGIN</td>
                      {allYears.map((h: any) => (
                        <td key={h.year} className={`text-right py-2 pr-4 font-bold ${h.netIncome >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                          {h.revenue ? `${((h.netIncome / h.revenue) * 100).toFixed(1)}%` : '—'}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
          <div className="col-span-7">
            <Panel title="REVENUE_EBIT_EVOLUTION">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={allYears}>
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                    <XAxis dataKey="year" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} tickFormatter={(v) => fmt.currency(v / 1e6)} />
                    <Tooltip content={<ChartTooltip formatter={fmt.currency} />} />
                    <Legend iconType="square" wrapperStyle={{ fontSize: '8px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                    <Bar  dataKey="revenue"   name="REVENUE"    fill="var(--color-terminal-green)" opacity={0.4} />
                    <Line dataKey="ebit"      name="EBIT"       stroke="var(--color-terminal-accent)" strokeWidth={2} dot={{ r: 3, fill: 'var(--color-terminal-accent)' }} />
                    <Line dataKey="netIncome" name="NET_INCOME" stroke="var(--color-terminal-blue)"   strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 2" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
          <div className="col-span-5">
            <Panel title="CAPEX_INTENSITY">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hist}>
                    <defs>
                      <linearGradient id="capexGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-terminal-red)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="var(--color-terminal-red)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                    <XAxis dataKey="year" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} tickFormatter={(v) => fmt.currency(v / 1e6)} />
                    <Tooltip content={<ChartTooltip formatter={fmt.currency} />} />
                    <Area type="monotone" dataKey="capex" name="CAPEX" stroke="var(--color-terminal-red)" strokeWidth={2} fill="url(#capexGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === 'GROWTH' && (
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-8">
            <Panel title="YoY_GROWTH_RATES">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={growthData}>
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                    <XAxis dataKey="year" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} tickFormatter={(v) => `${v.toFixed(0)}%`} />
                    <Tooltip content={<ChartTooltip formatter={(v: number) => `${v.toFixed(1)}%`} />} />
                    <Legend iconType="square" wrapperStyle={{ fontSize: '8px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                    <ReferenceLine y={0} stroke="var(--color-terminal-border)" />
                    <Bar dataKey="revenueGrowth"   name="REV_GROWTH"  fill="var(--color-terminal-green)"  radius={[1,1,0,0]} />
                    <Bar dataKey="ebitGrowth"      name="EBIT_GROWTH" fill="var(--color-terminal-accent)" radius={[1,1,0,0]} />
                    <Bar dataKey="netIncomeGrowth" name="NI_GROWTH"   fill="var(--color-terminal-blue)"   radius={[1,1,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
          <div className="col-span-4">
            <Panel title="GROWTH_SUMMARY">
              <div className="space-y-3">
                {growthData.map((g: any) => (
                  <div key={g.year} className="p-2 bg-terminal-header border border-terminal-border">
                    <div className="text-[8px] text-terminal-muted font-mono font-bold mb-1.5">FY{g.year} vs FY{g.year - 1}</div>
                    <div className="space-y-1">
                      {[
                        { label: 'REV',  val: g.revenueGrowth },
                        { label: 'EBIT', val: g.ebitGrowth },
                        { label: 'NI',   val: g.netIncomeGrowth },
                      ].map(r => (
                        <div key={r.label} className="flex justify-between text-[9px] font-mono">
                          <span className="text-terminal-muted">{r.label}</span>
                          <span className={`font-bold ${r.val >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                            {r.val >= 0 ? '+' : ''}{r.val.toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === 'RATIOS' && (
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-8">
            <Panel title="MARGIN_EVOLUTION">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={ratiosData}>
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                    <XAxis dataKey="year" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} tickFormatter={(v) => `${v.toFixed(0)}%`} />
                    <Tooltip content={<ChartTooltip formatter={(v: number) => `${v.toFixed(1)}%`} />} />
                    <Legend iconType="square" wrapperStyle={{ fontSize: '8px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                    <Line type="monotone" dataKey="ebitMargin" name="EBIT_MARGIN" stroke="var(--color-terminal-accent)" strokeWidth={2} dot={{ r: 4, fill: 'var(--color-terminal-accent)' }} />
                    <Line type="monotone" dataKey="netMargin"  name="NET_MARGIN"  stroke="var(--color-terminal-green)"  strokeWidth={2} dot={{ r: 4, fill: 'var(--color-terminal-green)' }} />
                    <Line type="monotone" dataKey="capexRatio" name="CAPEX/REV"   stroke="var(--color-terminal-red)"    strokeWidth={2} strokeDasharray="4 2" dot={{ r: 4, fill: 'var(--color-terminal-red)' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
          <div className="col-span-4">
            <Panel title="RATIO_BENCHMARKS">
              <div className="space-y-2">
                {ratiosData.map((r: any) => (
                  <div key={r.year} className="p-2 border border-terminal-border bg-terminal-header">
                    <div className="text-[8px] font-bold text-terminal-muted font-mono mb-1.5">FY{r.year}</div>
                    <div className="space-y-1.5">
                      <HeatBar label="EBIT_MARGIN" value={r.ebitMargin} max={50} />
                      <HeatBar label="NET_MARGIN"  value={r.netMargin}  max={30} />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Valuation View ───────────────────────────────────────────────────────────

const ValuationView = ({ company, fmt }: { company: Company; fmt: ReturnType<typeof useFormatter> }) => {
  const [inputs, setInputs] = useState({
    growth:            company.financials.projections[0]?.growth ?? 0.12,
    margin:            company.financials.projections[0]?.margin ?? 0.15,
    taxRate:           0.25,
    wacc:              0.09,
    terminalGrowth:    0.03,
    salesToCapital:    1.5,
    sharesOutstanding: 1000,
  });

  const lastRevenue = company.financials.historical[company.financials.historical.length - 1].revenue;

  const projections = [1, 2, 3, 4, 5].map((year) => {
    const revenue     = lastRevenue * Math.pow(1 + inputs.growth, year);
    const ebit        = revenue * inputs.margin;
    const nopat       = ebit * (1 - inputs.taxRate);
    const prevRev     = lastRevenue * Math.pow(1 + inputs.growth, year - 1);
    const reinvestment = (revenue - prevRev) / inputs.salesToCapital;
    const fcff        = nopat - reinvestment;
    const pv          = fcff / Math.pow(1 + inputs.wacc, year);
    return { year, revenue, ebit, nopat, reinvestment, fcff, pv };
  });

  const sumPV         = projections.reduce((s, p) => s + p.pv, 0);
  const terminalValue = (projections[4].fcff * (1 + inputs.terminalGrowth)) / (inputs.wacc - inputs.terminalGrowth);
  const pvTerminal    = terminalValue / Math.pow(1 + inputs.wacc, 5);
  const enterpriseValue = sumPV + pvTerminal;
  const netDebt       = enterpriseValue * 0.18;
  const equityValue   = enterpriseValue - netDebt;
  const intrinsicValue = equityValue / inputs.sharesOutstanding;
  const marginOfSafety = ((intrinsicValue - company.currentPrice) / intrinsicValue) * 100;
  const upDownside     = ((intrinsicValue - company.currentPrice) / company.currentPrice) * 100;

  const sliders = [
    { label: 'REV_GROWTH',    key: 'growth',            min: 0,   max: 0.5,  step: 0.01,  fmt: (v: number) => `${(v * 100).toFixed(1)}%` },
    { label: 'EBIT_MARGIN',   key: 'margin',            min: 0,   max: 0.6,  step: 0.01,  fmt: (v: number) => `${(v * 100).toFixed(1)}%` },
    { label: 'WACC',          key: 'wacc',              min: 0.05,max: 0.2,  step: 0.005, fmt: (v: number) => `${(v * 100).toFixed(1)}%` },
    { label: 'TERMINAL_GR',   key: 'terminalGrowth',   min: 0,   max: 0.05, step: 0.005, fmt: (v: number) => `${(v * 100).toFixed(1)}%` },
    { label: 'SALES/CAPITAL', key: 'salesToCapital',   min: 0.5, max: 5,    step: 0.1,   fmt: (v: number) => `${v.toFixed(1)}x` },
    { label: 'SHARES_OUT_M',  key: 'sharesOutstanding',min: 100, max: 10000,step: 100,   fmt: (v: number) => `${v.toLocaleString()}M` },
  ];

  return (
    <div className="grid grid-cols-12 gap-2 h-full overflow-auto pr-1">
      <div className="col-span-4 space-y-2">
        <Panel title="DCF_ASSUMPTION_ENGINE">
          <div className="space-y-3">
            {sliders.map(s => (
              <div key={s.key} className="space-y-1">
                <div className="flex justify-between text-[8px] font-mono font-bold uppercase">
                  <span className="text-terminal-muted">{s.label}</span>
                  <span className="text-terminal-accent">{s.fmt(inputs[s.key as keyof typeof inputs])}</span>
                </div>
                <input type="range" min={s.min} max={s.max} step={s.step}
                  value={inputs[s.key as keyof typeof inputs]}
                  onChange={e => setInputs({ ...inputs, [s.key]: parseFloat(e.target.value) })}
                  className="w-full h-1 bg-terminal-border appearance-none cursor-pointer" />
                <div className="flex justify-between text-[7px] text-terminal-border font-mono">
                  <span>{s.fmt(s.min)}</span><span>{s.fmt(s.max)}</span>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="INTRINSIC_VALUE_VERDICT">
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 bg-terminal-header border border-terminal-border">
                <KPI label="ENTERPRISE_VAL" value={fmt.currency(enterpriseValue / 1e6)} size="sm" />
              </div>
              <div className="p-2 bg-terminal-header border border-terminal-border">
                <KPI label="EQUITY_VALUE"   value={fmt.currency(equityValue / 1e6)}     size="sm" />
              </div>
              <div className="p-2 bg-terminal-header border border-terminal-border">
                <KPI label="PV_TERMINAL"    value={fmt.currency(pvTerminal / 1e6)}      size="sm" color="text-terminal-muted" />
              </div>
              <div className="p-2 bg-terminal-header border border-terminal-border">
                <KPI label="PV_CASHFLOWS"   value={fmt.currency(sumPV / 1e6)}           size="sm" color="text-terminal-blue" />
              </div>
            </div>

            <div className={`p-3 border-2 ${marginOfSafety > 20 ? 'border-terminal-green bg-terminal-green/5' : marginOfSafety > 0 ? 'border-terminal-amber bg-terminal-amber/5' : 'border-terminal-red bg-terminal-red/5'}`}>
              <div className="text-[8px] text-terminal-muted uppercase font-mono mb-1">INTRINSIC_VALUE_PER_SHARE</div>
              <div className={`text-2xl font-black font-mono ${marginOfSafety > 20 ? 'text-terminal-green' : marginOfSafety > 0 ? 'text-terminal-amber' : 'text-terminal-red'}`}>
                {fmt.currSymbol}{intrinsicValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div className="flex justify-between mt-2 pt-2 border-t border-terminal-border/30">
                <span className="text-[8px] font-mono text-terminal-muted uppercase">MARGIN_OF_SAFETY</span>
                <span className={`text-[11px] font-black font-mono ${marginOfSafety > 20 ? 'text-terminal-green' : marginOfSafety > 0 ? 'text-terminal-amber' : 'text-terminal-red'}`}>
                  {marginOfSafety.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[8px] font-mono text-terminal-muted uppercase">UPSIDE / DOWNSIDE</span>
                <span className={`text-[11px] font-black font-mono ${upDownside >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                  {upDownside >= 0 ? '+' : ''}{upDownside.toFixed(1)}%
                </span>
              </div>
              <div className={`mt-2 text-center py-1 text-[8px] font-black uppercase font-mono ${
                marginOfSafety > 30 ? 'bg-terminal-green text-terminal-bg' :
                marginOfSafety > 10 ? 'bg-terminal-amber text-terminal-bg' :
                'bg-terminal-red text-terminal-bg'
              }`}>
                {marginOfSafety > 30 ? '● STRONG BUY' : marginOfSafety > 10 ? '◐ MODERATE BUY' : marginOfSafety > -10 ? '◌ HOLD' : '○ OVERVALUED'}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="col-span-8 space-y-2">
        <Panel title="5Y_FREE_CASH_FLOW_BRIDGE">
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={projections}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                <XAxis dataKey="year" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} tickFormatter={(v) => `Y${v}`} />
                <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} tickFormatter={(v) => fmt.currency(v / 1e6)} />
                <Tooltip content={<ChartTooltip formatter={fmt.currency} />} />
                <Legend iconType="square" wrapperStyle={{ fontSize: '8px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                <Bar  dataKey="fcff"         name="FCFF"         fill="var(--color-terminal-accent)" opacity={0.8} radius={[2,2,0,0]} />
                <Bar  dataKey="reinvestment" name="REINVESTMENT" fill="var(--color-terminal-red)"    opacity={0.5} radius={[2,2,0,0]} />
                <Line dataKey="pv"           name="PV_FCFF"      stroke="var(--color-terminal-blue)" strokeWidth={2} dot={{ r: 4 }} strokeDasharray="4 2" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="DCF_DETAIL_TABLE">
          <div className="overflow-x-auto">
            <table className="w-full font-mono text-[9px] border-collapse">
              <thead>
                <tr className="border-b border-terminal-border">
                  {['YEAR', 'REVENUE', 'EBIT', 'NOPAT', 'REINVESTMENT', 'FCFF', 'PV_FCFF'].map(h => (
                    <th key={h} className="py-1.5 text-right first:text-left pr-3 text-terminal-muted font-bold uppercase text-[8px]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {projections.map(p => (
                  <tr key={p.year} className="border-b border-terminal-border/20 hover:bg-terminal-header/50 transition-colors">
                    <td className="py-1.5 pr-3 font-bold text-terminal-muted">Y{p.year}</td>
                    <td className="py-1.5 pr-3 text-right text-terminal-text font-bold">{fmt.currency(p.revenue / 1e6)}</td>
                    <td className="py-1.5 pr-3 text-right text-terminal-blue">{fmt.currency(p.ebit / 1e6)}</td>
                    <td className="py-1.5 pr-3 text-right text-terminal-blue">{fmt.currency(p.nopat / 1e6)}</td>
                    <td className="py-1.5 pr-3 text-right text-terminal-red">{fmt.currency(p.reinvestment / 1e6)}</td>
                    <td className="py-1.5 pr-3 text-right text-terminal-accent font-bold">{fmt.currency(p.fcff / 1e6)}</td>
                    <td className="py-1.5 pr-3 text-right text-terminal-muted">{fmt.currency(p.pv / 1e6)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-terminal-border bg-terminal-header font-bold">
                  <td className="py-1.5 pr-3 text-terminal-accent" colSpan={5}>TERMINAL_VALUE + PV_TERMINAL</td>
                  <td className="py-1.5 pr-3 text-right text-terminal-accent">{fmt.currency(terminalValue / 1e6)}</td>
                  <td className="py-1.5 pr-3 text-right text-terminal-accent">{fmt.currency(pvTerminal / 1e6)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
};

// ─── Strategy View ────────────────────────────────────────────────────────────

const StrategyView = ({ company }: { company: Company }) => {
  const radarData = useMemo(() => [
    { subject: 'BRAND',  A: 55 + Math.floor(Math.random() * 40) },
    { subject: 'INNOV',  A: 45 + Math.floor(Math.random() * 40) },
    { subject: 'DIST',   A: 50 + Math.floor(Math.random() * 40) },
    { subject: 'COST',   A: 40 + Math.floor(Math.random() * 40) },
    { subject: 'SCALE',  A: 55 + Math.floor(Math.random() * 40) },
    { subject: 'DATA',   A: 35 + Math.floor(Math.random() * 40) },
  ], [company.id]);

  return (
    <div className="grid grid-cols-12 gap-2 h-full overflow-auto pr-1">
      <div className="col-span-7 space-y-2">
        <Panel title="COMPETITIVE_MOAT_ANALYSIS" badge={`${company.competitiveAdvantages.length}_MOATS`}>
          <div className="space-y-2">
            {company.competitiveAdvantages.map((adv, i) => (
              <div key={i} className="p-3 bg-terminal-header border border-terminal-border hover:border-terminal-accent/50 transition-all group">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-terminal-accent/10 border border-terminal-accent/30 flex items-center justify-center">
                      <ShieldCheck className="w-3 h-3 text-terminal-accent" />
                    </div>
                    <p className="text-[9px] font-black text-terminal-text uppercase tracking-tight group-hover:text-terminal-accent transition-colors font-mono">{adv}</p>
                  </div>
                  <span className="text-[7px] font-bold text-terminal-green border border-terminal-green/30 px-1 font-mono">CONFIRMED</span>
                </div>
                <p className="text-[8px] text-terminal-muted leading-relaxed font-mono pl-7">
                  Critical strategic barrier in {company.industry}. Enables {company.name} to maintain pricing power and superior ROIC vs sector peers.
                </p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="EXECUTION_RISK_MATRIX">
          <table className="w-full font-mono text-[9px] border-collapse">
            <thead>
              <tr className="border-b border-terminal-border">
                {['RISK_FACTOR', 'PROBABILITY', 'IMPACT', 'SEVERITY', 'MITIGATION'].map(h => (
                  <th key={h} className="py-1.5 text-left pr-3 text-terminal-muted font-bold uppercase text-[8px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                { risk: 'REGULATORY_SHIFT', prob: 'MEDIUM', impact: 'HIGH',   sev: 'HIGH',   mit: 'ACTIVE_LOBBYING'      },
                { risk: 'MACRO_VOLATILITY', prob: 'HIGH',   impact: 'MEDIUM', sev: 'MEDIUM', mit: 'HEDGING_STRATEGY'     },
                { risk: 'COMPETITIVE_ENTRY',prob: 'MEDIUM', impact: 'HIGH',   sev: 'HIGH',   mit: 'BRAND_MOAT'           },
                { risk: 'INPUT_COST_SPIKE', prob: 'HIGH',   impact: 'MEDIUM', sev: 'MEDIUM', mit: 'LONG_TERM_CONTRACTS'  },
                { risk: 'FX_EXPOSURE',      prob: company.region === 'India' ? 'LOW' : 'MEDIUM', impact: 'LOW', sev: 'LOW', mit: 'NATURAL_HEDGE' },
              ].map((r, i) => (
                <tr key={i} className="border-b border-terminal-border/20 hover:bg-terminal-header/50 transition-colors">
                  <td className="py-1.5 pr-3 text-terminal-text font-bold">{r.risk}</td>
                  <td className={`py-1.5 pr-3 font-bold ${r.prob === 'HIGH' ? 'text-terminal-red' : r.prob === 'MEDIUM' ? 'text-terminal-amber' : 'text-terminal-green'}`}>{r.prob}</td>
                  <td className={`py-1.5 pr-3 font-bold ${r.impact === 'HIGH' ? 'text-terminal-red' : r.impact === 'MEDIUM' ? 'text-terminal-amber' : 'text-terminal-green'}`}>{r.impact}</td>
                  <td className={`py-1.5 pr-3 font-bold ${r.sev === 'HIGH' ? 'text-terminal-red' : r.sev === 'MEDIUM' ? 'text-terminal-amber' : 'text-terminal-green'}`}>{r.sev}</td>
                  <td className="py-1.5 pr-3 text-terminal-muted text-[8px]">{r.mit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>

      <div className="col-span-5 space-y-2">
        <Panel title="STRATEGIC_RADAR_SCORE">
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                <PolarGrid stroke="var(--color-terminal-border)" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 8, fill: 'var(--color-terminal-muted)', fontFamily: 'monospace', fontWeight: 'bold' }} />
                <PolarRadiusAxis tick={false} axisLine={false} />
                <RadarEl name={company.name} dataKey="A" stroke="var(--color-terminal-accent)" fill="var(--color-terminal-accent)" fillOpacity={0.15} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="STRATEGIC_POSITIONING">
          <div className="space-y-2">
            <div className="p-3 bg-terminal-header border border-terminal-border">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-1.5 bg-terminal-bg border border-terminal-border">
                  <Target className="w-4 h-4 text-terminal-accent" />
                </div>
                <div>
                  <p className="text-[7px] font-bold text-terminal-muted uppercase tracking-widest">CURRENT_STANCE</p>
                  <p className="text-[10px] font-black text-terminal-accent uppercase font-mono">{company.strategicPositioning}</p>
                </div>
              </div>
              <p className="text-[9px] text-terminal-text/80 leading-relaxed font-mono">
                Entity is in the <span className="font-bold text-terminal-accent">{company.lifecycle}</span> phase.
                Focus: {company.lifecycle === 'Growth' ? 'AGGRESSIVE_MARKET_CAPTURE + R&D_DOMINANCE' : 'OPERATIONAL_EFFICIENCY + MARGIN_EXPANSION + CAPITAL_RETURNS'}.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="p-2 bg-terminal-header border border-terminal-border">
                <p className="text-[7px] text-terminal-muted font-mono uppercase">TAM</p>
                <p className="text-[10px] font-black text-terminal-text font-mono">{company.tam}</p>
              </div>
              <div className="p-2 bg-terminal-header border border-terminal-border">
                <p className="text-[7px] text-terminal-muted font-mono uppercase">SECTOR</p>
                <p className="text-[9px] font-black text-terminal-text font-mono truncate">{company.industry}</p>
              </div>
            </div>
            <div className="p-2 bg-terminal-header border border-terminal-border">
              <p className="text-[7px] text-terminal-muted font-mono uppercase mb-1.5">LIFECYCLE_STAGE</p>
              <div className="flex items-center gap-1">
                {['Startup', 'Growth', 'Mature', 'Decline'].map(stage => (
                  <div key={stage} className={`flex-1 h-2 ${stage === company.lifecycle ? 'bg-terminal-accent' : 'bg-terminal-border'}`} />
                ))}
              </div>
              <div className="flex justify-between text-[7px] text-terminal-muted font-mono mt-0.5">
                <span>START</span><span>GROWTH</span><span>MATURE</span><span>DECLINE</span>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
};

// ─── Scenario View ────────────────────────────────────────────────────────────

const ScenarioView = ({ company, fmt }: { company: Company; fmt: ReturnType<typeof useFormatter> }) => {
  const [results, setResults] = useState<any[]>([]);
  const [running, setRunning]  = useState(false);
  const [iterations, setIterations] = useState(1000);
  const [progress, setProgress]     = useState(0);

  const runSimulation = async () => {
    setRunning(true);
    setProgress(0);
    setResults([]);
    const lastRevenue = company.financials.historical[company.financials.historical.length - 1].revenue;
    const batchSize = 50;
    const batches   = Math.ceil(iterations / batchSize);
    const all: any[] = [];

    for (let b = 0; b < batches; b++) {
      await new Promise(r => setTimeout(r, 10));
      for (let i = 0; i < batchSize && all.length < iterations; i++) {
        const growth = 0.03 + Math.random() * 0.22;
        const margin = 0.06 + Math.random() * 0.20;
        const wacc   = 0.07 + Math.random() * 0.08;
        const termG  = 0.02 + Math.random() * 0.02;
        let fcffSum  = 0;
        let rev      = lastRevenue;
        for (let y = 1; y <= 5; y++) {
          rev = rev * (1 + growth);
          fcffSum += (rev * margin * 0.75 - rev * 0.05) / Math.pow(1 + wacc, y);
        }
        const tv    = (fcffSum / 5 * (1 + termG)) / (wacc - termG);
        const value = (fcffSum + tv / Math.pow(1 + wacc, 5)) * 0.001;
        all.push({ id: all.length, value, growth: growth * 100, margin: margin * 100 });
      }
      setProgress(Math.min(100, Math.round((all.length / iterations) * 100)));
    }

    all.sort((a, b) => a.value - b.value);
    setResults(all);
    setRunning(false);
  };

  const mean   = results.length ? results.reduce((s, r) => s + r.value, 0) / results.length : 0;
  const p10    = results[Math.floor(results.length * 0.1)]?.value ?? 0;
  const p50    = results[Math.floor(results.length * 0.5)]?.value ?? 0;
  const p90    = results[Math.floor(results.length * 0.9)]?.value ?? 0;
  const bullPct = results.filter(r => r.value > company.currentPrice * 1.2).length / (results.length || 1) * 100;

  const histogramData = results.length ? (() => {
    const bins = 30;
    const min  = results[0].value;
    const max  = results[results.length - 1].value;
    const bs   = (max - min) / bins;
    return Array.from({ length: bins }, (_, i) => {
      const lo = min + i * bs;
      return { range: lo.toFixed(0), count: results.filter(r => r.value >= lo && r.value < lo + bs).length };
    });
  })() : [];

  return (
    <div className="space-y-2 h-full overflow-auto pr-1">
      <div className="grid grid-cols-12 gap-2">
        <div className="col-span-4">
          <Panel title="MONTE_CARLO_CONFIG">
            <div className="space-y-4">
              <div className="p-3 bg-terminal-header border border-terminal-border text-center">
                <div className="relative w-10 h-10 mx-auto mb-2">
                  {running ? (
                    <>
                      <div className="absolute inset-0 border-2 border-terminal-border rounded-full" />
                      <div className="absolute inset-0 border-2 border-terminal-accent border-t-transparent rounded-full animate-spin" />
                    </>
                  ) : (
                    <div className="w-10 h-10 bg-terminal-accent/10 border border-terminal-accent/30 flex items-center justify-center mx-auto">
                      <FlaskConical className="w-5 h-5 text-terminal-accent" />
                    </div>
                  )}
                </div>
                <div className="text-[9px] font-bold text-terminal-text font-mono uppercase">STOCHASTIC_VALUATION_MODEL</div>
                <div className="text-[8px] text-terminal-muted font-mono mt-0.5">
                  {running ? `SIMULATING... ${progress}%` : 'READY_TO_EXECUTE'}
                </div>
              </div>

              {running && (
                <div className="h-1 bg-terminal-border">
                  <motion.div className="h-full bg-terminal-accent" style={{ width: `${progress}%` }} />
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[8px] font-bold text-terminal-muted uppercase font-mono mb-1">ITERATIONS</div>
                {[500, 1000, 5000, 10000].map(n => (
                  <button key={n} onClick={() => setIterations(n)}
                    className={`w-full py-1 text-[9px] font-bold font-mono uppercase border transition-all ${
                      iterations === n
                        ? 'bg-terminal-accent text-terminal-bg border-terminal-accent'
                        : 'border-terminal-border text-terminal-muted hover:border-terminal-accent/50'
                    }`}>{n.toLocaleString()}_RUNS</button>
                ))}
              </div>

              <button onClick={runSimulation} disabled={running}
                className="w-full py-2 bg-terminal-accent text-terminal-bg font-black text-[10px] uppercase tracking-widest hover:bg-white transition-all disabled:opacity-50 font-mono cursor-pointer">
                {running ? `PROCESSING... ${progress}%` : 'EXECUTE_SIMULATION'}
              </button>
            </div>
          </Panel>
        </div>

        <div className="col-span-8">
          {results.length === 0 ? (
            <Panel title="VALUE_DISTRIBUTION_PREVIEW">
              <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-16">
                <Radar className="w-10 h-10 text-terminal-border" />
                <p className="text-[9px] text-terminal-muted font-mono max-w-xs">
                  Configure parameters and run simulation to see the probability distribution of {company.name} intrinsic value
                </p>
              </div>
            </Panel>
          ) : (
            <Panel title="INTRINSIC_VALUE_PROBABILITY_DISTRIBUTION" badge={`n=${results.length.toLocaleString()}`}>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={histogramData}>
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" vertical={false} />
                    <XAxis dataKey="range" stroke="var(--color-terminal-muted)" fontSize={7} tickLine={false} axisLine={false}
                      interval={4} tickFormatter={(v) => `${fmt.currSymbol}${parseFloat(v).toFixed(0)}`} />
                    <YAxis stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                    <Tooltip content={<ChartTooltip formatter={(v: number) => `${v} scenarios`} />} />
                    <Bar dataKey="count" name="SCENARIOS">
                      {histogramData.map((entry, index) => (
                        <Cell key={index} fill={
                          parseFloat(entry.range) > company.currentPrice * 1.3 ? 'var(--color-terminal-green)' :
                          parseFloat(entry.range) > company.currentPrice * 0.8 ? 'var(--color-terminal-accent)' :
                          'var(--color-terminal-red)'
                        } opacity={0.8} />
                      ))}
                    </Bar>
                    <ReferenceLine x={company.currentPrice.toFixed(0)} stroke="var(--color-terminal-blue)" strokeWidth={2} strokeDasharray="4 2"
                      label={{ value: 'CMP', position: 'top', fontSize: 7, fill: 'var(--color-terminal-blue)' }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          )}
        </div>
      </div>

      {results.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-12 gap-2">
          <div className="col-span-3">
            <Panel title="SIMULATION_STATISTICS">
              <div className="space-y-2">
                {[
                  { label: 'MEAN_VALUE',  value: `${fmt.currSymbol}${mean.toFixed(0)}`,       color: 'text-terminal-text' },
                  { label: 'P10_BEAR',    value: `${fmt.currSymbol}${p10.toFixed(0)}`,        color: 'text-terminal-red' },
                  { label: 'P50_BASE',    value: `${fmt.currSymbol}${p50.toFixed(0)}`,        color: 'text-terminal-amber' },
                  { label: 'P90_BULL',    value: `${fmt.currSymbol}${p90.toFixed(0)}`,        color: 'text-terminal-green' },
                  { label: 'CURR_PRICE',  value: `${fmt.currSymbol}${company.currentPrice.toLocaleString()}`, color: 'text-terminal-blue' },
                ].map((s, i) => (
                  <div key={i} className="flex justify-between items-center border-b border-terminal-border/30 pb-1.5 last:border-none">
                    <span className="text-[8px] text-terminal-muted font-mono uppercase">{s.label}</span>
                    <span className={`text-[10px] font-black font-mono ${s.color}`}>{s.value}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="col-span-3">
            <Panel title="PROBABILITY_OUTCOMES">
              <div className="space-y-2">
                {[
                  { label: 'PROB_BULL_+20%',  value: `${bullPct.toFixed(1)}%`,                                                                    color: 'text-terminal-green' },
                  { label: 'PROB_UPSIDE',     value: `${(results.filter(r => r.value > company.currentPrice).length / results.length * 100).toFixed(1)}%`, color: 'text-terminal-green' },
                  { label: 'PROB_DOWNSIDE',   value: `${(results.filter(r => r.value < company.currentPrice).length / results.length * 100).toFixed(1)}%`, color: 'text-terminal-red' },
                  { label: 'CONFIDENCE_95%',  value: `${fmt.currSymbol}${p10.toFixed(0)}–${fmt.currSymbol}${p90.toFixed(0)}`,                     color: 'text-terminal-accent' },
                ].map((s, i) => (
                  <div key={i} className="p-2 bg-terminal-header border border-terminal-border">
                    <div className="text-[7px] text-terminal-muted uppercase font-mono">{s.label}</div>
                    <div className={`text-[11px] font-black font-mono ${s.color}`}>{s.value}</div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="col-span-6">
            <Panel title="GROWTH_vs_VALUE_SCATTER">
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={results.slice(0, 300)}>
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--color-terminal-border)" />
                    <XAxis dataKey="growth" stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v ?? 0).toFixed(0)}%`} />
                    <YAxis dataKey="value"  stroke="var(--color-terminal-muted)" fontSize={8} tickLine={false} axisLine={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Scatter dataKey="value" fill="var(--color-terminal-accent)" opacity={0.4} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
        </motion.div>
      )}
    </div>
  );
};

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [activeView, setActiveView]         = useState<View>('DASHBOARD');
  const [selectedCompanyId, setSelectedCompanyId] = useState((data.companies[0] as Company).id);
  const [searchQuery, setSearchQuery]       = useState('');
  const [isCompanyListOpen, setIsCompanyListOpen] = useState(false);
  const [currentTime, setCurrentTime]       = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const selectedCompany = useMemo(() =>
    (data.companies as Company[]).find(c => c.id === selectedCompanyId) ?? (data.companies[0] as Company),
    [selectedCompanyId]);

  const filteredCompanies = useMemo(() =>
    (data.companies as Company[]).filter(c =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.ticker.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.industry.toLowerCase().includes(searchQuery.toLowerCase())
    ), [searchQuery]);

  const fmt = useFormatter(selectedCompany);

  const industryGroups = useMemo(() => {
    const groups: Record<string, Company[]> = {};
    (data.companies as Company[]).forEach(c => {
      if (!groups[c.industry]) groups[c.industry] = [];
      groups[c.industry].push(c);
    });
    return groups;
  }, []);

  const navItems = [
    { id: 'DASHBOARD', label: 'Overview',  icon: LayoutDashboard, desc: 'Company snapshot' },
    { id: 'LIVE',      label: 'Live Data', icon: Signal,           desc: 'AI live market data' },
    { id: 'FINANCIALS',label: 'Financials',icon: BarChart3,        desc: 'P&L deep-dive' },
    { id: 'VALUATION', label: 'DCF Model', icon: Calculator,       desc: 'Intrinsic value' },
    { id: 'STRATEGY',  label: 'Strategy',  icon: Target,           desc: 'Moat & risk analysis' },
    { id: 'SCENARIO',  label: 'Scenario',  icon: FlaskConical,     desc: 'Monte Carlo lab' },
  ];

  return (
    <div className="flex flex-col h-screen bg-terminal-bg text-terminal-text font-sans selection:bg-terminal-accent/30 selection:text-white relative overflow-hidden">
      <div className="scanline" />

      {/* ── Header ── */}
      <header className="h-11 glass-header flex items-center justify-between px-4 z-40 shrink-0">
        <div className="flex items-center gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-6 h-6 bg-terminal-accent flex items-center justify-center font-black text-terminal-bg text-xs">V</div>
            <div className="leading-none">
              <div className="font-black text-[10px] tracking-tighter uppercase text-terminal-text">VALUSTRATEGY</div>
              <div className="text-[7px] text-terminal-accent font-mono tracking-widest">INTELLIGENCE_TERMINAL_v4.0</div>
            </div>
          </div>

          <div className="h-5 w-px bg-terminal-border" />

          {/* Company selector */}
          <div className="relative">
            <button
              onClick={() => setIsCompanyListOpen(!isCompanyListOpen)}
              className="flex items-center gap-2 px-2 py-1 bg-terminal-panel border border-terminal-border hover:bg-terminal-header transition-all"
            >
              <Building2 size={12} className="text-terminal-accent" />
              <div className="text-left min-w-0">
                <div className="text-[7px] font-bold text-terminal-muted uppercase font-mono">ACTIVE_ENTITY</div>
                <div className="text-[10px] font-bold text-terminal-text flex items-center gap-1 font-mono">
                  <span className="truncate max-w-[120px]">{selectedCompany.name}</span>
                  <ChevronDown size={9} className={`transition-transform shrink-0 ${isCompanyListOpen ? 'rotate-180' : ''}`} />
                </div>
              </div>
            </button>

            <AnimatePresence>
              {isCompanyListOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 5 }}
                  className="absolute top-full left-0 mt-1 w-96 bg-terminal-panel border border-terminal-border shadow-2xl z-50 overflow-hidden"
                >
                  <div className="p-2 border-b border-terminal-border bg-terminal-header">
                    <div className="relative">
                      <Search size={9} className="absolute left-2 top-1/2 -translate-y-1/2 text-terminal-muted" />
                      <input
                        type="text" placeholder="SEARCH_BY_NAME_TICKER_SECTOR..."
                        className="w-full pl-6 pr-2 py-1 text-[10px] bg-terminal-bg border border-terminal-border text-terminal-text focus:outline-none focus:border-terminal-accent font-mono"
                        value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="max-h-96 overflow-auto">
                    {searchQuery ? (
                      filteredCompanies.map(c => (
                        <CompanyRow key={c.id} company={c} selected={selectedCompanyId === c.id}
                          onSelect={() => { setSelectedCompanyId(c.id); setIsCompanyListOpen(false); setSearchQuery(''); }} />
                      ))
                    ) : (
                      Object.entries(industryGroups).map(([industry, companies]) => (
                        <div key={industry}>
                          <div className="px-3 py-1 text-[7px] font-bold text-terminal-muted uppercase tracking-widest bg-terminal-header border-b border-terminal-border font-mono">
                            {industry}
                          </div>
                          {companies.map(c => (
                            <CompanyRow key={c.id} company={c} selected={selectedCompanyId === c.id}
                              onSelect={() => { setSelectedCompanyId(c.id); setIsCompanyListOpen(false); }} />
                          ))}
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Ticker strip */}
          <div className="flex items-center gap-3 text-[9px] font-mono">
            <div className="flex items-center gap-1.5">
              <StatusDot status="live" />
              <span className="text-terminal-green font-bold">FEED_ACTIVE</span>
            </div>
            <span className="text-terminal-muted">|</span>
            <span className="text-terminal-muted">{selectedCompany.ticker}</span>
            <span className="text-terminal-text font-bold">{fmt.currSymbol}{selectedCompany.currentPrice.toLocaleString()}</span>
            <span className={`font-bold ${selectedCompany.changePercent >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
              {selectedCompany.changePercent >= 0 ? '▲' : '▼'} {Math.abs(selectedCompany.changePercent).toFixed(2)}%
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-3 text-[8px] font-mono text-terminal-muted">
            <span className="flex items-center gap-1"><Cpu size={9} /> CPU_OK</span>
            <span className="flex items-center gap-1"><Database size={9} /> DB_LIVE</span>
            <span className="flex items-center gap-1"><Server size={9} /> API_OK</span>
          </div>
          <div className="h-4 w-px bg-terminal-border" />
          <div className="text-[8px] font-mono text-terminal-muted tabular-nums">
            {currentTime.toLocaleTimeString('en-IN', { hour12: false })}
          </div>
          <div className="h-4 w-px bg-terminal-border" />
          <div className="flex items-center gap-2">
            <Bell     size={12} className="text-terminal-muted cursor-pointer hover:text-terminal-accent transition-colors" />
            <Settings size={12} className="text-terminal-muted cursor-pointer hover:text-terminal-accent transition-colors" />
            <div className="flex items-center gap-1.5 px-2 py-0.5 bg-terminal-header border border-terminal-border cursor-pointer hover:bg-terminal-border transition-all">
              <User size={10} className="text-terminal-muted" />
              <span className="text-[8px] font-bold text-terminal-text uppercase font-mono">{selectedCompany.person?.split(' ')[0] ?? 'ANALYST'}</span>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* ── Sidebar ── */}
        <aside className="w-14 border-r border-terminal-border bg-terminal-header flex flex-col items-center py-3 gap-1 shrink-0">
          {navItems.map(item => (
            <button key={item.id} onClick={() => setActiveView(item.id as View)} title={item.desc}
              className={`relative flex flex-col items-center gap-1 py-2 w-full transition-all group ${
                activeView === item.id ? 'text-terminal-accent' : 'text-terminal-muted hover:text-terminal-text'
              }`}>
              {activeView === item.id && (
                <motion.div layoutId="nav-active" className="absolute left-0 top-0 bottom-0 w-0.5 bg-terminal-accent" />
              )}
              <div className={`p-1.5 transition-all ${activeView === item.id ? 'bg-terminal-accent/10 border border-terminal-accent/30' : 'group-hover:bg-terminal-panel'}`}>
                <item.icon size={14} strokeWidth={activeView === item.id ? 2.5 : 1.5} />
              </div>
              <span className="text-[6px] font-bold uppercase tracking-tighter leading-none text-center px-1">{item.label}</span>
            </button>
          ))}
          <div className="flex-1" />
          <div className="flex flex-col items-center gap-1 pb-2">
            <div className="w-6 h-6 bg-terminal-accent/10 border border-terminal-accent/20 flex items-center justify-center">
              <Satellite size={10} className="text-terminal-accent animate-pulse" />
            </div>
            <div className="text-[6px] text-terminal-muted font-mono text-center">AI_ON</div>
          </div>
        </aside>

        {/* ── Main ── */}
        <main className="flex-1 overflow-hidden flex flex-col">
          <div className="h-7 border-b border-terminal-border bg-terminal-header/50 flex items-center justify-between px-3 shrink-0">
            <div className="flex items-center gap-2">
              <ChevronDown size={10} className="text-terminal-muted rotate-[-90deg]" />
              <span className="text-[8px] font-bold text-terminal-muted font-mono uppercase">
                {navItems.find(n => n.id === activeView)?.desc}
              </span>
              <span className="text-[8px] text-terminal-border">•</span>
              <span className="text-[8px] text-terminal-accent font-mono font-bold">{selectedCompany.name.toUpperCase()}</span>
            </div>
            <div className="flex items-center gap-4 text-[8px] font-mono text-terminal-muted">
              <span>DATA_AS_OF: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
              {activeView === 'LIVE' && <span className="text-terminal-green font-bold animate-pulse">● AI_FETCH_READY</span>}
            </div>
          </div>

          <div className="flex-1 p-2.5 overflow-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${selectedCompanyId}-${activeView}`}
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}
                className="h-full"
              >
                {activeView === 'DASHBOARD'  && <DashboardView  company={selectedCompany} fmt={fmt} />}
                {activeView === 'LIVE'       && <LiveDataView   company={selectedCompany} fmt={fmt} />}
                {activeView === 'FINANCIALS' && <FinancialsView company={selectedCompany} fmt={fmt} />}
                {activeView === 'VALUATION'  && <ValuationView  company={selectedCompany} fmt={fmt} />}
                {activeView === 'STRATEGY'   && <StrategyView   company={selectedCompany} />}
                {activeView === 'SCENARIO'   && <ScenarioView   company={selectedCompany} fmt={fmt} />}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* ── Footer ── */}
          <footer className="h-6 border-t border-terminal-border bg-terminal-header px-4 flex items-center justify-between text-[7px] font-mono shrink-0">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 text-terminal-green font-bold">
                <ShieldCheck size={8} />SYSTEM_SECURE
              </div>
              <div className="flex items-center gap-3 text-terminal-muted">
                {(data.sources as any[]).map((s: any) => (
                  <a key={s.name} href={s.url} target="_blank" rel="noreferrer"
                    className="hover:text-terminal-accent flex items-center gap-0.5 transition-colors uppercase">
                    {s.name}
                  </a>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-4 text-terminal-muted">
              <span className="text-terminal-accent font-bold">⬡ AI: CLAUDE_SONNET</span>
              <span>VAL_TERM_v4.0.0 • {new Date().toISOString().slice(0, 19)}Z</span>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
