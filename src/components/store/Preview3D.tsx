import { Canvas } from "@react-three/fiber";
import { OrbitControls, Text, RoundedBox, Environment, Lightformer, ContactShadows } from "@react-three/drei";

const COLORS: Record<string, string> = {
  Blue: "#1f3f8f", Black: "#1b1b1b", Red: "#a3271f", Green: "#2c6b3a", Walnut: "#6b4428", Burgundy: "#6e1f2c",
  Silver: "#c9c9c9", Gold: "#c9a24a", White: "#f5f5f2",
};
const MATERIALS: Record<string, { color: string; metal: number; rough: number; opacity?: number }> = {
  "Black acrylic": { color: "#111", metal: 0, rough: 0.15 }, "White acrylic": { color: "#f4f4f0", metal: 0, rough: 0.2 },
  "Frosted acrylic": { color: "#dfe6e8", metal: 0, rough: 0.6, opacity: 0.8 }, "Clear acrylic": { color: "#e8f3f5", metal: 0, rough: 0.05, opacity: 0.45 },
  "Brushed stainless": { color: "#b9bcbf", metal: 1, rough: 0.4 }, "Matte stainless": { color: "#a6a9ab", metal: 0.9, rough: 0.65 },
  "Polished stainless": { color: "#d6d8da", metal: 1, rough: 0.12 }, Acrylic: { color: "#f4f4f0", metal: 0, rough: 0.2 },
  "Matte black": { color: "#1e1e1e", metal: 0.2, rough: 0.8 }, "Matte aluminum": { color: "#b0b3b5", metal: 0.85, rough: 0.55 },
  "Black anodized": { color: "#222428", metal: 0.8, rough: 0.35 },
};

export type PreviewProps = { kind: "plate" | "stamp"; text: string; secondLine: string; shape?: string | undefined; color?: string | undefined; material?: string | undefined; body?: string | undefined };

export default function Preview3D(p: PreviewProps) {
  const ink = COLORS[p.color ?? ""] ?? "#1f3f8f";
  return (
    <div data-scene-ready className="h-full w-full">
      <Canvas camera={{ position: [0, 1.2, 4.2], fov: 40 }} dpr={[1, 2]}>
        <color attach="background" args={["#efe7da"]} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 5, 4]} intensity={1.4} />
        <Environment resolution={64}>
          <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 10, 1]} />
          <Lightformer intensity={1} position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
        </Environment>
        {p.kind === "plate" ? <Plate {...p} ink={ink} /> : <Stamp {...p} ink={ink} />}
        <ContactShadows position={[0, -0.9, 0]} opacity={0.4} blur={2.5} scale={8} />
        <OrbitControls enablePan={false} minDistance={2.5} maxDistance={7} />
      </Canvas>
    </div>
  );
}

function Plate({ text, secondLine, material, ink }: PreviewProps & { ink: string }) {
  const m = MATERIALS[material ?? ""] ?? { color: "#b9bcbf", metal: 1, rough: 0.4 };
  return (
    <group rotation={[-0.15, 0, 0]}>
      <RoundedBox args={[3.2, 1.3, 0.08]} radius={0.04}>
        <meshStandardMaterial color={m.color} metalness={m.metal} roughness={m.rough} transparent={!!m.opacity} opacity={m.opacity ?? 1} />
      </RoundedBox>
      <Text position={[0, secondLine ? 0.18 : 0, 0.05]} fontSize={0.26} maxWidth={3} color={ink} anchorX="center" anchorY="middle">{text || "Your Name"}</Text>
      {secondLine && <Text position={[0, -0.22, 0.05]} fontSize={0.14} maxWidth={3} color={ink} anchorX="center">{secondLine}</Text>}
    </group>
  );
}

function Stamp({ text, secondLine, shape, body, ink }: PreviewProps & { ink: string }) {
  const round = shape === "Round";
  const bodyColor = COLORS[body ?? ""] ?? "#6b4428";
  return (
    <group rotation={[0.5, 0.4, 0]} position={[0, -0.2, 0]}>
      {round ? (
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.8, 0.8, 0.5, 48]} /><meshStandardMaterial color={bodyColor} roughness={0.5} /></mesh>
      ) : (
        <RoundedBox args={[1.9, 0.5, 1.0]} radius={0.06} position={[0, 0.25, 0]}><meshStandardMaterial color={bodyColor} roughness={0.5} /></RoundedBox>
      )}
      <mesh position={[0, 0.85, 0]}><cylinderGeometry args={[0.18, 0.28, 0.7, 24]} /><meshStandardMaterial color={bodyColor} roughness={0.4} /></mesh>
      <mesh position={[0, 1.3, 0]}><sphereGeometry args={[0.32, 32, 32]} /><meshStandardMaterial color={bodyColor} roughness={0.4} /></mesh>
      {/* rubber face, text faces down-forward for readability tilted */}
      <group position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        {round ? (
          <mesh><circleGeometry args={[0.78, 48]} /><meshStandardMaterial color="#f1ece2" side={2} /></mesh>
        ) : (
          <mesh><planeGeometry args={[1.85, 0.95]} /><meshStandardMaterial color="#f1ece2" side={2} /></mesh>
        )}
        <Text position={[0, secondLine ? 0.12 : 0, -0.01]} rotation={[Math.PI, 0, 0]} fontSize={0.17} maxWidth={round ? 1.3 : 1.7} color={ink} anchorX="center" anchorY="middle">{text || "YOUR TEXT"}</Text>
        {secondLine && <Text position={[0, -0.15, -0.01]} rotation={[Math.PI, 0, 0]} fontSize={0.1} maxWidth={1.6} color={ink} anchorX="center">{secondLine}</Text>}
      </group>
    </group>
  );
}
