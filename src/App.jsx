import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  AreaChart,
  Area,
} from 'recharts';

const cards = [
  {
    id: 'factory-layout',
    title: 'Factory Layout',
    border: 'border-amber-500/50',
    bg: 'bg-zinc-900/85',
    text: 'text-amber-300',
    ring: 'hover:ring-amber-500/40',
    path: '/factory-layout',
  },
  {
    id: 'orders',
    title: 'Orders',
    border: 'border-sky-500/50',
    bg: 'bg-zinc-900/85',
    text: 'text-sky-300',
    ring: 'hover:ring-sky-500/40',
    path: '/orders',
  },
  {
    id: 'inventory',
    title: 'Inventory',
    border: 'border-emerald-500/50',
    bg: 'bg-zinc-900/85',
    text: 'text-emerald-300',
    ring: 'hover:ring-emerald-500/40',
    path: '/inventory',
  },
  {
    id: 'recommendation',
    title: 'Recommendation',
    border: 'border-rose-500/50',
    bg: 'bg-zinc-900/85',
    text: 'text-rose-300',
    ring: 'hover:ring-rose-500/40',
    path: '/recommendation',
  },
];

const furnaceLoad = [
  { name: 'FA', value: 40, fill: '#f59e0b' },
  { name: 'FB', value: 20, fill: '#fbbf24' },
  { name: 'FC', value: 31, fill: '#fcd34d' },
];

const orderRows = [
  { no: 1, customer: 'C1', dueDate: '12/03/26', component: 'Coil x3 ton', risk: 82, tons: 120, status: 'Urgent', line: 'FA' },
  { no: 2, customer: 'C2', dueDate: '14/05/26', component: 'Bar x4 ton', risk: 56, tons: 80, status: 'Normal', line: 'FC' },
  { no: 3, customer: 'C3', dueDate: '18/06/26', component: 'Coil + Bar', risk: 71, tons: 60, status: 'High', line: 'FB' },
];

const inventory = [
  { label: 'Steel Rolls', percent: 75, tons: 85, reserved: 25 },
  { label: 'Steel Bars', percent: 83, tons: 140, reserved: 32 },
  { label: 'Finished Sheet', percent: 62, tons: 45, reserved: 18 },
];

const recommendRows = [
  { order: '1', furnace: 'FA', score: 92, delay: '-8h', energy: '+4%' },
  { order: '2', furnace: 'FC', score: 81, delay: '-3h', energy: '+1%' },
  { order: '3', furnace: 'FB', score: 74, delay: '-2h', energy: '+0%' },
];

const furnaceTrend = [
  { t: '08:00', FA: 38, FB: 18, FC: 22 },
  { t: '10:00', FA: 40, FB: 22, FC: 26 },
  { t: '12:00', FA: 44, FB: 26, FC: 29 },
  { t: '14:00', FA: 41, FB: 21, FC: 33 },
  { t: '16:00', FA: 39, FB: 20, FC: 31 },
];

const energyHourly = [
  { h: '00', v: 12 },
  { h: '04', v: 15 },
  { h: '08', v: 22 },
  { h: '12', v: 31 },
  { h: '16', v: 29 },
  { h: '20', v: 18 },
];

const tooltipStyle = {
  backgroundColor: '#09090b',
  border: '1px solid #3f3f46',
  color: '#f4f4f5',
};

function getComponentImage(component) {
  const value = component.toLowerCase();
  if (value.includes('coil')) return '/images/steel-coil.png';
  if (value.includes('bar')) return '/images/steel-plate.png';
  return '/images/steel-plate.png';
}

const factoryImages = [
  { key: 'u1', src: '/images/steel-plate.png', alt: 'Steel plate', value: '40%' },
  { key: 'u2', src: '/images/steel-coil.png', alt: 'Steel coil', value: '20%' },
  { key: 'u3', src: '/images/furnace.png', alt: 'Furnace', value: '31%' },
];

function VoiceAgentWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('Idle');
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'agent', text: 'Voice agent online. Ask me about factory operations.' },
  ]);

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  const speakInBrowserFallback = (text) => {
    if (!('speechSynthesis' in window)) return false;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onstart = () => setStatus('Speaking (fallback)...');
    utterance.onend = () => setStatus('Idle');
    window.speechSynthesis.speak(utterance);
    return true;
  };

  const speakWithShisa = async (text) => {
    setStatus('Generating Shisa voice...');
    const response = await fetch('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(errText || 'Shisa TTS request failed');
    }

    const audioBlob = await response.blob();
    const audioUrl = URL.createObjectURL(audioBlob);
    const audio = new Audio(audioUrl);
    audio.onended = () => {
      URL.revokeObjectURL(audioUrl);
      setStatus('Idle');
    };
    await audio.play();
  };

  const askAgent = async (promptText) => {
    if (!promptText.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', text: promptText }]);
    setInput('');
    try {
      setStatus('Querying cactus agents...');
      const contextualPrompt = `Factory stock context: Steel Rolls 85 tons, Steel Bars 140 tons, Finished Sheet 45 tons, Reserved urgent 18 tons. User question: ${promptText}`;
      const res = await fetch('/api/agents/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: contextualPrompt }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || 'Agent request failed');
      }

      const data = await res.json();
      const reply = data.reply || 'No response from cactus agent.';
      setMessages((prev) => [...prev, { role: 'agent', text: reply }]);
      try {
        await speakWithShisa(reply);
      } catch (ttsError) {
        const usedFallback = speakInBrowserFallback(reply);
        if (!usedFallback) throw ttsError;
      }
    } catch (error) {
      setStatus('Agent error');
      setMessages((prev) => [...prev, { role: 'agent', text: `Agent/voice request failed: ${error.message}` }]);
    }
  };

  const startListening = () => {
    if (!SpeechRecognition) {
      setStatus('Speech recognition not supported');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setStatus('Listening...');
    };
    recognition.onend = () => {
      setIsListening(false);
      setStatus('Idle');
    };
    recognition.onerror = () => {
      setIsListening(false);
      setStatus('Mic error');
    };
    recognition.onresult = async (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) await askAgent(transcript);
    };

    recognition.start();
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 w-[500px] max-w-[96vw]">
      {open && (
        <div className="mb-2 rounded-xl border border-zinc-700 bg-zinc-900 p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-semibold text-zinc-100">Voice Agent</div>
            <div className="text-xs text-zinc-400">{status}</div>
          </div>

          <div className="mb-2 rounded border border-emerald-500/40 bg-zinc-950 px-2 py-1 text-xs text-emerald-300">
            Stock now: Rolls 85t | Bars 140t | Finished 45t
          </div>

          <div className="mb-2 max-h-72 space-y-2 overflow-y-auto rounded border border-zinc-800 bg-zinc-950 p-2 text-sm">
            {messages.map((m, idx) => (
              <div key={`${m.role}-${idx}`} className={m.role === 'user' ? 'text-sky-300' : 'text-zinc-200'}>
                <span className="font-mono">{m.role === 'user' ? 'YOU' : 'AGENT'}:</span> {m.text}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && askAgent(input)}
              placeholder="Ask operations question..."
              className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200 outline-none"
            />
            <button onClick={() => askAgent(input)} className="rounded border border-zinc-600 px-3 py-2 text-xs text-zinc-200">
              Send
            </button>
          </div>

          <button
            onClick={startListening}
            disabled={isListening}
            className={`mt-2 w-full rounded border px-3 py-2 text-sm ${isListening ? 'border-rose-500 text-rose-300' : 'border-emerald-500 text-emerald-300'}`}
          >
            {isListening ? 'Listening...' : 'Talk to Agent'}
          </button>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-100"
      >
        {open ? 'Close Voice Agent' : 'Open Voice Agent'}
      </button>
    </div>
  );
}

function navigateTo(path, setPath) {
  window.history.pushState({}, '', path);
  setPath(path);
}

function SectionNav({ path, setPath }) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
      {cards.map((c) => (
        <button
          key={c.id}
          onClick={() => navigateTo(c.path, setPath)}
          className={`rounded-lg border px-3 py-2 text-sm ${
            path === c.path ? `${c.border} ${c.text} bg-zinc-900` : 'border-zinc-700 text-zinc-400 bg-zinc-900 hover:text-zinc-200'
          }`}
        >
          {c.title}
        </button>
      ))}
    </div>
  );
}

function Panel({ card, children, index, setPath }) {
  return (
    <motion.button
      type="button"
      onClick={() => navigateTo(card.path, setPath)}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.08 }}
      whileHover={{ y: -5, scale: 1.01 }}
      whileTap={{ scale: 0.995 }}
      className={`w-full rounded-xl border p-4 text-left ring-1 ring-transparent transition-all ${card.border} ${card.bg} ${card.ring}`}
    >
      <div className={`mb-3 text-2xl font-semibold uppercase tracking-wide ${card.text}`}>{card.title}</div>
      {children}
    </motion.button>
  );
}

function Landing({ setPath }) {
  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel card={cards[0]} index={0} setPath={setPath}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-zinc-700 bg-zinc-950 p-3">
            <div className="mb-1 text-xs text-zinc-400">Furnace Utilization</div>
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={furnaceLoad}>
                  <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#27272a' }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-lg border border-zinc-700 bg-zinc-950 p-3">
            <div className="mb-1 text-xs text-zinc-400">Live Units</div>
            <div className="space-y-2 text-sm text-zinc-200">
              {factoryImages.map((img) => (
                <div key={img.key} className="flex items-center justify-between rounded border border-zinc-700 bg-zinc-900 px-3 py-2">
                  <img src={img.src} alt={img.alt} className="h-16 w-16 rounded object-cover" />
                  <span className="font-mono text-amber-300">{img.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Panel>

      <Panel card={cards[1]} index={1} setPath={setPath}>
        <div className="space-y-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-sky-500/40 text-sky-300">
                <th className="py-1 text-left">Customer</th>
                <th className="py-1 text-left">Due Date</th>
                <th className="py-1 text-left">Component</th>
              </tr>
            </thead>
            <tbody>
              {orderRows.map((row) => (
                <tr key={row.no} className="border-b border-zinc-700 text-zinc-200">
                  <td className="py-2">{row.customer}</td>
                  <td className="py-2 font-mono text-zinc-300">{row.dueDate}</td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <img src={getComponentImage(row.component)} alt={row.component} className="h-10 w-10 rounded object-cover" />
                      <span>{row.component}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="h-24 rounded-lg border border-zinc-700 bg-zinc-950 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={orderRows}>
                <CartesianGrid stroke="#27272a" vertical={false} />
                <XAxis dataKey="customer" tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} hide />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#27272a' }} />
                <Line type="monotone" dataKey="risk" stroke="#38bdf8" strokeWidth={2} dot={{ r: 2, fill: '#7dd3fc' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Panel>

      <Panel card={cards[2]} index={2} setPath={setPath}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-3">
            {inventory.map((item) => (
              <div key={item.label}>
                <div className="mb-1 flex items-center justify-between text-sm text-emerald-300">
                  <span>{item.label}</span>
                  <span className="font-mono">{item.percent}%</span>
                </div>
                <div className="h-4 w-full rounded border border-zinc-700 bg-zinc-950">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${item.percent}%` }}
                    transition={{ duration: 0.7, delay: 0.2 }}
                    className="h-full rounded bg-emerald-500"
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="h-40 rounded-lg border border-zinc-700 bg-zinc-950 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={inventory}>
                <CartesianGrid stroke="#27272a" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} hide />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#27272a' }} />
                <Area type="monotone" dataKey="percent" stroke="#34d399" fill="#10b981" fillOpacity={0.35} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Panel>

      <Panel card={cards[3]} index={3} setPath={setPath}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <table className="w-full text-sm md:col-span-1">
            <thead>
              <tr className="border-b border-rose-500/40 text-rose-300">
                <th className="py-1 text-left">Order</th>
                <th className="py-1 text-left">Furnace</th>
              </tr>
            </thead>
            <tbody>
              {recommendRows.map((row) => (
                <tr key={row.order} className="border-b border-zinc-700 text-zinc-200">
                  <td className="py-2 font-mono">{row.order}</td>
                  <td className="py-2 font-mono">{row.furnace}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="h-40 rounded-lg border border-zinc-700 bg-zinc-950 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart innerRadius="30%" outerRadius="95%" data={recommendRows}>
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#27272a' }} />
                <RadialBar dataKey="score" background fill="#fb7185" />
              </RadialBarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Panel>
    </section>
  );
}

function FactoryLayoutPage() {
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-xs text-zinc-400">Furnace A</div><div className="mt-2 font-mono text-2xl text-amber-300">Running 40%</div></div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-xs text-zinc-400">Furnace B</div><div className="mt-2 font-mono text-2xl text-amber-300">Standby 20%</div></div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-xs text-zinc-400">Rolling Cell C</div><div className="mt-2 font-mono text-2xl text-amber-300">Load 31%</div></div>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 xl:col-span-7">
          <div className="mb-2 text-sm text-zinc-300">Layout Throughput Trend</div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={furnaceTrend}>
                <CartesianGrid stroke="#27272a" vertical={false} />
                <XAxis dataKey="t" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line dataKey="FA" stroke="#f59e0b" strokeWidth={2} />
                <Line dataKey="FB" stroke="#fbbf24" strokeWidth={2} />
                <Line dataKey="FC" stroke="#fde68a" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 xl:col-span-5">
          <div className="mb-2 text-sm text-zinc-300">Live Equipment</div>
          <div className="space-y-2">
            {factoryImages.map((img) => (
              <div key={img.key} className="flex items-center justify-between rounded border border-zinc-700 bg-zinc-950 p-2">
                <div className="flex items-center gap-3"><img src={img.src} alt={img.alt} className="h-14 w-14 rounded object-cover" /><span className="text-zinc-200">{img.alt}</span></div>
                <span className="font-mono text-amber-300">{img.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function OrdersPage() {
  const totalTons = useMemo(() => orderRows.reduce((sum, o) => sum + o.tons, 0), []);
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-xs text-zinc-400">Pending</div><div className="mt-2 font-mono text-2xl text-sky-300">3</div></div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-xs text-zinc-400">Urgent</div><div className="mt-2 font-mono text-2xl text-rose-300">1</div></div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-xs text-zinc-400">Total Load</div><div className="mt-2 font-mono text-2xl text-sky-300">{totalTons}t</div></div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-xs text-zinc-400">Delay Risk</div><div className="mt-2 font-mono text-2xl text-amber-300">Medium</div></div>
      </div>
      <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-700 text-zinc-400">
              <th className="py-2 text-left">Order</th><th className="py-2 text-left">Customer</th><th className="py-2 text-left">Component</th><th className="py-2 text-left">Line</th><th className="py-2 text-left">Due</th><th className="py-2 text-right">Tons</th><th className="py-2 text-left">Risk</th>
            </tr>
          </thead>
          <tbody>
            {orderRows.map((o) => (
              <tr key={o.no} className="border-b border-zinc-800 text-zinc-200">
                <td className="py-2 font-mono">ORD-{100 + o.no}</td>
                <td className="py-2">{o.customer}</td>
                <td className="py-2"><div className="flex items-center gap-2"><img src={getComponentImage(o.component)} alt={o.component} className="h-10 w-10 rounded object-cover" /><span>{o.component}</span></div></td>
                <td className="py-2 font-mono">{o.line}</td>
                <td className="py-2 font-mono">{o.dueDate}</td>
                <td className="py-2 text-right font-mono">{o.tons}</td>
                <td className="py-2"><span className={`rounded border px-2 py-0.5 text-xs ${o.risk > 75 ? 'border-rose-500 text-rose-300' : 'border-amber-500 text-amber-300'}`}>{o.risk}%</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function InventoryPage() {
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {inventory.map((i) => (
          <div key={i.label} className="rounded-lg border border-zinc-700 bg-zinc-900 p-4">
            <div className="text-xs text-zinc-400">{i.label}</div>
            <div className="mt-2 font-mono text-2xl text-emerald-300">{i.tons} tons</div>
            <div className="mt-2 text-xs text-zinc-500">Reserved: {i.reserved} tons</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 xl:col-span-7">
          <div className="mb-2 text-sm text-zinc-300">Stock Level Trend</div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={inventory}>
                <CartesianGrid stroke="#27272a" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#a1a1aa', fontSize: 11 }} domain={[0, 160]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area dataKey="tons" stroke="#34d399" fill="#10b981" fillOpacity={0.35} />
                <Area dataKey="reserved" stroke="#6ee7b7" fill="#059669" fillOpacity={0.25} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 xl:col-span-5">
          <div className="mb-2 text-sm text-zinc-300">Material Flow</div>
            <div className="space-y-2 text-sm">
            <div className="rounded border border-zinc-700 bg-zinc-950 p-3 text-zinc-200">Iron Ore -&gt; Slab/Bar -&gt; Coil/Sheet -&gt; Finished</div>
            <div className="rounded border border-amber-500/50 bg-zinc-950 p-3 text-amber-300">Alert: Finished Sheet below 50 tons threshold</div>
            <div className="rounded border border-emerald-500/50 bg-zinc-950 p-3 text-emerald-300">Urgent reserve available for next 2 shifts</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function RecommendationPage() {
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-sm text-zinc-300">Fastest Plan</div><div className="mt-2 font-mono text-zinc-100">Complete 6h earlier</div><div className="text-xs text-rose-300">Energy +4%</div></div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-sm text-zinc-300">Balanced Plan</div><div className="mt-2 font-mono text-zinc-100">Complete 3h earlier</div><div className="text-xs text-emerald-300">Energy +1%</div></div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4"><div className="text-sm text-zinc-300">Low Energy Plan</div><div className="mt-2 font-mono text-zinc-100">No delay increase</div><div className="text-xs text-emerald-300">Energy -3%</div></div>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 xl:col-span-7">
          <div className="mb-2 text-sm text-zinc-300">Order to Furnace Recommendation Matrix</div>
          <table className="w-full text-sm">
            <thead><tr className="border-b border-zinc-700 text-zinc-400"><th className="py-2 text-left">Order</th><th className="py-2 text-left">Furnace</th><th className="py-2 text-right">Score</th><th className="py-2 text-left">Delay</th><th className="py-2 text-left">Energy</th></tr></thead>
            <tbody>
              {recommendRows.map((r) => (
                <tr key={r.order} className="border-b border-zinc-800 text-zinc-200"><td className="py-2 font-mono">{r.order}</td><td className="py-2 font-mono">{r.furnace}</td><td className="py-2 text-right font-mono text-rose-300">{r.score}</td><td className="py-2">{r.delay}</td><td className="py-2">{r.energy}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 xl:col-span-5">
          <div className="mb-2 text-sm text-zinc-300">Energy Impact by Hour</div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={energyHourly}>
                <CartesianGrid stroke="#27272a" vertical={false} />
                <XAxis dataKey="h" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="v" fill="#fb7185" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  const [path, setPath] = useState(window.location.pathname || '/');

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const title = path === '/' ? 'Factory OS' : cards.find((c) => c.path === path)?.title || 'Factory OS';

  return (
    <main className="min-h-screen bg-zinc-950 p-4 md:p-6">
      <div className="mx-auto max-w-[1440px]">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45 }}
          className="mb-5 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 px-4 py-3"
        >
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">{title}</h1>
            <div className="text-xs text-zinc-500">Single Factory Operations Interface</div>
          </div>
          {path !== '/' ? (
            <button onClick={() => navigateTo('/', setPath)} className="rounded border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800">
              Back to Home
            </button>
          ) : (
            <div className="text-sm text-zinc-400">Landing Control Panels</div>
          )}
        </motion.div>

        <SectionNav path={path} setPath={setPath} />

        {path === '/' && <Landing setPath={setPath} />}
        {path === '/factory-layout' && <FactoryLayoutPage />}
        {path === '/orders' && <OrdersPage />}
        {path === '/inventory' && <InventoryPage />}
        {path === '/recommendation' && <RecommendationPage />}
        {path === '/' && <VoiceAgentWidget />}
      </div>
    </main>
  );
}
