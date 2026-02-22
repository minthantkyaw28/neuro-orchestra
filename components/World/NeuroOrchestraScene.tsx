import React, { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Grid, Html, OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';
import RobotArm from './Robot';
import { INITIAL_JOINTS } from '../../types';

type SceneLevel = 'campus' | 'building' | 'floor' | 'room';

interface RoomStatus {
  id: string;
  occupancy: 'High' | 'Medium' | 'Low';
  co2: number;
  availability: string;
  alert?: boolean;
}

interface NeuroOrchestraSceneProps {
  level: SceneLevel;
  selectedBuilding: string | null;
  selectedFloor: string | null;
  selectedRoom: string | null;
  onSelectBuilding: (buildingId: string) => void;
  onSelectFloor: (floorId: string) => void;
  onSelectRoom: (roomId: string) => void;
  roomStatuses?: RoomStatus[];
  highlightElectrical?: boolean;
}

// ─── Camera presets ────────────────────────────────────────────────────────────
const CAMPUS_PRESETS: Record<'campus' | 'building', { position: [number, number, number]; target: [number, number, number] }> = {
  campus:   { position: [30, 20, 28],  target: [0, 1, 0] },
  building: { position: [5, 10, 14],   target: [-2, 2, 2] },
};

const CameraRig: React.FC<{ level: 'campus' | 'building' }> = ({ level }) => {
  useFrame(({ camera }) => {
    const preset = CAMPUS_PRESETS[level];
    camera.position.lerp(new THREE.Vector3(...preset.position), 0.055);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const cur = camera.position.clone().add(dir.multiplyScalar(8));
    camera.lookAt(cur.lerp(new THREE.Vector3(...preset.target), 0.08));
  });
  return null;
};

// ─── Building block ────────────────────────────────────────────────────────────
const BuildingBlock: React.FC<{
  name: string;
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  accentColor: string;
  selected?: boolean;
  pulsing?: boolean;
  onClick?: () => void;
}> = ({ name, position, size, color, accentColor, onClick, selected, pulsing }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (meshRef.current && pulsing && !selected) {
      const mat = meshRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.12 + Math.sin(clock.elapsedTime * 2.5) * 0.08;
    }
  });

  const [px, py, pz] = position;
  const [sx, sy, sz] = size;

  return (
    <group>
      <mesh ref={meshRef} position={position} castShadow receiveShadow onClick={onClick}>
        <boxGeometry args={size} />
        <meshStandardMaterial
          color={color}
          metalness={0.25}
          roughness={0.55}
          emissive={selected ? '#ffffff' : pulsing ? accentColor : '#000000'}
          emissiveIntensity={selected ? 0.18 : pulsing ? 0.1 : 0}
        />
      </mesh>
      <mesh position={[px, py + sy / 2 + 0.06, pz]} castShadow>
        <boxGeometry args={[sx, 0.12, sz]} />
        <meshStandardMaterial color={accentColor} metalness={0.4} roughness={0.3} emissive={accentColor} emissiveIntensity={0.35} />
      </mesh>
      {selected && (
        <mesh position={[px, py - sy / 2 - 0.05, pz]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(sx, sz) * 0.6, Math.max(sx, sz) * 0.7, 32]} />
          <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.9} transparent opacity={0.7} />
        </mesh>
      )}
      <Html position={[px, py + sy / 2 + 0.85, pz]} center>
        <div className={`text-[11px] px-2 py-1 rounded-lg font-semibold pointer-events-none whitespace-nowrap shadow-md
          ${selected ? 'bg-white text-slate-900 border-2 border-blue-500' : 'bg-white/90 text-slate-700 border border-slate-300'}`}>
          {name}
        </div>
      </Html>
    </group>
  );
};

// ─── Neuro-Agent node (pulsing sphere) ────────────────────────────────────────
const NeuroAgentNode: React.FC<{
  position: [number, number, number];
  color?: string;
  alert?: boolean;
  phase?: number;
}> = ({ position, color = '#818cf8', alert = false, phase = 0 }) => {
  const sphereRef = useRef<THREE.Mesh>(null);
  const ringRef   = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase;
    if (sphereRef.current) {
      const mat = sphereRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.5 + Math.sin(t * (alert ? 5 : 2.5)) * 0.4;
      sphereRef.current.position.y = position[1] + Math.sin(t * 1.4) * 0.06;
    }
    if (ringRef.current) {
      const s = 1 + ((Math.sin(t * 2) + 1) / 2) * 0.7;
      ringRef.current.scale.set(s, s, s);
      (ringRef.current.material as THREE.MeshStandardMaterial).opacity = 0.5 - ((s - 1) / 0.7) * 0.45;
    }
  });

  const nodeColor = alert ? '#ef4444' : color;

  return (
    <group position={position}>
      {/* Halo ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]}>
        <ringGeometry args={[0.18, 0.26, 24]} />
        <meshStandardMaterial color={nodeColor} emissive={nodeColor} emissiveIntensity={1} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      {/* Core sphere */}
      <mesh ref={sphereRef} castShadow>
        <sphereGeometry args={[0.1, 14, 14]} />
        <meshStandardMaterial color={nodeColor} emissive={nodeColor} emissiveIntensity={0.7} metalness={0.3} roughness={0.3} />
      </mesh>
    </group>
  );
};

// ─── Signal arc between two buildings ─────────────────────────────────────────
// Animated particle travelling along a quadratic bezier arc
const SignalArc: React.FC<{
  from: [number, number, number];
  to:   [number, number, number];
  color?: string;
  speed?: number;
  phase?: number;
}> = ({ from, to, color = '#818cf8', speed = 0.4, phase = 0 }) => {
  const particleRef = useRef<THREE.Mesh>(null);
  const trailRef    = useRef<THREE.Mesh>(null);

  // Midpoint lifted for arc
  const mid = useMemo<[number, number, number]>(() => [
    (from[0] + to[0]) / 2,
    Math.max(from[1], to[1]) + 4.5,
    (from[2] + to[2]) / 2,
  ], [from, to]);

  useFrame(({ clock }) => {
    const t = ((clock.elapsedTime * speed + phase) % 1 + 1) % 1;
    const p0 = new THREE.Vector3(...from);
    const p1 = new THREE.Vector3(...mid);
    const p2 = new THREE.Vector3(...to);
    // Quadratic bezier
    const pos = new THREE.Vector3()
      .addVectors(
        p0.clone().multiplyScalar((1 - t) * (1 - t)),
        p1.clone().multiplyScalar(2 * (1 - t) * t),
      )
      .add(p2.clone().multiplyScalar(t * t));

    if (particleRef.current) particleRef.current.position.copy(pos);
    // Fade trail near ends
    if (particleRef.current) {
      const mat = particleRef.current.material as THREE.MeshStandardMaterial;
      const fade = Math.sin(t * Math.PI);
      mat.opacity = fade * 0.85;
      mat.emissiveIntensity = 0.6 + fade * 0.8;
    }
  });

  return (
    <group>
      <mesh ref={particleRef}>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1} transparent opacity={0.9} depthWrite={false} />
      </mesh>
      {/* Static glow dot at destination */}
      <mesh ref={trailRef} position={to}>
        <sphereGeometry args={[0.05, 6, 6]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} transparent opacity={0.4} depthWrite={false} />
      </mesh>
    </group>
  );
};

// ─── Walking avatar (simple capsule person) ────────────────────────────────────
const WalkingAvatar: React.FC<{
  path: Array<[number, number, number]>;
  speed?: number;
  phase?: number;
  color?: string;
}> = ({ path, speed = 0.12, phase = 0, color = '#60a5fa' }) => {
  const groupRef  = useRef<THREE.Group>(null);
  const legLRef   = useRef<THREE.Mesh>(null);
  const legRRef   = useRef<THREE.Mesh>(null);
  const armLRef   = useRef<THREE.Mesh>(null);
  const armRRef   = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = ((clock.elapsedTime * speed + phase) % 1 + 1) % 1;
    const total = path.length;
    const segF   = t * (total - 1);
    const segIdx = Math.floor(segF);
    const segT   = segF - segIdx;
    const a = path[Math.min(segIdx,     total - 1)];
    const b = path[Math.min(segIdx + 1, total - 1)];

    if (groupRef.current) {
      groupRef.current.position.set(
        a[0] + (b[0] - a[0]) * segT,
        a[1] + (b[1] - a[1]) * segT,
        a[2] + (b[2] - a[2]) * segT,
      );
      // Face direction of travel
      const dx = b[0] - a[0], dz = b[2] - a[2];
      if (Math.abs(dx) + Math.abs(dz) > 0.001) {
        groupRef.current.rotation.y = Math.atan2(dx, dz);
      }
    }

    // Limb swing
    const swing = Math.sin(clock.elapsedTime * 6) * 0.35;
    if (legLRef.current)  legLRef.current.rotation.x  =  swing;
    if (legRRef.current)  legRRef.current.rotation.x  = -swing;
    if (armLRef.current)  armLRef.current.rotation.x  = -swing * 0.6;
    if (armRRef.current)  armRRef.current.rotation.x  =  swing * 0.6;
  });

  return (
    <group ref={groupRef}>
      {/* Body */}
      <mesh position={[0, 0.38, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.28, 4, 8]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 0.74, 0]} castShadow>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshStandardMaterial color="#fcd34d" roughness={0.7} />
      </mesh>
      {/* Left leg */}
      <mesh ref={legLRef} position={[-0.07, 0.1, 0]} castShadow>
        <capsuleGeometry args={[0.045, 0.22, 4, 6]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {/* Right leg */}
      <mesh ref={legRRef} position={[0.07, 0.1, 0]} castShadow>
        <capsuleGeometry args={[0.045, 0.22, 4, 6]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {/* Left arm */}
      <mesh ref={armLRef} position={[-0.16, 0.42, 0]} castShadow>
        <capsuleGeometry args={[0.035, 0.18, 4, 6]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {/* Right arm */}
      <mesh ref={armRRef} position={[0.16, 0.42, 0]} castShadow>
        <capsuleGeometry args={[0.035, 0.18, 4, 6]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
    </group>
  );
};

// Campus avatar paths (loop waypoints)
const CAMPUS_AVATAR_PATHS: Array<{ path: Array<[number, number, number]>; speed: number; phase: number; color: string }> = [
  {
    path: [[-6,0,-1],[-3,0,-2],[0,0,-3],[3,0,-2],[5,0,0],[3,0,2],[0,0,3],[-3,0,2],[-6,0,1],[-6,0,-1]],
    speed: 0.08, phase: 0, color: '#60a5fa',
  },
  {
    path: [[-1,0,6],[2,0,5],[5,0,6],[6,0,8],[3,0,9],[0,0,8],[-2,0,7],[-1,0,6]],
    speed: 0.1, phase: 0.3, color: '#34d399',
  },
  {
    path: [[7,0,-2],[8,0,0],[7,0,2],[5,0,3],[4,0,1],[5,0,-1],[7,0,-2]],
    speed: 0.11, phase: 0.6, color: '#f472b6',
  },
  {
    path: [[-8,0,3],[-6,0,4],[-4,0,5],[-3,0,7],[-5,0,8],[-7,0,7],[-9,0,5],[-8,0,3]],
    speed: 0.09, phase: 0.8, color: '#fbbf24',
  },
  {
    path: [[1,0,-6],[3,0,-5],[4,0,-3],[2,0,-2],[0,0,-3],[-1,0,-5],[1,0,-6]],
    speed: 0.13, phase: 0.5, color: '#a78bfa',
  },
  {
    path: [[-4,0,0],[-2,0,-1],[0,0,0],[2,0,1],[0,0,2],[-2,0,1],[-4,0,0]],
    speed: 0.07, phase: 0.2, color: '#fb923c',
  },
];

// Floor plan avatar paths (corridor + rooms, low y)
const FLOOR_AVATAR_PATHS: Array<{ path: Array<[number, number, number]>; speed: number; phase: number; color: string }> = [
  {
    path: [[-10,0.15,0.7],[-5,0.15,0.7],[0,0.15,0.7],[5,0.15,0.7],[7,0.15,0.7],[5,0.15,0.7],[0,0.15,0.7],[-5,0.15,0.7],[-10,0.15,0.7]],
    speed: 0.14, phase: 0, color: '#60a5fa',
  },
  {
    path: [[-7.5,0.15,-2],[-7.5,0.15,-4],[-7.5,0.15,-6],[-7.5,0.15,-4],[-7.5,0.15,-2],[-5,0.15,0.7],[-7.5,0.15,-2]],
    speed: 0.10, phase: 0.4, color: '#34d399',
  },
  {
    path: [[0,0.15,0.7],[0,0.15,-2],[0,0.15,-4],[0,0.15,-2],[0,0.15,0.7],[3,0.15,5.5],[0,0.15,0.7]],
    speed: 0.12, phase: 0.7, color: '#f472b6',
  },
  {
    path: [[4,0.15,5.5],[2,0.15,5.5],[0,0.15,5.5],[2,0.15,5.5],[4,0.15,5.5],[5,0.15,0.7],[4,0.15,5.5]],
    speed: 0.09, phase: 0.2, color: '#fbbf24',
  },
];

// ─── Campus ground environment ─────────────────────────────────────────────────
const CampusEnvironment: React.FC = () => {
  const treePoints = useMemo(() => [
    [-16, 0, -8], [-13, 0, 10], [-7, 0, 13], [5, 0, 13],
    [13, 0, 9],  [16, 0, -6],  [10, 0, -13], [-4, 0, -14],
    [-18, 0, 2], [18, 0, 2],   [2, 0, -16],  [2, 0, 16],
  ] as Array<[number, number, number]>, []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#d1d5db" roughness={0.95} />
      </mesh>
      <Grid position={[0, 0.01, 0]} args={[100, 100]} cellColor="#b0b8c4" sectionColor="#94a3b8" cellSize={2} sectionSize={10} fadeDistance={60} />
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[11, 26, 52]} />
        <meshStandardMaterial color="#9ca3af" roughness={1} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[28, 42, 52]} />
        <meshStandardMaterial color="#9ca3af" roughness={1} />
      </mesh>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[5, 32]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
      </mesh>
      {([[-9, 0, 6], [7, 0, -7], [-6, 0, -9], [9, 0, 5]] as Array<[number, number, number]>).map((p, i) => (
        <mesh key={i} position={p} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.2, 16]} />
          <meshStandardMaterial color="#86efac" roughness={0.9} />
        </mesh>
      ))}
      {treePoints.map((p, idx) => (
        <group key={idx} position={p}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 1, 8]} />
            <meshStandardMaterial color="#78716c" />
          </mesh>
          <mesh position={[0, 1.4, 0]} castShadow>
            <coneGeometry args={[0.65, 1.5, 8]} />
            <meshStandardMaterial color="#16a34a" />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// ─── Floor slabs inside Engineering (building view) ───────────────────────────
const FloorSlab: React.FC<{
  position: [number, number, number];
  selected?: boolean;
  pulsing?: boolean;
  onClick?: () => void;
}> = ({ position, selected, pulsing, onClick }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (meshRef.current && pulsing && !selected) {
      const mat = meshRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.18 + Math.sin(clock.elapsedTime * 3) * 0.12;
    }
  });
  return (
    <mesh ref={meshRef} position={position} castShadow receiveShadow onClick={onClick}>
      <boxGeometry args={[4.4, 0.2, 3.8]} />
      <meshStandardMaterial
        color={selected ? '#3b82f6' : '#cbd5e1'}
        emissive={pulsing ? '#34d399' : selected ? '#60a5fa' : '#000'}
        emissiveIntensity={selected ? 0.3 : 0}
        metalness={0.1}
        roughness={0.6}
      />
    </mesh>
  );
};

const EngineeringFloors: React.FC<{
  visible: boolean;
  onSelectFloor: (floor: string) => void;
  selectedFloor: string | null;
  pulsing?: boolean;
}> = ({ visible, onSelectFloor, selectedFloor, pulsing }) => {
  if (!visible) return null;
  const levels = [
    { id: 'floor-3', label: 'Floor 3', y: 5.1 },
    { id: 'floor-2', label: 'Floor 2', y: 3.2 },
    { id: 'floor-1', label: 'Floor 1', y: 1.3 },
  ];
  return (
    <group>
      {levels.map((f) => (
        <group key={f.id}>
          <FloorSlab
            position={[-2, f.y, 2]}
            selected={selectedFloor === f.id}
            pulsing={pulsing && f.id === 'floor-1'}
            onClick={() => onSelectFloor(f.id)}
          />
          <Text position={[1.2, f.y + 0.2, 2]} fontSize={0.24} color="#1e293b" anchorX="left" fontWeight="bold">
            {f.label}
          </Text>
          {/* Neuro-Agent nodes on each floor slab */}
          <NeuroAgentNode position={[-3.2, f.y + 0.28, 1.2]} color="#818cf8" alert={f.id === 'floor-1'} phase={0} />
          <NeuroAgentNode position={[-1.8, f.y + 0.28, 2.8]} color="#818cf8" alert={f.id === 'floor-1'} phase={1.5} />
          <NeuroAgentNode position={[-0.6, f.y + 0.28, 1.4]} color="#818cf8" alert={false} phase={3} />
        </group>
      ))}
    </group>
  );
};

// ─── Campus Neuro-Agent layer (campus view) ────────────────────────────────────
// Building top positions for agent placement
const BUILDING_TOPS: Array<{ pos: [number, number, number]; alert?: boolean; color: string; phase: number }> = [
  // Engineering – alert (top of building y≈5.9)
  { pos: [-2,   5.95, 2],    alert: true,  color: '#f87171', phase: 0 },
  { pos: [-3.2, 5.95, 0.8],  alert: true,  color: '#f87171', phase: 0.8 },
  { pos: [-0.8, 5.95, 3.2],  alert: true,  color: '#f87171', phase: 1.6 },
  // Library
  { pos: [-9,   4.05, -3],   alert: false, color: '#818cf8', phase: 2 },
  { pos: [-10,  4.05, -4],   alert: false, color: '#818cf8', phase: 3 },
  // Student Center
  { pos: [4.5,  3.25, -5],   alert: false, color: '#34d399', phase: 1 },
  // Admin
  { pos: [9,    3.05, 2],    alert: false, color: '#34d399', phase: 2.5 },
  // Gym
  { pos: [1,    2.65, 9],    alert: false, color: '#fbbf24', phase: 1.2 },
  // Research Lab
  { pos: [-10,  2.85, 5],    alert: false, color: '#818cf8', phase: 0.4 },
  // Arts Center
  { pos: [9,    2.45, -6],   alert: false, color: '#f472b6', phase: 3.2 },
  // Health Centre
  { pos: [-5,   3.25, 9],    alert: false, color: '#34d399', phase: 2.1 },
  // Cafeteria
  { pos: [4,    2.25, 8],    alert: false, color: '#fb923c', phase: 0.9 },
];

// Signal arcs: campus hub → buildings, Engineering always active + warning color
const SIGNAL_ARCS: Array<{ from: [number, number, number]; to: [number, number, number]; color: string; speed: number; phase: number }> = [
  { from: [0, 1, 0], to: [-2,   5.2, 2],    color: '#f87171', speed: 0.55, phase: 0    }, // Eng (alert)
  { from: [0, 1, 0], to: [-9,   3.4, -3],   color: '#818cf8', speed: 0.40, phase: 0.4  }, // Library
  { from: [0, 1, 0], to: [4.5,  2.6, -5],   color: '#67e8f9', speed: 0.38, phase: 0.8  }, // Student
  { from: [0, 1, 0], to: [9,    2.5, 2],    color: '#6ee7b7', speed: 0.35, phase: 1.2  }, // Admin
  { from: [0, 1, 0], to: [1,    2.0, 9],    color: '#fcd34d', speed: 0.42, phase: 1.6  }, // Gym
  { from: [0, 1, 0], to: [-10,  2.3, 5],    color: '#fca5a5', speed: 0.36, phase: 2.0  }, // Research
  { from: [0, 1, 0], to: [9,    2.0, -6],   color: '#f9a8d4', speed: 0.33, phase: 2.4  }, // Arts
  { from: [0, 1, 0], to: [-5,   2.6, 9],    color: '#5eead4', speed: 0.39, phase: 2.8  }, // Health
  { from: [0, 1, 0], to: [4,    1.7, 8],    color: '#fdba74', speed: 0.44, phase: 3.2  }, // Cafeteria
];

// Central hub pulsing orb
const CampusHubOrb: React.FC = () => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      const mat = ref.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.6 + Math.sin(clock.elapsedTime * 3) * 0.4;
      ref.current.rotation.y = clock.elapsedTime * 0.5;
    }
  });
  return (
    <group position={[0, 1, 0]}>
      <mesh ref={ref}>
        <octahedronGeometry args={[0.35, 0]} />
        <meshStandardMaterial color="#6366f1" emissive="#6366f1" emissiveIntensity={0.8} metalness={0.5} roughness={0.2} />
      </mesh>
      <Html position={[0, 0.7, 0]} center>
        <div className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-600 text-white font-bold pointer-events-none whitespace-nowrap shadow">
          NEURO-HUB
        </div>
      </Html>
    </group>
  );
};

// ─── Floor plan scene ──────────────────────────────────────────────────────────
const FP_ROOMS = [
  { id: 'lab-1',      label: 'Lab 1',      x: -7.5, z: -4.0, w: 5.5, d: 5.0 },
  { id: 'lab-2',      label: 'Lab 2',      x: -1.0, z: -4.0, w: 5.0, d: 5.0 },
  { id: 'study-room', label: 'Study Room', x:  4.5, z: -4.0, w: 4.5, d: 5.0 },
  { id: 'corridor',   label: 'Corridor',   x: -2.0, z:  0.7, w: 15.0, d: 2.0 },
  { id: 'theatre-1',  label: 'Theatre 1',  x: -6.5, z:  5.5, w: 7.5, d: 5.5 },
  { id: 'theatre-2',  label: 'Theatre 2',  x:  2.5, z:  5.5, w: 7.0, d: 5.5 },
];

const FP_ROOM_COLORS: Record<string, { floor: string; wall: string; emissive: string }> = {
  High:   { floor: '#fecaca', wall: '#ef4444', emissive: '#dc2626' },
  Medium: { floor: '#fde68a', wall: '#f59e0b', emissive: '#d97706' },
  Low:    { floor: '#bbf7d0', wall: '#22c55e', emissive: '#16a34a' },
};

const WALL_H = 2.2;
const WALL_T = 0.18;

const FloorPlanRoom: React.FC<{
  room: typeof FP_ROOMS[0];
  occupancy: 'High' | 'Medium' | 'Low';
  isSelected: boolean;
  isAlert: boolean;
  isPulsing: boolean;
  onClick: () => void;
}> = ({ room, occupancy, isSelected, isAlert, isPulsing, onClick }) => {
  const tileRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (tileRef.current && isPulsing) {
      const mat = tileRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.18 + Math.sin(clock.elapsedTime * 3.5) * 0.14;
    }
  });

  const c = FP_ROOM_COLORS[occupancy];
  const { x, z, w, d } = room;
  const floorColor = isSelected ? '#bfdbfe' : c.floor;
  const wallColor  = isSelected ? '#3b82f6' : c.wall;
  const emColor    = isSelected ? '#60a5fa' : c.emissive;
  const emInt      = isSelected ? 0.28 : isAlert ? 0.18 : 0.06;

  return (
    <group onClick={onClick}>
      <mesh ref={tileRef} position={[x, 0.05, z]} receiveShadow>
        <boxGeometry args={[w, 0.1, d]} />
        <meshStandardMaterial color={floorColor} emissive={emColor} emissiveIntensity={emInt} roughness={0.75} />
      </mesh>
      {/* Walls */}
      <mesh position={[x, WALL_H / 2, z - d / 2]} castShadow>
        <boxGeometry args={[w, WALL_H, WALL_T]} />
        <meshStandardMaterial color={wallColor} roughness={0.6} metalness={0.05} emissive={emColor} emissiveIntensity={emInt * 0.4} />
      </mesh>
      <mesh position={[x, WALL_H / 2, z + d / 2]} castShadow>
        <boxGeometry args={[w, WALL_H, WALL_T]} />
        <meshStandardMaterial color={wallColor} roughness={0.6} metalness={0.05} emissive={emColor} emissiveIntensity={emInt * 0.4} />
      </mesh>
      <mesh position={[x - w / 2, WALL_H / 2, z]} castShadow>
        <boxGeometry args={[WALL_T, WALL_H, d]} />
        <meshStandardMaterial color={wallColor} roughness={0.6} metalness={0.05} emissive={emColor} emissiveIntensity={emInt * 0.4} />
      </mesh>
      <mesh position={[x + w / 2, WALL_H / 2, z]} castShadow>
        <boxGeometry args={[WALL_T, WALL_H, d]} />
        <meshStandardMaterial color={wallColor} roughness={0.6} metalness={0.05} emissive={emColor} emissiveIntensity={emInt * 0.4} />
      </mesh>
      {/* Neuro-Agent node inside the room */}
      <NeuroAgentNode
        position={[x + w * 0.3, 0.18, z - d * 0.3]}
        color={isAlert ? '#f87171' : '#818cf8'}
        alert={isAlert}
        phase={x * 0.3}
      />
      {/* Label */}
      <Html position={[x, 2.8, z]} center>
        <div className={`text-[11px] px-2 py-1 rounded-lg font-bold pointer-events-none whitespace-nowrap shadow-md border
          ${isAlert ? 'bg-red-100 border-red-400 text-red-700'
            : isSelected ? 'bg-blue-100 border-blue-400 text-blue-700'
            : 'bg-white border-slate-300 text-slate-700'}`}>
          {room.label}
          {isAlert && <span className="ml-1.5 text-[9px] font-semibold uppercase tracking-wide text-red-500">⚠ Alert</span>}
        </div>
        {isAlert && !isSelected && (
          <div className="mt-1 text-[9px] text-center font-medium text-slate-500 pointer-events-none bg-white/80 rounded px-1.5 py-0.5 shadow whitespace-nowrap">
            Click to enter
          </div>
        )}
      </Html>
    </group>
  );
};

// Lab 1 interior props
const Lab1InteriorProps: React.FC = () => {
  const x = -7.5, z = -4.0;
  return (
    <group>
      <mesh position={[x - 1.5, 0.45, z - 1.8]} castShadow>
        <boxGeometry args={[2.2, 0.08, 0.6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.2} roughness={0.6} />
      </mesh>
      {([-2.4, -0.6] as number[]).map((lx, i) => (
        <mesh key={i} position={[lx + x - 1.5 + 2.2 / 2, 0.22, z - 1.8]} castShadow>
          <boxGeometry args={[0.06, 0.44, 0.06]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      ))}
      <mesh position={[x - 1.0, 0.56, z - 1.82]} castShadow>
        <boxGeometry args={[0.3, 0.18, 0.22]} />
        <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh position={[x - 1.0, 0.58, z - 1.71]}>
        <planeGeometry args={[0.18, 0.1]} />
        <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={0.9} />
      </mesh>
      <mesh position={[x + 1.6, 0.35, z - 1.7]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.7, 12]} />
        <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[x + 1.6, 0.73, z - 1.7]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 0.1, 12]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[x - 0.2, 0.38, z + 0.3]} castShadow>
        <boxGeometry args={[2.8, 0.08, 1.4]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
      </mesh>
      {([[-1.2, -0.55], [-1.2, 0.55], [1.2, -0.55], [1.2, 0.55]] as [number, number][]).map(([lx, lz], i) => (
        <mesh key={i} position={[x - 0.2 + lx, 0.19, z + 0.3 + lz]} castShadow>
          <boxGeometry args={[0.07, 0.38, 0.07]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      ))}
      <mesh position={[x - 1.8, 0.12, z + 1.6]} castShadow>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.7} />
      </mesh>
    </group>
  );
};

const BuildingShell: React.FC = () => {
  const W = 20, D = 14, h = WALL_H + 0.3;
  const T = 0.4;
  const cx = -2, cz = 1;
  return (
    <group>
      <mesh position={[cx, -0.05, cz]} receiveShadow>
        <boxGeometry args={[W + T * 2, 0.1, D + T * 2]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.9} />
      </mesh>
      <mesh position={[cx, h / 2, cz - D / 2 - T / 2]} castShadow>
        <boxGeometry args={[W + T * 2, h, T]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[cx, h / 2, cz + D / 2 + T / 2]} castShadow>
        <boxGeometry args={[W + T * 2, h, T]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[cx - W / 2 - T / 2, h / 2, cz]} castShadow>
        <boxGeometry args={[T, h, D + T * 2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[cx + W / 2 + T / 2, h / 2, cz]} castShadow>
        <boxGeometry args={[T, h, D + T * 2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
    </group>
  );
};

const FloorPlanGround: React.FC = () => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.11, 0]}>
      <planeGeometry args={[80, 80]} />
      <meshStandardMaterial color="#c8d5e8" roughness={0.95} />
    </mesh>
    <Grid position={[0, -0.1, 0]} args={[60, 60]} cellColor="#b0bfcc" sectionColor="#8899aa" cellSize={1} sectionSize={5} fadeDistance={40} />
  </group>
);

const FloorPlanScene: React.FC<{
  onSelectRoom: (id: string) => void;
  selectedRoom: string | null;
  roomStatuses?: RoomStatus[];
}> = ({ onSelectRoom, selectedRoom, roomStatuses }) => (
  <Canvas shadows camera={{ position: [0, 22, 8], fov: 48 }}>
    <color attach="background" args={['#dde8f5']} />
    <fog attach="fog" args={['#dde8f5', 40, 80]} />

    <ambientLight intensity={1.4} />
    <directionalLight position={[10, 25, 10]} intensity={1.6} castShadow
      shadow-mapSize-width={2048} shadow-mapSize-height={2048}
      shadow-camera-near={0.5} shadow-camera-far={60}
      shadow-camera-left={-18} shadow-camera-right={18}
      shadow-camera-top={12} shadow-camera-bottom={-12} />
    <directionalLight position={[-10, 18, -8]} intensity={0.5} />

    <Suspense fallback={null}>
      <Environment preset="city" />
      <FloorPlanGround />
      <BuildingShell />

      {FP_ROOMS.map((room) => {
        const status = roomStatuses?.find((r) => r.id === room.id);
        return (
          <FloorPlanRoom
            key={room.id}
            room={room}
            occupancy={status?.occupancy ?? 'Medium'}
            isSelected={selectedRoom === room.id}
            isAlert={status?.alert ?? room.id === 'lab-1'}
            isPulsing={room.id === 'lab-1'}
            onClick={() => onSelectRoom(room.id)}
          />
        );
      })}

      <Lab1InteriorProps />
      <pointLight position={[-7.5, 2.5, -4.0]} intensity={1.2} distance={7} color="#fde68a" />

      {/* Walking avatars on floor plan */}
      {FLOOR_AVATAR_PATHS.map((a, i) => (
        <WalkingAvatar key={i} path={a.path} speed={a.speed} phase={a.phase} color={a.color} />
      ))}

      <Html position={[-11.5, 0.2, -8.5]} center>
        <div className="text-[11px] px-2 py-1 rounded-lg bg-blue-600 text-white font-bold pointer-events-none shadow-lg whitespace-nowrap">
          Engineering · Floor 1 · Top View
        </div>
      </Html>
    </Suspense>

    <OrbitControls target={[-2, 0, 1]} minDistance={4} maxDistance={35} maxPolarAngle={Math.PI / 2.05} enablePan />
  </Canvas>
);

// ─── Lab interior reference (unused at runtime but kept for building view) ─────
const LabOneInterior: React.FC<{ visible: boolean; highlightElectrical: boolean }> = ({ visible, highlightElectrical }) => {
  const pulse = useRef(0);
  useFrame((s) => { pulse.current = (Math.sin(s.clock.elapsedTime * 4) + 1) / 2; });
  if (!visible) return null;
  const ei = highlightElectrical ? 0.25 + pulse.current * 0.45 : 0.05;
  return (
    <group position={[-9.1, 1.8, -2.1]}>
      <mesh position={[0, -0.75, 0]} receiveShadow>
        <boxGeometry args={[1.45, 0.06, 1.3]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      <mesh position={[-0.4, -0.2, -0.15]} castShadow>
        <boxGeometry args={[0.38, 0.3, 0.28]} />
        <meshStandardMaterial color="#cbd5e1" emissive="#dc2626" emissiveIntensity={ei} />
      </mesh>
      <group position={[0.43, -0.65, 0.42]} scale={0.12}>
        <RobotArm joints={{ ...INITIAL_JOINTS, base: 35, shoulder: -5, elbow: 35 }} />
      </group>
    </group>
  );
};

// ─── Main export ───────────────────────────────────────────────────────────────
const NeuroOrchestraScene: React.FC<NeuroOrchestraSceneProps> = ({
  level,
  selectedBuilding,
  selectedFloor,
  selectedRoom,
  onSelectBuilding,
  onSelectFloor,
  onSelectRoom,
  roomStatuses,
  highlightElectrical = false,
}) => {
  if (level === 'floor') {
    return (
      <FloorPlanScene
        onSelectRoom={onSelectRoom}
        selectedRoom={selectedRoom}
        roomStatuses={roomStatuses}
      />
    );
  }

  const campusLevel = level as 'campus' | 'building';
  const zoomRange = level === 'campus' ? { min: 12, max: 50 } : { min: 5, max: 22 };
  const showFloors = level === 'building';
  const showCampusAgents = level === 'campus';

  return (
    <Canvas shadows camera={{ position: CAMPUS_PRESETS.campus.position, fov: 42 }}>
      <color attach="background" args={['#e8eef7']} />
      <fog attach="fog" args={['#e8eef7', 30, 90]} />

      <ambientLight intensity={1.1} />
      <directionalLight position={[18, 28, 12]} intensity={1.8} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
      <directionalLight position={[-10, 15, -8]} intensity={0.6} />

      <Suspense fallback={null}>
        <Environment preset="city" />
        <CampusEnvironment />

        {/* Campus hub orb (only on campus level) */}
        {showCampusAgents && <CampusHubOrb />}

        {/* Signal arcs from hub to all buildings */}
        {showCampusAgents && SIGNAL_ARCS.map((arc, i) => (
          <SignalArc key={i} from={arc.from} to={arc.to} color={arc.color} speed={arc.speed} phase={arc.phase} />
        ))}

        {/* Neuro-Agent nodes on building tops */}
        {showCampusAgents && BUILDING_TOPS.map((n, i) => (
          <NeuroAgentNode key={i} position={n.pos} color={n.color} alert={n.alert} phase={n.phase} />
        ))}

        <BuildingBlock name="Engineering"    position={[-2, 2.95, 2]}   size={[4.2, 5.9, 3.6]} color="#1d4ed8" accentColor="#60a5fa"
          onClick={() => onSelectBuilding('engineering')} selected={selectedBuilding === 'engineering'} pulsing={level === 'campus'} />
        <BuildingBlock name="Library"        position={[-9, 2.0, -3]}   size={[4.4, 4.0, 4.4]} color="#7c3aed" accentColor="#c4b5fd"
          onClick={() => onSelectBuilding('library')}     selected={selectedBuilding === 'library'} />
        <BuildingBlock name="Student Center" position={[4.5, 1.6, -5]}  size={[5.0, 3.2, 3.8]} color="#0891b2" accentColor="#67e8f9"
          onClick={() => onSelectBuilding('student-center')} selected={selectedBuilding === 'student-center'} />
        <BuildingBlock name="Admin"          position={[9, 1.5, 2]}     size={[3.8, 3.0, 3.4]} color="#059669" accentColor="#6ee7b7"
          onClick={() => onSelectBuilding('admin')}       selected={selectedBuilding === 'admin'} />
        <BuildingBlock name="Gym"            position={[1, 1.3, 9]}     size={[5.2, 2.6, 4.2]} color="#d97706" accentColor="#fcd34d"
          onClick={() => onSelectBuilding('gym')}         selected={selectedBuilding === 'gym'} />
        <BuildingBlock name="Research Lab"   position={[-10, 1.4, 5]}   size={[3.6, 2.8, 3.2]} color="#dc2626" accentColor="#fca5a5"
          onClick={() => onSelectBuilding('research')}    selected={selectedBuilding === 'research'} />
        <BuildingBlock name="Arts Center"    position={[9, 1.2, -6]}    size={[4.0, 2.4, 3.6]} color="#db2777" accentColor="#f9a8d4"
          onClick={() => onSelectBuilding('arts')}        selected={selectedBuilding === 'arts'} />
        <BuildingBlock name="Health Centre"  position={[-5, 1.6, 9]}    size={[3.8, 3.2, 3.4]} color="#0f766e" accentColor="#5eead4"
          onClick={() => onSelectBuilding('health')}      selected={selectedBuilding === 'health'} />
        <BuildingBlock name="Cafeteria"      position={[4, 1.1, 8]}     size={[4.6, 2.2, 3.2]} color="#ea580c" accentColor="#fdba74"
          onClick={() => onSelectBuilding('cafeteria')}   selected={selectedBuilding === 'cafeteria'} />

        <EngineeringFloors
          visible={showFloors && selectedBuilding === 'engineering'}
          onSelectFloor={onSelectFloor}
          selectedFloor={selectedFloor}
          pulsing={level === 'building'}
        />

        {/* Walking avatars on campus */}
        {showCampusAgents && CAMPUS_AVATAR_PATHS.map((a, i) => (
          <WalkingAvatar key={i} path={a.path} speed={a.speed} phase={a.phase} color={a.color} />
        ))}

        <LabOneInterior visible={false} highlightElectrical={highlightElectrical} />
      </Suspense>

      <CameraRig level={campusLevel} />
      <OrbitControls
        enablePan
        minDistance={zoomRange.min}
        maxDistance={zoomRange.max}
        maxPolarAngle={Math.PI / 2.1}
        target={new THREE.Vector3(...CAMPUS_PRESETS[campusLevel].target)}
      />
    </Canvas>
  );
};

export default NeuroOrchestraScene;
