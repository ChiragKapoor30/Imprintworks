import { useCallback, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Text, Line, RoundedBox, Environment, Lightformer, ContactShadows } from "@react-three/drei";
import { activeTextLines, fitTextScale, preferredTextSize, largestFittingSize, lineLayout, fitSignature, type TextLine, type ActiveTextLine, type TextFitReport } from "@/lib/stamp-text";

const DEFAULT_INK = "#1f3f8f";
const COLORS: Record<string, string> = {
  Blue: DEFAULT_INK, Black: "#1b1b1b", Red: "#a3271f", Green: "#2c6b3a", Walnut: "#6b4428", Burgundy: "#6e1f2c",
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

type FitCallback = { onFit?: ((report: TextFitReport) => void) | undefined; gap?: number | undefined; selected?: number | undefined; onSelect?: ((number: number) => void) | undefined };
export type PreviewProps = FitCallback & { kind: "plate" | "stamp"; lines: TextLine[]; shape?: string | undefined; color?: string | undefined; material?: string | undefined; body?: string | undefined; model?: string | undefined };
type TextMesh = Parameters<NonNullable<ComponentProps<typeof Text>["onSync"]>>[0];

function FittedLine({ line, fontSize, width, rowHeight, y, z, ink, onFit, gap = 1, selected, onSelect }: FitCallback & { line: ActiveTextLine; fontSize: number; width: number; rowHeight: number; y: number; z: number; ink: string }) {
  const meshRef = useRef<TextMesh | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0, x: 0 });
  const outline = line.bold ? fontSize * 0.025 : 0;
  const fit = useCallback((mesh: TextMesh) => {
    const bounds = mesh.textRenderInfo?.blockBounds;
    // Wait for glyphs matching the current text/size before reporting a fit.
    if (!bounds || mesh.textRenderInfo?.parameters.text !== line.text || mesh.textRenderInfo?.parameters.fontSize !== fontSize) return;
    if (mesh.textRenderInfo?.parameters.letterSpacing !== line.tracking / 100) return;
    const measuredWidth = bounds[2] - bounds[0] + outline * 2;
    const measuredHeight = bounds[3] - bounds[1] + outline * 2;
    const capacity = Math.min(width / Math.max(measuredWidth, 0.001), rowHeight / Math.max(measuredHeight, 0.001));
    const scale = fitTextScale(measuredWidth, measuredHeight, width, rowHeight);
    const fittedWidth = measuredWidth * scale;
    const x = line.alignment === "left" ? -(width - fittedWidth) / 2 : line.alignment === "right" ? (width - fittedWidth) / 2 : 0;
    mesh.scale.setScalar(scale);
    mesh.position.x = x;
    setBox((previous) => previous.width === fittedWidth && previous.height === measuredHeight * scale && previous.x === x ? previous : { width: fittedWidth, height: measuredHeight * scale, x });
    onFit?.({ ...line, reduced: scale < 1 - 0.000001, maxSize: largestFittingSize(line.size, capacity), signature: fitSignature(line, gap) });
  }, [line, fontSize, width, rowHeight, onFit, outline, gap]);
  useLayoutEffect(() => {
    if (meshRef.current) fit(meshRef.current);
  }, [fit]);
  return <group position={[0, y, z]}>
    <Text ref={meshRef} fontSize={fontSize} letterSpacing={line.tracking / 100} outlineWidth={outline} outlineColor={ink} whiteSpace="nowrap" color={ink} anchorX="center" anchorY="middle" textAlign="center" onSync={fit}>{line.text}</Text>
    {onSelect && <mesh position={[0, 0, 0.03]} onClick={(event) => { event.stopPropagation(); onSelect(line.lineNumber); }}><planeGeometry args={[width, rowHeight]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
    {selected === line.lineNumber && box.width > 0 && <Line position={[box.x, 0, 0.04]} points={[[-box.width / 2, -box.height / 2, 0], [box.width / 2, -box.height / 2, 0], [box.width / 2, box.height / 2, 0], [-box.width / 2, box.height / 2, 0], [-box.width / 2, -box.height / 2, 0]]} color={ink} lineWidth={1} />}
  </group>;
}

function ImpressionLines({ lines, width, height, ink, z = 0.015, round = false, onFit, gap = 1, selected, onSelect }: FitCallback & { lines: TextLine[]; width: number; height: number; ink: string; z?: number; round?: boolean }) {
  const active = activeTextLines(lines);
  const spaces = active.map((line) => line.spaceAbove);
  const nudges = active.map((line) => line.nudge);
  return <group>{active.map((line, index) => {
    const layout = lineLayout(active.length, index, width, height, round, gap, line.nudge, line.spaceAbove, spaces, nudges);
    const fontSize = preferredTextSize(line.size, height, layout.fontHeight);
    return <FittedLine key={line.lineNumber} line={line} fontSize={fontSize} width={layout.width} rowHeight={layout.rowHeight} y={layout.y} z={z} ink={ink} onFit={onFit} gap={gap} selected={selected} onSelect={onSelect} />;
  })}</group>;
}

function ImpressionCamera({ width, height }: { width: number; height: number }) {
  const { camera, size } = useThree();
  useLayoutEffect(() => { camera.zoom = Math.min(size.width / width, size.height / height); camera.updateProjectionMatrix(); }, [camera, size.width, size.height, width, height]);
  return null;
}

export function ImpressionPreview(p: PreviewProps) {
  const round = p.kind !== "plate" && (p.model === "self-inking-office-stamp" || p.model === "fine-detail-pre-inked-stamp" || p.model === "custom-company-seal" || (p.model !== "everyday-rubber-stamp" && p.shape === "Round"));
  const width = p.kind === "plate" ? 2.9 : p.model === "fine-detail-pre-inked-stamp" ? 0.88 : p.model === "custom-company-seal" ? 1.2 : p.model === "self-inking-office-stamp" ? 1.12 : p.model === "everyday-rubber-stamp" ? 1.665 : round ? 1.3 : 1.7;
  const height = p.kind === "plate" ? 1.05 : round ? width : p.model === "everyday-rubber-stamp" ? 0.76 : 0.78;
  const ink = COLORS[p.color ?? ""] ?? DEFAULT_INK;
  const guide = round ? Array.from({ length: 65 }, (_, i): [number, number, number] => [Math.cos(i * Math.PI / 32) * width / 2, Math.sin(i * Math.PI / 32) * height / 2, 0]) : [[-width / 2, -height / 2, 0], [width / 2, -height / 2, 0], [width / 2, height / 2, 0], [-width / 2, height / 2, 0], [-width / 2, -height / 2, 0]] as [number, number, number][];
  return <div className="h-full w-full" data-impression-ready><Canvas orthographic camera={{ position: [0, 0, 5], zoom: 1 }} dpr={[1, 2]}>
    <ImpressionCamera width={width * 1.25} height={height * 1.3} />
    <Line points={guide} color={ink} transparent opacity={0.3} lineWidth={1} dashed dashSize={0.025} gapSize={0.02} />
    <Line points={[[0, -height * 0.6, 0], [0, height * 0.6, 0]]} color={ink} transparent opacity={0.15} lineWidth={1} />
    <Line points={round ? guide.map(([x, y, z]) => [x * 1.15, y * 1.15, z] as [number, number, number]) : guide.map(([x, y, z]) => [x * 1.1, y * 1.1, z] as [number, number, number])} color={ink} transparent opacity={0.6} lineWidth={1} />
    <ImpressionLines {...p} width={width} height={height} ink={ink ?? ""} round={round} />
  </Canvas></div>;
}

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
        {p.kind === "plate" ? <Plate {...p} ink={ink} /> : p.model === "everyday-rubber-stamp" ? <HandleStamp {...p} ink={ink} /> : p.model === "self-inking-office-stamp" ? <KnobStamp {...p} ink={ink} /> : p.model === "fine-detail-pre-inked-stamp" ? <BlockStamp {...p} ink={ink} /> : p.model === "custom-company-seal" ? <WaxSeal {...p} ink={ink} /> : <Stamp {...p} ink={ink} />}
        <ContactShadows position={[0, -0.9, 0]} opacity={0.4} blur={2.5} scale={8} />
        <OrbitControls enablePan={false} minDistance={2.5} maxDistance={7} />
      </Canvas>
    </div>
  );
}

function Plate({ lines, material, ink, onFit, gap }: PreviewProps & { ink: string }) {
  const m = MATERIALS[material ?? ""] ?? { color: "#b9bcbf", metal: 1, rough: 0.4 };
  return (
    <group rotation={[-0.15, 0, 0]}>
      <RoundedBox args={[3.2, 1.3, 0.08]} radius={0.04}>
        <meshStandardMaterial color={m.color} metalness={m.metal} roughness={m.rough} transparent={!!m.opacity} opacity={m.opacity ?? 1} />
      </RoundedBox>
      <ImpressionLines lines={lines} width={2.9} height={1.05} ink={ink} z={0.05} onFit={onFit} gap={gap} />
    </group>
  );
}

function Stamp({ lines, shape, body, ink, onFit, gap }: PreviewProps & { ink: string }) {
  const round = shape === "Round";
  const bodyColor = COLORS[body ?? ""] ?? "#6b4428";
  return (
    <group rotation={[-0.72, 0.4, 0]} position={[0, -0.2, 0]}>
      {round ? (
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.8, 0.8, 0.5, 48]} /><meshStandardMaterial color={bodyColor} roughness={0.5} /></mesh>
      ) : (
        <RoundedBox args={[1.9, 0.5, 1.0]} radius={0.06} position={[0, 0.25, 0]}><meshStandardMaterial color={bodyColor} roughness={0.5} /></RoundedBox>
      )}
      <mesh position={[0, 0.85, 0]}><cylinderGeometry args={[0.18, 0.28, 0.7, 24]} /><meshStandardMaterial color={bodyColor} roughness={0.4} /></mesh>
      <mesh position={[0, 1.3, 0]}><sphereGeometry args={[0.32, 32, 32]} /><meshStandardMaterial color={bodyColor} roughness={0.4} /></mesh>
      {/* Show the customized impression face toward the camera. */}
      <group position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        {round ? (
          <mesh><circleGeometry args={[0.78, 48]} /><meshStandardMaterial color="#f1ece2" side={2} /></mesh>
        ) : (
          <mesh><planeGeometry args={[1.85, 0.95]} /><meshStandardMaterial color="#f1ece2" side={2} /></mesh>
        )}
        <ImpressionLines lines={lines} width={round ? 1.3 : 1.7} height={round ? 1.3 : 0.78} round={round} ink={ink} onFit={onFit} gap={gap} />
      </group>
    </group>
  );
}

type SP = PreviewProps & { ink: string };
function Face({ lines, ink, round, w = 1.85, h = 0.95, y = -0.02, bg = "#f1ece2", onFit, gap }: SP & { round: boolean; w?: number; h?: number; y?: number; bg?: string }) {
  const r = Math.min(w, h) / 2;
  return (
    <group position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <mesh>{round ? <circleGeometry args={[r, 48]} /> : <planeGeometry args={[w, h]} />}<meshStandardMaterial color={bg} side={2} /></mesh>
      {round && <mesh position={[0, 0, 0.012]}><ringGeometry args={[r * 0.86, r * 0.92, 48]} /><meshBasicMaterial color={ink} side={2} /></mesh>}
      <ImpressionLines lines={lines} width={round ? r * 1.6 : w * 0.9} height={round ? r * 1.6 : h * 0.8} round={round} ink={ink} onFit={onFit} gap={gap} />
    </group>
  );
}
const Tilt = ({ children }: { children: ReactNode }) => <group rotation={[-0.72, 0.4, 0]} position={[0, -0.2, 0]}>{children}</group>;

/** Cream wooden handle on a rectangular mount. */
function HandleStamp(p: SP) {
  const cream = "#ece3c4";
  return (
    <>
      <Tilt>
        <RoundedBox args={[1.9, 0.25, 1]} radius={0.04} position={[0, 0.12, 0]}><meshStandardMaterial color={cream} roughness={0.55} /></RoundedBox>
        <mesh position={[0, 0.03, 0]}><boxGeometry args={[1.88, 0.06, 0.98]} /><meshStandardMaterial color="#3a3a3a" /></mesh>
        <mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.12, 0.2, 0.8, 24]} /><meshStandardMaterial color={cream} roughness={0.5} /></mesh>
        <mesh position={[0, 1.15, 0]} scale={[1, 0.8, 1]}><sphereGeometry args={[0.3, 32, 32]} /><meshStandardMaterial color={cream} roughness={0.5} /></mesh>
        <Face {...p} round={false} y={-0.005} />
      </Tilt>
    </>
  );
}

/** Red knob handle with a navy round mount. */
function KnobStamp(p: SP) {
  return (
    <Tilt>
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.72, 0.72, 0.24, 48]} /><meshStandardMaterial color="#1c2550" roughness={0.4} /></mesh>
      <mesh position={[0, 0.32, 0]}><cylinderGeometry args={[0.35, 0.5, 0.18, 32]} /><meshStandardMaterial color="#1c2550" roughness={0.4} /></mesh>
      <mesh position={[0, 0.78, 0]}><cylinderGeometry args={[0.42, 0.24, 0.8, 32]} /><meshStandardMaterial color="#c8261f" roughness={0.3} /></mesh>
      <mesh position={[0, 1.18, 0]} scale={[1, 0.45, 1]}><sphereGeometry args={[0.42, 32, 32]} /><meshStandardMaterial color="#c8261f" roughness={0.3} /></mesh>
      <Face {...p} round w={1.4} h={1.4} />
    </Tilt>
  );
}

/** Compact grey pre-inked block with a black base band. */
function BlockStamp(p: SP) {
  return (
    <Tilt>
      <mesh position={[0, 0.18, 0]}><boxGeometry args={[1.15, 0.36, 1.15]} /><meshStandardMaterial color="#202020" roughness={0.5} /></mesh>
      <RoundedBox args={[1.05, 0.9, 1.05]} radius={0.08} position={[0, 0.8, 0]}><meshStandardMaterial color="#c9cbcd" roughness={0.45} /></RoundedBox>
      <RoundedBox args={[1.12, 0.12, 1.12]} radius={0.03} position={[0, 1.28, 0]}><meshStandardMaterial color="#9fa2a5" roughness={0.4} /></RoundedBox>
      <Face {...p} round w={1.1} h={1.1} />
    </Tilt>
  );
}

/** Brass wax-seal stamp with wooden handle, beside a gold wax impression. */
function WaxSeal(p: SP) {
  const gold = "#c99a2e";
  return (
    <>
      <group position={[-1.0, -0.2, -0.6]} rotation={[0.2, 0, 0.5]} scale={0.8}>
        <mesh><cylinderGeometry args={[0.38, 0.38, 0.22, 48]} /><meshStandardMaterial color="#b5853a" metalness={0.9} roughness={0.3} /></mesh>
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.16, 0.3, 0.3, 32]} /><meshStandardMaterial color="#b5853a" metalness={0.9} roughness={0.3} /></mesh>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.2, 0.14, 1.1, 32]} /><meshStandardMaterial color="#7a4a26" roughness={0.6} /></mesh>
        <mesh position={[0, 1.5, 0]}><sphereGeometry args={[0.22, 32, 32]} /><meshStandardMaterial color="#7a4a26" roughness={0.6} /></mesh>
      </group>
      <group position={[0.4, -0.5, 0]} rotation={[0.7, 0, 0]} scale={0.85}>
        <mesh><cylinderGeometry args={[0.95, 1.0, 0.12, 12]} /><meshStandardMaterial color={gold} metalness={0.6} roughness={0.35} /></mesh>
        <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.7, 0.76, 48]} /><meshStandardMaterial color="#8a6418" metalness={0.6} roughness={0.4} /></mesh>
        <group position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ImpressionLines lines={p.lines} width={1.2} height={1.2} round ink="#7a560f" z={0} onFit={p.onFit} gap={p.gap} />
        </group>
      </group>
    </>
  );
}
