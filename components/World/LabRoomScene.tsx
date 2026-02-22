import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Float, Grid, Html, OrbitControls, Text } from '@react-three/drei';
import RobotArm from './Robot';
import { INITIAL_JOINTS } from '../../types';

interface LabRoomSceneProps {
  co2: number;
  ventilationLevel: number;
  availability: 'AVAILABLE' | 'NOT AVAILABLE';
}

const SensorNode: React.FC = () => (
  <group position={[3.5, 1.8, -1.5]}>
    <mesh>
      <boxGeometry args={[0.6, 0.8, 0.4]} />
      <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.2, 0.21]}>
      <planeGeometry args={[0.35, 0.2]} />
      <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={0.8} />
    </mesh>
    <Float speed={2} floatIntensity={0.4}>
      <Html center position={[0, 0.9, 0]}>
        <div className="px-2 py-1 text-[10px] rounded bg-white border border-cyan-400 text-cyan-700 font-mono font-semibold shadow">
          NODE-SUITE
        </div>
      </Html>
    </Float>
  </group>
);

const LabRoomScene: React.FC<LabRoomSceneProps> = ({ co2, ventilationLevel, availability }) => {
  const isCritical = co2 >= 1200 || availability === 'NOT AVAILABLE';
  const ventGlow = Math.max(0.08, ventilationLevel * 0.08);

  return (
    <Canvas shadows camera={{ position: [8, 6, 8], fov: 45 }}>
      <color attach="background" args={["#dbeafe"]} />
      <fog attach="fog" args={["#dbeafe", 16, 32]} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[8, 12, 5]} intensity={1.8} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
      <directionalLight position={[-5, 8, -4]} intensity={0.6} />

      <Suspense fallback={null}>
        <Environment preset="warehouse" />

        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[20, 20]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.85} />
        </mesh>
        <Grid position={[0, 0.01, 0]} args={[16, 16]} cellColor="#cbd5e1" sectionColor="#94a3b8" cellSize={1} sectionSize={4} />

        <mesh position={[0, 1.6, -4]} receiveShadow>
          <boxGeometry args={[12, 3.2, 0.3]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.7} />
        </mesh>

        <mesh position={[-2.5, 1.1, -1.7]} castShadow>
          <boxGeometry args={[2.4, 0.2, 1.2]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.3} />
        </mesh>
        <mesh position={[-2.5, 0.55, -1.7]} castShadow>
          <boxGeometry args={[0.18, 1, 0.18]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
        <mesh position={[-1.5, 0.55, -1.7]} castShadow>
          <boxGeometry args={[0.18, 1, 0.18]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>

        <mesh position={[1.8, 1.2, -2]} castShadow>
          <cylinderGeometry args={[0.35, 0.35, 2.4, 18]} />
          <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh position={[1.8, 2.3, -2]} castShadow>
          <boxGeometry args={[1, 0.2, 0.8]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={isCritical ? 0.35 : ventGlow} />
        </mesh>

        <group position={[0.2, 0, 0.6]} scale={0.85}>
          <RobotArm joints={{ ...INITIAL_JOINTS, base: 20, shoulder: -10, elbow: 25 }} />
          <Text position={[0, 4.5, 0]} fontSize={0.35} color="#93c5fd">
            Physical AI Agent
          </Text>
        </group>

        <SensorNode />
        <ContactShadows position={[0, 0.01, 0]} opacity={0.5} scale={22} blur={2.2} far={12} />
      </Suspense>

      <OrbitControls minDistance={6} maxDistance={16} maxPolarAngle={Math.PI / 2.05} target={[0, 1.4, -1]} />
    </Canvas>
  );
};

export default LabRoomScene;
