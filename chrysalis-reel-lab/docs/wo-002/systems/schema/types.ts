/**
 * Chrysalis Unified Effect, Parameter, Layer & Modulation Contract (v1.0.0)
 * Canonical interface shared by all 6 packs and designed to adopt or reconcile
 * provisional schemas from MelodicBloom/chrysalis-spatial-engine.
 */

export type PackId =
  | "composition"
  | "audio"
  | "hdr-optical"
  | "spatial-3d"
  | "glitch-signal"
  | "material-morphology"
  | "simulation";

export type NodeKind =
  | "input"
  | "simulation"
  | "material"
  | "geometry"
  | "effect"
  | "compositor"
  | "output";

export type EpistemicClaim =
  | "physically-based"
  | "physically-inspired"
  | "numerical-simulation"
  | "artistic-stylized";

export type BackendKind = "webgl2" | "threejs-r188" | "webgpu" | "canvas2d" | "cpu-worker";
export type ColorSpace = "linear-srgb" | "srgb" | "linear-rec2020" | "data-noncolor";
export type AlphaMode = "opaque" | "premultiplied" | "straight" | "mask";
export type QualityTier = "low" | "balanced" | "high" | "ultra";
export type BlendMode = "normal" | "add" | "screen" | "multiply" | "overlay" | "softLight" | "difference" | "max";

export type ParamType = "float" | "int" | "bool" | "enum" | "color" | "vec2" | "vec3" | "curve" | "asset";
export type ParamTier = "essential" | "advanced" | "internal";

export interface ParameterSpec<T = unknown> {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly type: ParamType;
  readonly default: T;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly unit?: string;
  readonly scale?: "linear" | "log" | "exp";
  readonly options?: readonly { value: string; label: string }[];
  readonly tier: ParamTier;
  readonly modulatable?: boolean;
  readonly safeRange?: readonly [number, number];
  readonly group?: string;
}

export interface PortSpec {
  readonly name: string;
  readonly type: "rgba16f" | "rgba8" | "rg16f" | "depth" | "normal" | "motion" | "geometry" | "material" | "field" | "scalar" | "audio-frame";
  readonly optional?: boolean;
}

export interface TierBudget {
  readonly enabled: boolean;
  readonly dprMax: number;
  readonly maxPixels: number;
  readonly iterations?: number;
  readonly notes?: string;
}

export interface EffectDescriptor {
  readonly schemaVersion: "1.0.0";
  readonly id: string;
  readonly version: string;
  readonly pack: PackId;
  readonly kind: NodeKind;
  readonly epistemicClaim: EpistemicClaim;
  readonly backends: readonly BackendKind[];
  readonly colorSpace: ColorSpace;
  readonly alphaMode: AlphaMode;
  readonly inputs: readonly PortSpec[];
  readonly outputs: readonly PortSpec[];
  readonly parameters: readonly ParameterSpec[];
  readonly qualityTiers: Record<"low" | "balanced" | "high", TierBudget> & { ultra?: TierBudget };
  readonly deterministic: boolean;
  readonly reducedMotionBehavior: string;
}

export interface AudioFeatureFrame {
  readonly timestampSec: number;
  readonly playing: boolean;
  readonly currentTimeSec: number;
  readonly durationSec: number;
  readonly rms: number;
  readonly peak: number;
  readonly onset: number;
  readonly low: number;
  readonly mid: number;
  readonly high: number;
  readonly spectralCentroid: number;
  readonly spectralFlux: number;
  readonly spectralRolloff: number;
  readonly beatConfidence: number;
  readonly bpmEstimate: number | null;
}

export interface ModulationRoute {
  readonly id: string;
  readonly source: "audio" | "pointer" | "lfo" | "midi" | "gyro" | "timeline";
  readonly feature: string;
  readonly targetLayerId: string;
  readonly targetParamId: string;
  readonly inMin: number;
  readonly inMax: number;
  readonly outMin: number;
  readonly outMax: number;
  readonly curve: "linear" | "easeIn" | "easeOut" | "sCurve" | "step";
  readonly invert: boolean;
  readonly bias: number;
  readonly gain: number;
  readonly depth: number;
  readonly attackMs: number;
  readonly releaseMs: number;
  readonly threshold: number;
  readonly enabled: boolean;
}

export interface LayerMask {
  readonly sourceLayerId: string;
  readonly space: "uv" | "screen" | "world";
  readonly invert: boolean;
  readonly feather: number;
}

export interface LayerNode {
  readonly id: string;
  readonly effectId: string;
  readonly effectVersion: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly order: number;
  readonly group?: string;
  readonly inputRefs: Record<string, string>;
  readonly params: Record<string, unknown>;
  readonly blendMode: BlendMode;
  readonly opacity: number;
  readonly mask?: LayerMask;
  readonly modulationRoutes: readonly ModulationRoute[];
  readonly serializationVersion: "1.0.0";
}

export interface RenderContext {
  readonly backend: BackendKind;
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly timeSec: number;
  readonly dtSec: number;
  readonly frameIndex: number;
  readonly tier: QualityTier;
  readonly reducedMotion: boolean;
  readonly audio: AudioFeatureFrame;
  readonly pointer: { x: number; y: number; vx: number; vy: number; pressure: number; active: boolean };
}

export interface EffectModule {
  readonly descriptor: EffectDescriptor;
  init(ctx: RenderContext): Promise<void> | void;
  resize(width: number, height: number, dpr: number): void;
  update(ctx: RenderContext, resolvedParams: Record<string, unknown>): void;
  render(ctx: RenderContext, inputs: Record<string, unknown>, output: unknown): void;
  onContextLost?(): void;
  onContextRestored?(ctx: RenderContext): Promise<void> | void;
  dispose(): void;
}

/**
 * Adapter contract for adopting or reconciling provisional node/parameter schemas
 * delivered by MelodicBloom/chrysalis-spatial-engine (v0.1 / v0.2).
 */
export interface SpatialEngineAdapter<TProvisionalNode = unknown, TProvisionalParam = unknown> {
  readonly spatialEngineVersion: string;
  readonly schemaAlignmentStatus: "provisional-adapted" | "adopted-native" | "reconciled";
  toParameterSpec(param: TProvisionalParam): ParameterSpec;
  toEffectDescriptor(node: TProvisionalNode): EffectDescriptor;
  validateCompatibility(node: TProvisionalNode): { ok: boolean; errors: string[]; warnings: string[] };
}
