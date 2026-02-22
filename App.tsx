import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  ChevronRight,
  Play,
  ShieldCheck,
  Sparkles,
  X,
  Activity,
  Thermometer,
  Wind,
  Users,
  Building2,
  Layers,
  Bot,
  Send,
  FileSpreadsheet,
  BookOpen,
  Settings,
  Lock,
  Flame,
  Monitor,
  CheckCircle2,
  Loader2,
  Zap,
  AlertTriangle,
  FileText,
  UserCircle,
  Wifi,
  Eye,
  Database,
  ArrowRight,
  TriangleAlert,
  CircleDot,
} from 'lucide-react';
import LabRoomScene from './components/World/LabRoomScene';
import NeuroOrchestraScene from './components/World/NeuroOrchestraScene';

// ─── Draggable hook ────────────────────────────────────────────────────────────
function useDraggable(initial: { x: number; y: number }) {
  const [pos, setPos] = useState(initial);
  const dragging = useRef(false);
  const offset   = useRef({ x: 0, y: 0 });

  const onMouseDown = (e: React.MouseEvent) => {
    dragging.current = true;
    offset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    e.preventDefault();
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      setPos({ x: e.clientX - offset.current.x, y: e.clientY - offset.current.y });
    };
    const onUp = () => { dragging.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  return { pos, onMouseDown };
}

type Page = 'campus' | 'building' | 'floor' | 'room';

// Guided demo steps (manual-pace)
type GuidedStep =
  | 'idle'
  | 'campus'
  | 'building'
  | 'floor'
  | 'room'
  | 'policy'
  | 'agent'
  | 'summary';

const INITIAL_POLICY = 'If CO₂ exceeds 1200 ppm, mark room as not available and notify facilities.';

const toIfThen = (prompt: string) => {
  const clean = prompt.trim().replace(/\.$/, '');
  if (!clean.toLowerCase().startsWith('if')) {
    return { ifPart: 'Condition inferred from prompt', thenPart: clean || 'No action defined' };
  }
  const normalized = clean.slice(2).trim();
  const delimiters = [' then ', ', ', ' - '];
  for (const delim of delimiters) {
    const idx = normalized.toLowerCase().indexOf(delim);
    if (idx > 0) {
      return {
        ifPart: normalized.slice(0, idx).trim(),
        thenPart: normalized.slice(idx + delim.length).trim() || 'Apply campus policy action',
      };
    }
  }
  return { ifPart: normalized, thenPart: 'Apply autonomous room policy action' };
};

// ─── Mock data types ───────────────────────────────────────────────────────────
interface CampusStats {
  totalOccupancy: number;
  activeBuildings: number;
  avgCo2: number;
  avgTemp: number;
  alertCount: number;
  energyKw: number;
}
interface BuildingStats {
  totalOccupancy: number;
  floorsActive: number;
  avgCo2: number;
  avgTemp: number;
  elevatorStatus: string;
  hvacLoad: number;
}
interface FloorStats {
  occupancy: number;
  roomsActive: number;
  avgCo2: number;
  avgTemp: number;
  noiseLevel: number;
  lightingLevel: number;
}

const drift = (base: number, range: number, min: number, max: number) => {
  const next = base + (Math.random() - 0.5) * range;
  return Number(Math.min(max, Math.max(min, next)).toFixed(1));
};
const driftInt = (base: number, range: number, min: number, max: number) =>
  Math.round(drift(base, range, min, max));

// ─── AI Agent software dispatch targets ───────────────────────────────────────
interface DispatchTarget {
  id: string;
  icon: React.ReactNode;
  label: string;
  category: 'software' | 'hardware';
  color: string;
}

const DISPATCH_TARGETS: DispatchTarget[] = [
  { id: 'lms',      icon: <BookOpen className="w-3.5 h-3.5" />,      label: 'LMS Agent',                  category: 'software', color: 'text-violet-600 bg-violet-50 border-violet-200' },
  { id: 'excel',    icon: <FileSpreadsheet className="w-3.5 h-3.5" />, label: 'Excel / Data Storage Agent', category: 'software', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  { id: 'portal',   icon: <Monitor className="w-3.5 h-3.5" />,        label: 'Admin Portal Agent',         category: 'software', color: 'text-blue-600 bg-blue-50 border-blue-200' },
  { id: 'report',   icon: <FileText className="w-3.5 h-3.5" />,       label: 'Filing Report Agent',        category: 'software', color: 'text-orange-600 bg-orange-50 border-orange-200' },
  { id: 'hvac',     icon: <Wind className="w-3.5 h-3.5" />,           label: 'HVAC Agent',                 category: 'hardware', color: 'text-cyan-600 bg-cyan-50 border-cyan-200' },
  { id: 'door',     icon: <Lock className="w-3.5 h-3.5" />,           label: 'Door Control Agent',         category: 'hardware', color: 'text-slate-600 bg-slate-50 border-slate-200' },
  { id: 'fire',     icon: <Flame className="w-3.5 h-3.5" />,          label: 'Fire Suppression Agent',     category: 'hardware', color: 'text-red-600 bg-red-50 border-red-200' },
  { id: 'settings', icon: <Settings className="w-3.5 h-3.5" />,       label: 'Facilities App Agent',       category: 'software', color: 'text-amber-600 bg-amber-50 border-amber-200' },
];

// Pre-canned happy-path dispatch sequences keyed by intent keywords
const HAPPY_PATH_DISPATCHES: Record<string, Array<{ targetId: string; action: string; delay: number }>> = {
  default: [
    { targetId: 'hvac',     action: 'Increasing ventilation to Level 5 — Lab 1, Floor 1',                delay: 800  },
    { targetId: 'portal',   action: 'Logging incident #INC-2841 in Facilities Admin Portal',             delay: 1800 },
    { targetId: 'lms',      action: 'Marking Lab 1 as "Not Available" in course scheduling LMS',         delay: 2900 },
    { targetId: 'excel',    action: 'Appending CO₂ event row to Env-Monitoring-2026.xlsx',               delay: 3900 },
    { targetId: 'door',     action: 'Restricting keycard access to Lab 1 until clearance',               delay: 4800 },
    { targetId: 'settings', action: 'Notifying Facilities Manager via internal app push notification',   delay: 5600 },
  ],
  ventilat: [
    { targetId: 'hvac',     action: 'Setting HVAC zone 3-A to maximum airflow',                          delay: 700  },
    { targetId: 'portal',   action: 'Creating maintenance request #MNT-0091 in Admin Portal',            delay: 1600 },
    { targetId: 'excel',    action: 'Logging HVAC override to Operations-Log.xlsx',                      delay: 2500 },
    { targetId: 'settings', action: 'Alerting building manager via Facilities App',                      delay: 3400 },
  ],
  lock: [
    { targetId: 'door',     action: 'Locking Lab 1 door via access control system',                      delay: 600  },
    { targetId: 'lms',      action: 'Cancelling booked Lab 1 sessions in LMS for next 2 hours',          delay: 1500 },
    { targetId: 'portal',   action: 'Filing access restriction notice in Admin Portal',                  delay: 2400 },
    { targetId: 'settings', action: 'Sending alert to security team via Facilities App',                 delay: 3200 },
  ],
  notif: [
    { targetId: 'settings', action: 'Pushing alert notification to all building staff',                  delay: 600  },
    { targetId: 'portal',   action: 'Posting bulletin to Admin Portal dashboard',                        delay: 1400 },
    { targetId: 'excel',    action: 'Updating occupancy alert log in Occupancy-Tracker.xlsx',            delay: 2300 },
  ],
};

function getDispatchPlan(prompt: string) {
  const lower = prompt.toLowerCase();
  for (const key of Object.keys(HAPPY_PATH_DISPATCHES)) {
    if (key !== 'default' && lower.includes(key)) return HAPPY_PATH_DISPATCHES[key];
  }
  return HAPPY_PATH_DISPATCHES.default;
}

// ─── Guided demo steps config ──────────────────────────────────────────────────
const GUIDED_STEPS: Array<{
  step: GuidedStep;
  page: Page | null;
  title: string;
  body: string;
  insight: string;
}> = [
  {
    step: 'campus',
    page: 'campus',
    title: 'Step 1 — Campus Nervous System',
    body: 'Neuro-Agents are deployed across every building. They sense occupancy, air quality, temperature and noise — continuously, in real time.',
    insight: 'Engineering building is showing elevated CO₂ trend. Autonomous alert raised.',
  },
  {
    step: 'building',
    page: 'building',
    title: 'Step 2 — Engineering Building',
    body: 'Drilling into Engineering. Each floor slab is a live intelligence node. HVAC load is rising. Floor 1 has an active alert.',
    insight: 'Neuro-Agent cluster on Floor 1 has escalated: CO₂ above comfort threshold.',
  },
  {
    step: 'floor',
    page: 'floor',
    title: 'Step 3 — Floor 1 Layout',
    body: 'Bird\'s-eye cross-section with ceiling removed. All rooms visible. Lab 1 is flagged red — the Neuro-Agent detected a CO₂ spike.',
    insight: 'Lab 1: CO₂ 1,185 ppm · 21 occupants · threshold breach imminent.',
  },
  {
    step: 'room',
    page: 'room',
    title: 'Step 4 — Lab 1 · Physical AI Agent',
    body: 'Inside Lab 1. The physical AI agent is sensing, inferring, and preparing to act. CO₂ approaching 1200 ppm limit.',
    insight: 'Agent reasoning: occupancy declining + CO₂ rising → recommend policy enforcement.',
  },
  {
    step: 'policy',
    page: 'room',
    title: 'Step 5 — Human-in-the-Loop',
    body: 'Admin describes intent in plain English. The system parses it into an IF/THEN rule and deploys it across both hardware and software systems.',
    insight: 'Policy compiled and dispatched to Neuro-Agent network.',
  },
  {
    step: 'agent',
    page: 'room',
    title: 'Step 6 — Agentic Software Execution',
    body: 'The AI Agent translates the policy into live actions across existing university software and hardware — no manual steps.',
    insight: 'Dispatching to: LMS Agent · Admin Portal Agent · Excel Agent · HVAC Agent · Door Control Agent · Facilities App Agent.',
  },
  {
    step: 'summary',
    page: null,
    title: 'Demo Complete',
    body: 'End-to-end: physical sensing → human intent → agentic execution across software + hardware. Zero manual steps. 18 seconds.',
    insight: 'Neuro-Orchestra: the agentic nervous system for the university of the future.',
  },
];

// ─── User Agent Console Panel ──────────────────────────────────────────────────
// Node positions are hand-tuned for a 900×580 SVG canvas

type NodeKind = 'user' | 'device' | 'data' | 'event' | 'agent' | 'system';

interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  icon: React.ReactNode;
  color: string;      // Tailwind ring/border color class
  bg: string;         // Tailwind bg class
  textColor: string;
}

interface GraphEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
  color?: string;
}

const USER_GRAPH_NODES: GraphNode[] = [
  // ── User ──
  {
    id: 'user',   kind: 'user',   label: 'Admin User',      sublabel: 'Dr. Sarah Chen · FM Lead',
    x: 450, y: 48,
    icon: <UserCircle className="w-5 h-5" />,
    color: 'ring-blue-400', bg: 'bg-blue-600', textColor: 'text-white',
  },

  // ── Physical AI agent devices ──
  {
    id: 'dev-lab1',  kind: 'device', label: 'Lab 1 Node',    sublabel: 'Floor 1 · Active',
    x: 110, y: 180,
    icon: <CircleDot className="w-4 h-4" />,
    color: 'ring-emerald-400', bg: 'bg-emerald-500', textColor: 'text-white',
  },
  {
    id: 'dev-hvac',  kind: 'device', label: 'HVAC Node',     sublabel: 'Zone 3-A · Running',
    x: 310, y: 180,
    icon: <Wind className="w-4 h-4" />,
    color: 'ring-cyan-400', bg: 'bg-cyan-500', textColor: 'text-white',
  },
  {
    id: 'dev-lobby', kind: 'device', label: 'Lobby Node',    sublabel: 'Ground · Active',
    x: 590, y: 180,
    icon: <CircleDot className="w-4 h-4" />,
    color: 'ring-emerald-400', bg: 'bg-emerald-500', textColor: 'text-white',
  },
  {
    id: 'dev-door',  kind: 'device', label: 'Door Node',     sublabel: 'Lab 1 Entry · Locked',
    x: 790, y: 180,
    icon: <Lock className="w-4 h-4" />,
    color: 'ring-slate-400', bg: 'bg-slate-500', textColor: 'text-white',
  },

  // ── Live data streams ──
  {
    id: 'data-co2',  kind: 'data', label: 'CO₂ Stream',     sublabel: '1,185 ppm',
    x: 110, y: 310,
    icon: <Wifi className="w-4 h-4" />,
    color: 'ring-red-300', bg: 'bg-red-50', textColor: 'text-red-700',
  },
  {
    id: 'data-temp', kind: 'data', label: 'Temp Stream',    sublabel: '24.1 °C',
    x: 260, y: 310,
    icon: <Thermometer className="w-4 h-4" />,
    color: 'ring-orange-300', bg: 'bg-orange-50', textColor: 'text-orange-700',
  },
  {
    id: 'data-occ',  kind: 'data', label: 'Occupancy',      sublabel: '21 people',
    x: 450, y: 310,
    icon: <Users className="w-4 h-4" />,
    color: 'ring-violet-300', bg: 'bg-violet-50', textColor: 'text-violet-700',
  },
  {
    id: 'data-access', kind: 'data', label: 'Access Log',   sublabel: 'Keycard events',
    x: 640, y: 310,
    icon: <Eye className="w-4 h-4" />,
    color: 'ring-slate-300', bg: 'bg-slate-50', textColor: 'text-slate-700',
  },
  {
    id: 'data-energy', kind: 'data', label: 'Energy',       sublabel: '348 kW total',
    x: 790, y: 310,
    icon: <Zap className="w-4 h-4" />,
    color: 'ring-yellow-300', bg: 'bg-yellow-50', textColor: 'text-yellow-700',
  },

  // ── Events / alerts ──
  {
    id: 'evt-co2',   kind: 'event', label: 'CO₂ Alert',     sublabel: 'Threshold breach',
    x: 180, y: 425,
    icon: <TriangleAlert className="w-4 h-4" />,
    color: 'ring-red-400', bg: 'bg-red-100', textColor: 'text-red-700',
  },
  {
    id: 'evt-occ',   kind: 'event', label: 'Occ. Decline',  sublabel: 'Detected by model',
    x: 450, y: 425,
    icon: <Activity className="w-4 h-4" />,
    color: 'ring-amber-400', bg: 'bg-amber-100', textColor: 'text-amber-700',
  },
  {
    id: 'evt-policy', kind: 'event', label: 'Policy Trigger', sublabel: 'IF/THEN compiled',
    x: 720, y: 425,
    icon: <ShieldCheck className="w-4 h-4" />,
    color: 'ring-blue-300', bg: 'bg-blue-50', textColor: 'text-blue-700',
  },

  // ── Agent swarm ──
  {
    id: 'swarm',    kind: 'agent', label: 'Agent Swarm',    sublabel: 'Orchestra dispatch',
    x: 450, y: 520,
    icon: <Bot className="w-5 h-5" />,
    color: 'ring-violet-500', bg: 'bg-gradient-to-br from-blue-600 to-violet-600', textColor: 'text-white',
  },
];

const USER_GRAPH_EDGES: GraphEdge[] = [
  // User → devices (access permissions)
  { from: 'user', to: 'dev-lab1',    label: 'can view',  color: '#60a5fa' },
  { from: 'user', to: 'dev-hvac',    label: 'can view',  color: '#60a5fa' },
  { from: 'user', to: 'dev-lobby',   label: 'can view',  color: '#60a5fa' },
  { from: 'user', to: 'dev-door',    label: 'can view',  color: '#60a5fa' },

  // Devices → data streams
  { from: 'dev-lab1',  to: 'data-co2',    color: '#6ee7b7' },
  { from: 'dev-lab1',  to: 'data-temp',   color: '#6ee7b7' },
  { from: 'dev-hvac',  to: 'data-temp',   color: '#67e8f9' },
  { from: 'dev-lobby', to: 'data-occ',    color: '#6ee7b7' },
  { from: 'dev-door',  to: 'data-access', color: '#94a3b8' },
  { from: 'dev-hvac',  to: 'data-energy', color: '#67e8f9' },

  // Data → events
  { from: 'data-co2',  to: 'evt-co2',    color: '#f87171' },
  { from: 'data-temp', to: 'evt-co2',    color: '#f87171', dashed: true },
  { from: 'data-occ',  to: 'evt-occ',    color: '#fbbf24' },
  { from: 'data-access', to: 'evt-policy', color: '#93c5fd', dashed: true },

  // Events → swarm
  { from: 'evt-co2',    to: 'swarm', color: '#f87171' },
  { from: 'evt-occ',    to: 'swarm', color: '#fbbf24' },
  { from: 'evt-policy', to: 'swarm', color: '#818cf8' },

  // User → swarm (direct NL command)
  { from: 'user', to: 'swarm', label: 'assign task', color: '#a78bfa', dashed: true },
];

// Downstream system targets (rendered below swarm node as small pills)
const SWARM_TARGETS = [
  { label: 'LMS Agent',                color: '#7c3aed' },
  { label: 'Excel / Data Agent',       color: '#059669' },
  { label: 'Admin Portal Agent',       color: '#2563eb' },
  { label: 'Filing Report Agent',      color: '#ea580c' },
  { label: 'HVAC Agent',               color: '#0891b2' },
  { label: 'Door Control Agent',       color: '#475569' },
  { label: 'Facilities App Agent',     color: '#d97706' },
];

const NODE_W = 110;
const NODE_H = 52;

function midpoint(ax: number, ay: number, bx: number, by: number) {
  return { mx: (ax + bx) / 2, my: (ay + by) / 2 };
}

const UserAgentPanel: React.FC<{
  onClose: () => void;
  onDispatch: (prompt: string) => void;
  agentRunning: boolean;
}> = ({ onClose, onDispatch, agentRunning }) => {
  const [prompt, setPrompt] = useState('');
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const nodeMap = useMemo(() => {
    const m: Record<string, GraphNode> = {};
    USER_GRAPH_NODES.forEach((n) => { m[n.id] = n; });
    return m;
  }, []);

  const getEdgePath = (edge: GraphEdge) => {
    const a = nodeMap[edge.from];
    const b = nodeMap[edge.to];
    if (!a || !b) return '';
    const ax = a.x + NODE_W / 2, ay = a.y + NODE_H / 2;
    const bx = b.x + NODE_W / 2, by = b.y + NODE_H / 2;
    // slight curve
    const { mx, my } = midpoint(ax, ay, bx, by);
    const cx = mx + (ay - by) * 0.12;
    const cy = my + (bx - ax) * 0.12;
    return `M ${ax} ${ay} Q ${cx} ${cy} ${bx} ${by}`;
  };

  const kindLabel: Record<NodeKind, string> = {
    user: 'User',
    device: 'Physical AI Agent Device',
    data: 'Live Data Stream',
    event: 'Detected Event',
    agent: 'Agent Swarm',
    system: 'Downstream System',
  };

  return (
    <div className="absolute inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center">
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 w-[1200px] max-h-[96vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-4 flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
            <UserCircle className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-base leading-tight">Dr. Sarah Chen</p>
            <p className="text-blue-200 text-xs">Facilities Manager · Engineering Building · Admin access</p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-[11px] bg-white/20 text-white px-3 py-1 rounded-full font-medium">Agent Console</span>
            <button onClick={onClose} className="text-white/70 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left: graph */}
          <div className="flex-1 min-w-0 overflow-auto p-4">
            <p className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold mb-3">
              Your Access Map — Resources · Events · Agent Actions
            </p>

            {/* SVG graph canvas */}
            <div className="relative" style={{ width: 900, height: 610 }}>
              <svg
                width={900}
                height={610}
                className="absolute inset-0 pointer-events-none"
                style={{ overflow: 'visible' }}
              >
                <defs>
                  <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="#94a3b8" />
                  </marker>
                  <marker id="arrow-blue" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="#60a5fa" />
                  </marker>
                  <marker id="arrow-red" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="#f87171" />
                  </marker>
                  <marker id="arrow-violet" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="#a78bfa" />
                  </marker>
                </defs>

                {USER_GRAPH_EDGES.map((edge, i) => {
                  const a = nodeMap[edge.from];
                  const b = nodeMap[edge.to];
                  if (!a || !b) return null;
                  const d = getEdgePath(edge);
                  const isHovered = hoveredNode === edge.from || hoveredNode === edge.to;
                  const strokeColor = edge.color ?? '#94a3b8';
                  // label midpoint
                  const ax = a.x + NODE_W / 2, ay = a.y + NODE_H / 2;
                  const bx = b.x + NODE_W / 2, by = b.y + NODE_H / 2;
                  const lx = (ax + bx) / 2, ly = (ay + by) / 2;

                  return (
                    <g key={i}>
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={isHovered ? 2.2 : 1.4}
                        strokeDasharray={edge.dashed ? '5 4' : undefined}
                        opacity={isHovered ? 1 : 0.55}
                        markerEnd="url(#arrow)"
                        style={{ transition: 'stroke-width 0.15s, opacity 0.15s' }}
                      />
                      {edge.label && (
                        <text x={lx} y={ly - 4} textAnchor="middle" fontSize={9} fill={strokeColor} opacity={0.9} fontWeight="600">
                          {edge.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Nodes */}
              {USER_GRAPH_NODES.map((node) => (
                <div
                  key={node.id}
                  className={`absolute rounded-xl border-2 shadow-sm cursor-default transition-all select-none
                    ${hoveredNode === node.id ? 'scale-105 shadow-lg z-10' : 'z-0'}
                    ${node.kind === 'agent' ? 'ring-2 ring-violet-400/50' : ''}
                  `}
                  style={{
                    left: node.x, top: node.y,
                    width: NODE_W, height: NODE_H,
                    borderColor: hoveredNode === node.id ? '#6366f1' : '#e2e8f0',
                  }}
                  onMouseEnter={() => setHoveredNode(node.id)}
                  onMouseLeave={() => setHoveredNode(null)}
                >
                  <div className={`flex items-center gap-1.5 h-full px-2.5 rounded-[10px] ${node.bg.startsWith('bg-gradient') ? node.bg : node.bg}`}>
                    <div className={`shrink-0 ${node.textColor}`}>{node.icon}</div>
                    <div className="min-w-0">
                      <p className={`text-[11px] font-bold leading-tight truncate ${node.textColor}`}>{node.label}</p>
                      {node.sublabel && <p className={`text-[9px] leading-tight truncate opacity-75 ${node.textColor}`}>{node.sublabel}</p>}
                    </div>
                  </div>
                </div>
              ))}

              {/* Swarm output pills (below the swarm node) */}
              <div className="absolute flex flex-wrap gap-1.5 justify-center" style={{ left: 260, top: 584, width: 380 }}>
                {SWARM_TARGETS.map((t) => (
                  <span
                    key={t.label}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                    style={{ color: t.color, borderColor: t.color + '55', background: t.color + '12' }}
                  >
                    {t.label}
                  </span>
                ))}
              </div>

              {/* Legend */}
              <div className="absolute bottom-0 right-0 flex flex-col gap-1 text-[9px] text-slate-400">
                {([
                  ['Physical AI Agent Device', '#10b981'],
                  ['Live Data Stream',         '#94a3b8'],
                  ['Detected Event',           '#f59e0b'],
                  ['Agent Swarm Dispatch',     '#7c3aed'],
                  ['User Access',              '#60a5fa'],
                ] as [string, string][]).map(([label, color]) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <span className="w-5 h-px inline-block" style={{ background: color }} />
                    {label}
                  </div>
                ))}
              </div>
            </div>

            {/* Hover tooltip */}
            {hoveredNode && (() => {
              const n = nodeMap[hoveredNode];
              return (
                <div className="mt-1 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">{n.label}</span>
                  {n.sublabel && <span className="ml-2 text-slate-400">{n.sublabel}</span>}
                  <span className="ml-3 px-1.5 py-0.5 bg-slate-100 rounded text-[10px]">{kindLabel[n.kind]}</span>
                </div>
              );
            })()}
          </div>

          {/* Right: NL command + access summary */}
          <div className="w-72 shrink-0 border-l border-slate-100 flex flex-col p-4 gap-4 overflow-y-auto">
            {/* Access permissions */}
            <div>
              <p className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold mb-2">Your Access</p>
              <ul className="space-y-1.5">
                {[
                  { icon: <Eye className="w-3.5 h-3.5 text-blue-500" />,      label: 'View all sensor streams',       ok: true  },
                  { icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />, label: 'Receive CO₂ / safety alerts', ok: true  },
                  { icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />, label: 'Deploy room policies',        ok: true  },
                  { icon: <Bot className="w-3.5 h-3.5 text-violet-500" />,     label: 'Dispatch agent swarm',           ok: true  },
                  { icon: <Database className="w-3.5 h-3.5 text-slate-400" />, label: 'Export audit logs',              ok: true  },
                  { icon: <Flame className="w-3.5 h-3.5 text-red-400" />,      label: 'Fire suppression override',      ok: false },
                ].map((row, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    {row.icon}
                    <span className={row.ok ? 'text-slate-700' : 'text-slate-400 line-through'}>{row.label}</span>
                    {row.ok
                      ? <CheckCircle2 className="w-3 h-3 text-emerald-400 ml-auto shrink-0" />
                      : <span className="ml-auto text-[10px] text-slate-300">no access</span>
                    }
                  </li>
                ))}
              </ul>
            </div>

            {/* Live feed */}
            <div>
              <p className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold mb-2">Live Feed</p>
              <ul className="space-y-1.5 text-[11px]">
                {[
                  { time: '08:41', text: 'Lab 1 CO₂ → 1,185 ppm',           color: 'text-red-600' },
                  { time: '08:39', text: 'HVAC zone 3-A ventilation at 72%', color: 'text-cyan-600' },
                  { time: '08:35', text: 'Occupancy declining: 21 → 18',     color: 'text-amber-600' },
                  { time: '08:30', text: 'Keycard access: 3 entries Lab 1',  color: 'text-slate-500' },
                  { time: '08:21', text: 'Energy peak: 348 kW Engineering',  color: 'text-yellow-600' },
                ].map((item, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-slate-300 shrink-0">{item.time}</span>
                    <span className={item.color}>{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* NL dispatch */}
            <div className="flex-1 flex flex-col">
              <p className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold mb-2">Assign Task to Agent Swarm</p>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (prompt.trim()) { onDispatch(prompt); onClose(); }
                  }
                }}
                rows={4}
                placeholder="e.g. Increase HVAC ventilation in Lab 1 and lock door access until CO₂ drops below 900 ppm…"
                className="flex-1 text-xs rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-slate-800 resize-none focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
              <button
                onClick={() => { if (prompt.trim()) { onDispatch(prompt); onClose(); } }}
                disabled={agentRunning || !prompt.trim()}
                className="mt-2 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-bold hover:opacity-90 disabled:opacity-40 transition shadow-sm"
              >
                {agentRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                Dispatch Swarm
              </button>
              <p className="mt-1.5 text-[10px] text-slate-400 text-center">
                Orchestra will route across all accessible systems
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── App ───────────────────────────────────────────────────────────────────────
const App: React.FC = () => {
  const [page, setPage] = useState<Page>('campus');
  const [guidedMode, setGuidedMode] = useState(false);
  const [guidedStepIdx, setGuidedStepIdx] = useState(0);
  const [showSummary, setShowSummary] = useState(false);

  const [selectedBuilding, setSelectedBuilding] = useState<string | null>('engineering');
  const [selectedFloor, setSelectedFloor] = useState<string | null>('floor-1');
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);

  const [policyPrompt, setPolicyPrompt] = useState(INITIAL_POLICY);
  const [policyDeployed, setPolicyDeployed] = useState(false);

  // ── User Agent Console ──
  const [userPanelOpen, setUserPanelOpen] = useState(false);

  // ── Floating AI Agent panel ──
  const [agentOpen, setAgentOpen] = useState(false);
  const [agentPrompt, setAgentPrompt] = useState('');
  const [agentRunning, setAgentRunning] = useState(false);
  const [agentLog, setAgentLog] = useState<Array<{ targetId: string; action: string; done: boolean }>>([]);
  const agentLogRef = useRef<HTMLDivElement>(null);
  const agentDrag  = useDraggable({ x: window.innerWidth  - 432, y: window.innerHeight - 560 });
  const guidedDrag = useDraggable({ x: 32, y: 80 });

  // ── Campus-level stats ──
  const [campusStats, setCampusStats] = useState<CampusStats>({
    totalOccupancy: 1243, activeBuildings: 8, avgCo2: 812, avgTemp: 22.4, alertCount: 2, energyKw: 348,
  });
  // ── Building-level stats ──
  const [buildingStats, setBuildingStats] = useState<BuildingStats>({
    totalOccupancy: 187, floorsActive: 3, avgCo2: 1021, avgTemp: 23.8, elevatorStatus: 'Operational', hvacLoad: 72,
  });
  // ── Floor-level stats ──
  const [floorStats, setFloorStats] = useState<FloorStats>({
    occupancy: 64, roomsActive: 4, avgCo2: 1085, avgTemp: 24.2, noiseLevel: 51, lightingLevel: 88,
  });
  // ── Room-level stats ──
  const [roomStats, setRoomStats] = useState({
    occupancyEstimate: 21, temperature: 24.1, co2: 1185, humidity: 49, noise: 53,
    ventilationLevel: 3, availability: 'AVAILABLE' as 'AVAILABLE' | 'NOT AVAILABLE',
  });

  const [actions, setActions] = useState<string[]>([
    'Monitoring Lab 1 telemetry baseline.',
    'Awaiting admin policy intent.',
  ]);

  const policyPreview = useMemo(() => toIfThen(policyPrompt), [policyPrompt]);

  // Fluctuate all stats every 3 s
  useEffect(() => {
    const interval = setInterval(() => {
      setCampusStats((prev) => ({
        ...prev,
        totalOccupancy: driftInt(prev.totalOccupancy, 30, 800, 1600),
        avgCo2: driftInt(prev.avgCo2, 40, 650, 1100),
        avgTemp: drift(prev.avgTemp, 0.4, 20, 26),
        energyKw: driftInt(prev.energyKw, 18, 200, 500),
        alertCount: driftInt(prev.alertCount, 1, 0, 6),
      }));
      setBuildingStats((prev) => ({
        ...prev,
        totalOccupancy: driftInt(prev.totalOccupancy, 10, 80, 300),
        avgCo2: driftInt(prev.avgCo2, 60, 700, 1300),
        avgTemp: drift(prev.avgTemp, 0.5, 20, 27),
        hvacLoad: driftInt(prev.hvacLoad, 5, 40, 100),
      }));
      setFloorStats((prev) => ({
        ...prev,
        occupancy: driftInt(prev.occupancy, 6, 10, 100),
        avgCo2: driftInt(prev.avgCo2, 70, 700, 1400),
        avgTemp: drift(prev.avgTemp, 0.5, 20, 27),
        noiseLevel: driftInt(prev.noiseLevel, 4, 35, 75),
        lightingLevel: driftInt(prev.lightingLevel, 3, 60, 100),
      }));
      setRoomStats((prev) => ({
        ...prev,
        occupancyEstimate: driftInt(prev.occupancyEstimate, 4, 0, 38),
        temperature: drift(prev.temperature, 0.8, 20, 27),
        co2: driftInt(prev.co2, 120, 650, 1500),
        humidity: driftInt(prev.humidity, 3, 30, 70),
        noise: driftInt(prev.noise, 4, 38, 75),
      }));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // ── Deploy policy (room page) ──
  const deployPolicy = () => {
    setPolicyDeployed(true);
    setRoomStats((prev) => ({ ...prev, ventilationLevel: 1, availability: 'NOT AVAILABLE', co2: Math.max(prev.co2, 1240) }));
    setActions((prev) => [
      'Policy deployed campus-wide from natural language prompt.',
      'Marked room availability: NOT AVAILABLE.',
      'Reduced ventilation to Level 1 during vacancy window.',
      ...prev,
    ].slice(0, 6));
  };

  // ── AI Agent dispatch ──
  const runAgentDispatch = (prompt: string) => {
    if (!prompt.trim() || agentRunning) return;
    setAgentRunning(true);
    setAgentLog([]);
    const plan = getDispatchPlan(prompt);
    plan.forEach(({ targetId, action, delay }) => {
      setTimeout(() => {
        setAgentLog((prev) => [...prev, { targetId, action, done: false }]);
        setTimeout(() => {
          setAgentLog((prev) => prev.map((l) => l.targetId === targetId && !l.done ? { ...l, done: true } : l));
        }, 900);
      }, delay);
    });
    const totalTime = plan[plan.length - 1].delay + 1400;
    setTimeout(() => {
      setAgentRunning(false);
      setActions((prev) => [
        `AI Agent executed: "${prompt.slice(0, 60)}${prompt.length > 60 ? '…' : ''}"`,
        `${plan.length} systems updated autonomously.`,
        ...prev,
      ].slice(0, 6));
    }, totalTime);
  };

  // Auto-scroll agent log
  useEffect(() => {
    if (agentLogRef.current) {
      agentLogRef.current.scrollTop = agentLogRef.current.scrollHeight;
    }
  }, [agentLog]);

  // ── Guided demo (manual-pace) ──
  const guidedStepConfig = guidedMode ? GUIDED_STEPS[guidedStepIdx] : null;

  const runGuidedDemo = () => {
    setGuidedMode(true);
    setShowSummary(false);
    setPolicyPrompt(INITIAL_POLICY);
    setPolicyDeployed(false);
    setAgentLog([]);
    setGuidedStepIdx(0);
    setPage('campus');
  };

  const guidedNext = () => {
    const nextIdx = guidedStepIdx + 1;
    if (nextIdx >= GUIDED_STEPS.length) {
      setShowSummary(true);
      setGuidedMode(false);
      return;
    }
    const next = GUIDED_STEPS[nextIdx];
    setGuidedStepIdx(nextIdx);
    if (next.page) setPage(next.page);

    // Auto-fire actions for specific steps
    if (next.step === 'policy') deployPolicy();
    if (next.step === 'agent') {
      setAgentOpen(true);
      setAgentPrompt(INITIAL_POLICY);
      setTimeout(() => runAgentDispatch(INITIAL_POLICY), 600);
    }
  };

  const exitGuided = () => {
    setGuidedMode(false);
    setGuidedStepIdx(0);
  };

  const handleSelectBuilding = (id: string) => {
    setSelectedBuilding(id);
    if (id === 'engineering') setPage('building');
  };
  const handleSelectFloor = (id: string) => {
    setSelectedFloor(id);
    if (id === 'floor-1') setPage('floor');
  };
  const handleSelectRoom = (id: string) => {
    setSelectedRoom(id);
    if (id === 'lab-1') setPage('room');
  };

  const navButton = (target: Page, label: string) => (
    <button
      onClick={() => setPage(target)}
      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
        page === target
          ? 'border-blue-500 bg-blue-50 text-blue-700'
          : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  );

  const sceneLevel = page === 'room' ? 'room' : page;

  const roomStatuses = [
    { id: 'lab-1',      occupancy: 'High'   as const, co2: roomStats.co2, availability: roomStats.availability, alert: true },
    { id: 'lab-2',      occupancy: 'Medium' as const, co2: 980,  availability: 'Available' },
    { id: 'theatre-1',  occupancy: 'Low'    as const, co2: 760,  availability: 'Available' },
    { id: 'theatre-2',  occupancy: 'Medium' as const, co2: 850,  availability: 'Available' },
    { id: 'study-room', occupancy: 'Low'    as const, co2: 720,  availability: 'Available' },
    { id: 'corridor',   occupancy: 'Medium' as const, co2: 810,  availability: 'Monitoring' },
  ];

  // ─── Side panel ───────────────────────────────────────────────────────────────
  const renderSidePanel = () => {
    if (page === 'campus') return (
      <>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Building2 className="w-4 h-4 text-blue-500" />
            <h3 className="font-semibold text-sm text-slate-800">Campus Overview</h3>
            <span className="ml-auto text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium">Live</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <StatCell label="Total Occupancy" value={`${campusStats.totalOccupancy.toLocaleString()} people`} />
            <StatCell label="Active Buildings" value={`${campusStats.activeBuildings} / 9`} />
            <StatCell label="Avg CO₂" value={`${campusStats.avgCo2} ppm`} warn={campusStats.avgCo2 > 900} />
            <StatCell label="Avg Temperature" value={`${campusStats.avgTemp}°C`} />
            <StatCell label="Energy Load" value={`${campusStats.energyKw} kW`} />
            <StatCell label="Active Alerts" value={`${campusStats.alertCount}`} warn={campusStats.alertCount > 0} />
          </div>
          <div className="mt-3 rounded-lg bg-blue-50 border border-blue-100 p-2.5 text-xs text-blue-700">
            <p className="font-medium mb-1">AI Insight</p>
            <p className="text-blue-600">Engineering building showing elevated CO₂ trend across multiple floors. Neuro-Agent cluster escalating.</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex-1 overflow-auto">
          <h3 className="font-semibold text-sm text-slate-800 mb-3">Building Status</h3>
          <ul className="space-y-2 text-xs">
            {[
              { name: 'Engineering',    occ: 187, status: 'Alert',   color: 'text-red-600 bg-red-50 border-red-200' },
              { name: 'Library',        occ: 203, status: 'Normal',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Student Center', occ: 312, status: 'Normal',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Admin',          occ: 94,  status: 'Normal',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Gym',            occ: 145, status: 'Busy',    color: 'text-amber-700 bg-amber-50 border-amber-200' },
              { name: 'Research Lab',   occ: 68,  status: 'Normal',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Arts Center',    occ: 87,  status: 'Normal',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Health Centre',  occ: 52,  status: 'Normal',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Cafeteria',      occ: 231, status: 'Busy',    color: 'text-amber-700 bg-amber-50 border-amber-200' },
            ].map((b) => (
              <li key={b.name} className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-700 font-medium">{b.name}</span>
                <span className="text-slate-400 mr-auto ml-2">{b.occ} ppl</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${b.color}`}>{b.status}</span>
              </li>
            ))}
          </ul>
        </div>
      </>
    );

    if (page === 'building') return (
      <>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Layers className="w-4 h-4 text-blue-500" />
            <h3 className="font-semibold text-sm text-slate-800">Engineering Building</h3>
            <span className="ml-auto text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium border border-red-200">Alert</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <StatCell label="Total Occupancy" value={`${buildingStats.totalOccupancy} people`} />
            <StatCell label="Floors Active" value={`${buildingStats.floorsActive} / 3`} />
            <StatCell label="Avg CO₂" value={`${buildingStats.avgCo2} ppm`} warn={buildingStats.avgCo2 > 1000} />
            <StatCell label="Avg Temperature" value={`${buildingStats.avgTemp}°C`} />
            <StatCell label="HVAC Load" value={`${buildingStats.hvacLoad}%`} warn={buildingStats.hvacLoad > 85} />
            <StatCell label="Elevator" value={buildingStats.elevatorStatus} />
          </div>
          <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs">
            <p className="font-medium text-amber-700 mb-1">Floor Summary</p>
            <ul className="space-y-1 text-slate-600">
              <li className="flex justify-between"><span>Floor 1</span><span className="text-red-600 font-medium">CO₂ elevated · Lab 1 alert</span></li>
              <li className="flex justify-between"><span>Floor 2</span><span className="text-slate-500">Normal operations</span></li>
              <li className="flex justify-between"><span>Floor 3</span><span className="text-slate-500">Low occupancy</span></li>
            </ul>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex-1 overflow-auto">
          <h3 className="font-semibold text-sm text-slate-800 mb-3">Building Systems</h3>
          <ul className="space-y-2.5 text-xs text-slate-600">
            <SystemRow icon={<Wind className="w-3.5 h-3.5 text-cyan-500" />} label="HVAC System" value="Running · 3 zones active" />
            <SystemRow icon={<Activity className="w-3.5 h-3.5 text-blue-500" />} label="Neuro-Agents" value="14 online · 0 offline" />
            <SystemRow icon={<Thermometer className="w-3.5 h-3.5 text-orange-500" />} label="Fire Safety" value="All sensors nominal" />
            <SystemRow icon={<Users className="w-3.5 h-3.5 text-emerald-500" />} label="Access Control" value="2 restricted areas" />
            <SystemRow icon={<ShieldCheck className="w-3.5 h-3.5 text-violet-500" />} label="Security" value="Cameras active · 0 events" />
          </ul>
          <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            Click a floor slab in the 3D view to inspect the room layout.
          </div>
        </div>
      </>
    );

    if (page === 'floor') return (
      <>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Layers className="w-4 h-4 text-blue-500" />
            <h3 className="font-semibold text-sm text-slate-800">Floor 1 · Engineering</h3>
            <span className="ml-auto text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium border border-amber-200">Monitoring</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <StatCell label="Occupancy" value={`${floorStats.occupancy} people`} />
            <StatCell label="Rooms Active" value={`${floorStats.roomsActive} / 6`} />
            <StatCell label="Avg CO₂" value={`${floorStats.avgCo2} ppm`} warn={floorStats.avgCo2 > 1000} />
            <StatCell label="Avg Temperature" value={`${floorStats.avgTemp}°C`} />
            <StatCell label="Noise Level" value={`${floorStats.noiseLevel} dB`} />
            <StatCell label="Lighting" value={`${floorStats.lightingLevel}%`} />
          </div>
          <div className="mt-3 rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs">
            <div className="flex items-center gap-1.5 mb-1">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
              <p className="font-medium text-red-700">Neuro-Agent Alert</p>
            </div>
            <p className="text-red-600">Lab 1 CO₂ {roomStats.co2} ppm · Threshold breach imminent · Agent escalating to admin</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex-1 overflow-auto">
          <h3 className="font-semibold text-sm text-slate-800 mb-3">Room Status</h3>
          <ul className="space-y-2 text-xs">
            {[
              { name: 'Lab 1',      occ: 'High',   co2: roomStats.co2, status: 'Alert',      color: 'text-red-600 bg-red-50 border-red-200' },
              { name: 'Lab 2',      occ: 'Medium', co2: 980,           status: 'Available',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Theatre 1',  occ: 'Low',    co2: 760,           status: 'Available',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Theatre 2',  occ: 'Medium', co2: 850,           status: 'Available',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Study Room', occ: 'Low',    co2: 720,           status: 'Available',  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { name: 'Corridor',   occ: 'Medium', co2: 810,           status: 'Monitoring', color: 'text-amber-700 bg-amber-50 border-amber-200' },
            ].map((r) => (
              <li key={r.name} className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between mb-0.5">
                  <span className="font-medium text-slate-700">{r.name}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${r.color}`}>{r.status}</span>
                </div>
                <div className="text-slate-400 flex gap-3">
                  <span>Occ: {r.occ}</span>
                  <span>CO₂: {r.co2} ppm</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            Click Lab 1 in the 3D view to enter the room.
          </div>
        </div>
      </>
    );

    // Room page
    return (
      <>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <h3 className="font-semibold text-sm mb-3 text-slate-800">Live Room Telemetry · Lab 1</h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <StatCell label="Occupancy" value={`${roomStats.occupancyEstimate} people`} />
            <StatCell label="Temperature" value={`${roomStats.temperature}°C`} />
            <StatCell label="CO₂" value={`${roomStats.co2} ppm`} warn={roomStats.co2 > 1200} />
            <StatCell label="Humidity" value={`${roomStats.humidity}%`} />
            <StatCell label="Noise" value={`${roomStats.noise} dB`} />
            <StatCell label="Ventilation" value={`Level ${roomStats.ventilationLevel}`} />
          </div>
          <div className="mt-3 text-xs flex items-center gap-2">
            <span className="text-slate-500">Availability:</span>
            <span className={`font-semibold px-2 py-0.5 rounded-full text-[11px] ${
              roomStats.availability === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}>{roomStats.availability}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex-1 min-h-0 overflow-y-auto shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm text-slate-800">Admin Policy Control</h3>
            {policyDeployed
              ? <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 font-medium">Deployed</span>
              : <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 font-medium">Draft</span>}
          </div>
          <textarea
            value={policyPrompt}
            onChange={(e) => setPolicyPrompt(e.target.value)}
            className="w-full h-20 text-xs rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-800 resize-none focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
          <button
            onClick={deployPolicy}
            className="mt-2 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition shadow-sm"
          >
            Deploy Policy
          </button>

          <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs">
            <p className="text-amber-700 font-medium mb-1.5">Structured Rule Preview</p>
            <p className="text-slate-700"><span className="font-bold text-amber-600">IF</span> {policyPreview.ifPart}</p>
            <p className="mt-1 text-slate-700"><span className="font-bold text-blue-600">THEN</span> {policyPreview.thenPart}</p>
          </div>

          <div className="mt-3">
            <p className="text-xs font-semibold mb-2 text-slate-700">Recent Actions</p>
            <ul className="space-y-1.5 text-xs text-slate-600">
              {actions.map((a, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-blue-400 mt-0.5">•</span> {a}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Policy source: Admin plain-English intent
            </p>
          </div>
        </div>
      </>
    );
  };

  // ─── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="h-screen bg-slate-100 text-slate-900 flex flex-col font-sans">
      {/* Header */}
      <header className="shrink-0 px-6 py-3 border-b border-slate-200 bg-white shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-blue-100 border border-blue-200">
            <Brain className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">NeuroOrchestra</h1>
            <p className="text-[10px] uppercase tracking-[0.22em] text-blue-500 font-medium">Autonomous Physical AI for Campus Operations</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {navButton('campus', 'Campus')}
          {navButton('building', 'Building')}
          {navButton('floor', 'Floor')}
          {navButton('room', 'Room 3D')}
          {!guidedMode ? (
            <button onClick={runGuidedDemo} title="Run Guided Demo" className="ml-2 p-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white transition shadow-sm flex items-center justify-center">
              <Play className="w-4 h-4" />
            </button>
          ) : (
            <button onClick={exitGuided} className="ml-2 px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm font-medium flex items-center gap-2 transition">
              <X className="w-4 h-4" /> Exit Demo
            </button>
          )}
          <button
            onClick={() => setUserPanelOpen(true)}
            title="User Agent Console"
            className="ml-1 p-2.5 rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white hover:opacity-90 transition shadow-sm flex items-center justify-center"
          >
            <UserCircle className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0 grid grid-cols-12 gap-4 p-4">
        {/* Main 3D viewport */}
        <section className="col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden relative shadow-sm">
          {/* Stage label */}
          <div className="absolute bottom-3 left-3 z-20 text-[10px] uppercase tracking-widest text-slate-400 font-medium pointer-events-none bg-white/70 px-2 py-1 rounded backdrop-blur-sm">
            {page === 'campus'   && "Campus · Bird's-eye 3D"}
            {page === 'building' && 'Engineering Building · Floor Select'}
            {page === 'floor'    && 'Floor 1 · Room Layout — Click Lab 1'}
            {page === 'room'     && 'Lab 1 · Physical AI Agent View'}
          </div>

          {page !== 'room' && (
            <NeuroOrchestraScene
              level={sceneLevel as 'campus' | 'building' | 'floor'}
              selectedBuilding={selectedBuilding}
              selectedFloor={selectedFloor}
              selectedRoom={selectedRoom}
              onSelectBuilding={handleSelectBuilding}
              onSelectFloor={handleSelectFloor}
              onSelectRoom={handleSelectRoom}
              roomStatuses={roomStatuses}
            />
          )}

          {page === 'room' && (
            <div className="h-full relative">
              <LabRoomScene co2={roomStats.co2} ventilationLevel={roomStats.ventilationLevel} availability={roomStats.availability} />
              <div className="absolute left-4 bottom-4 bg-white/90 border border-slate-200 rounded-xl p-3 text-xs shadow-md backdrop-blur-sm">
                <p className="font-semibold mb-1 text-slate-800">AI Agent Reasoning</p>
                <ul className="space-y-1 text-slate-600">
                  <li>1. Node signals CO₂ trend above comfort threshold.</li>
                  <li>2. Room occupancy model indicates decline in activity.</li>
                  <li>3. Policy engine evaluates IF/THEN safety rule.</li>
                  <li>4. Physical actions dispatched to HVAC + availability service.</li>
                </ul>
              </div>
            </div>
          )}

          {/* ── Floating AI Agent Button ── */}
          <button
            onClick={() => setAgentOpen((o) => !o)}
            className={`absolute bottom-4 right-4 z-30 flex items-center gap-2 px-4 py-2.5 rounded-2xl shadow-lg font-semibold text-sm transition-all ${
              agentOpen
                ? 'bg-blue-700 text-white'
                : 'bg-gradient-to-br from-blue-600 to-violet-600 text-white hover:shadow-blue-300'
            }`}
            style={{ boxShadow: agentOpen ? undefined : '0 0 0 3px rgba(139,92,246,0.25), 0 4px 24px rgba(99,102,241,0.4)' }}
          >
            <Bot className="w-4 h-4" />
            AI Agent
            {agentRunning && <Loader2 className="w-3.5 h-3.5 animate-spin ml-0.5" />}
          </button>
        </section>

        {/* Right sidebar */}
        <aside className="col-span-4 flex flex-col gap-4 min-h-0 overflow-hidden">
          {renderSidePanel()}
        </aside>
      </main>

      {/* ── Guided Demo Overlay (manual-pace, draggable) ── */}
      {guidedMode && guidedStepConfig && (
        <div className="absolute inset-0 pointer-events-none z-30">
          <div
            className="absolute pointer-events-auto"
            style={{ left: guidedDrag.pos.x, top: guidedDrag.pos.y }}
          >
            <div className="bg-blue-600 text-white rounded-2xl shadow-2xl w-80 p-4 border border-blue-500 select-none">
              <div className="flex items-center gap-2 mb-2 cursor-grab active:cursor-grabbing" onMouseDown={guidedDrag.onMouseDown}>
                <Sparkles className="w-4 h-4 text-blue-200" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-blue-200">
                  {guidedStepIdx + 1} / {GUIDED_STEPS.length}
                </span>
              </div>
              <p className="font-bold text-sm mb-1">{guidedStepConfig.title}</p>
              <p className="text-blue-100 text-xs leading-relaxed mb-3">{guidedStepConfig.body}</p>
              <div className="bg-blue-500/40 rounded-lg p-2 text-xs text-blue-100 mb-3 border border-blue-400/40">
                <Zap className="w-3 h-3 inline mr-1 text-yellow-300" />
                {guidedStepConfig.insight}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={guidedNext}
                  className="flex-1 py-2 rounded-xl bg-white text-blue-700 text-sm font-bold hover:bg-blue-50 transition"
                >
                  {guidedStepIdx + 1 >= GUIDED_STEPS.length ? 'Finish' : 'Next →'}
                </button>
                <button onClick={exitGuided} className="px-3 py-2 rounded-xl bg-blue-500/40 text-blue-100 text-xs hover:bg-blue-500/60 transition">
                  Skip
                </button>
              </div>
              {/* Progress dots */}
              <div className="flex gap-1 mt-3 justify-center">
                {GUIDED_STEPS.map((_, i) => (
                  <div key={i} className={`h-1.5 rounded-full transition-all ${i === guidedStepIdx ? 'w-5 bg-white' : 'w-1.5 bg-blue-400/50'}`} />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── AI Agent Floating Panel (draggable) ── */}
      {agentOpen && (
        <div
          className="absolute z-40 w-[460px] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden select-none"
          style={{ left: agentDrag.pos.x, top: agentDrag.pos.y, maxHeight: '80vh' }}
        >
          {/* Header — drag handle */}
          <div
            className="bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-3 flex items-center gap-2 cursor-grab active:cursor-grabbing"
            onMouseDown={agentDrag.onMouseDown}
          >
            <Bot className="w-4 h-4 text-white" />
            <p className="text-white font-bold text-sm flex-1">Orchestra</p>
            <span className="text-[10px] bg-white/20 text-white px-2 py-0.5 rounded-full font-medium">Agent Swarm</span>
            <button onClick={() => setAgentOpen(false)} className="text-white/70 hover:text-white ml-1"><X className="w-4 h-4" /></button>
          </div>

          {/* Escalation flow narrative */}
          <div className="px-4 pt-3 pb-1">
            <p className="text-[10px] text-slate-400 leading-relaxed">
              Physical agent senses → autonomous routine actions → <span className="text-blue-600 font-semibold">escalates to human</span> → human assigns task → <span className="text-violet-600 font-semibold">agent swarm executes</span> on existing systems
            </p>
          </div>

          {/* System targets */}
          <div className="px-4 pt-1 pb-2">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-2">Agent Swarm — Connected Systems</p>
            <div className="flex flex-wrap gap-1.5">
              {DISPATCH_TARGETS.map((t) => {
                const log = agentLog.find((l) => l.targetId === t.id);
                return (
                  <div key={t.id} className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition-all ${
                    log?.done ? 'bg-emerald-50 border-emerald-300 text-emerald-700' :
                    log && !log.done ? 'bg-blue-50 border-blue-300 text-blue-700 animate-pulse' :
                    t.color
                  }`}>
                    {log?.done ? <CheckCircle2 className="w-3 h-3" /> : log ? <Loader2 className="w-3 h-3 animate-spin" /> : t.icon}
                    {t.label}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action log */}
          <div
            ref={agentLogRef}
            className="px-4 py-3 space-y-2.5 min-h-[220px] bg-slate-50 mx-4 rounded-xl border border-slate-100 mb-2"
          >
            {agentLog.length === 0 && (
              <p className="text-xs text-slate-400 italic pt-2">Assign a task below. Orchestra will dispatch the agent swarm across all connected software and hardware systems.</p>
            )}
            {agentLog.map((l, i) => {
              const target = DISPATCH_TARGETS.find((t) => t.id === l.targetId);
              return (
                <div key={i} className={`flex items-start gap-2 text-xs transition-all ${l.done ? 'opacity-100' : 'opacity-70'}`}>
                  <div className={`mt-0.5 shrink-0 ${l.done ? 'text-emerald-500' : 'text-blue-400'}`}>
                    {l.done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-600">{target?.label ?? l.targetId}</span>
                    <span className="text-slate-400 mx-1">→</span>
                    <span className="text-slate-600">{l.action}</span>
                  </div>
                </div>
              );
            })}
            {!agentRunning && agentLog.length > 0 && (
              <div className="pt-1 text-xs text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> All systems updated. Zero manual steps required.
              </div>
            )}
          </div>

          {/* Input */}
          <div className="px-4 pb-4 pt-1">
            <div className="flex gap-2">
              <textarea
                value={agentPrompt}
                onChange={(e) => setAgentPrompt(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runAgentDispatch(agentPrompt); } }}
                placeholder="e.g. Lock Lab 1 and cancel all LMS bookings for 2 hours…"
                rows={4}
                className="flex-1 text-xs rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800 resize-none focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
              <button
                onClick={() => runAgentDispatch(agentPrompt)}
                disabled={agentRunning || !agentPrompt.trim()}
                className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white transition flex items-center"
              >
                {agentRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-[10px] text-slate-400 text-center">
              Dispatches to LMS · Admin Portal · Excel · HVAC · Door Control · Facilities App
            </p>
          </div>
        </div>
      )}

      {/* ── User Agent Console ── */}
      {userPanelOpen && (
        <UserAgentPanel
          onClose={() => setUserPanelOpen(false)}
          onDispatch={(p) => { setAgentPrompt(p); setAgentOpen(true); runAgentDispatch(p); }}
          agentRunning={agentRunning}
        />
      )}

      {/* ── Summary Modal ── */}
      {showSummary && (
        <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="w-[560px] rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Demo Complete</h3>
                <p className="text-sm text-slate-500 mt-0.5">End-to-end agentic orchestration validated</p>
              </div>
              <button onClick={() => setShowSummary(false)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>

            <ul className="text-sm text-slate-700 space-y-3 mb-5">
              <li className="flex gap-2"><ChevronRight className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" /> Engineering building risk surfaced from distributed Neuro-Agent network.</li>
              <li className="flex gap-2"><ChevronRight className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" /> Floor-level issue localized to Lab 1 · CO₂ threshold breach detected autonomously.</li>
              <li className="flex gap-2"><ChevronRight className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" /> Admin described intent in plain English → compiled to IF/THEN policy in real time.</li>
              <li className="flex gap-2"><ChevronRight className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" /> AI Agent dispatched to 6 systems: LMS, Admin Portal, Excel, HVAC, Door Control, Facilities App.</li>
              <li className="flex gap-2"><ChevronRight className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" /> Zero manual steps. Full audit trail auto-logged.</li>
            </ul>

            {/* ROI punchline */}
            <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 p-4 text-white mb-5">
              <p className="text-xs font-bold uppercase tracking-widest text-blue-200 mb-2">Impact</p>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <p className="text-2xl font-black">18s</p>
                  <p className="text-[11px] text-blue-200">Time to resolution</p>
                </div>
                <div>
                  <p className="text-2xl font-black">4.2h</p>
                  <p className="text-[11px] text-blue-200">Manual equivalent</p>
                </div>
                <div>
                  <p className="text-2xl font-black">6</p>
                  <p className="text-[11px] text-blue-200">Systems orchestrated</p>
                </div>
              </div>
              <p className="text-center text-xs text-blue-200 mt-3 font-medium">
                "Not another app. The agentic nervous system for the university of the future."
              </p>
            </div>

            <button
              onClick={() => { setShowSummary(false); exitGuided(); }}
              className="w-full px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" /> Return to Manual Exploration
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Sub-components ────────────────────────────────────────────────────────────
const StatCell: React.FC<{ label: string; value: string; warn?: boolean }> = ({ label, value, warn }) => (
  <div className={`p-2 rounded-lg border ${warn ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-100'}`}>
    <span className="text-slate-500">{label}</span>
    <p className={`font-semibold mt-0.5 ${warn ? 'text-red-600' : 'text-slate-800'}`}>{value}</p>
  </div>
);

const SystemRow: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <li className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
    {icon}
    <span className="font-medium text-slate-700">{label}</span>
    <span className="ml-auto text-slate-500">{value}</span>
  </li>
);

export default App;
