import * as THREE from 'three';
import {
  BakedHeightMapResult,
  createBarkNormalTexture,
  createOutdoorEnvTexture,
  createStoneReliefNormalTexture,
  createTerrainNormalDetailTexture,
  createTireTreadTexture,
  createWorldHeightMapTexture,
  disposeOutdoorEnvTexture,
} from './pcGraphics';
import {
  DEFAULT_FLIGHT_CONFIG,
  FlightConfig,
  FlightInput,
  FlightState,
  TelemetryPoint,
  applyBreezeRingBoost,
  computeContinuousWingKinematics,
  createInitialFlightState,
  damp,
  evaluateBreezeRingPassage,
  stepFlightPhysics,
} from './flightPhysics';
import { JourneyState, createInitialJourneyState, evaluateGatePassage } from './journeyRules';
import {
  LevelDifficulty,
  WATER_LEVEL,
  WorldMapData,
  WorldMapId,
  getDefaultLevelForMap,
  getLevelSpec,
  getLevelWorldData,
} from './worldLayout';
import {
  AaaShaderContext,
  BreezeRingVisual,
  DroneRig,
  GateThemeColors,
  GateVisual,
  HoverboardRig,
  InkBrushStream,
  InkRoadDeckMesh,
  LandingRingVisual,
  SciFiPlaneRig,
  SpiritKartRig,
  SpiritRig,
  StreetSpraySmokeSystem,
  TAIL_SEGMENT_LENGTHS,
  WingRibbonTrail,
  XRayBeaconHandle,
  createBreezeRingGroup,
  createContactShadowTexture,
  createCuteSpiritKart,
  createDroneRig,
  createFrostBumpTexture,
  createHoverboardRig,
  createInkBoostPadGroup,
  createInkBrushStream,
  createInkFinishArchGroup,
  createInkObstacleGroup,
  RoadConstructionVfxRig,
  createInkOrbGroup,
  createInkRoadDeckMesh,
  createKeystoneShrineGroup,
  createLagoonDraftGroup,
  createLandingRingVisual,
  createRoadConstructionVfxRig,
  createSciFiFutureCar,
  createSciFiPlaneRig,
  createSpiritCreature,
  createStreetSpraySmokeSystem,
  createThermalPlumeGroup,
  createWindGateGroup,
  createWingRibbonTrail,
  disposeRoadConstructionVfxRig,
  disposeSciFiPlaneRig,
  disposeStreetSpraySmokeSystem,
  resetHoverboardTrails,
  resetStreetSpraySmokeSystem,
  setInkDeckSciFiMode,
  syncInkDrawRibbonGeometry,
  syncInkHighwayGeometry,
  updateDroneRig,
  updateHoverboardRig,
  updateLandingRingVisual,
  updateRoadConstructionVfxRig,
  updateSciFiCarWaterTransform,
  updateSciFiPlaneRig,
  updateStreetSpraySmokeSystem,
} from './sceneModels';
import { ClassicPlaneRig, createClassicPlaneRig } from '../world/classicPlaneRig';
import { WatercraftRig, createWatercraftRig } from '../world/watercraftRig';
import { expDamp, expDampAngle, wrapAngleRad } from './hoverboardKinematics';
import {
  HoverboardInput,
  HoverboardState,
  LandingPreview,
  LandingRating,
  ROAD_INK_TYPE_META,
  RoadInkType,
  createInitialHoverboardState,
  cycleRoadInkType,
  predictHoverboardLanding,
  stepHoverboardOnRoad,
} from './hoverboardPhysics';
import {
  GamepadSnapshot,
  createEmptyGamepadSnapshot,
  pollBrowserGamepad,
} from './gamepadInput';
import {
  SpineChain,
  createSpineChain,
  resetSpineChain,
  stepSpineChain,
} from './spiritKinematics';
import {
  AiKartState,
  GOLDEN_CHAOS_EFFECTS,
  GoldenChaosEffectId,
  InkBoostPad,
  InkDrawState,
  InkKeystone,
  InkOrb,
  InkRaceOutcome,
  InkRoadLevel,
  InkRoadStage,
  InkTopDownTarget,
  KART_KMH_SCALE,
  KartInput,
  KartState,
  ROAD_CURB_WIDTH,
  ROAD_HALF_WIDTH,
  ROAD_MODIFIER_META,
  ROAD_Y_OFFSET,
  RoadModifierType,
  RoadNode,
  RoadRuleStatus,
  buildScenicTestRoadNodes,
  createInitialAiKarts,
  createInitialInkDrawState,
  createInitialKartState,
  evaluateInkRoadRule,
  generateInkCampaignLevel,
  generateInkRoadLevel,
  getDrawnModifierTypes,
  getInkLevelSpec,
  isInkFinishUnlocked,
  rewindInkRoad,
  smoothRoadNodesForRacing,
  stepAiKartsOnRoad,
  stepInkTopDownBrush,
  stepKartOnRoad,
  updateInkDrawingStep,
} from './inkRoadMode';
import {
  CEL_INK_COLOR,
  CelStyleOptions,
  GameModeId,
  ShadingStyle,
  createCelGradientTexture,
  createCelOutlineMaterial,
  createSmoothOutlineGeometry,
  getCelPalette,
  isCelShadedStyle,
} from './celShading';
import { SerenityAudio } from './audio';
import {
  MyMapWorldHandle,
  createMyMapWorld,
} from '../world/myMapWorld';
import { GLADE_HALF_SIZE } from '../world/gladeBiomes';
import type { GladeWeatherId } from '../world/gladeWeather';
import {
  DeliveryBeaconHandle,
  createDeliveryBeaconScene,
} from '../world/deliveryBeaconScene';
import {
  VehicleEvolutionRigHandle,
  createVehicleEvolutionRig,
} from '../world/vehicleEvolutionRig';
import {
  CourierMotorcycleRigHandle,
  createCourierMotorcycleRig,
} from '../world/motorcycleRig';
import {
  DeliveryParcelHandle,
  createDeliveryParcelSystem,
} from '../world/deliveryParcelMesh';
import {
  DeliveryTrafficSceneHandle,
  createDeliveryTrafficScene,
} from '../world/deliveryTrafficScene';
import {
  DeliveryAerialSceneHandle,
  createDeliveryAerialScene,
} from '../world/deliveryAerialScene';
import {
  DeliveryPickupsSceneHandle,
  createDeliveryPickupsScene,
} from '../world/deliveryPickupsScene';
import {
  DeliveryVfxSceneHandle,
  createDeliveryVfxScene,
} from '../world/deliveryVfxScene';
import {
  ORIGAMI_SWAP_APEX,
  OrigamiMorphVfxHandle,
  computeOrigamiHingeKinematics,
  computeOrigamiVehicleScale,
  createOrigamiMorphVfx,
} from '../world/origamiMorphVfx';
import {
  KAZE_SWAP_APEX,
  computeKazeVehicleScale,
} from '../world/kazeMorphChoreography';
import {
  type KazeMorphVfxHandle,
  createKazeMorphVfx,
} from '../world/kazeMorphVfx';
import {
  type OrigamiVehicleStyleController,
  createOrigamiVehicleStyleController,
} from '../world/origamiVehicleShader';
import {
  type ProceduralMorphWorldSceneHandle,
  createProceduralMorphWorldScene,
} from '../world/proceduralMorphWorldScene';
import {
  PROC_PLAYABLE_RADIUS,
  type ProceduralMorphMap,
} from './proceduralMorphMap';
import {
  type CourierSettings,
  type DeliveryDropMode,
  type MorphTerrain,
  loadCourierSettings,
  normalizeCourierSettings,
} from './deliverySettings';
import {
  type ActiveParcelThrowState,
  type ThrowAimEvaluation,
  createInitialParcelThrowState,
  evaluateParcelThrowAim,
  launchParcelThrow,
  stepParcelThrow,
} from './deliveryThrowSystem';
import {
  type DeliveryMorphState,
  type MorphTimingRating,
  type SkillPointSource,
  MORPH_GREAT_CUTOFF_SEC,
  MORPH_MAX_SP,
  MORPH_PERFECT_CUTOFF_SEC,
  MORPH_SKILL_COST,
  SKILL_POINT_DISPLAY_META,
  awardSkillPoints,
  canAffordMorph,
  createInitialDeliveryMorphState,
  detectMorphSurfaceContext,
  getAvailableMorphTarget,
  getPostMorphSpeedMultiplier,
  rearmMorphWindowForNewStop,
  setMorphFeedbackHint,
  stepDeliveryMorphState,
  syncMorphStateWithSettings,
  tickSkillPointFeedback,
  triggerContextMorph,
  type TriggerMorphResult,
} from './deliveryMorphSystem';
import {
  type ActiveVehicleResourceSnapshot,
  type DeliveryVehicleResourceBank,
  type VehicleResourceKind,
  HOVERBOARD_TRICK_CHARGE_REWARD,
  createInitialVehicleResourceBank,
  getActiveVehicleResourceSnapshot,
  refillAllVehiclesOnDeliveryStop,
  refillVehicleResource,
  stepVehicleResourceBank,
} from './deliveryVehicleResources';
import {
  type DeliveryVfxState,
  type KineticCallout,
  type VfxEdgeTreatment,
  addCameraTrauma,
  createInitialDeliveryVfxState,
  pushKineticCallout,
  stepDeliveryVfx,
  triggerArrivalCelebration,
  triggerEdgePulse,
  triggerFovPunch,
  triggerImpactFlash,
} from './deliveryVfxState';
import {
  type VehicleAnimationState,
  createInitialVehicleAnimationState,
  stepVehicleAnimation,
  triggerSuspensionImpulse,
} from './vehicleAnimation';
import {
  type DeliverySurfaceKind,
  getDeliveryChargeNodes,
  queryDeliveryRoadSurface,
} from '../world/deliveryInfrastructure';
import {
  type AltitudeBand,
  type DroneBatteryState,
  type PlaneFuelState,
  WATER_VEHICLE_AIR_SPEED_SCALE,
  WATER_VEHICLE_WATER_SPEED_SCALE,
  createInitialDroneBatteryState,
  createInitialPlaneFuelState,
  evaluatePlaneAndBirdAltitude,
  isPlaneOrBirdVehicle,
  isWaterSpecialistVehicle,
  refillPlaneFuel,
  resolveAerialObstacleCollisions,
  stepDroneBatteryAndInduction,
  stepPlaneFuel,
} from './deliveryAerialPhysics';
import {
  type ActivePickupHudBadge,
  type ActivePickupModifiers,
  type DeliveryPickupRunState,
  type PickupKind,
  applyPickupKindToState,
  computeActivePickupModifiers,
  consumeBubbleWrapShield,
  createDeliveryPickupsForContract,
  getActivePickupBadges,
  stepDeliveryPickups,
} from './deliveryPickups';
import {
  type DeliveryFlowState,
  type FlowModifiers,
  type FlowTier,
  addFlowBurst,
  computeFlowModifiers,
  computeFlowReceiptBonus,
  createInitialDeliveryFlowState,
  getFlowTierForMeter,
  resetFlowOnImpact,
  stepDeliveryFlow,
  trimFlowOnHazard,
} from './deliveryFlow';
import {
  type DeliveryTrafficCar,
  type ParkPromptState,
  checkDeliverySpeedBump,
  computeSurfaceModifiers,
  createDeliveryTrafficRoster,
  detectObstacleNearMiss,
  getVehicleCollisionProfile,
  resolveCircleObstaclesCollision,
  resolveTrafficInteractions,
  resolveWorldObstacleCollisions,
  stepDeliveryTraffic,
  stepParkToDeliver,
} from './deliveryWorldPhysics';
import {
  VehiclePhysicsModifiers,
  VehicleUpgradeRecord,
  computeVehiclePhysicsModifiers,
  createDefaultVehicleUpgradeRecord,
} from './courierGarage';
import {
  CourierVehicleId,
  DEFAULT_COURIER_VEHICLE_ID,
  DeliveryContract,
  DeliveryReceipt,
  DeliveryRunState,
  type LiveRequirementHudStatus,
  advanceDeliveryStop,
  applyCargoImpact,
  buildProceduralMapForContract,
  createDeliveryRunState,
  evaluateDeliveryReceipt,
  evaluateLiveRequirementStatus,
  generateDispatchBoard,
  getActiveDeliveryStop,
  getContractSpawnPose,
  getCourierVehicleSpec,
  isExpressGuaranteeStillValid,
  stepDeliveryRunTimers,
} from './deliveryMode';
import { renderDeliveryMinimap } from './deliveryMinimap';
import {
  GraphicsQualityId,
  getGraphicsQualityPreset,
} from './graphicsQuality';
import {
  DEFAULT_LOADOUT,
  FlyerType,
  RiderType,
  RoadVisualType,
  VehicleLoadout,
  legacyStyleFromLoadout,
  loadoutFromLegacyStyle,
  normalizeLoadout,
} from './loadout';
import {
  OpenWorldTravelMode,
  createInitialOpenWorldCarState,
  createInitialOpenWorldHoverboardState,
  predictOpenWorldHoverboardLanding,
  stepOpenWorldCar,
  stepOpenWorldHoverboard,
} from './openWorldVehiclePhysics';
import {
  SKY_CLIMB_POWERUP_META,
  SkyClimbPowerUpType,
  SkyClimbState,
  activateSkyClimbPowerUp,
  createInitialSkyClimbState,
  sampleSkyClimbSurface,
  stepSkyClimb,
} from './skyClimbMode';
import {
  SkyClimbSceneController,
  createSkyClimbSceneController,
} from './skyClimbScene';
import type { SkyClimbHudSnapshot } from '../components/SkyClimbOverlay';

export type { OpenWorldTravelMode, SkyClimbHudSnapshot };

export type GameMode = GameModeId;
export type { ShadingStyle };
export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type VehicleStyle = 'hover' | 'scifi' | 'classic';
export type { FlyerType, RiderType, RoadVisualType, VehicleLoadout };

export interface HoverboardHudSnapshot {
  score: number;
  combo: number;
  perfectStreak: number;
  flipsLanded: number;
  currentRoadType: RoadInkType;
  grounded: boolean;
  isFlipping: boolean;
  isCrashing: boolean;
  landingPreviewText: string;
  landingPreviewColor: string;
  lastLandingText: string;
  lastLandingRating: LandingRating | null;
  lastLandingTimer: number;
}

export interface InkRoadHudSnapshot {
  stage: InkRoadStage;
  raceOutcome: InkRaceOutcome;
  inkRemaining: number;
  inkMax: number;
  totalLength: number;
  keystonesCollected: number;
  totalKeystones: number;
  finishUnlocked: boolean;
  blockedWarning: boolean;
  needsKeystones: boolean;
  needsRule: boolean;
  roadRule: RoadRuleStatus;
  collectedModifiers: RoadModifierType[];
  outOfInk: boolean;
  limitedInk: boolean;
  isPaintingInk: boolean;
  roadVisualType: RoadVisualType;
  activeRoadInkType: RoadInkType;
  isDrifting: boolean;
  driftCharged: boolean;
  onRoad: boolean;
  boostActive: boolean;
  activeModifier: RoadModifierType | null;
  activeModifierTimer: number;
  activeChaosEffect: GoldenChaosEffectId | null;
  downhillOverdrive: number;
  isKartSubmerged: boolean;
  kartProgress: number;
  kartSpeed: number;
  raceTime: number;
  boostsHit: number;
  seed: number;
  levelNumber: number;
  levelTitle: string;
  difficulty: LevelDifficulty;
  lengthLabel: string;
  isCustomRandom: boolean;
  guardrailsEnabled: boolean;
  aiRacersEnabled: boolean;
  graffitiSprayMode: boolean;
  topDownCamera: boolean;
  brushAltitude: number;
  racePosition: number;
  totalRacers: number;
  hoverboard?: HoverboardHudSnapshot;
}

export interface DeliveryHudSnapshot {
  contract: DeliveryContract;
  vehicleId: CourierVehicleId;
  currentStopIndex: number;
  totalStops: number;
  activeStopName: string;
  elapsedTime: number;
  packageCondition: number;
  conditionGhost: number;
  impactCount: number;
  lastImpactReason: string;
  lastImpactTimer: number;
  expressGuarantee: boolean;
  expressStillValid: boolean;
  distanceRemaining: number;
  relativeBearingRad: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  completed: boolean;
  receipt: DeliveryReceipt | null;
  onRoad: boolean;
  surfaceKind: DeliverySurfaceKind;
  surfaceLabel: string;
  surfaceSpeedScale: number;
  surfaceDamageMult: number;
  parkProgress: number;
  parkPrompt: ParkPromptState;
  wheelieActive: boolean;
  driftTier: number;
  nearMissCount: number;
  aerialAgl: number;
  aerialBand: AltitudeBand;
  aerialBandLabel: string;
  aerialSpeedBonusPct: number;
  aerialAtCeiling: boolean;
  droneBattery: number;
  droneCharging: boolean;
  droneChargeSourceLabel: string;
  droneLimpMode: boolean;
  planeFuel: number;
  planeFuelReserve: boolean;
  planeFuelLabel: string;
  bubbleWrapActive: boolean;
  smokeAlpha: number;
  glitchInverted: boolean;
  apexActive: boolean;
  lowGActive: boolean;
  lowGWarning: boolean;
  activePickups: ActivePickupHudBadge[];
  bonusCashTips: number;
  vaultSealsFound: number;
  speedKmh: number;
  flowMeter: number;
  flowTier: FlowTier;
  flowTierLabel: string;
  flowColorHex: string;
  flowSpeedBonusPct: number;
  flowSpeedlineIntensity: number;
  flowCleanStreakSec: number;
  flowResetNotice: boolean;
  flowLastBurstLabel: string;
  hoverLandingRating: LandingRating | null;
  hoverPerfectStreak: number;
  gamepadConnected: boolean;
  empActive: boolean;
  iceTiresActive: boolean;
  hyperTorqueActive: boolean;
  vfxEdgeKind: VfxEdgeTreatment;
  vfxEdgeColor: string;
  vfxEdgeAlpha: number;
  vfxImpactFlashAlpha: number;
  vfxImpactFlashColor: string;
  vfxCallouts: readonly {
    id: number;
    title: string;
    subtitle: string;
    accentHex: string;
    category: KineticCallout['category'];
    progress: number;
  }[];
  dropMode: DeliveryDropMode;
  throwInRange: boolean;
  throwLocked: boolean;
  throwInFlight: boolean;
  skillPoints: number;
  morphCost: number;
  morphCanAfford: boolean;
  morphEnabled: boolean;
  morphAutoEnabled: boolean;
  morphCurrentTerrain: MorphTerrain;
  morphPerfectStreak: number;
  morphRoadVehicle: CourierVehicleId;
  morphOffroadVehicle: CourierVehicleId;
  morphAirVehicle: CourierVehicleId;
  morphWaterVehicle: CourierVehicleId;
  morphWindowActive: boolean;
  morphWindowTerrain: MorphTerrain | null;
  morphTargetVehicleId: CourierVehicleId | null;
  morphAvailableTargetId: CourierVehicleId | null;
  morphAvailableTerrain: MorphTerrain | null;
  morphWindowRemainingSec: number;
  morphWindowDurationSec: number;
  morphPerfectCutoffSec: number;
  morphGreatCutoffSec: number;
  morphLastRating: MorphTimingRating | null;
  morphLastSkillLabel: string;
  morphFeedbackHint: string;
  morphInProgressTargetId: CourierVehicleId | null;
  vehicleResourceKind: VehicleResourceKind;
  vehicleResourceLevel: number;
  vehicleResourceLow: boolean;
  vehicleResourceDepleted: boolean;
  vehicleResourceRecovering: boolean;
  activeStopTerrain: MorphTerrain;
  proceduralRealmName: string;
  proceduralAnomalyLabel: string;
  proceduralBiomeId: string;
  requirementStatus: LiveRequirementHudStatus;
  postMorphPenaltyActive: boolean;
}

export interface SkillPointsHudEvent {
  id: number;
  source: SkillPointSource;
  amount: number;
  title: string;
  subtitle: string;
  accentHex: string;
  progress: number;
}

export interface SkillPointsHudSnapshot {
  skillPoints: number;
  maxSp: number;
  morphCost: number;
  canMorph: boolean;
  spGainPulse: number;
  lastSpDelta: number;
  recentEvents: SkillPointsHudEvent[];
  wheelieActive: boolean;
  wheelieBalance: number;
  wheelieRisk: number;
  wheelieWipeoutActive: boolean;
  isMotorcycle: boolean;
}

export interface HudSnapshot {
  gatesPassed: number;
  totalGates: number;
  elapsedTime: number;
  windStreamsCaught: number;
  nextGateName: string;
  mode: GameMode;
  shadingStyle: ShadingStyle;
  levelNumber: number;
  levelTitle: string;
  difficulty: LevelDifficulty;
  scaleLabel: string;
  sciFiMode: boolean;
  vehicleStyle: VehicleStyle;
  loadout: VehicleLoadout;
  gamepadConnected: boolean;
  gamepadName: string;
  openWorldMode: OpenWorldTravelMode;
  openWorldHoverboard?: HoverboardHudSnapshot;
  skyClimb?: SkyClimbHudSnapshot;
  inkRoad?: InkRoadHudSnapshot;
  delivery?: DeliveryHudSnapshot;
  skillPointsHud?: SkillPointsHudSnapshot;
}

export interface LiveTelemetryRefs {
  speedBarEl: HTMLDivElement | null;
  speedValueEl: HTMLSpanElement | null;
  timeValueEl: HTMLSpanElement | null;
  flowBadgeEl: HTMLSpanElement | null;
  surgeCueEl?: HTMLButtonElement | null;
  minimapCanvasEl?: HTMLCanvasElement | null;
  deliveryMinimapCanvasEl?: HTMLCanvasElement | null;
  inkBarEl?: HTMLDivElement | null;
  inkTextEl?: HTMLSpanElement | null;
  kartProgressBarEl?: HTMLDivElement | null;
  kartProgressTextEl?: HTMLSpanElement | null;
  inkStatusEl?: HTMLDivElement | null;
  kartRpmArcEl?: SVGPathElement | null;
  kartRpmTextEl?: HTMLSpanElement | null;
  kartKmhEl?: HTMLSpanElement | null;
  kartGearEl?: HTMLSpanElement | null;
  kartDriftBarEl?: HTMLDivElement | null;
  kartDriftLabelEl?: HTMLSpanElement | null;
}

interface PetalParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface WakeParticle extends PetalParticle {
  colorHex: number;
}

interface WaterRipple {
  x: number;
  z: number;
  life: number;
  maxLife: number;
}

// Pre-allocated scratch math objects (Zero GC inside tick loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _vec3Right = new THREE.Vector3();
const _vec3Up = new THREE.Vector3();
const _vec3Back = new THREE.Vector3();
const _vec3Anchor = new THREE.Vector3();
const _vec3TipL = new THREE.Vector3();
const _vec3TipR = new THREE.Vector3();
const _vec3Tangent = new THREE.Vector3();
const _vec3ToCam = new THREE.Vector3();
const _vec3Side = new THREE.Vector3();
const _vec3VelDir = new THREE.Vector3();
const _vec3ZAxis = new THREE.Vector3(0, 0, 1);
const _camTargetPos = new THREE.Vector3();
const _camLookAtPos = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _inkDropColor = new THREE.Color();
const _wakeColor = new THREE.Color();
const _sparkColor = new THREE.Color();
const _fogColorA = new THREE.Color();
const _fogColorB = new THREE.Color();
const _hemiSkyA = new THREE.Color();
const _hemiGroundA = new THREE.Color();

let cachedSoftwareGl: boolean | null = null;

function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export class FlightWorld {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private contextLost = false;
  private audio: SerenityAudio;

  private levelNumber = 1;
  private inkLevelNumber = 1;
  private inkIsCustomRandom = false;
  private mapId: WorldMapId = getLevelWorldData(1).id;
  private mapData: WorldMapData = getLevelWorldData(1);
  private flightConfig: FlightConfig = { ...DEFAULT_FLIGHT_CONFIG };
  private effectiveFlightConfig: FlightConfig = { ...DEFAULT_FLIGHT_CONFIG };

  private worldGroup = new THREE.Group();
  private journeyPropsGroup = new THREE.Group();
  private inkRoadWorldGroup = new THREE.Group();
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private heroLight!: THREE.PointLight;
  private sunDirection = new THREE.Vector3(86, 76, -130).normalize();
  private outdoorEnvMap: THREE.Texture | null = null;
  private outdoorEnvMapKey = '';
  private terrainNormalTex!: THREE.DataTexture;
  private barkNormalTex!: THREE.DataTexture;
  private stoneNormalTex!: THREE.DataTexture;
  private tireTreadTex!: THREE.DataTexture;
  private worldHeightMap: BakedHeightMapResult | null = null;
  private myMap!: MyMapWorldHandle;
  private wasSubmerged = false;
  private savedFogColor = new THREE.Color('#c8eaf7');
  private savedFogDensity = 0.00062;
  private worldSpan = 1920;
  private celToonGradient!: THREE.DataTexture;
  private celPropOutlineMat!: THREE.ShaderMaterial;
  private celCloudOutlineMat!: THREE.ShaderMaterial;
  private frostBumpTex!: THREE.CanvasTexture;
  private contactShadowTex!: THREE.CanvasTexture;
  private renderPixelRatio = 1;
  private graphicsQuality: GraphicsQualityId = 'medium';
  private inspectFreeze = false;

  private spirit: SpiritRig;
  private sciFiPlane!: SciFiPlaneRig;
  private classicPlane!: ClassicPlaneRig;
  private watercraft!: WatercraftRig;
  private droneRig!: DroneRig;
  private hoverboardRig!: HoverboardRig;
  private landingRingVisual!: LandingRingVisual;
  private spineChain!: SpineChain;
  private leftRibbon!: WingRibbonTrail;
  private rightRibbon!: WingRibbonTrail;
  private leftInkBrush!: InkBrushStream;
  private rightInkBrush!: InkBrushStream;
  private gateVisuals: Map<number, GateVisual> = new Map();
  private breezeRingVisuals: BreezeRingVisual[] = [];
  private breezeRingCooldowns: Float32Array = new Float32Array(0);
  private waterMaterial!: THREE.MeshPhysicalMaterial | THREE.ShaderMaterial;
  private skyMaterial: THREE.ShaderMaterial | null = null;
  private terrainShaderTime = { value: 0 };
  private foliageTimeUniforms: Array<{ value: number }> = [];
  private windStreamMaterials: THREE.ShaderMaterial[] = [];
  private thermalMaterials: THREE.ShaderMaterial[] = [];
  private thermalGroups: THREE.Group[] = [];
  private lagoonDraftMaterials: THREE.ShaderMaterial[] = [];
  private lagoonDraftGroups: THREE.Group[] = [];

  // Ink Road puzzle, kart & hoverboard racing state
  private inkSeed = 202604;
  private inkStage: InkRoadStage = 'drawing';
  private inkLevel: InkRoadLevel | null = null;
  private inkDraw: InkDrawState | null = null;
  private inkRaceNodes: RoadNode[] = [];
  private kartState: KartState | null = null;
  private hoverState: HoverboardState | null = null;
  private lastLandingPreview: LandingPreview | null = null;
  private hoverJumpJustPressed = false;
  private prevHoverFlipHold = false;
  private prevHoverCrashed = false;
  private hoverCamRoll = 0;
  private hoverCamLateral = 0;
  private touchInkPaint = false;
  private touchHoverJump = false;
  private touchHoverDrop = false;
  private touchHoverRoll = 0;
  private inkPaintActive = true;
  private prevPaintHeld = true;
  private lastHoverHudSync = 0;
  private kart!: SpiritKartRig;
  private aiKartStates: AiKartState[] = [];
  private aiKarts: SpiritKartRig[] = [];
  private guardrailsEnabled = false;
  private aiRacersEnabled = false;
  private graffitiSprayMode = true;
  private inkTopDownCamEnabled = true;
  private inkTopDownYaw = 0;
  private inkRaceTopDownYaw = 0;
  private inkTouchVerticalDir: -1 | 0 | 1 = 0;
  private inkBrushDropGroup = new THREE.Group();
  private inkBrushDropLine!: THREE.Mesh;
  private inkBrushDropRing!: THREE.Mesh;
  private inkBrushDropMat!: THREE.MeshBasicMaterial;
  private inkBrushDropRingMat!: THREE.MeshBasicMaterial;
  private loadout: VehicleLoadout = { ...DEFAULT_LOADOUT };
  private vehicleStyle: VehicleStyle = 'hover';
  private sciFiMode = false;
  private activeRoadInkType: RoadInkType = 'speed';
  private gamepadSnap: GamepadSnapshot = createEmptyGamepadSnapshot();
  private lastGamepadConnected = false;
  private kartSubmergeMorph = 0;
  private prevKartSubmerged = false;
  private kartMorphPulse = 0;
  private hoverSubmergeMorph = 0;
  private prevHoverSubmerged = false;
  private hoverMorphPulse = 0;
  private aiKartSubmergeMorphs: number[] = [0, 0];
  private planeSubmergeMorph = 0;
  private prevPlaneSubmerged = false;
  private planeMorphPulse = 0;
  private inkDeck!: InkRoadDeckMesh;
  private streetSpraySmoke!: StreetSpraySmokeSystem;
  private roadConstructionVfx!: RoadConstructionVfxRig;
  private sprayVisibilitySmooth = 1.0;
  private roadRevealSmooth = 0.0;
  private wasFinishUnlocked = false;
  private lastRuleHudSync = 0;
  private inkKeystoneVisuals: Array<{
    data: InkKeystone;
    visual: ReturnType<typeof createKeystoneShrineGroup>;
  }> = [];
  private inkOrbVisuals: Array<{ data: InkOrb; group: THREE.Group }> = [];
  private inkBoostVisuals: Array<{ data: InkBoostPad; group: THREE.Group }> = [];
  private inkObstacleGroups: THREE.Group[] = [];
  private inkStartPadMesh: THREE.Mesh | null = null;
  private inkFinishArchGroup: THREE.Group | null = null;
  private inkBounds = { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };
  private lastInkStatusKey = '';
  private inkBoostGlow = 0;

  // Particle systems (InstancedMesh)
  private moteMesh!: THREE.InstancedMesh;
  private motePositions: Float32Array;
  private moteCount = 220;

  private petalMesh!: THREE.InstancedMesh;
  private petalMat!: THREE.MeshBasicMaterial;
  private petals: PetalParticle[] = [];
  private petalCount = 160;

  private wakeMesh!: THREE.InstancedMesh;
  private wakeMat!: THREE.ShaderMaterial;
  private wakeParticles: WakeParticle[] = [];
  private wakeCursor = 0;
  private wakeCount = 78;

  private inkDropMesh!: THREE.InstancedMesh;
  private inkSplashRippleMesh!: THREE.InstancedMesh;
  private inkDrops: Array<PetalParticle & { targetY: number; colorIdx: number }> = [];
  private inkDropCursor = 0;
  private inkDropCount = 96;

  private rippleMesh!: THREE.InstancedMesh;
  private rippleMat!: THREE.ShaderMaterial;
  private rippleAlphas!: Float32Array;
  private rippleAlphaAttr!: THREE.InstancedBufferAttribute;
  private ripples: WaterRipple[] = [];
  private rippleCursor = 0;
  private rippleCount = 28;
  private rippleSpawnTimer = 0;

  private streakMesh!: THREE.InstancedMesh;
  private streakMat!: THREE.ShaderMaterial;
  private streaks: PetalParticle[] = [];
  private streakCursor = 0;
  private streakCount = 36;
  private nitroLensSmooth = 0;

  private sparkMesh!: THREE.InstancedMesh;
  private sparks: WakeParticle[] = [];
  private sparkCursor = 0;
  private sparkCount = 56;

  // Persistent Dual Rear Tire Skidmark Ribbon Pool (zero-GC InstancedMesh)
  private skidMesh!: THREE.InstancedMesh;
  private skidCount = 260;
  private skidCursor = 0;
  private skidSpawnAccum = 0;

  // Telemetry history ring buffer for Settings Graph (~10Hz)
  private telemetryHistory: TelemetryPoint[] = [];
  private lastTelemetrySample = -1;

  // Simulation state
  private phase: GamePhase = 'title';
  private mode: GameMode = 'delivery';
  private openWorldMode: OpenWorldTravelMode = 'fly';
  private shadingStyle: ShadingStyle = 'standard';
  private deliveryBeacon!: DeliveryBeaconHandle;
  private vehicleEvolutionRig!: VehicleEvolutionRigHandle;
  private motorcycleRig!: CourierMotorcycleRigHandle;
  private deliveryParcels!: DeliveryParcelHandle;
  private deliveryTraffic: DeliveryTrafficCar[] = [];
  private deliveryTrafficScene!: DeliveryTrafficSceneHandle;
  private deliveryAerialScene!: DeliveryAerialSceneHandle;
  private deliveryPickupsScene!: DeliveryPickupsSceneHandle;
  private deliveryVfxScene!: DeliveryVfxSceneHandle;
  private origamiMorphVfx!: OrigamiMorphVfxHandle;
  private kazeMorphVfx!: KazeMorphVfxHandle;
  private origamiVehicleStyle: OrigamiVehicleStyleController =
    createOrigamiVehicleStyleController();
  private activeProceduralMap: ProceduralMorphMap | null = null;
  private proceduralWorldScene: ProceduralMorphWorldSceneHandle | null = null;
  private baseMapGroundHeightAt: ((x: number, z: number) => number) | null = null;
  private lastRampLaunchAt = -10;
  private courierSettings: CourierSettings = loadCourierSettings();
  private deliveryThrowState: ActiveParcelThrowState = createInitialParcelThrowState();
  private deliveryThrowAim: ThrowAimEvaluation | null = null;
  private deliveryMorphState: DeliveryMorphState = createInitialDeliveryMorphState();
  private pendingDeliveryMorph: {
    targetVehicleId: CourierVehicleId;
    terrain: MorphTerrain;
    launchSpeedMps: number;
    rating: MorphTimingRating;
    autoTriggered: boolean;
    perfectStreak: number;
    flowGain: number;
    ratingLabel: string;
    accentHex: string;
  } | null = null;
  private deliveryMorphHitstopTimer = 0;
  private deliverySkillTickAccum = 0;
  private highSpeedSpTickAccum = 0;
  private freeRoamWheelieAccum = 0;
  private freeRoamLowFlightAccum = 0;
  private prevMotoWheelieActive = false;
  private prevMotoWheelieBal = 0;
  private lastObstacleNearMissId = '';
  private lastObstacleNearMissAt = -10;
  private lastSpHudSync = 0;
  private deliveryVfx: DeliveryVfxState = createInitialDeliveryVfxState();
  private deliveryVfxFovPunch = 0;
  private deliveryVfxShake = 0;
  private deliveryDroneBattery: DroneBatteryState = createInitialDroneBatteryState();
  private deliveryPlaneFuel: PlaneFuelState = createInitialPlaneFuelState();
  private deliveryVehicleResources: DeliveryVehicleResourceBank =
    createInitialVehicleResourceBank();
  private deliveryActiveResource: ActiveVehicleResourceSnapshot =
    getActiveVehicleResourceSnapshot(this.deliveryVehicleResources, 'motorcycle');
  private deliveryPickups: DeliveryPickupRunState | null = null;
  private deliveryPickupMods: ActivePickupModifiers = {
    speedMultiplier: 1,
    gravityScale: 1,
    gripScale: 1,
    turnRateScale: 1,
    invertControls: false,
    boostDisabled: false,
    obstacleImmune: false,
    forceMaxSurge: false,
    smokeAlpha: 0,
    lowGActive: false,
    lowGWarning: false,
    apexActive: false,
    magnetActive: false,
    bubbleWrapActive: false,
  };
  private deliveryFlow: DeliveryFlowState = createInitialDeliveryFlowState();
  private deliveryFlowMods: FlowModifiers = computeFlowModifiers(this.deliveryFlow);
  private deliveryAerialAgl = 12;
  private deliveryAerialBand: AltitudeBand = 'low';
  private deliveryAerialBandLabel = 'Low Band · Ground Effect';
  private deliveryAerialSpeedMult = 1.0;
  private deliveryAerialAtCeiling = false;
  private deliveryAerialLastHitAt = -10;
  private deliveryLastArcSoundAt = -10;
  private lastPlaneCrashSeq = 0;
  private planeTerrainWarnAt = -10;
  private activeDeliveryUpgradeMods: VehiclePhysicsModifiers = computeVehiclePhysicsModifiers(
    createDefaultVehicleUpgradeRecord(),
  );
  private garageShowcaseActive = false;
  private garageShowcaseVehicleId: CourierVehicleId = DEFAULT_COURIER_VEHICLE_ID;
  private garageShowcaseMods: VehiclePhysicsModifiers = computeVehiclePhysicsModifiers(
    createDefaultVehicleUpgradeRecord(),
  );
  private garageShowcaseAngle = 0.55;
  private deliveryState: DeliveryRunState | null = null;
  private deliveryDestX = 0;
  private deliveryDestY = 0;
  private deliveryDestZ = 0;
  private deliveryDestRadius = 8;
  private deliveryPrevSpeed = 0;
  private deliveryPrevHoverCrashed = false;
  private deliveryPrevInWater = false;
  private deliveryPrevAirborne = false;
  private deliveryVehAnim: VehicleAnimationState = createInitialVehicleAnimationState();
  private deliveryLastRoughLandingTimer = 0;
  private deliverySurfaceKind: DeliverySurfaceKind = 'cobblestone';
  private deliveryOnRoad = true;
  private deliverySurfaceLabel = 'Cobble Road · +18%';
  private deliverySurfaceSpeedScale = 1.0;
  private deliverySurfaceDamageMult = 1.0;
  private deliveryParkProgress = 0;
  private deliveryParkPrompt: ParkPromptState = 'none';
  private deliveryWheelieActive = false;
  private deliveryWheeliePitch = 0;
  private deliveryLastBumpId: string | null = null;
  private deliveryNearMissCount = 0;
  private deliveryCollisionCount = 0;
  private deliveryLastObstacleHitAt = -10;
  private touchMotoWheelie = false;
  private lastDeliveryMinimapRender = -1;
  private lastDeliveryHudSync = 0;
  private onDeliveryComplete?: (receipt: DeliveryReceipt) => void;
  private onRequestDefaultDelivery?: () => void;
  private skyClimbState: SkyClimbState | null = null;
  private skyClimbScene: SkyClimbSceneController | null = null;
  private skyClimbBestEver = (() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem('fuyukaze_skyclimb_best_alt_v1') : null;
      const n = raw ? Number(raw) : 0;
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch {
      return 0;
    }
  })();
  private skyClimbSeed = 7731;
  private flight: FlightState = createInitialFlightState(this.mapData.spawnPose, this.flightConfig);
  private journey: JourneyState = createInitialJourneyState(this.mapData.gates);
  private wasInWindStream = false;
  private wasInThermal = false;
  private lastProcessedMoveSeq = 0;
  private moveBannerText = '';
  private moveBannerTimer = 0;
  private wingBeatPhase = 0;
  private visualWingStroke = 0;
  private visualElbowLag = 0;

  // Camera smoothing state
  private camPos = new THREE.Vector3(
    this.mapData.spawnPose.x,
    this.mapData.spawnPose.y + 4,
    this.mapData.spawnPose.z + 12,
  );
  private camLook = new THREE.Vector3(
    this.mapData.spawnPose.x,
    this.mapData.spawnPose.y,
    this.mapData.spawnPose.z - 15,
  );
  private camSpringDist = 7.4;
  private flyCamYaw = 0;
  private flyCamPitch = 0;
  private flyCamInit = false;
  private titleOrbitAngle = 0.25;
  private kartCamYaw = 0;
  private kartCamPitch = 0;
  private kartCamDist = 5.4;
  private kartCamHeight = 2.05;
  private kartCamLookLat = 0;
  private skyCamDip = 0;
  private skyCamFovPunch = 0;
  private kartCamShake = 0;
  private kartCamSpringOffset = 0;
  private lastMinimapRender = -1;

  // Inputs
  private keysPressed: Set<string> = new Set();
  private kbSteerX = 0;
  private kbSteerY = 0;
  private kbCarSteerX = 0;
  private bumperSteerX = 0;
  private touchSteerX = 0;
  private touchSteerY = 0;
  private gyroSteerX = 0;
  private gyroSteerY = 0;
  private touchSurge = false;
  private touchTuck = false;
  private touchKartThrottle = false;
  private touchKartBrake = false;
  private touchKartDrift = false;
  private touchFlyRoll: -1 | 0 | 1 = 0;
  private touchControlsEnabled =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 ||
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window);
  private surgeJustPressed = false;
  private spiralLeftJustPressed = false;
  private spiralRightJustPressed = false;
  private lastLeftTapAt = -10;
  private lastRightTapAt = -10;
  private pointerDragActive = false;
  private pointerSteerX = 0;
  private pointerSteerY = 0;
  private pointerOriginX = 0;
  private pointerOriginY = 0;
  private freeLookActive = false;
  private freeLookPointerId: number | null = null;
  private freeLookLastX = 0;
  private freeLookLastY = 0;
  private freeLookYawOffset = 0;
  private freeLookPitchOffset = 0;
  private freeLookHoldTimer = 0;
  private invertPitch = false;

  // Loop & callbacks
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastHudEmit = 0;
  private onHudChange: (snapshot: HudSnapshot) => void;
  private onPhaseChange: (phase: GamePhase) => void;
  private onMuteChange?: (muted: boolean) => void;
  private liveRefs: LiveTelemetryRefs;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHudChange: (snapshot: HudSnapshot) => void,
    onPhaseChange: (phase: GamePhase) => void,
    liveRefs: LiveTelemetryRefs,
    audio: SerenityAudio,
    onMuteChange?: (muted: boolean) => void,
    initialOptions?: {
      levelNumber?: number;
      inkLevelNumber?: number;
      shadingStyle?: ShadingStyle;
      flightConfig?: FlightConfig;
      guardrailsEnabled?: boolean;
      aiRacersEnabled?: boolean;
      graffitiSprayMode?: boolean;
      sciFiMode?: boolean;
      vehicleStyle?: VehicleStyle;
      loadout?: Partial<VehicleLoadout>;
      openWorldMode?: OpenWorldTravelMode;
      graphicsQuality?: GraphicsQualityId;
    },
  ) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.onPhaseChange = onPhaseChange;
    this.onMuteChange = onMuteChange;
    this.liveRefs = liveRefs;
    this.audio = audio;

    if (initialOptions?.flightConfig) {
      this.flightConfig = { ...initialOptions.flightConfig };
    }
    if (initialOptions?.levelNumber) {
      const nextData = getLevelWorldData(initialOptions.levelNumber);
      this.levelNumber = nextData.levelNumber;
      this.mapId = nextData.id;
      this.mapData = nextData;
    }
    if (initialOptions?.inkLevelNumber) {
      this.inkLevelNumber = Math.max(1, Math.min(10, Math.round(initialOptions.inkLevelNumber)));
    }
    if (initialOptions?.shadingStyle) {
      this.shadingStyle = initialOptions.shadingStyle;
    }
    if (initialOptions?.graphicsQuality) {
      this.graphicsQuality = initialOptions.graphicsQuality;
    }
    if (initialOptions?.guardrailsEnabled !== undefined) {
      this.guardrailsEnabled = initialOptions.guardrailsEnabled;
    }
    if (initialOptions?.aiRacersEnabled !== undefined) {
      this.aiRacersEnabled = initialOptions.aiRacersEnabled;
    }
    if (initialOptions?.graffitiSprayMode !== undefined) {
      this.graffitiSprayMode = initialOptions.graffitiSprayMode;
    }
    if (initialOptions?.openWorldMode) {
      this.openWorldMode = initialOptions.openWorldMode;
    }
    if (initialOptions?.loadout) {
      this.loadout = normalizeLoadout(initialOptions.loadout);
    } else if (initialOptions?.vehicleStyle) {
      this.loadout = loadoutFromLegacyStyle(initialOptions.vehicleStyle);
    } else if (initialOptions?.sciFiMode !== undefined) {
      this.loadout = loadoutFromLegacyStyle(initialOptions.sciFiMode ? 'scifi' : 'hover');
    }
    this.vehicleStyle = legacyStyleFromLoadout(this.loadout);
    this.sciFiMode = this.loadout.rider === 'scifi-car';
    this.flight = createInitialFlightState(this.mapData.spawnPose, this.getEffectiveFlightConfig());
    this.journey = createInitialJourneyState(this.mapData.gates);
    this.camPos.set(
      this.mapData.spawnPose.x,
      this.mapData.spawnPose.y + 4,
      this.mapData.spawnPose.z + 12,
    );
    this.camLook.set(
      this.mapData.spawnPose.x,
      this.mapData.spawnPose.y,
      this.mapData.spawnPose.z - 15,
    );

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    const initialQualityPreset = getGraphicsQualityPreset(this.graphicsQuality);
    this.renderPixelRatio = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, initialQualityPreset.maxPixelRatio);
    this.renderer.setPixelRatio(this.renderPixelRatio);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initialQualityPreset.castShadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const width = Math.max(container.clientWidth, window.innerWidth || 1, 1);
    const height = Math.max(container.clientHeight, window.innerHeight || 1, 1);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // Attach WebGL context-loss handlers & smart shader error guard IMMEDIATELY
    // before any PMREM, shadow, or composer shader compilation occurs.
    this.contextLost = Boolean(this.renderer.getContext()?.isContextLost());
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.debug.onShaderError = (gl, program, glVertexShader, glFragmentShader) => {
      const programLog = (gl.getProgramInfoLog(program) || '').trim();
      const vertexLog = (gl.getShaderInfoLog(glVertexShader) || '').trim();
      const fragmentLog = (gl.getShaderInfoLog(glFragmentShader) || '').trim();
      const lost =
        gl.isContextLost() ||
        (programLog.length === 0 && vertexLog.length === 0 && fragmentLog.length === 0);
      if (lost) {
        this.contextLost = true;
        cancelAnimationFrame(this.frameId);
        clearTimeout(this.frameId);
        return;
      }
      console.error(
        'THREE.WebGLProgram: Shader Error',
        gl.getError(),
        programLog,
        vertexLog,
        fragmentLog,
      );
    };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#4ea8de');
    this.scene.add(this.worldGroup);

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.25, 4400);

    this.celToonGradient = createCelGradientTexture();
    // Clean Studio Ghibli + Genshin style: zero black ink outlines
    this.celPropOutlineMat = createCelOutlineMaterial(
      0.0,
      CEL_INK_COLOR,
      0xd9eeff,
      0.0,
      0.0,
      0.0,
    );
    this.celPropOutlineMat.visible = false;
    this.celCloudOutlineMat = createCelOutlineMaterial(
      0.0,
      CEL_INK_COLOR,
      0xd9eeff,
      0.0,
      0.0,
      0.0,
      14.5,
    );
    this.celCloudOutlineMat.visible = false;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.frostBumpTex = createFrostBumpTexture(maxAniso);
    this.terrainNormalTex = createTerrainNormalDetailTexture(maxAniso);
    this.barkNormalTex = createBarkNormalTexture(maxAniso);
    this.stoneNormalTex = createStoneReliefNormalTexture(maxAniso);
    this.tireTreadTex = createTireTreadTexture(maxAniso);
    this.contactShadowTex = createContactShadowTexture();

    // Mount complete MyMap Autumn Glade world (sky, fog, lighting, post-processing,
    // stylized AA terrain, toon water, landmarks, angular rocks, clouds, sunbeams,
    // petals, rain, day/night cycle, and all 99 GPU-instanced stylized GLB assets)
    this.myMap = createMyMapWorld({
      scene: this.scene,
      renderer: this.renderer,
      camera: this.camera,
      isSoftwareGl: this.isSoftwareGl,
      sunDirection: this.sunDirection,
      graphicsQuality: this.graphicsQuality,
      onFoliageLoaded: (stats) => {
        this.container.dataset.foliageLoaded = 'true';
        this.container.dataset.foliageModelsLoaded = `${stats.loadedModels}/${stats.totalModels}`;
        this.container.dataset.foliageTotalInstances = String(stats.totalInstances);
        if (stats.failedModels.length > 0) {
          this.container.dataset.foliageFailed = stats.failedModels.join(',');
        } else {
          delete this.container.dataset.foliageFailed;
        }
      },
    });
    this.registerInspectHook();
    this.hemiLight = this.myMap.atmosphere.hemiLight;
    this.sunLight = this.myMap.atmosphere.sunLight;
    this.skyMaterial = this.myMap.atmosphere.skyMaterial;
    this.waterMaterial = this.myMap.glade.water.material;

    // Subtle player-anchored hero accent light (MyMap owns primary sun & hemisphere lighting)
    this.setupLighting();

    const aaaCtx = this.getAaaShaderContext();
    this.spirit = createSpiritCreature(aaaCtx);
    this.scene.add(this.spirit.root);
    this.scene.add(this.spirit.tailWorldRoot);

    this.sciFiPlane = createSciFiPlaneRig();
    this.scene.add(this.sciFiPlane.root);

    this.classicPlane = createClassicPlaneRig();
    this.classicPlane.root.visible = false;
    this.scene.add(this.classicPlane.root);

    this.watercraft = createWatercraftRig();
    this.watercraft.root.visible = false;
    this.scene.add(this.watercraft.root);

    this.droneRig = createDroneRig();
    this.droneRig.group.visible = false;
    this.scene.add(this.droneRig.group);

    this.hoverboardRig = createHoverboardRig();
    this.hoverboardRig.group.visible = false;
    this.hoverboardRig.trailsWorldGroup.visible = false;
    this.scene.add(this.hoverboardRig.group);
    this.scene.add(this.hoverboardRig.trailsWorldGroup);

    this.landingRingVisual = createLandingRingVisual();
    this.scene.add(this.landingRingVisual.group);

    this.deliveryBeacon = createDeliveryBeaconScene();
    this.scene.add(this.deliveryBeacon.root);

    this.vehicleEvolutionRig = createVehicleEvolutionRig();
    this.scene.add(this.vehicleEvolutionRig.root);
    this.scene.add(this.vehicleEvolutionRig.pedestalRoot);

    this.motorcycleRig = createCourierMotorcycleRig(this.contactShadowTex);
    this.scene.add(this.motorcycleRig.root);

    this.deliveryParcels = createDeliveryParcelSystem();
    this.scene.add(this.deliveryParcels.vehicleParcelRoot);
    this.scene.add(this.deliveryParcels.droppedRoot);
    this.scene.add(this.deliveryParcels.throwEffectsRoot);

    this.deliveryTraffic = createDeliveryTrafficRoster();
    this.deliveryTrafficScene = createDeliveryTrafficScene(this.deliveryTraffic);
    this.scene.add(this.deliveryTrafficScene.root);

    this.deliveryAerialScene = createDeliveryAerialScene();
    this.scene.add(this.deliveryAerialScene.root);

    this.deliveryPickupsScene = createDeliveryPickupsScene();
    this.scene.add(this.deliveryPickupsScene.root);

    this.deliveryVfxScene = createDeliveryVfxScene();
    this.deliveryVfxScene.setQualityScale(
      getGraphicsQualityPreset(this.graphicsQuality).vfxParticleScale,
    );
    this.scene.add(this.deliveryVfxScene.root);

    this.origamiMorphVfx = createOrigamiMorphVfx();
    this.scene.add(this.origamiMorphVfx.root);

    this.kazeMorphVfx = createKazeMorphVfx();
    this.scene.add(this.kazeMorphVfx.root);

    this.leftRibbon = createWingRibbonTrail(34);
    this.rightRibbon = createWingRibbonTrail(34);
    this.leftRibbon.mesh.visible = false;
    this.rightRibbon.mesh.visible = false;
    this.scene.add(this.leftRibbon.mesh);
    this.scene.add(this.rightRibbon.mesh);
    this.syncRibbonThemeColors();
    this.setSpiritVisible(true);

    this.leftInkBrush = createInkBrushStream(20);
    this.rightInkBrush = createInkBrushStream(20);
    this.scene.add(this.leftInkBrush.mesh);
    this.scene.add(this.rightInkBrush.mesh);

    this.spineChain = createSpineChain(
      this.mapData.spawnPose.x,
      this.mapData.spawnPose.y,
      this.mapData.spawnPose.z + 0.85,
      0,
      0,
      1,
      TAIL_SEGMENT_LENGTHS,
    );

    // Ink Road deck & composite Spirit Kart / Sci-Fi Future Car rig
    this.inkRoadWorldGroup.visible = false;
    this.scene.add(this.inkRoadWorldGroup);
    this.inkDeck = createInkRoadDeckMesh(6400, maxAniso, aaaCtx);
    this.inkDeck.group.visible = false;
    setInkDeckSciFiMode(this.inkDeck, this.isHologramStyle(), 0);
    this.scene.add(this.inkDeck.group);
    this.streetSpraySmoke = createStreetSpraySmokeSystem(560);
    this.streetSpraySmoke.points.visible = false;
    this.scene.add(this.streetSpraySmoke.points);
    this.roadConstructionVfx = createRoadConstructionVfxRig();
    this.roadConstructionVfx.group.visible = false;
    this.scene.add(this.roadConstructionVfx.group);

    // Subtle vertical altitude plumb-line + ground/water shadow ring for Ink Road drawing
    this.inkBrushDropMat = new THREE.MeshBasicMaterial({
      color: 0x38e2c4,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.inkBrushDropLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 1, 8, 1, true),
      this.inkBrushDropMat,
    );
    this.inkBrushDropRingMat = new THREE.MeshBasicMaterial({
      color: 0x38e2c4,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.inkBrushDropRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.95, 28),
      this.inkBrushDropRingMat,
    );
    this.inkBrushDropRing.rotation.x = -Math.PI / 2;
    this.inkBrushDropGroup.add(this.inkBrushDropLine, this.inkBrushDropRing);
    this.inkBrushDropGroup.visible = false;
    this.scene.add(this.inkBrushDropGroup);
    this.kart = this.isSciFiCarRider()
      ? createSciFiFutureCar(this.contactShadowTex, undefined, aaaCtx)
      : createCuteSpiritKart(
          this.mapData.theme.isMeadowNature,
          this.contactShadowTex,
          this.getCelStyleOptions(),
          undefined,
          aaaCtx,
        );
    this.kart.root.visible = false;
    this.scene.add(this.kart.root);
    this.rebuildAiKartMeshes();
    this.syncOrigamiVehicleStyle();

    // Pooled particles & hydro-skim water ripples
    this.motePositions = new Float32Array(this.moteCount * 3);
    this.setupParticles();

    // Build initial world map geometry (bakes outdoorEnvMap & worldHeightMap once)
    this.buildWorldGeometry();

    // Let visible materials compile lazily on first draw rather than blocking the constructor
    // with a massive synchronous multi-vehicle shader compile that can trigger GPU TDR timeouts.

    // Listeners
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.bindEvents();

    // Initialize pose & emit first HUD
    this.resetSpiritKinematicsAtSpawn();
    this.syncSpiritVisual(0, 1 / 60);
    this.emitHudSnapshot();

    // Start loop on next animation frame so frame 0 paints immediately before pacing kicks in
    this.clock.start();
    this.frameId = requestAnimationFrame(() => this.tick());
  }

  private setupLighting(): void {
    // Primary directional sun & hemisphere sky lighting come directly from MyMap's AtmosphereController.
    // Keep only a gentle local point light tracking the flying spirit / kart for crisp hero readability.
    this.heroLight = new THREE.PointLight(0xfff0d4, 0.35, 30, 1.6);
    this.heroLight.castShadow = false;
    this.scene.add(this.heroLight);
  }

  private getEffectiveFlightConfig(): FlightConfig {
    Object.assign(this.effectiveFlightConfig, this.flightConfig);
    this.effectiveFlightConfig.ceilingHeight = Math.max(
      this.flightConfig.ceilingHeight,
      this.mapData.ceilingHeight,
    );
    if (this.mode === 'delivery' && this.deliveryState) {
      const m = this.activeDeliveryUpgradeMods;
      const pMod = this.deliveryPickupMods;
      const fMod = this.deliveryFlowMods;
      const aerialMult = this.openWorldMode === 'fly' ? this.deliveryAerialSpeedMult : 1.0;
      const morphPenaltyMult = getPostMorphSpeedMultiplier(this.deliveryMorphState);
      const totalSpeedScale = Math.max(
        0.64,
        m.speedScale * aerialMult * pMod.speedMultiplier * fMod.speedMultiplier * morphPenaltyMult,
      );
      this.effectiveFlightConfig.maxSpeed = this.flightConfig.maxSpeed * totalSpeedScale;
      this.effectiveFlightConfig.cruiseSpeed = this.flightConfig.cruiseSpeed * totalSpeedScale;
      this.effectiveFlightConfig.surgeSpeed = this.flightConfig.surgeSpeed * totalSpeedScale;
      this.effectiveFlightConfig.surgeAccel = this.flightConfig.surgeAccel * m.accelScale;
      this.effectiveFlightConfig.maxYawRate =
        this.flightConfig.maxYawRate * m.handlingScale * pMod.turnRateScale * fMod.handlingMultiplier;
      this.effectiveFlightConfig.maxPitchRate =
        this.flightConfig.maxPitchRate *
        m.handlingScale *
        fMod.handlingMultiplier *
        (pMod.lowGActive ? 1.25 : 1.0);
    }
    return this.effectiveFlightConfig;
  }

  private isCelShaded(): boolean {
    return isCelShadedStyle(this.shadingStyle);
  }

  public getShadingStyle(): ShadingStyle {
    return this.shadingStyle;
  }

  public getInkLevelNumber(): number {
    return this.inkLevelNumber;
  }

  private getCelStyleOptions(): CelStyleOptions | undefined {
    if (!this.isCelShaded()) return undefined;
    return {
      toonGradient: this.celToonGradient,
      outlineMat: this.celPropOutlineMat,
      propOutlineMat: this.celPropOutlineMat,
      palette: getCelPalette(this.mapData.id),
    };
  }

  private isWebGlContextLost(): boolean {
    if (this.disposed || this.contextLost) return true;
    const gl = this.renderer.getContext?.();
    if (!gl || (typeof gl.isContextLost === 'function' && gl.isContextLost())) {
      this.contextLost = true;
      return true;
    }
    return false;
  }

  private ensureOutdoorEnvMap(): void {
    if (this.isCelShaded() || this.isWebGlContextLost()) return;
    const theme = this.mapData.theme;
    const key = `${theme.skyTop}|${theme.skyMid}|${theme.skyHorizon}|${theme.waterColor}|${theme.sunColor}`;
    if (this.outdoorEnvMap && this.outdoorEnvMapKey === key) return;
    const prevEnv = this.outdoorEnvMap;
    try {
      this.outdoorEnvMap = createOutdoorEnvTexture(
        this.renderer,
        theme,
        this.sunDirection,
      );
      this.outdoorEnvMapKey = this.outdoorEnvMap ? key : '';
    } catch {
      this.outdoorEnvMap = null;
      this.outdoorEnvMapKey = '';
    }
    if (prevEnv && prevEnv !== this.outdoorEnvMap) {
      disposeOutdoorEnvTexture(prevEnv);
    }
  }

  private syncRenderPipelineForMode(): void {
    const isCel = this.isCelShaded();
    const celPal = getCelPalette(this.mapData.id);

    if (!isCel) {
      this.ensureOutdoorEnvMap();
    }
    this.scene.environment = isCel ? null : this.outdoorEnvMap;
    this.scene.environmentIntensity = isCel ? 0 : 0.14;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const qPreset = getGraphicsQualityPreset(this.graphicsQuality);
    const targetPr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, qPreset.maxPixelRatio);
    if (Math.abs(targetPr - this.renderPixelRatio) > 0.01) {
      this.renderPixelRatio = targetPr;
      this.renderer.setPixelRatio(targetPr);
      const w = Math.max(this.container.clientWidth, 1);
      const h = Math.max(this.container.clientHeight, 1);
      this.myMap?.resize(w, h);
    }

    const fogHex = this.scene.fog instanceof THREE.FogExp2
      ? this.scene.fog.color.getHex()
      : celPal.fogColor;
    this.celPropOutlineMat.uniforms.uFogColor.value.setHex(fogHex);
    this.celCloudOutlineMat.uniforms.uFogColor.value.setHex(fogHex);

    this.spirit.setCelShaded(isCel, this.mapData.id);
    this.leftRibbon.material.uniforms.uCelMode.value = isCel ? 1 : 0;
    this.rightRibbon.material.uniforms.uCelMode.value = isCel ? 1 : 0;
  }

  private disposeWorldGroup(): void {
    this.worldGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (
          obj.userData.ownsGeometry !== false &&
          (!obj.userData.isCelOutline || obj.userData.ownsGeometry)
        ) {
          obj.geometry?.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (m !== this.celPropOutlineMat && m !== this.celCloudOutlineMat) {
              m.dispose();
            }
          });
        } else if (
          obj.material &&
          obj.material !== this.celPropOutlineMat &&
          obj.material !== this.celCloudOutlineMat
        ) {
          obj.material.dispose();
        }
      }
    });
    this.journeyPropsGroup.clear();
    this.worldGroup.clear();
    this.gateVisuals.clear();
    this.breezeRingVisuals = [];
    this.windStreamMaterials = [];
    this.thermalMaterials = [];
    this.thermalGroups = [];
    this.lagoonDraftMaterials = [];
    this.lagoonDraftGroups = [];
    this.foliageTimeUniforms = [];
  }

  private getAaaShaderContext(): AaaShaderContext {
    return {
      sunDir: this.sunDirection,
      uTime: this.terrainShaderTime,
      barkNormalTex: this.barkNormalTex,
      stoneNormalTex: this.stoneNormalTex,
      tireTreadTex: this.tireTreadTex,
    };
  }

  private buildWorldGeometry(): void {
    this.disposeWorldGroup();

    this.ensureOutdoorEnvMap();

    this.syncRenderPipelineForMode();

    const theme = this.mapData.theme;
    const isCel = this.isCelShaded();
    const celPal = getCelPalette(this.mapData.id);

    this.worldSpan = Math.max(
      1920,
      Math.round(Math.max(this.mapData.softRadius, this.inkLevel?.worldRadius ?? 0) * 2.85),
    );
    if (this.worldHeightMap) {
      this.worldHeightMap.texture.dispose();
    }
    this.worldHeightMap = createWorldHeightMapTexture(
      this.worldSpan,
      this.mapData.groundHeightAt,
      256,
    );

    this.leftRibbon.material.uniforms.uColorHead.value.setHex(
      isCel ? celPal.ribbonHeadColor : theme.ribbonHeadColor,
    );
    this.leftRibbon.material.uniforms.uColorTail.value.setHex(
      isCel ? celPal.ribbonTailColor : theme.ribbonTailColor,
    );
    this.rightRibbon.material.uniforms.uColorHead.value.setHex(
      isCel ? celPal.ribbonHeadColor : theme.ribbonHeadColor,
    );
    this.rightRibbon.material.uniforms.uColorTail.value.setHex(
      isCel ? celPal.ribbonTailColor : theme.ribbonTailColor,
    );

    const wingInkColor = theme.isMeadowNature ? 0x3bd49f : 0x52a8f2;
    const roadInkColor = theme.isMeadowNature ? 0xf7da5e : 0x5ae6f5;
    const edgeInkColor = theme.isMeadowNature ? 0xa8f7dc : 0xf8b2d2;
    this.leftInkBrush.material.uniforms.uColorWing.value.setHex(wingInkColor);
    this.leftInkBrush.material.uniforms.uColorRoad.value.setHex(roadInkColor);
    this.leftInkBrush.material.uniforms.uColorEdge.value.setHex(edgeInkColor);
    this.rightInkBrush.material.uniforms.uColorWing.value.setHex(wingInkColor);
    this.rightInkBrush.material.uniforms.uColorRoad.value.setHex(roadInkColor);
    this.rightInkBrush.material.uniforms.uColorEdge.value.setHex(edgeInkColor);

    this.spirit.auraMat.color.setHex(0xeef8ff);
    this.spirit.coreLightMat.emissive.setHex(
      isCel ? celPal.gateRecommendedColor : theme.gateRecommendedColor,
    );
    this.spirit.accentMat.color.setHex(isCel ? celPal.petalColor : theme.petalColor);
    this.spirit.accentMat.emissive.setHex(theme.gateRecommendedEmissive);
    this.spirit.inkQuillMat.color.setHex(isCel ? celPal.petalColor : theme.petalColor);
    this.spirit.inkQuillMat.emissive.setHex(theme.gateRecommendedEmissive);

    // Keep gameplay props (thermals, lagoon drafts, wind streams, breeze rings, wind gates)
    // MyMap owns terrain, water, rocks, trees, landmarks, sky, clouds, sunbeams & blossom petals.
    this.setupThermals();
    this.setupLagoonDrafts();
    this.worldGroup.add(this.journeyPropsGroup);
    this.journeyPropsGroup.visible =
      this.mode !== 'inkroad' && this.mode !== 'skyclimb' && this.mode !== 'delivery';
    this.setupWindStreams();
    this.setupBreezeRings();
    this.setupWindGates();
  }

  private setupThermals(): void {
    const isCel = this.isCelShaded();
    const celPal = getCelPalette(this.mapData.id);
    const thermals = this.mapData.thermals;
    const col = isCel ? celPal.thermalColor : this.mapData.theme.thermalColor;
    for (let i = 0; i < thermals.length; i++) {
      const th = thermals[i];
      const plume = createThermalPlumeGroup(th.topY - th.baseY, th.radius, col);
      plume.position.set(th.x, th.baseY, th.z);
      this.worldGroup.add(plume);
      this.thermalGroups.push(plume);
      const mat = plume.userData.shaderMat as THREE.ShaderMaterial | undefined;
      if (mat) {
        this.thermalMaterials.push(mat);
      }
    }
  }

  private setupLagoonDrafts(): void {
    const isCel = this.isCelShaded();
    const celPal = getCelPalette(this.mapData.id);
    const drafts = this.mapData.lagoonDrafts;
    const col = isCel ? celPal.streamColorA : this.mapData.theme.streamColorA;
    for (let i = 0; i < drafts.length; i++) {
      const d = drafts[i];
      const plume = createLagoonDraftGroup(d.topY - WATER_LEVEL, d.radius, col);
      plume.position.set(d.x, WATER_LEVEL + 0.35, d.z);
      this.worldGroup.add(plume);
      this.lagoonDraftGroups.push(plume);
      const mat = plume.userData.shaderMat as THREE.ShaderMaterial | undefined;
      if (mat) {
        this.lagoonDraftMaterials.push(mat);
      }
    }
  }

  private setupBreezeRings(): void {
    const isCel = this.isCelShaded();
    const celPal = getCelPalette(this.mapData.id);
    const theme = this.mapData.theme;
    const celStyle = this.getCelStyleOptions();
    const rings = this.mapData.breezeRings;
    this.breezeRingCooldowns = new Float32Array(rings.length);
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const ringColor = r.isUnderwater
        ? 0x45f5ff
        : isCel
          ? celPal.streamColorA
          : theme.streamColorA;
      const accentColor = r.isUnderwater
        ? 0xffe074
        : isCel
          ? celPal.gateRecommendedColor
          : theme.gateRecommendedColor;
      const visual = createBreezeRingGroup(r.radius, ringColor, accentColor, celStyle);
      if (r.isUnderwater) {
        visual.ringMat.emissiveIntensity = 1.25;
        visual.veilMat.opacity = 0.24;
      }
      visual.baseY = r.y;
      visual.group.position.set(r.x, r.y, r.z);
      visual.group.rotation.y = r.yaw;
      this.worldGroup.add(visual.group);
      this.journeyPropsGroup.add(visual.group);
      this.breezeRingVisuals.push(visual);
    }
  }

  private setupWindStreams(): void {
    const isCel = this.isCelShaded();
    const celPal = getCelPalette(this.mapData.id);
    const theme = this.mapData.theme;
    for (const stream of this.mapData.windStreams) {
      const curvePts = stream.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const tubeGeo = new THREE.TubeGeometry(curve, 64, 1.15, 8, false);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uCelMode: { value: isCel ? 1 : 0 },
          uColorA: { value: new THREE.Color(isCel ? celPal.streamColorA : theme.streamColorA) },
          uColorB: { value: new THREE.Color(isCel ? celPal.streamColorB : theme.streamColorB) },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uCelMode;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          varying vec2 vUv;
          void main() {
            if (uCelMode > 0.5) {
              float flow = fract(vUv.x * 5.0 - uTime * 1.1);
              float dash = step(0.18, flow) * step(flow, 0.72);
              float ends = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
              float band = step(0.5, sin(vUv.y * 6.28318 + uTime * 2.2) * 0.5 + 0.5);
              vec3 col = mix(uColorA, uColorB, band);
              gl_FragColor = vec4(col, dash * ends * 0.58);
              return;
            }
            float flowA = fract(vUv.x * 6.0 - uTime * 0.92);
            float flowB = fract(vUv.x * 10.0 - uTime * 1.45 + 0.4);
            float streakA = smoothstep(0.0, 0.22, flowA) * (1.0 - smoothstep(0.35, 0.9, flowA));
            float streakB = smoothstep(0.0, 0.16, flowB) * (1.0 - smoothstep(0.28, 0.78, flowB));
            float edgeFade = sin(vUv.x * 3.14159);
            float ribbon = smoothstep(0.12, 0.55, sin(vUv.y * 6.28318 + uTime * 1.8) * 0.5 + 0.5);
            float alpha = (streakA * (0.16 + 0.18 * ribbon) + streakB * 0.12) * edgeFade;
            vec3 col = mix(uColorA, uColorB, sin(vUv.x * 9.0 - uTime * 1.2) * 0.5 + 0.5);
            col = mix(col, vec3(1.0), streakB * ribbon * 0.32);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      this.windStreamMaterials.push(mat);
      const mesh = new THREE.Mesh(tubeGeo, mat);
      this.journeyPropsGroup.add(mesh);
    }
  }

  private setupWindGates(): void {
    const isCel = this.isCelShaded();
    const celPal = getCelPalette(this.mapData.id);
    const theme = this.mapData.theme;
    const celStyle = this.getCelStyleOptions();
    const gateColors: GateThemeColors = isCel
      ? {
          frameColor: celPal.gateFrameColor,
          crestColor: celPal.gateCrestColor,
          recommendedColor: celPal.gateRecommendedColor,
          recommendedEmissive: celPal.gateRecommendedColor,
          idleColor: celPal.gateIdleColor,
          idleEmissive: celPal.gateIdleColor,
        }
      : {
          frameColor: theme.isMeadowNature ? 0xe5e0c8 : 0xdbe9f4,
          crestColor: theme.petalColor,
          recommendedColor: theme.gateRecommendedColor,
          recommendedEmissive: theme.gateRecommendedEmissive,
          idleColor: theme.gateIdleColor,
          idleEmissive: theme.gateIdleEmissive,
        };
    const gates = this.mapData.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      const visual = createWindGateGroup(g.radius, i === 0, gateColors, celStyle);
      visual.group.position.set(g.x, g.y, g.z);
      visual.group.rotation.y = g.yaw;
      this.journeyPropsGroup.add(visual.group);
      this.gateVisuals.set(g.id, visual);
    }
  }

  private setupParticles(): void {
    // 1. Ambient wind motes / snowflakes around player
    const moteGeo = new THREE.OctahedronGeometry(0.11, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xf4f9ff,
      transparent: true,
      opacity: 0.72,
    });
    this.moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, this.moteCount);
    this.moteMesh.frustumCulled = false;

    for (let i = 0; i < this.moteCount; i++) {
      this.motePositions[i * 3] = (Math.random() - 0.5) * 90;
      this.motePositions[i * 3 + 1] = Math.random() * 45 + 2;
      this.motePositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    this.scene.add(this.moteMesh);

    // 2. Legacy map petals disabled — MyMap's gladeLevel provides createExpandedBlossomPetals(240)
    const petalGeo = new THREE.PlaneGeometry(0.1, 0.1);
    this.petalMat = new THREE.MeshBasicMaterial({ visible: false });
    this.petalMesh = new THREE.InstancedMesh(petalGeo, this.petalMat, 1);
    this.petalMesh.visible = false;

    // 3. Sculpted 3D Turbulent Wispy Volumetric Smoke / Cloud / Tire-Drift Wake (zero soap-bubble spheres!)
    const wakeGeo = new THREE.IcosahedronGeometry(0.36, 2);
    this.wakeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWakeNorm;
        varying vec3 vWakeViewDir;
        varying vec3 vWakeColor;
        varying vec3 vWorldPos;
        void main() {
          #ifdef USE_INSTANCING_COLOR
            vWakeColor = instanceColor;
          #else
            vWakeColor = vec3(0.95, 0.98, 1.0);
          #endif
          vec4 localPos = vec4(position, 1.0);
          vec3 nObj = normal;
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
            nObj = mat3(instanceMatrix) * nObj;
          #endif
          vec4 worldPos = modelMatrix * localPos;
          vWorldPos = worldPos.xyz;
          vec4 mvPos = viewMatrix * worldPos;
          vWakeNorm = normalize(normalMatrix * nObj);
          vWakeViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWakeNorm;
        varying vec3 vWakeViewDir;
        varying vec3 vWakeColor;
        varying vec3 vWorldPos;

        float wakeWisp(vec3 p) {
          float w1 = sin(p.x * 3.1 + uTime * 1.4) * cos(p.y * 2.9 - uTime * 1.1) * sin(p.z * 3.3 + uTime * 0.9);
          float w2 = sin(p.x * 6.4 - p.z * 5.2 - uTime * 2.2) * cos(p.y * 5.8 + uTime * 1.7);
          return 0.5 + 0.34 * w1 + 0.16 * w2;
        }

        void main() {
          vec3 n = normalize(vWakeNorm);
          vec3 v = normalize(vWakeViewDir);
          float ndotv = clamp(abs(dot(n, v)), 0.0, 1.0);
          float wisp = wakeWisp(vWorldPos * 1.15);
          float softCore = pow(max(0.0001, ndotv), 1.85);
          float wispyBody = smoothstep(0.14, 0.78, softCore * (0.68 + 0.58 * wisp));
          float alpha = wispyBody * 0.60;
          if (alpha < 0.012) discard;

          // Sunlit warm-white top-rim scattering + gentle sky-tinted underside depth
          float sunLift = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 shadowTone = vWakeColor * vec3(0.84, 0.89, 0.96);
          vec3 litTone = mix(vWakeColor, vec3(1.04, 1.03, 1.0), 0.45);
          vec3 col = mix(shadowTone, litTone, clamp(sunLift * 0.65 + softCore * 0.45, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.wakeMesh = new THREE.InstancedMesh(wakeGeo, this.wakeMat, this.wakeCount);
    this.wakeMesh.frustumCulled = false;
    _wakeColor.setHex(0xeef7fc);
    for (let i = 0; i < this.wakeCount; i++) {
      this.wakeParticles.push({
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        colorHex: 0xeef7fc,
      });
      this.wakeMesh.setColorAt(i, _wakeColor);
    }
    if (this.wakeMesh.instanceColor) this.wakeMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.wakeMesh);

    // 4. Dual-Crest Concentric Foam & Specular Hydro-Skim Water Ripples (zero-GC instanced GLSL)
    const rippleGeo = new THREE.PlaneGeometry(2.2, 2.2);
    rippleGeo.rotateX(-Math.PI / 2);
    this.rippleAlphas = new Float32Array(this.rippleCount);
    this.rippleAlphaAttr = new THREE.InstancedBufferAttribute(this.rippleAlphas, 1);
    rippleGeo.setAttribute('aAlpha', this.rippleAlphaAttr);

    this.rippleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(0xe6fbff) },
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute float aAlpha;
        varying float vAlpha;
        varying vec2 vUv;
        void main() {
          vAlpha = aAlpha;
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying float vAlpha;
        varying vec2 vUv;
        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0 || r < 0.25) discard;

          float ang = atan(p.y, p.x);
          float froth = 0.76 + 0.24 * sin(ang * 9.0 + uTime * 3.2) * cos(ang * 5.0 - uTime * 2.1);

          // Crisp primary outer wave crest + delicate secondary trailing wake ring
          float outerCrest = smoothstep(0.68, 0.84, r) * (1.0 - smoothstep(0.86, 0.99, r));
          float innerCrest = smoothstep(0.38, 0.50, r) * (1.0 - smoothstep(0.52, 0.64, r)) * 0.52;
          float specularHighlight = smoothstep(0.79, 0.86, r) * (1.0 - smoothstep(0.87, 0.94, r));

          float mask = (outerCrest * froth + innerCrest) * vAlpha * 1.45;
          if (mask <= 0.008) discard;
          vec3 col = mix(uColor, vec3(1.12, 1.15, 1.18), clamp(specularHighlight * 0.75, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(mask, 0.0, 0.88));
        }
      `,
    });

    this.rippleMesh = new THREE.InstancedMesh(rippleGeo, this.rippleMat, this.rippleCount);
    this.rippleMesh.frustumCulled = false;
    _quat.identity();
    _scaleVec.set(0.001, 0.001, 0.001);
    _vec3A.set(0, -100, 0);
    _mat4.compose(_vec3A, _quat, _scaleVec);
    for (let i = 0; i < this.rippleCount; i++) {
      this.ripples.push({ x: 0, z: 0, life: 1, maxLife: 1 });
      this.rippleAlphas[i] = 0;
      this.rippleMesh.setMatrixAt(i, _mat4);
    }
    this.rippleMesh.instanceMatrix.needsUpdate = true;
    this.rippleAlphaAttr.needsUpdate = true;
    this.scene.add(this.rippleMesh);

    // 5. Tapered Motion-Blur Aerodynamic Speed-Streak Wisps (Custom GLSL soft tip fade + luminous core)
    const streakGeo = new THREE.CylinderGeometry(0.014, 0.028, 4.2, 6, 1, true);
    streakGeo.rotateX(Math.PI / 2);
    this.streakMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(0xe6f8ff) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * localPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.008) discard;
          // Silky tapered fade at both ends of the aerodynamic streak
          float along = sin(vUv.y * 3.14159265);
          float headWeight = pow(max(0.0001, along), 1.45);
          float shimmer = 0.85 + 0.15 * sin(vUv.y * 16.0 - uTime * 22.0);
          float alpha = headWeight * shimmer * uOpacity * 1.15;
          if (alpha <= 0.008) discard;
          vec3 col = mix(uColor, vec3(1.18, 1.22, 1.25), pow(max(0.0, along), 3.0) * 0.65);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
        }
      `,
    });
    this.streakMesh = new THREE.InstancedMesh(streakGeo, this.streakMat, this.streakCount);
    this.streakMesh.frustumCulled = false;
    for (let i = 0; i < this.streakCount; i++) {
      this.streaks.push({
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 1,
        maxLife: 1,
        scale: 0,
      });
      this.streakMesh.setMatrixAt(i, _mat4);
    }
    this.streakMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.streakMesh);

    // 6. Smooth Calligraphic Teardrop Ink Beads & Expanding Watercolor Road-Splash Ripples (zero-GC)
    const inkDropGeo = new THREE.SphereGeometry(0.068, 10, 8);
    const dropPos = inkDropGeo.attributes.position;
    for (let i = 0; i < dropPos.count; i++) {
      const vx = dropPos.getX(i);
      const vy = dropPos.getY(i);
      const vz = dropPos.getZ(i);
      if (vy > 0) {
        const taper = Math.max(0.12, 1 - (vy / 0.068) * 0.78);
        dropPos.setXYZ(i, vx * taper, vy * 1.65, vz * taper);
      } else {
        dropPos.setY(i, vy * 1.12);
      }
    }
    inkDropGeo.computeVertexNormals();

    const inkDropMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.inkDropMesh = new THREE.InstancedMesh(inkDropGeo, inkDropMat, this.inkDropCount);
    this.inkDropMesh.frustumCulled = false;
    this.inkDropMesh.visible = false;

    const inkSplashGeo = new THREE.RingGeometry(0.14, 0.34, 24);
    inkSplashGeo.rotateX(-Math.PI / 2);
    const inkSplashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.inkSplashRippleMesh = new THREE.InstancedMesh(inkSplashGeo, inkSplashMat, this.inkDropCount);
    this.inkSplashRippleMesh.frustumCulled = false;
    this.inkSplashRippleMesh.visible = false;

    _inkDropColor.setHex(0xffffff);
    for (let i = 0; i < this.inkDropCount; i++) {
      this.inkDrops.push({
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 1,
        maxLife: 1,
        scale: 0,
        targetY: 2.5,
        colorIdx: i % 3,
      });
      this.inkDropMesh.setMatrixAt(i, _mat4);
      this.inkDropMesh.setColorAt(i, _inkDropColor);
      this.inkSplashRippleMesh.setMatrixAt(i, _mat4);
      this.inkSplashRippleMesh.setColorAt(i, _inkDropColor);
    }
    this.inkDropMesh.instanceMatrix.needsUpdate = true;
    if (this.inkDropMesh.instanceColor) this.inkDropMesh.instanceColor.needsUpdate = true;
    this.inkSplashRippleMesh.instanceMatrix.needsUpdate = true;
    if (this.inkSplashRippleMesh.instanceColor) this.inkSplashRippleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.inkDropMesh);
    this.scene.add(this.inkSplashRippleMesh);

    // 7. Incandescent Hot-Core Additive Drift, Boost & Barrier-Scrape Spark Streaks (zero-GC GLSL)
    const sparkGeo = new THREE.OctahedronGeometry(0.058, 0);
    sparkGeo.scale(0.55, 0.55, 5.6);
    const sparkMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        varying vec3 vColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(1.0, 0.85, 0.4);
          #endif
          vec4 localPos = vec4(position, 1.0);
          vec3 nObj = normal;
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
            nObj = mat3(instanceMatrix) * nObj;
          #endif
          vec4 mvPos = modelViewMatrix * localPos;
          vNormal = normalize(normalMatrix * nObj);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
          float core = pow(max(0.0, ndv), 1.65);
          vec3 col = mix(vColor * 1.15, vec3(1.38, 1.34, 1.24), core * 0.78);
          float alpha = clamp(0.45 + core * 0.55, 0.0, 0.98);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, this.sparkCount);
    this.sparkMesh.frustumCulled = false;
    _sparkColor.setHex(0xffd35c);
    _quat.identity();
    _scaleVec.set(0.001, 0.001, 0.001);
    _vec3A.set(0, -120, 0);
    _mat4.compose(_vec3A, _quat, _scaleVec);
    for (let i = 0; i < this.sparkCount; i++) {
      this.sparks.push({
        x: 0,
        y: -120,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 1,
        maxLife: 1,
        scale: 0,
        colorHex: 0xffd35c,
      });
      this.sparkMesh.setMatrixAt(i, _mat4);
      this.sparkMesh.setColorAt(i, _sparkColor);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.sparkMesh);

    // 8. Persistent Dual Rear Tire Skidmark Quads (feathered grooved rubber texture, flush to road deck)
    const skidCanvas = document.createElement('canvas');
    skidCanvas.width = 64;
    skidCanvas.height = 128;
    const sctx = skidCanvas.getContext('2d');
    if (sctx) {
      sctx.clearRect(0, 0, 64, 128);
      const gradY = sctx.createLinearGradient(0, 0, 0, 128);
      gradY.addColorStop(0, 'rgba(255,255,255,0)');
      gradY.addColorStop(0.18, 'rgba(255,255,255,0.88)');
      gradY.addColorStop(0.82, 'rgba(255,255,255,0.88)');
      gradY.addColorStop(1, 'rgba(255,255,255,0)');
      sctx.fillStyle = gradY;
      // Three subtle tread ribs with soft lateral edges
      sctx.fillRect(8, 0, 13, 128);
      sctx.fillRect(25, 0, 14, 128);
      sctx.fillRect(43, 0, 13, 128);
      sctx.globalCompositeOperation = 'destination-in';
      const gradX = sctx.createLinearGradient(0, 0, 64, 0);
      gradX.addColorStop(0, 'rgba(255,255,255,0)');
      gradX.addColorStop(0.16, 'rgba(255,255,255,1)');
      gradX.addColorStop(0.84, 'rgba(255,255,255,1)');
      gradX.addColorStop(1, 'rgba(255,255,255,0)');
      sctx.fillStyle = gradX;
      sctx.fillRect(0, 0, 64, 128);
    }
    const skidTex = new THREE.CanvasTexture(skidCanvas);
    skidTex.needsUpdate = true;

    const skidGeo = new THREE.PlaneGeometry(0.24, 1.32);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: skidTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.skidCount);
    this.skidMesh.frustumCulled = false;
    this.clearSkidmarks();
    this.scene.add(this.skidMesh);
  }

  private clearSkidmarks(): void {
    if (!this.skidMesh) return;
    _quat.identity();
    _scaleVec.set(0.001, 0.001, 0.001);
    _vec3A.set(0, -180, 0);
    _mat4.compose(_vec3A, _quat, _scaleVec);
    _sparkColor.setHex(0x181f29);
    for (let i = 0; i < this.skidCount; i++) {
      this.skidMesh.setMatrixAt(i, _mat4);
      this.skidMesh.setColorAt(i, _sparkColor);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
    this.skidCursor = 0;
    this.skidSpawnAccum = 0;
  }

  private stampRearTireSkidmarks(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    velYaw: number,
    colorHex: number,
    widthScale: number,
  ): void {
    if (!this.skidMesh) return;
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    _euler.set(pitch, velYaw, 0, 'YXZ');
    _quat.setFromEuler(_euler);
    _scaleVec.set(widthScale, 1, 1.05);
    _sparkColor.setHex(colorHex);

    for (const side of [-0.78, 0.78]) {
      const idx = this.skidCursor;
      this.skidCursor = (this.skidCursor + 1) % this.skidCount;
      _vec3A.set(
        x + rx * side - fx * 0.66,
        y + 0.036,
        z + rz * side - fz * 0.66,
      );
      _mat4.compose(_vec3A, _quat, _scaleVec);
      this.skidMesh.setMatrixAt(idx, _mat4);
      this.skidMesh.setColorAt(idx, _sparkColor);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
  }

  // Public Controls & State API
  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
    if (phase !== 'playing') {
      this.keysPressed.clear();
      this.kbSteerX = 0;
      this.kbSteerY = 0;
      this.pointerDragActive = false;
      this.pointerSteerX = 0;
      this.pointerSteerY = 0;
      this.freeLookActive = false;
      this.freeLookPointerId = null;
      this.touchSteerX = 0;
      this.touchSteerY = 0;
      this.touchSurge = false;
      this.touchTuck = false;
      this.touchKartThrottle = false;
      this.touchKartBrake = false;
      this.touchKartDrift = false;
      this.touchMotoWheelie = false;
    }
    if (phase === 'title') {
      this.deliveryBeacon?.setActive(false);
      this.deliveryTrafficScene?.setVisible(false);
      this.deliveryAerialScene?.setObstaclesVisible(false);
      this.deliveryAerialScene?.updateDroneArc(false, null, 0, 0, 0, 0);
      if (!this.garageShowcaseActive) {
        this.motorcycleRig?.setVisible(false);
        this.deliveryParcels?.setVisible(false);
        this.vehicleEvolutionRig?.setVisible(false);
      }
      this.freeLookYawOffset = 0;
      this.freeLookPitchOffset = 0;
      this.freeLookHoldTimer = 0;
      this.roadRevealSmooth = 0;
      resetStreetSpraySmokeSystem(this.streetSpraySmoke);
      this.streetSpraySmoke.points.visible = false;
      this.roadConstructionVfx.group.visible = false;
      this.kart.root.visible = false;
      this.kart.shadowDisc.visible = false;
      this.setHoverboardVisible(false);
      this.landingRingVisual.group.visible = false;
      this.setSpiritVisible(true);
    }
    this.onPhaseChange(phase);
  }

  private setHoverboardVisible(visible: boolean, resetTrails = true): void {
    const wasVisible = this.hoverboardRig.group.visible;
    this.hoverboardRig.group.visible = visible;
    this.hoverboardRig.trailsWorldGroup.visible = visible;
    if (resetTrails && (!visible || !wasVisible)) {
      resetHoverboardTrails(this.hoverboardRig);
    }
  }

  public getMapId(): WorldMapId {
    return this.mapId;
  }

  private isHologramStyle(): boolean {
    return this.loadout.road !== 'street-asphalt';
  }

  private isMultiColorHoloRoad(): boolean {
    return this.loadout.road === 'holo-3color';
  }

  private isHoverStyle(): boolean {
    return this.loadout.rider === 'hoverboard';
  }

  private isSciFiCarRider(): boolean {
    return this.loadout.rider === 'scifi-car';
  }

  private getActiveHoloHex(): number {
    if (this.loadout.road === 'holo-3color') {
      return ROAD_INK_TYPE_META[this.activeRoadInkType].colorHex;
    }
    return 0x00e5ff;
  }

  private clearWakeParticles(): void {
    for (let i = 0; i < this.wakeParticles.length; i++) {
      this.wakeParticles[i].life = this.wakeParticles[i].maxLife;
      this.wakeParticles[i].scale = 0;
    }
  }

  private syncRibbonThemeColors(): void {
    const isHoloFlyer = this.loadout.flyer !== 'spirit';
    const headHex = isHoloFlyer ? 0xe8ffff : 0xfcf6fa;
    const tailHex = isHoloFlyer ? this.getActiveHoloHex() : 0xf1a9c0;
    this.leftRibbon.material.uniforms.uColorHead.value.setHex(headHex);
    this.leftRibbon.material.uniforms.uColorTail.value.setHex(tailHex);
    this.rightRibbon.material.uniforms.uColorHead.value.setHex(headHex);
    this.rightRibbon.material.uniforms.uColorTail.value.setHex(tailHex);
  }

  private setSpiritVisible(visible: boolean): void {
    const isSpirit = this.loadout.flyer === 'spirit';
    const isJet = this.loadout.flyer === 'jet';
    const isClassicPlane = this.loadout.flyer === 'classic-plane';
    const isWatercraft = this.loadout.flyer === 'watercraft';
    const isDrone = this.loadout.flyer === 'drone';
    this.spirit.root.visible = visible && isSpirit;
    this.spirit.tailWorldRoot.visible = visible && isSpirit;
    if (this.sciFiPlane) {
      this.sciFiPlane.root.visible = visible && isJet;
    }
    if (this.classicPlane) {
      this.classicPlane.root.visible = visible && isClassicPlane;
    }
    if (this.watercraft) {
      this.watercraft.root.visible = visible && isWatercraft;
    }
    if (this.droneRig) {
      this.droneRig.group.visible = visible && isDrone;
    }
    // Keep flying ribbon trails permanently off (no pink wing ribbons behind any flyer)
    this.leftRibbon.mesh.visible = false;
    this.rightRibbon.mesh.visible = false;
    if (!visible) {
      this.leftInkBrush.mesh.visible = false;
      this.rightInkBrush.mesh.visible = false;
      this.inkDropMesh.visible = false;
      if (this.inkSplashRippleMesh) this.inkSplashRippleMesh.visible = false;
      this.streetSpraySmoke.points.visible = false;
      this.roadConstructionVfx.group.visible = false;
    }
  }

  private disposeInkRoadWorld(): void {
    this.inkRoadWorldGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!obj.userData.isCelOutline || obj.userData.ownsGeometry) {
          obj.geometry?.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (m !== this.celPropOutlineMat && m !== this.celCloudOutlineMat) {
              m.dispose();
            }
          });
        } else if (
          obj.material &&
          obj.material !== this.celPropOutlineMat &&
          obj.material !== this.celCloudOutlineMat
        ) {
          obj.material.dispose();
        }
      }
    });
    this.inkRoadWorldGroup.clear();
    this.inkKeystoneVisuals = [];
    this.inkOrbVisuals = [];
    this.inkBoostVisuals = [];
    this.inkObstacleGroups = [];
    this.inkStartPadMesh = null;
    this.inkFinishArchGroup = null;
  }

  private rebuildKartMesh(): void {
    const wasVisible = this.kart ? this.kart.root.visible : false;
    if (this.kart) {
      this.origamiVehicleStyle.disposeOnRoot(this.kart.root);
      this.scene.remove(this.kart.root);
      this.kart.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!obj.userData.isCelOutline || obj.userData.ownsGeometry) {
            obj.geometry?.dispose();
          }
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => {
              if (m !== this.celPropOutlineMat && m !== this.celCloudOutlineMat) {
                m.dispose();
              }
            });
          } else if (
            obj.material &&
            obj.material !== this.celPropOutlineMat &&
            obj.material !== this.celCloudOutlineMat
          ) {
            obj.material.dispose();
          }
        }
      });
    }
    this.kart = this.isSciFiCarRider()
      ? createSciFiFutureCar(this.contactShadowTex, undefined, this.getAaaShaderContext())
      : createCuteSpiritKart(
          this.mapData.theme.isMeadowNature,
          this.contactShadowTex,
          this.getCelStyleOptions(),
          undefined,
          this.getAaaShaderContext(),
        );
    this.kart.root.visible = wasVisible;
    this.scene.add(this.kart.root);
    this.origamiVehicleStyle.applyToRoot(this.kart.root, this.courierSettings.origamiVehicles);
    this.rebuildAiKartMeshes();
  }

  private rebuildAiKartMeshes(): void {
    const aiVis = this.aiKarts.map((k) => k.root.visible);
    for (let i = 0; i < this.aiKarts.length; i++) {
      const k = this.aiKarts[i];
      this.scene.remove(k.root);
      k.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!obj.userData.isCelOutline || obj.userData.ownsGeometry) {
            obj.geometry?.dispose();
          }
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => {
              if (m !== this.celPropOutlineMat && m !== this.celCloudOutlineMat) {
                m.dispose();
              }
            });
          } else if (
            obj.material &&
            obj.material !== this.celPropOutlineMat &&
            obj.material !== this.celCloudOutlineMat
          ) {
            obj.material.dispose();
          }
        }
      });
    }
    const useSciFiCar = this.isSciFiCarRider();
    const aiLiveries = useSciFiCar
      ? [
          { bodyHex: 0x1b2436, trimHex: 0xa855f7, accentHex: 0xd8b4fe },
          { bodyHex: 0x182530, trimHex: 0xff8c1a, accentHex: 0xffd27a },
        ]
      : [
          { bodyHex: 0xd9ecff, trimHex: 0x2585f2, accentHex: 0x3ef2dc },
          { bodyHex: 0xfff0d9, trimHex: 0xf07830, accentHex: 0xffcf48 },
        ];
    const aaaCtx = this.getAaaShaderContext();
    this.aiKarts = aiLiveries.map((livery, idx) => {
      const rig = useSciFiCar
        ? createSciFiFutureCar(this.contactShadowTex, livery, aaaCtx)
        : createCuteSpiritKart(
            this.mapData.theme.isMeadowNature,
            this.contactShadowTex,
            this.getCelStyleOptions(),
            livery,
            aaaCtx,
          );
      rig.root.visible = aiVis[idx] ?? false;
      this.scene.add(rig.root);
      return rig;
    });
  }

  private buildInkRoadSceneProps(level: InkRoadLevel): void {
    this.disposeInkRoadWorld();
    const isMeadow = this.mapData.theme.isMeadowNature;
    const celStyle = this.getCelStyleOptions();
    const aaaCtx = this.getAaaShaderContext();

    // 1. Start Pad sanctuary ring (widened to frame the 19m highway cleanly)
    const startPad = new THREE.Mesh(
      new THREE.TorusGeometry(8.8, 0.14, 8, 36),
      new THREE.MeshStandardMaterial({
        color: 0xa2d9f5,
        emissive: new THREE.Color(0x5da9d8),
        emissiveIntensity: 0.72,
        roughness: 0.28,
        transparent: true,
        opacity: 0.82,
      }),
    );
    startPad.rotation.x = Math.PI / 2;
    startPad.scale.set(1, 1, 0.32);
    startPad.position.set(level.start.x, level.start.y - ROAD_Y_OFFSET - 0.02, level.start.z);
    this.inkRoadWorldGroup.add(startPad);
    this.inkStartPadMesh = startPad;

    // 2. Finish Sanctuary Arch (HIDDEN until all required rings & level rule are satisfied!)
    const finishArch = createInkFinishArchGroup(level.finish.radius * 0.88, celStyle);
    finishArch.position.set(level.finish.x, level.finish.y, level.finish.z);
    finishArch.rotation.y = level.finish.yaw ?? level.start.yaw;
    finishArch.visible = false;
    this.inkRoadWorldGroup.add(finishArch);
    this.inkFinishArchGroup = finishArch;

    // 3. Blocker Sentinel Spires (animated apex crystals & orbital hazard rings)
    for (let i = 0; i < level.obstacles.length; i++) {
      const ob = level.obstacles[i];
      const mesh = createInkObstacleGroup(ob.radius, ob.height, isMeadow, celStyle, aaaCtx);
      mesh.position.set(ob.x, ob.y - 1.0, ob.z);
      this.inkRoadWorldGroup.add(mesh);
      this.inkObstacleGroups.push(mesh);
    }

    const addRingAltitudeAnchor = (rx: number, ry: number, rz: number, colorHex: number) => {
      const groundAtRing = this.mapData.groundHeightAt(rx, rz);
      const refY = ry < WATER_LEVEL ? WATER_LEVEL : Math.max(groundAtRing, WATER_LEVEL);
      const span = Math.abs(ry - refY);
      if (span < 1.8) return;
      const stemMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, span, 6, 1, true), stemMat);
      stem.position.set(rx, (ry + refY) * 0.5, rz);
      this.inkRoadWorldGroup.add(stem);

      const footMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const foot = new THREE.Mesh(new THREE.RingGeometry(1.3, 2.2, 24), footMat);
      foot.rotation.x = -Math.PI / 2;
      foot.position.set(rx, refY + 0.18, rz);
      this.inkRoadWorldGroup.add(foot);
    };

    // 4. Mandatory upright fly-through Ink Rings (with glowing X-ray indicators & height stems)
    for (let i = 0; i < level.keystones.length; i++) {
      const ks = level.keystones[i];
      const visual = createKeystoneShrineGroup(isMeadow, ks.radius, celStyle);
      visual.group.position.set(ks.x, ks.y, ks.z);
      visual.group.rotation.y = ks.yaw ?? level.start.yaw;
      this.inkRoadWorldGroup.add(visual.group);
      this.inkKeystoneVisuals.push({ data: ks, visual });
      addRingAltitudeAnchor(ks.x, ks.y, ks.z, ks.y < WATER_LEVEL ? 0x38bdf8 : 0xfbbf24);
    }

    // 5. Fixed-color Modifier Rings (Green Boost, Violet Jump, Cyan Grip, Blue Hydro, Orange Blaze, Magenta Pulse)
    for (let i = 0; i < level.boostPads.length; i++) {
      const bp = level.boostPads[i];
      const group = createInkBoostPadGroup(bp.modifierType, celStyle);
      group.position.set(bp.x, bp.y, bp.z);
      group.rotation.y = bp.yaw ?? level.start.yaw;
      this.inkRoadWorldGroup.add(group);
      this.inkBoostVisuals.push({ data: bp, group });
      addRingAltitudeAnchor(
        bp.x,
        bp.y,
        bp.z,
        bp.modifierType === 'golden-chaos' ? 0xfacc15 : ROAD_MODIFIER_META[bp.modifierType].colorHex,
      );
    }

    // 6. Floating Ink Dewdrop Orbs
    for (let i = 0; i < level.inkOrbs.length; i++) {
      const orb = level.inkOrbs[i];
      const group = createInkOrbGroup(celStyle);
      group.position.set(orb.x, orb.y, orb.z);
      this.inkRoadWorldGroup.add(group);
      this.inkOrbVisuals.push({ data: orb, group });
    }

    // Compute minimap radar bounding box covering all level features with breathing room
    let minX = Math.min(level.start.x, level.finish.x);
    let maxX = Math.max(level.start.x, level.finish.x);
    let minZ = Math.min(level.start.z, level.finish.z);
    let maxZ = Math.max(level.start.z, level.finish.z);
    const expand = (px: number, pz: number, r: number) => {
      if (px - r < minX) minX = px - r;
      if (px + r > maxX) maxX = px + r;
      if (pz - r < minZ) minZ = pz - r;
      if (pz + r > maxZ) maxZ = pz + r;
    };
    level.obstacles.forEach((o) => expand(o.x, o.z, o.radius + 14));
    level.keystones.forEach((k) => expand(k.x, k.z, 22));
    level.boostPads.forEach((b) => expand(b.x, b.z, 18));
    level.inkOrbs.forEach((o) => expand(o.x, o.z, 18));

    const span = Math.max(maxX - minX, maxZ - minZ, 120);
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const half = span * 0.55 + 16;
    this.inkBounds = { minX: cx - half, maxX: cx + half, minZ: cz - half, maxZ: cz + half };
  }

  private computeLiveInkTip(): {
    x: number;
    y: number;
    z: number;
    roll: number;
    isBoost: boolean;
    modifier?: RoadModifierType;
  } {
    const minFloorY = this.mapData.groundHeightAt(this.flight.x, this.flight.z) + 1.0;
    let nearMod: RoadModifierType | undefined;
    if (this.inkLevel) {
      for (let i = 0; i < this.inkLevel.boostPads.length; i++) {
        const bp = this.inkLevel.boostPads[i];
        const d = Math.hypot(this.flight.x - bp.x, this.flight.y - bp.y, this.flight.z - bp.z);
        if (d <= bp.radius + 3.4) {
          nearMod = bp.modifierType;
          break;
        }
      }
    }
    return {
      x: this.flight.x,
      y: Math.max(minFloorY, this.flight.y - ROAD_Y_OFFSET),
      z: this.flight.z,
      roll: this.flight.roll + this.flight.spiralAngle,
      isBoost: Boolean(nearMod),
      modifier: nearMod,
    };
  }

  private setupInkRoadPuzzle(seed: number, preserveLevel = false): void {
    this.inkSeed = seed;
    if (!preserveLevel || !this.inkLevel) {
      this.inkLevel = this.inkIsCustomRandom
        ? generateInkRoadLevel(seed, this.mapId, this.mapData.groundHeightAt)
        : generateInkCampaignLevel(this.inkLevelNumber, this.mapId, this.mapData.groundHeightAt, 0);
    } else {
      this.inkLevel.keystones.forEach((k) => {
        k.collected = false;
      });
      this.inkLevel.inkOrbs.forEach((o) => {
        o.collected = false;
      });
    }

    this.inkDraw = createInitialInkDrawState(this.inkLevel);
    this.inkRaceNodes = [];
    this.inkStage = 'drawing';
    this.kartState = null;
    this.hoverState = null;
    this.lastLandingPreview = null;
    this.inkPaintActive = true;
    this.prevPaintHeld = true;
    this.inkTouchVerticalDir = 0;
    this.inkTopDownYaw = this.inkLevel.start.yaw;
    this.inkRaceTopDownYaw = this.inkLevel.start.yaw;
    this.lastInkStatusKey = '';
    this.wasFinishUnlocked = false;
    this.freeLookYawOffset = 0;
    this.freeLookPitchOffset = 0;
    this.freeLookHoldTimer = 0;
    this.roadRevealSmooth = this.inkTopDownCamEnabled || !this.graffitiSprayMode ? 1 : 0;
    this.sprayVisibilitySmooth = this.inkTopDownCamEnabled ? 0 : this.graffitiSprayMode ? 1 : 0;
    resetStreetSpraySmokeSystem(this.streetSpraySmoke);
    this.roadConstructionVfx.group.visible = false;
    this.buildInkRoadSceneProps(this.inkLevel);

    const spawn = {
      x: this.inkLevel.start.x,
      y: this.inkLevel.start.y,
      z: this.inkLevel.start.z,
      yaw: this.inkLevel.start.yaw,
      pitch: 0,
    };
    this.flight = createInitialFlightState(spawn, this.flightConfig);
    if (this.inkTopDownCamEnabled) {
      // Chill puzzle start: brush hovers calmly at rest until player guides the first stroke
      this.flight.speed = 0;
      this.flight.vx = 0;
      this.flight.vy = 0;
      this.flight.vz = 0;
    }
    this.journey = createInitialJourneyState(this.mapData.gates);

    syncInkDrawRibbonGeometry(
      this.inkDeck,
      this.inkDraw.nodes,
      this.isMultiColorHoloRoad() ? null : this.computeLiveInkTip(),
      this.mapData.theme.isMeadowNature,
      this.guardrailsEnabled,
      this.graffitiSprayMode,
      this.inkTopDownCamEnabled || !this.graffitiSprayMode || this.isHologramStyle(),
    );

    this.kart.root.visible = false;
    this.setHoverboardVisible(false);
    this.landingRingVisual.group.visible = false;
    this.aiKartStates = [];
    this.aiKarts.forEach((k) => {
      k.root.visible = false;
    });
    this.setSpiritVisible(true);
    this.inkRoadWorldGroup.visible = true;
    this.inkDeck.group.visible = true;
    this.journeyPropsGroup.visible = false;

    const backX = Math.sin(spawn.yaw);
    const backZ = Math.cos(spawn.yaw);
    if (this.inkTopDownCamEnabled) {
      const groundUnderCam = this.mapData.groundHeightAt(spawn.x + backX * 48, spawn.z + backZ * 48);
      this.camPos.set(
        spawn.x + backX * 48,
        Math.max(spawn.y + 36, groundUnderCam + 18, WATER_LEVEL + 16),
        spawn.z + backZ * 48,
      );
      this.camLook.set(spawn.x - backX * 8, spawn.y + 0.5, spawn.z - backZ * 8);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.fov = 47;
      this.camera.updateProjectionMatrix();
    } else {
      this.camPos.set(spawn.x + backX * 9.5, spawn.y + 3.4, spawn.z + backZ * 9.5);
      this.camLook.set(spawn.x - backX * 16, spawn.y + 0.4, spawn.z - backZ * 16);
    }
    this.resetSpiritKinematicsAtSpawn();
  }

  public getLevelNumber(): number {
    return this.levelNumber;
  }

  public setLevel(levelNumber: number, resetFlight = true): void {
    const nextData = getLevelWorldData(levelNumber);
    this.levelNumber = nextData.levelNumber;
    this.mapId = nextData.id;
    this.mapData = nextData;
    this.buildWorldGeometry();
    this.rebuildKartMesh();

    if (this.mode === 'inkroad' && this.phase !== 'title') {
      this.setupInkRoadPuzzle(this.inkSeed, false);
      this.emitHudSnapshot();
      return;
    }

    if (resetFlight) {
      const spawn = this.mapData.spawnPose;
      this.flight = createInitialFlightState(spawn, this.getEffectiveFlightConfig());
      this.journey = createInitialJourneyState(this.mapData.gates);
      this.telemetryHistory = [];
      this.lastTelemetrySample = -1;
      this.wasInWindStream = false;
      this.wasInThermal = false;
      this.lastProcessedMoveSeq = 0;
      this.moveBannerText = '';
      this.moveBannerTimer = 0;
      this.breezeRingCooldowns.fill(0);

      this.camPos.set(spawn.x, spawn.y + 3.2, spawn.z + 9.2);
      this.camLook.set(spawn.x, spawn.y + 0.5, spawn.z - 16);
      this.resetSpiritKinematicsAtSpawn();
      if (this.phase === 'title') {
        this.updateTitleTour(0.016, this.clock.elapsedTime);
      }
      this.emitHudSnapshot();
    }
  }

  public setInkLevel(inkLevelNumber: number, isRandomPuzzle = false): void {
    this.inkLevelNumber = Math.max(1, Math.min(10, Math.round(inkLevelNumber)));
    this.inkIsCustomRandom = isRandomPuzzle;
    if (this.mode === 'inkroad' && this.phase !== 'title') {
      this.setupInkRoadPuzzle(this.inkSeed, false);
    }
    this.emitHudSnapshot();
  }

  public setMap(mapId: WorldMapId): void {
    if (this.mapId === mapId) return;
    if (this.mode === 'inkroad') {
      const nextData = getLevelWorldData(getDefaultLevelForMap(mapId));
      this.mapId = nextData.id;
      this.mapData = nextData;
      this.buildWorldGeometry();
      this.rebuildKartMesh();
      if (this.phase !== 'title') {
        this.setupInkRoadPuzzle(this.inkSeed, false);
      } else {
        this.updateTitleTour(0.016, this.clock.elapsedTime);
      }
      this.emitHudSnapshot();
      return;
    }
    this.setLevel(getDefaultLevelForMap(mapId), true);
  }

  public setShadingStyle(style: ShadingStyle): void {
    if (this.shadingStyle === style) return;
    this.shadingStyle = style;
    this.buildWorldGeometry();
    this.rebuildKartMesh();

    // Preserve gate progress colors in Journey/Free Drift
    this.gateVisuals.forEach((v, id) => {
      v.passed = this.journey.passedGateIds.includes(id);
      v.recommended = !this.journey.completed && id === this.journey.nextRecommendedGateId;
      this.refreshGateVisualColors(v);
    });

    if (this.mode === 'inkroad' && this.inkLevel) {
      this.buildInkRoadSceneProps(this.inkLevel);
    }
    this.emitHudSnapshot();
  }

  public setGraphicsQuality(quality: GraphicsQualityId): void {
    this.graphicsQuality = quality;
    const preset = getGraphicsQualityPreset(quality);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && preset.castShadows;
    this.renderer.shadowMap.autoUpdate = preset.shadowAutoUpdate;
    if (!this.isSoftwareGl && preset.castShadows) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    const targetPr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
    this.renderPixelRatio = targetPr;
    this.renderer.setPixelRatio(targetPr);
    if (this.camera.far !== preset.cameraFar) {
      this.camera.far = preset.cameraFar;
      this.camera.updateProjectionMatrix();
    }
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.renderer.setSize(w, h);
    this.myMap?.setGraphicsQuality(quality);
    this.myMap?.resize(w, h);
    this.deliveryVfxScene?.setQualityScale(preset.vfxParticleScale);
    this.container.dataset.graphicsQuality = quality;
  }

  private syncOrigamiVehicleStyle(): void {
    const enabled = this.courierSettings.origamiVehicles;
    if (this.motorcycleRig) {
      this.origamiVehicleStyle.applyToRoot(this.motorcycleRig.root, enabled);
    }
    if (this.kart) {
      this.origamiVehicleStyle.applyToRoot(this.kart.root, enabled);
    }
    if (this.hoverboardRig) {
      this.origamiVehicleStyle.applyToRoot(this.hoverboardRig.group, enabled);
    }
    if (this.sciFiPlane) {
      this.origamiVehicleStyle.applyToRoot(this.sciFiPlane.root, enabled);
    }
    if (this.classicPlane) {
      this.origamiVehicleStyle.applyToRoot(this.classicPlane.root, enabled);
    }
    if (this.watercraft) {
      this.origamiVehicleStyle.applyToRoot(this.watercraft.root, enabled);
    }
    if (this.droneRig) {
      this.origamiVehicleStyle.applyToRoot(this.droneRig.group, enabled);
    }
    if (this.spirit) {
      this.origamiVehicleStyle.applyToRoot(this.spirit.root, enabled);
      this.origamiVehicleStyle.applyToRoot(this.spirit.tailWorldRoot, enabled);
    }
    if (this.vehicleEvolutionRig) {
      this.origamiVehicleStyle.applyToRoot(this.vehicleEvolutionRig.root, enabled);
    }
    if (this.deliveryParcels) {
      this.origamiVehicleStyle.applyToRoot(this.deliveryParcels.vehicleParcelRoot, enabled);
    }
    for (let i = 0; i < this.aiKarts.length; i += 1) {
      this.origamiVehicleStyle.applyToRoot(this.aiKarts[i].root, enabled);
    }
    this.container.dataset.origamiVehicles = enabled ? 'true' : 'false';
    this.container.dataset.morphLook = this.courierSettings.morphLook;
  }

  private getActiveMorphVfx(): OrigamiMorphVfxHandle {
    return this.courierSettings.morphLook === 'paper'
      ? this.origamiMorphVfx
      : this.kazeMorphVfx;
  }

  private getActiveMorphApex(): number {
    return this.courierSettings.morphLook === 'paper' ? ORIGAMI_SWAP_APEX : KAZE_SWAP_APEX;
  }

  private refreshOrigamiVehicleColors(): void {
    const enabled = this.courierSettings.origamiVehicles;
    if (this.motorcycleRig) this.origamiVehicleStyle.refreshColorsOnRoot(this.motorcycleRig.root);
    if (this.kart) this.origamiVehicleStyle.refreshColorsOnRoot(this.kart.root);
    if (this.hoverboardRig) this.origamiVehicleStyle.refreshColorsOnRoot(this.hoverboardRig.group);
    if (this.sciFiPlane) this.origamiVehicleStyle.refreshColorsOnRoot(this.sciFiPlane.root);
    if (this.classicPlane) this.origamiVehicleStyle.refreshColorsOnRoot(this.classicPlane.root);
    if (this.watercraft) this.origamiVehicleStyle.refreshColorsOnRoot(this.watercraft.root);
    if (this.droneRig) this.origamiVehicleStyle.refreshColorsOnRoot(this.droneRig.group);
    if (this.spirit) {
      this.origamiVehicleStyle.refreshColorsOnRoot(this.spirit.root);
      this.origamiVehicleStyle.refreshColorsOnRoot(this.spirit.tailWorldRoot);
    }
    if (this.vehicleEvolutionRig) {
      this.origamiVehicleStyle.applyToRoot(this.vehicleEvolutionRig.root, enabled);
      this.origamiVehicleStyle.refreshColorsOnRoot(this.vehicleEvolutionRig.root);
    }
    if (this.deliveryParcels) {
      this.origamiVehicleStyle.applyToRoot(this.deliveryParcels.vehicleParcelRoot, enabled);
      this.origamiVehicleStyle.refreshColorsOnRoot(this.deliveryParcels.vehicleParcelRoot);
    }
  }

  public setCourierSettings(settings: CourierSettings): void {
    const prevOrigami = this.courierSettings.origamiVehicles;
    const prevMorphLook = this.courierSettings.morphLook;
    this.courierSettings = normalizeCourierSettings(settings);
    if (
      this.courierSettings.origamiVehicles !== prevOrigami ||
      this.courierSettings.morphLook !== prevMorphLook
    ) {
      this.syncOrigamiVehicleStyle();
      if (this.courierSettings.morphLook === 'paper') {
        this.kazeMorphVfx?.reset();
      } else {
        this.origamiMorphVfx.root.visible = false;
        this.origamiVehicleStyle.setMorphPulse(0);
      }
    }
    if (this.courierSettings.dropMode !== 'throw') {
      this.deliveryParcels?.updateThrowAimArc(null, this.clock.elapsedTime, false);
    }
    if (this.mode === 'delivery' && this.deliveryState) {
      syncMorphStateWithSettings(
        this.deliveryMorphState,
        this.deliveryState.vehicleId,
        this.courierSettings,
      );
      this.emitHudSnapshot();
    }
  }

  public triggerDeliveryThrow(): boolean {
    const ds = this.deliveryState;
    if (
      this.phase !== 'playing' ||
      this.mode !== 'delivery' ||
      !ds ||
      ds.completed ||
      this.courierSettings.dropMode !== 'throw' ||
      this.deliveryThrowState.active
    ) {
      return false;
    }
    const pos = this.getActivePlayerPose();
    const aim = evaluateParcelThrowAim({
      playerX: pos.x,
      playerY: pos.y,
      playerZ: pos.z,
      playerYaw: pos.yaw,
      isAerial: this.openWorldMode !== 'ride',
      destX: this.deliveryDestX,
      destY: this.deliveryDestY,
      destZ: this.deliveryDestZ,
    });
    if (!aim.inRange) return false;
    const launched = launchParcelThrow(this.deliveryThrowState, aim, this.deliveryDestRadius);
    if (!launched) return false;

    this.audio.playParcelThrow();
    this.deliveryParcels.updateThrowAimArc(null, this.clock.elapsedTime, false);
    this.deliveryParcels.updateThrownParcel(
      true,
      this.deliveryThrowState.x,
      this.deliveryThrowState.y,
      this.deliveryThrowState.z,
      0,
      ds.contract.cargoType,
    );
    this.deliveryVfxScene.spawnShockwave({
      x: this.deliveryThrowState.x,
      y: this.deliveryThrowState.y,
      z: this.deliveryThrowState.z,
      yaw: pos.yaw,
      colorHex: 0x34d399,
      orientation: 'vertical',
      startRadius: 0.55,
      endRadius: 3.8,
      duration: 0.36,
    });
    this.deliveryVfxScene.spawnImpactFlash({
      x: this.deliveryThrowState.x,
      y: this.deliveryThrowState.y,
      z: this.deliveryThrowState.z,
      colorHex: 0x34d399,
      scale: 2.0,
      duration: 0.24,
    });
    this.deliveryVfxScene.spawnEventSparks(
      this.deliveryThrowState.x,
      this.deliveryThrowState.y,
      this.deliveryThrowState.z,
      0x34d399,
      18,
      8.5,
    );
    triggerImpactFlash(this.deliveryVfx, '#34d399', 0.52);
    triggerFovPunch(this.deliveryVfx, 2.2);
    pushKineticCallout(
      this.deliveryVfx,
      'PARCEL LAUNCHED!',
      'Arc Locked On Porch Bay',
      '#10b981',
      'skill',
      1.3,
    );
    this.emitHudSnapshot();
    return true;
  }

  public triggerDeliveryContextMorph(): boolean {
    const ds = this.deliveryState;
    if (
      this.phase !== 'playing' ||
      this.mode !== 'delivery' ||
      !ds ||
      ds.completed ||
      !this.courierSettings.morphEnabled ||
      this.pendingDeliveryMorph !== null
    ) {
      return false;
    }
    const pos = this.getActivePlayerPose();
    const res = triggerContextMorph(
      this.deliveryMorphState,
      pos.speed,
      ds.vehicleId,
      this.courierSettings,
    );
    if (!res.triggered || !res.targetVehicle || !res.rating || !res.terrain) {
      if (res.failReason === 'no_sp') {
        const missing = Math.max(1, Math.ceil(MORPH_SKILL_COST - this.deliveryMorphState.skillPoints));
        pushKineticCallout(
          this.deliveryVfx,
          `NEED ${missing} MORE SP`,
          'High Speed · Wheelie · Drift · Flip',
          '#f59e0b',
          'hazard',
          1.6,
        );
      } else {
        setMorphFeedbackHint(
          this.deliveryMorphState,
          'Enter Off-Road · Air · Water · Road → Press TAB',
          1.7,
        );
      }
      this.emitHudSnapshot();
      return false;
    }

    this.beginOrigamiMorphTransition(res);
    return true;
  }

  private beginOrigamiMorphTransition(res: TriggerMorphResult): void {
    if (!res.triggered || !res.targetVehicle || !res.rating || !res.terrain) return;
    if (this.pendingDeliveryMorph !== null) {
      this.commitPendingDeliveryMorph();
    }

    const pos = this.getActivePlayerPose();
    // Phase 1 (Fold-In): Keep outgoing vehicle visible while the 12-petal Origami Lotus folds shut!
    // At ORIGAMI_SWAP_APEX (0.34), commitPendingDeliveryMorph() seamlessly swaps the vehicle & physics.
    this.pendingDeliveryMorph = {
      targetVehicleId: res.targetVehicle,
      terrain: res.terrain,
      launchSpeedMps: res.momentumSpeed,
      rating: res.rating,
      autoTriggered: res.autoTriggered,
      perfectStreak: res.perfectStreak,
      flowGain: res.flowGain,
      ratingLabel: res.label,
      accentHex: res.accentHex,
    };

    const targetSpec = getCourierVehicleSpec(res.targetVehicle);
    this.getActiveMorphVfx().trigger(pos.x, pos.y, pos.z, pos.yaw, res.rating, res.terrain);
    this.audio.playOrigamiMorph(res.rating);

    if (res.rating === 'auto') {
      this.moveBannerText = `Late Morph · ${targetSpec.shortName} (Slow)`;
      this.moveBannerTimer = 1.6;
    } else if (res.rating === 'clean') {
      triggerEdgePulse(this.deliveryVfx, 'impact', res.accentHex, 0.42);
      pushKineticCallout(
        this.deliveryVfx,
        `${res.label} · ${targetSpec.shortName.toUpperCase()}`,
        `${Math.round(res.momentumSpeed * 3.6)} km/h · Missed Timing`,
        res.accentHex,
        'hazard',
        2.0,
      );
      this.moveBannerText = `Sloppy Morph · Hit the timing bar for launch speed!`;
      this.moveBannerTimer = 2.1;
    } else {
      triggerEdgePulse(
        this.deliveryVfx,
        'flow_tier',
        res.accentHex,
        res.rating === 'perfect' ? 0.96 : 0.72,
      );
      const subtitle =
        res.rating === 'perfect'
          ? `${Math.round(res.momentumSpeed * 3.6)} km/h · +${res.flowGain} FLOW!`
          : `${Math.round(res.momentumSpeed * 3.6)} km/h Launch Surge`;
      pushKineticCallout(
        this.deliveryVfx,
        `${res.label}! → ${targetSpec.shortName.toUpperCase()}`,
        subtitle,
        res.accentHex,
        'skill',
        res.rating === 'perfect' ? 2.7 : 2.2,
      );
      this.moveBannerText =
        res.rating === 'perfect'
          ? `${res.label}! · ${targetSpec.name} +${res.flowGain} Flow!`
          : `${res.label} · ${targetSpec.name} Launch!`;
      this.moveBannerTimer = 2.3;
    }
    this.emitHudSnapshot();
  }

  private commitPendingDeliveryMorph(): void {
    const pending = this.pendingDeliveryMorph;
    const ds = this.deliveryState;
    if (!pending || !ds) return;
    this.pendingDeliveryMorph = null;

    const {
      targetVehicleId,
      terrain,
      launchSpeedMps,
      rating,
      autoTriggered,
      flowGain,
      ratingLabel,
      accentHex,
    } = pending;
    const pos = this.getActivePlayerPose();
    const targetSpec = getCourierVehicleSpec(targetVehicleId);

    // 1. Apex Swap Burst: Epic dual shockwave on PERFECT; crisp burst on GREAT; dull muted sputter on SLOPPY/AUTO!
    const isSloppy = rating === 'clean' || rating === 'auto';
    const ratingHexNum =
      rating === 'perfect'
        ? 0xf59e0b
        : rating === 'great'
          ? 0x0ea5e9
          : rating === 'clean'
            ? 0xef5b47
            : 0x94a3b8;

    if (rating === 'perfect') {
      // Crisp 55ms anime micro-hitstop freeze-frame punch!
      this.deliveryMorphHitstopTimer = 0.055;
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.95,
        z: pos.z,
        yaw: pos.yaw,
        colorHex: 0xf59e0b,
        orientation: 'vertical',
        startRadius: 1.1,
        endRadius: 9.8,
        duration: 0.65,
      });
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.35,
        z: pos.z,
        colorHex: 0x0ea5e9,
        orientation: 'flat',
        startRadius: 0.9,
        endRadius: 8.4,
        duration: 0.56,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 1.0,
        z: pos.z,
        colorHex: 0xfbbf24,
        scale: 4.5,
        duration: 0.36,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 1.0, pos.z, 0xfbbf24, 44, 13.5);
      this.spawnBurstWake(22, 5.2, 1.45, 0xf59e0b);
    } else if (!isSloppy) {
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.95,
        z: pos.z,
        yaw: pos.yaw,
        colorHex: ratingHexNum,
        orientation: 'vertical',
        startRadius: 0.95,
        endRadius: 6.4,
        duration: 0.54,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 1.0,
        z: pos.z,
        colorHex: ratingHexNum,
        scale: 2.8,
        duration: 0.28,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 1.0, pos.z, ratingHexNum, 22, 10.5);
    } else {
      // Muted sputter on sloppy/late morph — clearly communicates lost launch momentum
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.85, pos.z, ratingHexNum, 10, 5.5);
    }

    // 2. Seamlessly swap vehicle state, openWorldMode BEFORE setLoadout (quiet), visuals & physics!
    ds.vehicleId = targetVehicleId;
    this.openWorldMode = targetSpec.openWorldMode;
    this.setLoadout(targetSpec.loadoutPatch, true);
    this.activeDeliveryUpgradeMods = computeVehiclePhysicsModifiers(
      {
        speed: this.activeDeliveryUpgradeMods.speedTier,
        handling: Math.round((this.activeDeliveryUpgradeMods.handlingScale - 1) / 0.055),
        suspension: this.activeDeliveryUpgradeMods.suspensionTier,
        unlockedKits: [this.activeDeliveryUpgradeMods.kit.id],
        equippedKit: this.activeDeliveryUpgradeMods.kit.id,
        customization: this.activeDeliveryUpgradeMods.customization,
      },
      targetVehicleId,
    );
    this.applyCourierCustomizationVisuals(targetVehicleId, this.activeDeliveryUpgradeMods);
    this.deliveryAerialScene.setObstaclesVisible(
      isPlaneOrBirdVehicle(targetVehicleId) && terrain !== 'water',
    );
    this.deliveryAerialScene.updateDroneArc(false, null, 0, 0, 0, 0);

    const fx = -Math.sin(pos.yaw);
    const fz = -Math.cos(pos.yaw);

    if (targetSpec.openWorldMode === 'ride') {
      this.enterOpenWorldGroundVehicle(pos.x, pos.z, pos.yaw, false);
      // Keep flight state anchored at the exact morph point so zero stale coordinates exist!
      this.flight.x = pos.x;
      this.flight.y = pos.y;
      this.flight.z = pos.z;
      this.flight.yaw = pos.yaw;
      if (this.isHoverStyle() && this.hoverState) {
        const groundY = Math.max(WATER_LEVEL + 0.35, this.mapData.groundHeightAt(pos.x, pos.z));
        this.hoverState.x = pos.x;
        this.hoverState.z = pos.z;
        this.hoverState.yaw = pos.yaw;
        this.hoverState.y = Math.max(groundY + 0.4, Math.min(pos.y, groundY + 4.5));
        this.hoverState.speed = isSloppy
          ? Math.min(21, Math.max(15, launchSpeedMps))
          : Math.min(48, launchSpeedMps);
        this.hoverState.vx = fx * this.hoverState.speed;
        this.hoverState.vz = fz * this.hoverState.speed;
        if (!isSloppy) {
          this.hoverState.vy = Math.max(this.hoverState.vy, rating === 'perfect' ? 3.4 : 2.1);
          this.hoverState.boostTimer = Math.max(
            this.hoverState.boostTimer,
            rating === 'perfect' ? 3.1 : 1.7,
          );
        } else {
          this.hoverState.boostTimer = 0;
        }
        this.hoverboardRig.group.position.set(this.hoverState.x, this.hoverState.y, this.hoverState.z);
      } else if (this.kartState) {
        const groundY = this.mapData.groundHeightAt(pos.x, pos.z);
        this.kartState.x = pos.x;
        this.kartState.z = pos.z;
        this.kartState.yaw = pos.yaw;
        this.kartState.y = Math.max(groundY + 0.1, Math.min(pos.y, groundY + 2.8));
        if (isSloppy) {
          // Missed morph timing trims launch velocity and skips boost without stalling
          this.kartState.speed = Math.min(20, Math.max(14.5, launchSpeedMps));
          this.kartState.boostTimer = 0;
        } else {
          this.kartState.speed =
            rating === 'perfect'
              ? Math.min(40, Math.max(pos.speed * 1.25, launchSpeedMps))
              : Math.min(33, Math.max(pos.speed * 1.08, launchSpeedMps * 0.88));
          this.kartState.boostTimer = Math.max(
            this.kartState.boostTimer,
            rating === 'perfect' ? 2.4 : 1.25,
          );
          triggerSuspensionImpulse(this.deliveryVehAnim, rating === 'perfect' ? 1.55 : 1.15);
        }
        this.kartState.vx = fx * this.kartState.speed;
        this.kartState.vz = fz * this.kartState.speed;
        this.kart.root.position.set(this.kartState.x, this.kartState.y, this.kartState.z);
        this.motorcycleRig.root.position.set(this.kartState.x, this.kartState.y, this.kartState.z);
      }
      // Refresh surface status immediately for crisp HUD update on the exact swap frame
      const surfSample = this.sampleActiveRoadSurface(pos.x, pos.z);
      const surfMod = computeSurfaceModifiers(
        targetVehicleId,
        surfSample.surfaceKind,
        this.deliveryWheelieActive,
      );
      this.deliveryOnRoad = surfMod.onRoad;
      this.deliverySurfaceKind = surfMod.surfaceKind;
      this.deliverySurfaceLabel = surfMod.surfaceLabel;
      this.deliverySurfaceSpeedScale = surfMod.speedScale;
      this.deliverySurfaceDamageMult = surfMod.damageMultiplier;
    } else if (terrain === 'water') {
      // Morph into Water Specialist smoothly in/on water!
      this.kart.root.visible = false;
      this.kart.shadowDisc.visible = false;
      this.motorcycleRig.setVisible(false);
      this.setHoverboardVisible(false);
      this.setSpiritVisible(true);
      const rawGroundY = this.mapData.groundHeightAt(pos.x, pos.z);
      const swimY = Math.min(WATER_LEVEL - 1.15, Math.max(rawGroundY + 0.85, pos.y - 0.55));
      this.flight.x = pos.x;
      this.flight.y = swimY;
      this.flight.z = pos.z;
      this.flight.yaw = pos.yaw;
      this.flight.pitch = -0.06;
      this.flight.roll = 0;
      this.flight.speed = isSloppy
        ? Math.min(21, Math.max(15.5, launchSpeedMps))
        : rating === 'perfect'
          ? Math.min(38, Math.max(24, launchSpeedMps))
          : Math.min(32, Math.max(20, launchSpeedMps * 0.92));
      this.flight.vx = fx * this.flight.speed;
      this.flight.vy = -1.2;
      this.flight.vz = fz * this.flight.speed;
      this.flight.isSwimming = true;
      this.flight.swimFactor = 1.0;
      this.deliveryAerialAgl = 0;
      this.deliveryAerialBand = 'low';
      this.deliveryAerialBandLabel = 'Water Glide · Fast';
      this.deliveryAerialSpeedMult = isSloppy
        ? 0.84
        : rating === 'perfect'
          ? 1.28
          : WATER_VEHICLE_WATER_SPEED_SCALE;
      this.deliveryAerialAtCeiling = false;
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: WATER_LEVEL + 0.14,
        z: pos.z,
        colorHex: 0x38bdf8,
        orientation: 'flat',
        startRadius: 0.8,
        endRadius: rating === 'perfect' ? 7.8 : 4.8,
        duration: 0.62,
      });
      this.syncSpiritVisual(this.clock.elapsedTime, 1 / 60);
    } else {
      // Morph into Aerial craft (Plane / Drone) with instant sky clearance & timing-scaled launch speed!
      this.kart.root.visible = false;
      this.kart.shadowDisc.visible = false;
      this.motorcycleRig.setVisible(false);
      this.setHoverboardVisible(false);
      this.setSpiritVisible(true);
      const groundY = Math.max(WATER_LEVEL, this.mapData.groundHeightAt(pos.x, pos.z));
      const launchY = Math.max(pos.y + 1.8, groundY + 6.5);
      this.flight.x = pos.x;
      this.flight.y = launchY;
      this.flight.z = pos.z;
      this.flight.yaw = pos.yaw;
      this.flight.pitch = isSloppy ? 0.06 : 0.14;
      this.flight.roll = 0;
      this.flight.speed = isSloppy
        ? Math.min(23, Math.max(17.5, launchSpeedMps))
        : Math.min(54, launchSpeedMps);
      this.flight.vx = fx * this.flight.speed;
      this.flight.vy = isSloppy ? 2.6 : rating === 'perfect' ? 7.2 : 5.4;
      this.flight.vz = fz * this.flight.speed;
      this.flight.isSwimming = false;
      this.flight.swimFactor = 0;
      const altEval = evaluatePlaneAndBirdAltitude(
        launchY,
        groundY,
        !this.deliveryPlaneFuel.isReserveGlide,
      );
      this.deliveryAerialAgl = altEval.agl;
      this.deliveryAerialBand = altEval.band;
      this.deliveryAerialBandLabel = altEval.bandLabel;
      this.deliveryAerialSpeedMult = altEval.speedMultiplier;
      this.deliveryAerialAtCeiling = altEval.atCeiling;
      this.syncSpiritVisual(this.clock.elapsedTime, 1 / 60);
    }

    // Re-anchor 3D parcel immediately to the incoming vehicle
    const nextPose = this.getActivePlayerPose();
    this.deliveryParcels.updateVehicleParcel(
      this.clock.elapsedTime,
      nextPose.x,
      nextPose.y,
      nextPose.z,
      nextPose.yaw,
      0,
      0,
      ds.packageCondition,
      this.isActiveDeliveryMotorcycle() ? this.motorcycleRig.tailMountAnchor : null,
    );

    // 3. Award Flow & Kinetic Camera Juice + Instant Atomic HUD Sync!
    if (flowGain > 0) {
      addFlowBurst(this.deliveryFlow, flowGain, ratingLabel);
      this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
    }
    if (rating === 'perfect') {
      triggerFovPunch(this.deliveryVfx, 7.6);
      triggerImpactFlash(this.deliveryVfx, accentHex, 0.84);
      this.kartCamShake = Math.max(this.kartCamShake, 0.42);
    } else if (!isSloppy) {
      triggerFovPunch(this.deliveryVfx, 4.2);
      triggerImpactFlash(this.deliveryVfx, accentHex, 0.48);
    } else if (!autoTriggered) {
      triggerFovPunch(this.deliveryVfx, -2.2);
      this.kartCamShake = Math.max(this.kartCamShake, 0.18);
    }
    this.emitHudSnapshot();
  }

  private registerInspectHook(): void {
    if (typeof window === 'undefined') return;
    (window as unknown as Record<string, unknown>).__fuyukazeInspect = {
      freeze: (frozen: boolean) => {
        this.inspectFreeze = frozen;
      },
      setCamera: (
        x: number,
        y: number,
        z: number,
        lx: number,
        ly: number,
        lz: number,
      ) => {
        this.camera.position.set(x, y, z);
        this.camera.lookAt(lx, ly, lz);
        this.camera.updateMatrixWorld(true);
        if (this.myMap) {
          this.myMap.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      },
      poseHoverboard: (p: {
        x: number;
        y: number;
        z: number;
        pitch: number;
        yaw: number;
        roll: number;
        speed: number;
        carve?: number;
        tuck?: number;
        grounded: boolean;
        vy?: number;
        flipRot?: number;
        landingSquash?: number;
        crestPopCharge?: number;
        elapsed?: number;
      }) => {
        if (!this.hoverboardRig) return;
        this.hoverboardRig.group.visible = true;
        updateHoverboardRig(
          this.hoverboardRig,
          {
            x: p.x,
            y: p.y,
            z: p.z,
            yaw: p.yaw,
            pitch: p.pitch,
            roll: p.roll,
            speed: p.speed,
            vy: p.vy ?? 0,
            grounded: p.grounded,
            isFlipping: (p.tuck ?? 0) > 0.25,
            isFastDropping: false,
            isCrashing: false,
            crashTimer: 0,
            landingSquash: p.landingSquash ?? 0,
            hoverFloat: 0,
            boostTimer: 0,
            roadColorHex: 0x00e5ff,
            submergeMorph: 0,
            morphPulse: 0,
            carveLean: p.carve ?? 0,
            tuck: p.tuck ?? 0,
            flipRot: p.flipRot ?? 0,
            crestPopCharge: p.crestPopCharge ?? 0,
          },
          p.elapsed ?? 1.5,
        );
        if (this.myMap) {
          this.myMap.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      },
      getDeliveryState: () => {
        if (!this.deliveryState) return null;
        const pos = this.getActivePlayerPose();
        const dist = Math.hypot(this.deliveryDestX - pos.x, this.deliveryDestZ - pos.z);
        const activeStop = getActiveDeliveryStop(this.deliveryState);
        return {
          mode: this.mode,
          phase: this.phase,
          contractId: this.deliveryState.contract.id,
          destinationName: this.deliveryState.contract.destinationName,
          activeStopName: activeStop.name,
          currentStopIndex: this.deliveryState.currentStopIndex,
          totalStops: this.deliveryState.contract.stops.length,
          vehicleId: this.deliveryState.vehicleId,
          elapsedTime: this.deliveryState.elapsedTime,
          packageCondition: this.deliveryState.packageCondition,
          expressGuarantee: this.deliveryState.expressGuarantee,
          expressStillValid: isExpressGuaranteeStillValid(this.deliveryState),
          distanceRemaining: dist,
          playerX: pos.x,
          playerY: pos.y,
          playerZ: pos.z,
          destX: this.deliveryDestX,
          destY: this.deliveryDestY,
          destZ: this.deliveryDestZ,
          destRadius: this.deliveryDestRadius,
          completed: this.deliveryState.completed,
          receipt: this.deliveryState.receipt,
          upgradeSpeedScale: this.activeDeliveryUpgradeMods.speedScale,
          upgradeCargoDamageScale: this.activeDeliveryUpgradeMods.cargoDamageScale,
          garageShowcaseActive: this.garageShowcaseActive,
          onRoad: this.deliveryOnRoad,
          surfaceKind: this.deliverySurfaceKind,
          surfaceLabel: this.deliverySurfaceLabel,
          surfaceSpeedScale: this.deliverySurfaceSpeedScale,
          surfaceDamageMult: this.deliverySurfaceDamageMult,
          parkProgress: this.deliveryParkProgress,
          parkPrompt: this.deliveryParkPrompt,
          wheelieActive: this.deliveryWheelieActive,
          nearMissCount: this.deliveryNearMissCount,
          collisionCount: this.deliveryCollisionCount,
          trafficCount: this.deliveryTraffic.length,
          motorcycleVisible: this.motorcycleRig.root.visible,
          parcelVisible: this.deliveryParcels.vehicleParcelRoot.visible,
          customization: this.activeDeliveryUpgradeMods.customization,
          aerialAgl: this.deliveryAerialAgl,
          aerialBand: this.deliveryAerialBand,
          aerialBandLabel: this.deliveryAerialBandLabel,
          aerialSpeedBonusPct: Math.round((this.deliveryAerialSpeedMult - 1) * 100),
          aerialAtCeiling: this.deliveryAerialAtCeiling,
          droneBattery: this.deliveryDroneBattery.battery,
          droneCharging: this.deliveryDroneBattery.isCharging,
          droneChargeSourceLabel: this.deliveryDroneBattery.chargeSourceLabel,
          droneLimpMode: this.deliveryDroneBattery.isLimpMode,
          droneArcVisible: this.deliveryAerialScene.isArcVisible(),
          planeFuel: this.deliveryPlaneFuel.fuel,
          planeFuelReserve: this.deliveryPlaneFuel.isReserveGlide,
          planeFuelLabel: this.deliveryPlaneFuel.fuelStatusLabel,
          planeGroundCrashSeq: this.flight.groundCrashSeq ?? 0,
          planeTerrainDanger: this.flight.terrainDanger ?? 0,
          worldSize: this.activeProceduralMap?.worldSize ?? 0,
          roadWidths: this.activeProceduralMap?.roads.map((r) => r.width) ?? [],
          waterLakeCount: this.activeProceduralMap?.waterLakes.length ?? 0,
          waterTrenchHalfWidth: this.activeProceduralMap?.waterTrench.halfWidth ?? 0,
          bubbleWrapActive: this.deliveryPickupMods.bubbleWrapActive,
          smokeAlpha: this.deliveryPickupMods.smokeAlpha,
          glitchInverted: this.deliveryPickupMods.invertControls,
          apexActive: this.deliveryPickupMods.apexActive,
          lowGActive: this.deliveryPickupMods.lowGActive,
          boostDisabled: this.deliveryPickupMods.boostDisabled,
          bonusCashTips: this.deliveryState.bonusCashTips,
          vaultSealsFound: this.deliveryState.vaultSealsFound,
          pickupEntityCount: this.deliveryPickups?.entities.length ?? 0,
          flowMeter: this.deliveryFlow.meter,
          flowTier: this.deliveryFlow.tier,
          flowSpeedBonusPct: this.deliveryFlowMods.speedBonusPct,
          flowCleanStreakSec: this.deliveryFlow.cleanStreakSec,
          flowBreaks: this.deliveryFlow.flowBreaks,
          flowResetNotice: this.deliveryFlow.resetNoticeTimer > 0,
          cameraFov: this.camera.fov,
          dropMode: this.courierSettings.dropMode,
          throwInRange: this.deliveryThrowAim?.inRange ?? false,
          throwLocked: this.deliveryThrowAim?.locked ?? false,
          throwInFlight: this.deliveryThrowState.active,
          skillPoints: this.deliveryMorphState.skillPoints,
          morphCurrentTerrain: this.deliveryMorphState.currentContext,
          morphPerfectStreak: this.deliveryMorphState.perfectStreak,
          morphWindowActive: this.deliveryMorphState.windowActive,
          morphWindowTerrain: this.deliveryMorphState.windowTerrain,
          morphTargetVehicleId: this.deliveryMorphState.windowTargetVehicle,
          morphLook: this.courierSettings.morphLook,
          origamiMorphActive: this.getActiveMorphVfx().isActive(),
          origamiMorphProgress: this.getActiveMorphVfx().getProgress(),
          kartSpeed: this.kartState?.speed ?? 0,
          wheelieBalance: this.kartState?.wheelieBalance ?? 0,
          wheelieWobble: this.kartState?.wheelieWobble ?? 0,
          wheelieWipeoutTimer: this.kartState?.wheelieWipeoutTimer ?? 0,
          isSwimming: this.flight.isSwimming,
          waterLevel: WATER_LEVEL,
          activeStopTerrain: activeStop.terrainDomain,
          proceduralBiomeId: this.activeProceduralMap?.biome.id ?? null,
          proceduralRealmName: this.activeProceduralMap?.biome.name ?? null,
          proceduralAnomalyLabel: this.activeProceduralMap?.biome.anomalyLabel ?? null,
          proceduralWorldSeed: this.activeProceduralMap?.seed ?? null,
          proceduralWorldSize: this.activeProceduralMap?.worldSize ?? null,
          proceduralRampCount: this.activeProceduralMap?.ramps.length ?? 0,
          proceduralIslandCount: this.activeProceduralMap?.skyIslands.length ?? 0,
          proceduralLandmarkCount: this.activeProceduralMap?.landmarks.length ?? 0,
        };
      },
      setCourierSettingsForTest: (partial: Partial<CourierSettings>) => {
        this.setCourierSettings({ ...this.courierSettings, ...partial });
        return this.courierSettings;
      },
      triggerThrowForTest: () => this.triggerDeliveryThrow(),
      openMorphWindowForTest: (terrain: MorphTerrain, sp = 60) => {
        this.deliveryMorphState.skillPoints = sp;
        this.deliveryMorphState.morphCooldownSec = 0;
        this.deliveryMorphState.consumedCurrentContext = false;
        this.deliveryMorphState.currentContext = terrain === 'road' ? 'offroad' : 'road';
        stepDeliveryMorphState(this.deliveryMorphState, {
          dt: 0.2,
          surfaceContext: terrain,
          currentVehicleId: this.deliveryState?.vehicleId ?? 'motorcycle',
          settings: this.courierSettings,
        });
        this.emitHudSnapshot();
        return {
          windowActive: this.deliveryMorphState.windowActive,
          terrain: this.deliveryMorphState.windowTerrain,
          targetVehicle: this.deliveryMorphState.windowTargetVehicle,
          skillPoints: this.deliveryMorphState.skillPoints,
          canAfford: canAffordMorph(this.deliveryMorphState),
        };
      },
      triggerMorphForTest: () => this.triggerDeliveryContextMorph(),
      poseMorphVfx: (
        progress: number,
        rating: MorphTimingRating = 'perfect',
        terrain: MorphTerrain = 'road',
      ) => {
        const pos = this.getActivePlayerPose();
        const isPaper = this.courierSettings.morphLook === 'paper';
        this.origamiMorphVfx.root.visible = false;
        this.kazeMorphVfx.reset();
        this.getActiveMorphVfx().poseAtProgress(
          progress,
          pos.x,
          pos.y,
          pos.z,
          pos.yaw,
          rating,
          terrain,
          this.camera,
        );
        const s = isPaper
          ? computeOrigamiVehicleScale(progress)
          : computeKazeVehicleScale(progress);
        this.origamiVehicleStyle.setMorphPulse(
          isPaper ? computeOrigamiHingeKinematics(progress).vehicleCreaseFold : 0,
        );
        this.motorcycleRig.root.scale.set(s.scaleX, s.scaleY, s.scaleZ);
        this.kart.root.scale.set(s.scaleX, s.scaleY, s.scaleZ);
        this.hoverboardRig.group.scale.set(s.scaleX, s.scaleY, s.scaleZ);
        if (this.vehicleEvolutionRig) {
          this.vehicleEvolutionRig.root.scale.set(s.scaleX, s.scaleY, s.scaleZ);
        }
        if (this.deliveryParcels) {
          this.deliveryParcels.vehicleParcelRoot.scale.set(s.scaleX, s.scaleY, s.scaleZ);
        }
        if (this.myMap) {
          this.myMap.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      },
      setVehicleResourceForTest: (vehicleId: CourierVehicleId, level: number) => {
        const clamped = Math.max(0, Math.min(100, level));
        if (vehicleId === 'plane' || vehicleId === 'classic-plane') {
          this.deliveryPlaneFuel.fuel = clamped;
          this.deliveryPlaneFuel.isReserveGlide = clamped <= 0.5;
        } else if (vehicleId === 'drone') {
          this.deliveryDroneBattery.battery = clamped;
          this.deliveryDroneBattery.isLimpMode = clamped <= 0.5;
        } else {
          this.deliveryVehicleResources.levels[vehicleId] = clamped;
        }
        const activeVid = this.deliveryState?.vehicleId ?? vehicleId;
        this.deliveryActiveResource = getActiveVehicleResourceSnapshot(
          this.deliveryVehicleResources,
          activeVid,
          this.flight.isSwimming,
          this.deliveryPlaneFuel,
          this.deliveryDroneBattery,
        );
        this.emitHudSnapshot();
        return this.deliveryActiveResource;
      },
      getGraphicsPerfStats: () => ({
        quality: this.graphicsQuality,
        pixelRatio: this.renderer.getPixelRatio(),
        shadowMapEnabled: this.renderer.shadowMap.enabled,
        shadowAutoUpdate: this.renderer.shadowMap.autoUpdate,
        cameraFar: this.camera.far,
        preset: getGraphicsQualityPreset(this.graphicsQuality),
      }),
      getShowcaseState: () => ({
        active: this.garageShowcaseActive,
        vehicleId: this.garageShowcaseVehicleId,
        motorcycleVisible: this.motorcycleRig.root.visible,
        kartVisible: this.kart.root.visible,
        parcelVisible: this.deliveryParcels.vehicleParcelRoot.visible,
        customization: this.garageShowcaseMods.customization,
        vehicleColors: {
          car: this.kart.bodyMat ? `#${this.kart.bodyMat.color.getHexString()}` : null,
          plane: this.sciFiPlane ? `#${this.sciFiPlane.hullMat.color.getHexString()}` : null,
          drone: `#${this.droneRig.hullWhiteMat.color.getHexString()}`,
          hoverboard: `#${this.hoverboardRig.deckPearlMat.color.getHexString()}`,
          bird: `#${this.spirit.silkMantleMat.color.getHexString()}`,
        },
      }),
      stepPlayingForTest: (steps: number, dtSec = 0.05) => {
        if (this.phase !== 'playing') return null;
        const clamped = Math.max(1, Math.min(400, Math.floor(steps)));
        for (let i = 0; i < clamped; i += 1) {
          if (this.phase !== 'playing') break;
          this.updatePlaying(dtSec, this.clock.elapsedTime + i * dtSec);
        }
        this.emitHudSnapshot();
        this.renderer.render(this.scene, this.camera);
        return this.deliveryState
          ? {
              completed: this.deliveryState.completed,
              elapsedTime: this.deliveryState.elapsedTime,
              packageCondition: this.deliveryState.packageCondition,
              receipt: this.deliveryState.receipt,
            }
          : null;
      },
      positionDeliveryNearStopForTest: (offsetDist = 0, speed = 0) => {
        if (!this.deliveryState || this.phase !== 'playing') return null;
        const tx = this.deliveryDestX + offsetDist;
        const tz = this.deliveryDestZ;
        const ty = this.mapData.groundHeightAt(tx, tz);
        const faceYaw =
          Math.abs(offsetDist) > 0.25
            ? Math.atan2(-(this.deliveryDestX - tx), -(this.deliveryDestZ - tz))
            : 0;
        if (this.openWorldMode === 'ride' && this.isHoverStyle() && this.hoverState) {
          this.hoverState.x = tx;
          this.hoverState.z = tz;
          this.hoverState.y = ty + 0.6;
          this.hoverState.yaw = faceYaw;
          this.hoverState.speed = speed;
        } else if (this.openWorldMode === 'ride' && this.kartState) {
          this.kartState.x = tx;
          this.kartState.z = tz;
          this.kartState.y = ty + 0.05;
          this.kartState.yaw = faceYaw;
          this.kartState.speed = speed;
          this.kartState.vy = 0;
        } else {
          this.flight.x = tx;
          this.flight.z = tz;
          this.flight.y = ty + 4;
          this.flight.yaw = faceYaw;
          this.flight.speed = Math.max(12, speed);
        }
        this.updatePlaying(0.05, this.clock.elapsedTime + 0.05);
        this.emitHudSnapshot();
        return {
          stopIndex: this.deliveryState.currentStopIndex,
          parkProgress: this.deliveryParkProgress,
          parkPrompt: this.deliveryParkPrompt,
        };
      },
      positionAerialForTest: (mode: 'drone-charge' | 'plane-low' | 'plane-ceiling', batteryOverride?: number) => {
        if (!this.deliveryState || this.phase !== 'playing') return null;
        if (mode === 'drone-charge') {
          const nodes = getDeliveryChargeNodes();
          const target = nodes.find((n) => n.kind === 'powerline') ?? nodes[0];
          if (target) {
            this.flight.x = target.x + 2.5;
            this.flight.y = target.worldY + 3.2;
            this.flight.z = target.z + 2.5;
            this.flight.pitch = 0;
            this.flight.roll = 0;
            if (typeof batteryOverride === 'number') {
              this.deliveryDroneBattery.battery = batteryOverride;
            }
          }
        } else {
          const surfaceY = Math.max(0, this.mapData.groundHeightAt(this.flight.x, this.flight.z));
          this.flight.y = surfaceY + (mode === 'plane-low' ? 6.5 : 58);
          this.flight.pitch = 0;
        }
        this.updatePlaying(0.05, this.clock.elapsedTime + 0.05);
        this.emitHudSnapshot();
        return {
          aerialAgl: this.deliveryAerialAgl,
          aerialBand: this.deliveryAerialBand,
          aerialSpeedBonusPct: Math.round((this.deliveryAerialSpeedMult - 1) * 100),
          aerialAtCeiling: this.deliveryAerialAtCeiling,
          droneBattery: this.deliveryDroneBattery.battery,
          droneCharging: this.deliveryDroneBattery.isCharging,
          droneArcVisible: this.deliveryAerialScene.isArcVisible(),
          planeFuel: this.deliveryPlaneFuel.fuel,
          planeFuelReserve: this.deliveryPlaneFuel.isReserveGlide,
        };
      },
      triggerPickupForTest: (kind: PickupKind) => {
        if (!this.deliveryState || !this.deliveryPickups || this.phase !== 'playing') return null;
        const evt = applyPickupKindToState(this.deliveryPickups, kind, `test_${kind}`);
        this.handlePickupCollectionEvent(evt);
        this.deliveryPickupMods = computeActivePickupModifiers(this.deliveryPickups);
        this.updatePlaying(0.05, this.clock.elapsedTime + 0.05);
        this.emitHudSnapshot();
        return {
          event: evt,
          mods: this.deliveryPickupMods,
          planeFuel: this.deliveryPlaneFuel.fuel,
          droneBattery: this.deliveryDroneBattery.battery,
          bonusCashTips: this.deliveryState.bonusCashTips,
          vaultSealsFound: this.deliveryState.vaultSealsFound,
        };
      },
      setPlaneFuelForTest: (fuelValue: number) => {
        if (!this.deliveryState || this.phase !== 'playing') return null;
        this.deliveryPlaneFuel.fuel = Math.max(0, Math.min(100, fuelValue));
        this.deliveryPlaneFuel.isReserveGlide = this.deliveryPlaneFuel.fuel <= 0.5;
        this.updatePlaying(0.05, this.clock.elapsedTime + 0.05);
        this.emitHudSnapshot();
        return {
          planeFuel: this.deliveryPlaneFuel.fuel,
          planeFuelReserve: this.deliveryPlaneFuel.isReserveGlide,
          aerialSpeedBonusPct: Math.round((this.deliveryAerialSpeedMult - 1) * 100),
          aerialBandLabel: this.deliveryAerialBandLabel,
        };
      },
      setFlowForTest: (meter: number) => {
        if (!this.deliveryState || this.phase !== 'playing') return null;
        const clamped = Math.max(0, Math.min(100, meter));
        this.deliveryFlow.meter = clamped;
        const nextTier = getFlowTierForMeter(clamped);
        this.deliveryFlow.tier = nextTier;
        if (nextTier > this.deliveryFlow.peakTier) {
          this.deliveryFlow.peakTier = nextTier;
        }
        this.deliveryFlow.cleanStreakSec = Math.max(this.deliveryFlow.cleanStreakSec, clamped * 0.24);
        this.deliveryFlow.longestCleanStreakSec = Math.max(
          this.deliveryFlow.longestCleanStreakSec,
          this.deliveryFlow.cleanStreakSec,
        );
        this.deliveryFlow.resetNoticeTimer = 0;
        this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
        for (let i = 0; i < 12; i += 1) {
          this.updatePlaying(0.05, this.clock.elapsedTime + i * 0.05);
        }
        this.emitHudSnapshot();
        this.myMap?.render();
        return {
          flowMeter: this.deliveryFlow.meter,
          flowTier: this.deliveryFlow.tier,
          flowTierLabel: this.deliveryFlowMods.spec.shortLabel,
          flowSpeedBonusPct: this.deliveryFlowMods.speedBonusPct,
          flowSpeedlineIntensity: this.deliveryFlowMods.speedlineIntensity,
          cameraFov: this.camera.fov,
        };
      },
      triggerImpactForTest: (rawDamage = 14) => {
        if (!this.deliveryState || this.phase !== 'playing') return null;
        const applied = this.applyDeliveryDamage(rawDamage, 'Wall Scrape', 0.05);
        this.updatePlaying(0.05, this.clock.elapsedTime + 0.05);
        this.emitHudSnapshot();
        this.myMap?.render();
        return {
          appliedDamage: applied,
          packageCondition: this.deliveryState.packageCondition,
          flowMeter: this.deliveryFlow.meter,
          flowTier: this.deliveryFlow.tier,
          flowBreaks: this.deliveryFlow.flowBreaks,
          flowResetNotice: this.deliveryFlow.resetNoticeTimer > 0,
          phase: this.phase,
          completed: this.deliveryState.completed,
        };
      },
      triggerVfxEventForTest: (
        kind: 'celebration' | 'near_miss' | 'wheelie_clear' | 'drift_turbo' | 'flow_tier' | 'shield_absorb',
      ) => {
        if (!this.deliveryState || this.phase !== 'playing') return null;
        const pos = this.getActivePlayerPose();
        if (kind === 'celebration') {
          this.deliveryVfxScene.spawnCelebrationBurst(pos.x, pos.y + 1.4, pos.z, 64, true);
          this.deliveryVfxScene.spawnShockwave({
            x: pos.x,
            y: pos.y + 0.5,
            z: pos.z,
            colorHex: 0xffd24a,
            orientation: 'flat',
            startRadius: 1.0,
            endRadius: 8.5,
            duration: 0.72,
          });
          this.deliveryVfxScene.spawnImpactFlash({
            x: pos.x,
            y: pos.y + 1.3,
            z: pos.z,
            colorHex: 0xfde047,
            scale: 3.6,
            duration: 0.32,
          });
          triggerArrivalCelebration(this.deliveryVfx, true);
          pushKineticCallout(this.deliveryVfx, 'PARCEL DELIVERED!', 'Flawless Hand-Off', '#f59e0b', 'delivery', 2.4);
          this.audio.playParcelDropCelebration(true, true);
        } else if (kind === 'near_miss') {
          this.deliveryVfxScene.spawnShockwave({
            x: pos.x,
            y: pos.y + 0.9,
            z: pos.z,
            yaw: pos.yaw,
            colorHex: 0x38bdf8,
            orientation: 'vertical',
            startRadius: 0.9,
            endRadius: 4.8,
            duration: 0.45,
          });
          this.deliveryVfxScene.spawnImpactFlash({
            x: pos.x,
            y: pos.y + 0.9,
            z: pos.z,
            colorHex: 0x38bdf8,
            scale: 2.3,
            duration: 0.24,
          });
          this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.8, pos.z, 0x38bdf8, 22, 9.5);
          triggerImpactFlash(this.deliveryVfx, '#38bdf8', 0.56);
          triggerFovPunch(this.deliveryVfx, 3.2);
          triggerEdgePulse(this.deliveryVfx, 'flow_tier', '#0ea5e9', 0.62);
          pushKineticCallout(this.deliveryVfx, 'NEAR MISS!', '+Speed Burst · +12% Flow', '#0284c7', 'skill', 1.85);
          this.audio.playNearMissWhoosh();
        } else if (kind === 'wheelie_clear') {
          this.deliveryVfxScene.spawnShockwave({
            x: pos.x,
            y: pos.y + 0.35,
            z: pos.z,
            colorHex: 0x34d399,
            orientation: 'flat',
            startRadius: 0.8,
            endRadius: 4.6,
            duration: 0.46,
          });
          this.deliveryVfxScene.spawnImpactFlash({
            x: pos.x,
            y: pos.y + 0.65,
            z: pos.z,
            colorHex: 0x34d399,
            scale: 2.2,
            duration: 0.22,
          });
          this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.5, pos.z, 0x34d399, 18, 7.8);
          triggerImpactFlash(this.deliveryVfx, '#34d399', 0.48);
          triggerFovPunch(this.deliveryVfx, 2.2);
          pushKineticCallout(this.deliveryVfx, 'WHEELIE CLEAR!', '0% Cargo Damage', '#10b981', 'skill', 1.75);
          this.audio.playWheelieBounce();
        } else if (kind === 'drift_turbo') {
          const nitroHex = this.activeDeliveryUpgradeMods.resolvedNitroColorNum;
          this.deliveryVfxScene.spawnShockwave({
            x: pos.x,
            y: pos.y + 0.8,
            z: pos.z,
            yaw: pos.yaw,
            colorHex: nitroHex,
            orientation: 'vertical',
            startRadius: 1.0,
            endRadius: 5.6,
            duration: 0.52,
          });
          this.deliveryVfxScene.spawnImpactFlash({
            x: pos.x,
            y: pos.y + 0.8,
            z: pos.z,
            colorHex: nitroHex,
            scale: 2.6,
            duration: 0.25,
          });
          this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.6, pos.z, nitroHex, 24, 10);
          triggerImpactFlash(this.deliveryVfx, '#38bdf8', 0.56);
          triggerFovPunch(this.deliveryVfx, 3.0);
          pushKineticCallout(this.deliveryVfx, 'DRIFT TURBO!', 'Max Exit Surge', '#0ea5e9', 'skill', 1.7);
        } else if (kind === 'flow_tier') {
          this.deliveryVfxScene.spawnShockwave({
            x: pos.x,
            y: pos.y + 1.0,
            z: pos.z,
            yaw: pos.yaw,
            colorHex: 0xf59e0b,
            orientation: 'vertical',
            startRadius: 1.1,
            endRadius: 6.2,
            duration: 0.58,
          });
          this.deliveryVfxScene.spawnImpactFlash({
            x: pos.x,
            y: pos.y + 1.0,
            z: pos.z,
            colorHex: 0xf59e0b,
            scale: 3.1,
            duration: 0.28,
          });
          triggerImpactFlash(this.deliveryVfx, '#f59e0b', 0.68);
          triggerFovPunch(this.deliveryVfx, 3.5);
          triggerEdgePulse(this.deliveryVfx, 'flow_tier', '#f59e0b', 0.72);
          pushKineticCallout(this.deliveryVfx, 'FLOW TIER 4 · ZEN', '+30% Top Speed', '#d97706', 'flow', 2.2);
        } else if (kind === 'shield_absorb') {
          this.deliveryVfxScene.spawnShockwave({
            x: pos.x,
            y: pos.y + 0.9,
            z: pos.z,
            colorHex: 0x3ef0be,
            orientation: 'flat',
            startRadius: 1.4,
            endRadius: 6.2,
            duration: 0.56,
          });
          this.deliveryVfxScene.spawnImpactFlash({
            x: pos.x,
            y: pos.y + 1.0,
            z: pos.z,
            colorHex: 0x3ef0be,
            scale: 3.0,
            duration: 0.28,
          });
          this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 1.0, pos.z, 0x3ef0be, 26, 9.5);
          triggerImpactFlash(this.deliveryVfx, '#20d9a3', 0.65);
          triggerEdgePulse(this.deliveryVfx, 'shield_absorb', '#20d9a3', 0.84);
          addCameraTrauma(this.deliveryVfx, 0.28);
          pushKineticCallout(this.deliveryVfx, 'SHIELD ABSORBED!', '0% Cargo Damage', '#10b981', 'pickup', 2.0);
        }
        this.updatePlaying(0.05, this.clock.elapsedTime + 0.05);
        this.emitHudSnapshot();
        this.myMap?.render();
        return {
          vfxCounts: this.deliveryVfxScene.getActiveCounts(),
          edgeKind: this.deliveryVfx.edgePulseKind,
          edgeAlpha: this.deliveryVfx.edgePulseAlpha,
          callouts: this.deliveryVfx.callouts.map((c) => ({ title: c.title, subtitle: c.subtitle })),
        };
      },
      getVfxState: () => ({
        vfxCounts: this.deliveryVfxScene.getActiveCounts(),
        edgeKind: this.deliveryVfx.edgePulseKind,
        edgeAlpha: this.deliveryVfx.edgePulseAlpha,
        fovPunchDeg: this.deliveryVfx.fovPunchDeg,
        trauma: this.deliveryVfx.trauma,
        callouts: this.deliveryVfx.callouts.map((c) => ({ title: c.title, subtitle: c.subtitle })),
      }),
      getHoverState: () => (this.hoverState ? { ...this.hoverState } : null),
      getSkyClimbState: () =>
        this.skyClimbState
          ? {
              altitude: this.skyClimbState.currentAltitude,
              peakAltitude: this.skyClimbState.peakAltitude,
              bestEverAltitude: this.skyClimbState.bestEverAltitude,
              currentTier: this.skyClimbState.currentTier,
              cliffsCount: this.skyClimbState.cliffs.length,
              draftRingsCount: this.skyClimbState.draftRings.length,
              cliffsLanded: this.skyClimbState.cliffsLanded,
              ringsPassed: this.skyClimbState.ringsPassed,
              combo: this.hoverState?.combo ?? 1,
              fallsCount: this.skyClimbState.fallsCount,
              isBirdForm: this.skyClimbState.bird.active,
              builtBridgesCount: this.skyClimbState.builtBridges.length,
              nextCliffBearingDeg: this.skyClimbState.nextCliffBearingDeg,
              landingBannerText: this.skyClimbState.landingBannerText,
              activeEffect: this.skyClimbState.activeEffect ? { ...this.skyClimbState.activeEffect } : null,
            }
          : null,
      triggerSkyClimbPowerUp: (type: SkyClimbPowerUpType) => {
        if (!this.skyClimbState || !this.hoverState) return false;
        const act = activateSkyClimbPowerUp(this.skyClimbState, this.hoverState, type);
        if (act.pathBuilt) {
          this.skyClimbScene?.addBridge(act.pathBuilt);
        }
        if (act.birdEntered) {
          this.enterSkyClimbBirdVisual();
        } else if (type !== 'bird') {
          this.exitSkyClimbBirdVisual();
        }
        this.emitHudSnapshot();
        return true;
      },
      getWeather: () => this.myMap?.glade.getWeather() ?? 'sunny',
      rollRandomWeather: () => this.myMap?.rollRandomWeather() ?? 'sunny',
      getRibbonVisible: () => this.leftRibbon.mesh.visible || this.rightRibbon.mesh.visible,
    };
  }

  public getFlightConfig(): FlightConfig {
    return { ...this.flightConfig };
  }

  public setFlightConfig(next: FlightConfig): void {
    this.flightConfig = { ...next };
  }

  public getTelemetryHistory(): TelemetryPoint[] {
    return this.telemetryHistory.slice();
  }

  public startNewFlight(
    mode?: GameMode,
    fromUserGesture = true,
    levelNumber?: number,
    inkLevelNumber?: number,
  ): void {
    if (levelNumber !== undefined && levelNumber !== this.levelNumber) {
      this.setLevel(levelNumber, false);
    }
    if (inkLevelNumber !== undefined) {
      this.inkLevelNumber = Math.max(1, Math.min(10, Math.round(inkLevelNumber)));
      this.inkIsCustomRandom = false;
    }
    if (mode) {
      this.mode = mode;
    }
    if (fromUserGesture) {
      this.audio.unlock();
    }

    this.telemetryHistory = [];
    this.lastTelemetrySample = -1;
    this.wasInWindStream = false;
    this.wasInThermal = false;
    this.lastProcessedMoveSeq = 0;
    this.moveBannerText = '';
    this.moveBannerTimer = 0;
    this.breezeRingCooldowns.fill(0);
    this.kbSteerX = 0;
    this.kbSteerY = 0;
    this.camSpringDist = 7.4;

    // Clear active hydro-skim ripples & speed streaks on restart
    for (let i = 0; i < this.rippleCount; i++) {
      this.ripples[i].life = this.ripples[i].maxLife;
      this.rippleAlphas[i] = 0;
    }
    this.rippleAlphaAttr.needsUpdate = true;
    for (let i = 0; i < this.streakCount; i++) {
      this.streaks[i].life = this.streaks[i].maxLife;
    }

    if (this.mode === 'inkroad') {
      this.skyClimbScene?.setVisible(false);
      const nextSeed = ((this.inkSeed + 7919) >>> 0) || 1337;
      this.setupInkRoadPuzzle(nextSeed, false);
      this.setPhase('playing');
      this.emitHudSnapshot();
      this.renderInkMinimap();
      return;
    }

    if (this.mode === 'skyclimb') {
      this.setupSkyClimb();
      this.setPhase('playing');
      this.emitHudSnapshot();
      return;
    }

    if (this.mode === 'delivery') {
      if (this.deliveryState) {
        this.startDeliveryRun(
          this.deliveryState.contract,
          this.deliveryState.expressGuarantee,
          this.deliveryState.vehicleId,
          fromUserGesture,
        );
        return;
      }
      if (this.onRequestDefaultDelivery) {
        this.onRequestDefaultDelivery();
        return;
      }
      const fallbackContracts = generateDispatchBoard(1042, 0);
      this.startDeliveryRun(fallbackContracts[0], false, DEFAULT_COURIER_VEHICLE_ID, fromUserGesture);
      return;
    }

    // Wind Journey or Free Drift (works in both Soft PBR and Anime Cel shading)
    this.deliveryMorphState = createInitialDeliveryMorphState();
    this.deliverySkillTickAccum = 0;
    this.highSpeedSpTickAccum = 0;
    this.freeRoamWheelieAccum = 0;
    this.freeRoamLowFlightAccum = 0;
    this.lastPlaneCrashSeq = 0;
    this.planeTerrainWarnAt = -10;
    this.prevMotoWheelieActive = false;
    this.prevMotoWheelieBal = 0;
    this.clearProceduralMap();
    this.deliveryBeacon.setActive(false);
    this.deliveryParcels.setVisible(false);
    this.deliveryTrafficScene.setVisible(false);
    this.deliveryAerialScene.setObstaclesVisible(false);
    this.deliveryAerialScene.updateDroneArc(false, null, 0, 0, 0, 0);
    this.deliveryPickupsScene?.setVisible(false);
    // Keep 3D spark/shockwave VFX scene active in Free Roam & Journey so Skill Point bursts & wheelie sparks render!
    this.deliveryVfxScene?.setVisible(true);
    this.resetCourierVehicleCustomColors();
    this.motorcycleRig.setVisible(false);
    this.vehicleEvolutionRig.setVisible(false);
    this.thermalGroups.forEach((g) => {
      g.visible = true;
    });
    this.lagoonDraftGroups.forEach((g) => {
      g.visible = true;
    });
    this.skyClimbScene?.setVisible(false);
    this.journeyPropsGroup.visible = true;
    this.inkRoadWorldGroup.visible = false;
    this.inkDeck.group.visible = false;
    this.inkBrushDropGroup.visible = false;
    resetStreetSpraySmokeSystem(this.streetSpraySmoke);
    this.streetSpraySmoke.points.visible = false;
    this.roadConstructionVfx.group.visible = false;
    this.freeLookYawOffset = 0;
    this.freeLookPitchOffset = 0;
    this.freeLookHoldTimer = 0;
    this.kart.root.visible = false;
    this.setHoverboardVisible(false);
    this.landingRingVisual.group.visible = false;
    this.aiKartStates = [];
    this.aiKarts.forEach((k) => {
      k.root.visible = false;
    });
    this.setSpiritVisible(true);

    const spawn = this.mapData.spawnPose;
    this.flight = createInitialFlightState(spawn, this.flightConfig);
    this.journey = createInitialJourneyState(this.mapData.gates);

    // Reset gate visuals
    this.gateVisuals.forEach((v, id) => {
      v.passed = false;
      v.recommended = id === 1;
      v.pulseScale = 1;
      v.group.scale.setScalar(1);
      this.refreshGateVisualColors(v);
    });

    // Align chase camera & world-space spirit trails cleanly at spawn
    this.camPos.set(spawn.x, spawn.y + 3.2, spawn.z + 9.2);
    this.camLook.set(spawn.x, spawn.y + 0.5, spawn.z - 16);
    this.resetSpiritKinematicsAtSpawn();

    this.setPhase('playing');
    if (this.openWorldMode === 'ride') {
      this.enterOpenWorldGroundVehicle(spawn.x, spawn.z, spawn.yaw, false);
    }
    this.emitHudSnapshot();
  }

  public setDeliveryCallbacks(callbacks: {
    onDeliveryComplete?: (receipt: DeliveryReceipt) => void;
    onRequestDefaultDelivery?: () => void;
  }): void {
    this.onDeliveryComplete = callbacks.onDeliveryComplete;
    this.onRequestDefaultDelivery = callbacks.onRequestDefaultDelivery;
  }

  public previewDeliveryWeather(weatherId: GladeWeatherId): void {
    if (this.activeProceduralMap) return;
    this.myMap?.setWeather(weatherId, false, false);
  }

  public previewProceduralContract(contract: DeliveryContract): void {
    const procMap = buildProceduralMapForContract(contract);
    this.mountProceduralMap(procMap);
    if (this.phase === 'title') {
      if (this.garageShowcaseActive) {
        this.updateGarageShowcase(0.016, this.clock.elapsedTime);
      } else {
        this.updateTitleTour(0.016, this.clock.elapsedTime);
      }
      this.myMap?.atmosphere.update(0, this.clock.elapsedTime, this.camera.position);
      this.myMap?.render();
    }
  }

  private sampleActiveRoadSurface(x: number, z: number) {
    return this.activeProceduralMap
      ? this.activeProceduralMap.queryRoadSurface(x, z)
      : queryDeliveryRoadSurface(x, z);
  }

  /**
   * Returns the exact rendered drivable surface elevation including the visual road deck lift
   * (+0.16m on procedural avenues and Glade cobblestone, tapering smoothly across curbs),
   * so car/rally/motorcycle tires rest cleanly on top of the street with zero wheel sinking.
   */
  private readonly sampleDrivableGroundHeight = (x: number, z: number): number => {
    const baseY = this.mapData.groundHeightAt(x, z);
    if (this.activeProceduralMap) {
      if (this.activeProceduralMap.sampleRampAt(x, z).onRamp) {
        return baseY + 0.04;
      }
      const surf = this.activeProceduralMap.queryRoadSurface(x, z);
      if (surf.onRoad) {
        const edgeMargin = Math.max(0, surf.halfWidth + 0.25 - surf.distFromCenter);
        const blend = Math.min(1, edgeMargin / 0.85);
        return baseY + 0.17 * blend;
      }
      return baseY;
    }
    const surf = queryDeliveryRoadSurface(x, z);
    if (surf.onRoad) {
      const roadLift = surf.surfaceKind === 'dirt-shortcut' ? 0.12 : 0.17;
      const edgeMargin = Math.max(0, surf.halfWidth + 0.25 - surf.distFromCenter);
      const blend = Math.min(1, edgeMargin / 0.85);
      return baseY + roadLift * blend;
    }
    return baseY;
  };

  private applyProceduralBiomeAtmosphere(map: ProceduralMorphMap): void {
    if (!this.myMap) return;
    const b = map.biome;
    const isDreamNight = b.id === 'neon-mycelium';
    this.myMap.atmosphere.applyMood({
      zenithColor: b.skyTopHex,
      midSkyColor: b.hemiSkyHex,
      horizonColor: b.skyHorizonHex,
      groundColor: b.groundLowHex,
      fogColor: b.fogHex,
      fogDensity: b.fogDensity,
      sunPosition: [92, 86, -110],
      sunColor: b.sunHex,
      sunIntensity: isDreamNight ? 1.68 : 2.08,
      sunGlowColor: b.sunHex,
      sunGlowIntensity: 0.82,
      hemiSkyColor: b.hemiSkyHex,
      hemiGroundColor: b.hemiGroundHex,
      hemiIntensity: isDreamNight ? 1.05 : 0.94,
      starIntensity: isDreamNight ? 0.85 : 0.0,
    });
    this.myMap.atmosphere.setCelestialBody(
      [92, 86, -110],
      [-0.42, 0.66, -0.62],
      isDreamNight ? 0.65 : 0.0,
    );
    this.myMap.atmosphere.getSunDirection(this.sunDirection);
  }

  private mountProceduralMap(map: ProceduralMorphMap): void {
    if (
      this.activeProceduralMap &&
      this.activeProceduralMap.seed === map.seed &&
      this.activeProceduralMap.biome.id === map.biome.id &&
      this.proceduralWorldScene
    ) {
      this.proceduralWorldScene.setVisible(true);
      if (this.myMap) this.myMap.root.visible = false;
      this.applyProceduralBiomeAtmosphere(map);
      return;
    }

    if (this.proceduralWorldScene) {
      this.scene.remove(this.proceduralWorldScene.root);
      this.proceduralWorldScene.dispose();
      this.proceduralWorldScene = null;
    }

    if (!this.baseMapGroundHeightAt) {
      this.baseMapGroundHeightAt = this.mapData.groundHeightAt;
    }

    this.activeProceduralMap = map;
    this.mapData = {
      ...this.mapData,
      groundHeightAt: (x: number, z: number) => {
        const refY =
          this.phase === 'playing'
            ? this.openWorldMode === 'ride'
              ? this.isHoverStyle()
                ? (this.hoverState?.y ?? 0)
                : (this.kartState?.y ?? 0)
              : this.flight.y
            : undefined;
        return map.groundHeightAt(x, z, refY);
      },
    };

    this.proceduralWorldScene = createProceduralMorphWorldScene(map, this.renderer);
    this.scene.add(this.proceduralWorldScene.root);
    if (this.myMap) {
      this.myMap.root.visible = false;
    }
    this.thermalGroups.forEach((g) => {
      g.visible = false;
    });
    this.lagoonDraftGroups.forEach((g) => {
      g.visible = false;
    });
    this.applyProceduralBiomeAtmosphere(map);
  }

  private clearProceduralMap(): void {
    if (!this.activeProceduralMap && !this.proceduralWorldScene) return;
    if (this.proceduralWorldScene) {
      this.scene.remove(this.proceduralWorldScene.root);
      this.proceduralWorldScene.dispose();
      this.proceduralWorldScene = null;
    }
    this.activeProceduralMap = null;
    if (this.baseMapGroundHeightAt) {
      this.mapData = {
        ...this.mapData,
        groundHeightAt: this.baseMapGroundHeightAt,
      };
    }
    if (this.myMap) {
      this.myMap.root.visible = true;
      this.myMap.update(0, this.clock.elapsedTime, this.camera.position, 0, 0);
    }
    this.thermalGroups.forEach((g) => {
      g.visible = true;
    });
    this.lagoonDraftGroups.forEach((g) => {
      g.visible = true;
    });
  }

  private isActiveDeliveryMotorcycle(): boolean {
    if (this.garageShowcaseActive) {
      return this.garageShowcaseVehicleId === 'motorcycle';
    }
    return this.mode === 'delivery' && this.deliveryState?.vehicleId === 'motorcycle';
  }

  private getActiveCourierMods(): VehiclePhysicsModifiers | null {
    if (this.garageShowcaseActive) return this.garageShowcaseMods;
    if (this.mode === 'delivery' && this.deliveryState) return this.activeDeliveryUpgradeMods;
    return null;
  }

  private resetCourierVehicleCustomColors(): void {
    if (this.kart.bodyMat) {
      this.kart.bodyMat.color.setHex(this.sciFiMode ? 0xf4f9ff : 0xf7fbf2);
    }
    this.kart.underGlowMat.color.setHex(0x00e5ff);
    if (this.sciFiPlane) {
      this.sciFiPlane.hullMat.color.setHex(0xe6f2ff);
    }
    if (this.classicPlane) {
      this.classicPlane.hullMat.color.setHex(0xfbf6ea);
      this.classicPlane.trimGlowMat.color.setHex(0xf59e0b);
      this.classicPlane.trimGlowMat.emissive.setHex(0xd97706);
    }
    if (this.watercraft) {
      this.watercraft.hullMat.color.setHex(0xf1f8fc);
      this.watercraft.energyTrimMat.color.setHex(0x22f3e8);
      this.watercraft.energyTrimMat.emissive.setHex(0x14d8d2);
    }
    this.droneRig.hullWhiteMat.color.setHex(0xf1f5f9);
    this.hoverboardRig.deckPearlMat.color.setHex(0xeaf4ff);
    this.hoverboardRig.deckCarbonMat.color.setHex(0x161d29);
    this.hoverboardRig.trimGlowMat.color.setHex(0x00eeff);
    this.hoverboardRig.trimGlowMat.emissive.setHex(0x00c8ff);
    this.hoverboardRig.leftTrail.material.uniforms.uColor.value.setHex(0x00e5ff);
    this.hoverboardRig.rightTrail.material.uniforms.uColor.value.setHex(0x00e5ff);
    this.spirit.silkMantleMat.color.setHex(0x4f88eb);
    this.spirit.pearlMat.color.setHex(0xfcfdff);
    this.spirit.wingPearlMat.color.setHex(0xfcfdff);
    this.spirit.auraMat.color.setHex(0x88f0ff);
    this.refreshOrigamiVehicleColors();
  }

  private applyCourierCustomizationVisuals(
    vehicleId: CourierVehicleId,
    mods: VehiclePhysicsModifiers,
  ): void {
    this.vehicleEvolutionRig.applyModifiers(vehicleId, mods);
    this.motorcycleRig.applyCustomization(mods);

    const isCustomPaint = mods.paint.id !== 'factory';
    const paintHex = mods.paint.colorNum;
    const nitroHex = mods.resolvedNitroColorNum;

    // 1. Car / Sci-Fi Hypercar & Classic Rally Car (tint body + underglow)
    if (this.kart.bodyMat) {
      const targetBodyHex = isCustomPaint
        ? paintHex
        : vehicleId === 'rally'
          ? 0xf0c975
          : this.sciFiMode
            ? 0xf4f9ff
            : 0xf7fbf2;
      this.kart.bodyMat.color.setHex(targetBodyHex);
    }
    this.kart.underGlowMat.color.setHex(nitroHex);

    // 2. Plane / Starfighter + Classic Prop Plane + Hydro-Sub Watercraft
    if (this.sciFiPlane) {
      this.sciFiPlane.hullMat.color.setHex(isCustomPaint ? paintHex : 0xe6f2ff);
      this.sciFiPlane.energyTrimMat.color.setHex(nitroHex);
      this.sciFiPlane.energyTrimMat.emissive.setHex(nitroHex);
    }
    if (this.classicPlane) {
      this.classicPlane.hullMat.color.setHex(isCustomPaint ? paintHex : 0xfbf6ea);
      this.classicPlane.trimGlowMat.color.setHex(nitroHex);
      this.classicPlane.trimGlowMat.emissive.setHex(nitroHex);
    }
    if (this.watercraft) {
      this.watercraft.hullMat.color.setHex(isCustomPaint ? paintHex : 0xf1f8fc);
      this.watercraft.energyTrimMat.color.setHex(nitroHex);
      this.watercraft.energyTrimMat.emissive.setHex(nitroHex);
    }

    // 3. Drone (ceramic upper cowl & nose + rotor glow)
    this.droneRig.hullWhiteMat.color.setHex(isCustomPaint ? paintHex : 0xf1f5f9);
    this.droneRig.glowMat.color.setHex(nitroHex);
    this.droneRig.glowMat.emissive.setHex(nitroHex);
    this.droneRig.beamMat.color.setHex(nitroHex);

    // 4. Hoverboard (aero-blade deck inlay + hull accent + luminous edge rails & edge trails)
    this.hoverboardRig.deckPearlMat.color.setHex(isCustomPaint ? paintHex : 0xeaf4ff);
    if (isCustomPaint) {
      _wakeColor.setHex(paintHex).multiplyScalar(0.32);
      this.hoverboardRig.deckCarbonMat.color.copy(_wakeColor);
    } else {
      this.hoverboardRig.deckCarbonMat.color.setHex(0x161d29);
    }
    this.hoverboardRig.trimGlowMat.color.setHex(nitroHex);
    this.hoverboardRig.trimGlowMat.emissive.setHex(nitroHex);
    this.hoverboardRig.leftTrail.material.uniforms.uColor.value.setHex(nitroHex);
    this.hoverboardRig.rightTrail.material.uniforms.uColor.value.setHex(nitroHex);

    // 5. Spirit Bird (silk mantle, pearl wings tint, blossom accent & luminous aura)
    this.spirit.silkMantleMat.color.setHex(isCustomPaint ? paintHex : 0x4f88eb);
    if (isCustomPaint) {
      _wakeColor.setHex(0xfcfdff).lerp(_sparkColor.setHex(paintHex), 0.36);
      this.spirit.pearlMat.color.copy(_wakeColor);
      this.spirit.wingPearlMat.color.copy(_wakeColor);
    } else {
      this.spirit.pearlMat.color.setHex(0xfcfdff);
      this.spirit.wingPearlMat.color.setHex(0xfcfdff);
    }
    this.spirit.accentMat.color.setHex(nitroHex);
    this.spirit.accentMat.emissive.setHex(nitroHex);
    this.spirit.auraMat.color.setHex(nitroHex);

    const cargoType = this.deliveryState?.contract.cargoType ?? 'standard';
    this.deliveryParcels.configureForVehicle(vehicleId, cargoType);
    this.refreshOrigamiVehicleColors();
  }

  public setGarageShowcase(
    active: boolean,
    vehicleId: CourierVehicleId = DEFAULT_COURIER_VEHICLE_ID,
    upgradeRecord?: VehicleUpgradeRecord,
  ): void {
    this.garageShowcaseActive = active;
    this.garageShowcaseVehicleId = vehicleId;
    this.garageShowcaseMods = computeVehiclePhysicsModifiers(
      upgradeRecord ?? createDefaultVehicleUpgradeRecord(vehicleId),
      vehicleId,
    );

    if (!active) {
      this.vehicleEvolutionRig.setPedestalVisible(false);
      const inDeliveryRun = this.phase === 'playing' && this.mode === 'delivery';
      this.vehicleEvolutionRig.setVisible(inDeliveryRun);
      this.deliveryParcels.setVisible(inDeliveryRun);
      if (!inDeliveryRun) {
        this.resetCourierVehicleCustomColors();
      }
      if (this.phase === 'title') {
        this.kart.root.visible = false;
        this.kart.shadowDisc.visible = false;
        this.motorcycleRig.setVisible(false);
        this.setHoverboardVisible(false);
        this.setSpiritVisible(true);
      }
      return;
    }

    const spec = getCourierVehicleSpec(vehicleId);
    this.setLoadout(spec.loadoutPatch);
    this.applyCourierCustomizationVisuals(vehicleId, this.garageShowcaseMods);
    this.vehicleEvolutionRig.setVisible(true);
    this.deliveryParcels.configureForVehicle(vehicleId, 'standard');
    this.deliveryParcels.setVisible(true);
    this.deliveryTrafficScene.setVisible(false);
    this.deliveryAerialScene.setObstaclesVisible(false);
    this.deliveryAerialScene.updateDroneArc(false, null, 0, 0, 0, 0);
    this.deliveryPickupsScene.setVisible(false);
    this.deliveryVfxScene.setVisible(false);

    const { pedX, pedY, pedZ } = this.getShowcasePedestalOrigin();
    this.vehicleEvolutionRig.setPedestalVisible(true, pedX, pedY, pedZ);
    this.deliveryBeacon.setActive(false);
    this.inkDeck.group.visible = false;
    this.inkBrushDropGroup.visible = false;

    // Reset aerial flight kinematics & trailing tail chain cleanly at the showcase perch
    this.flight.x = pedX;
    this.flight.y = pedY + 1.55;
    this.flight.z = pedZ;
    this.flight.yaw = this.garageShowcaseAngle;
    this.flight.pitch = 0.04;
    this.flight.roll = 0;
    this.flight.spiralAngle = 0;
    this.flight.spiralTimer = 0;
    this.flight.swimFactor = 0;
    this.flight.isSwimming = false;
    this.flight.tuckFactor = 0;
    this.flight.flapIntensity = 0;
    this.flight.swoopFlare = 0;
    this.flight.angleOfAttack = 0;
    this.flight.speed = 19;
    this.resetSpiritKinematicsAtSpawn();

    // Immediately snap the showcase pose and render on frame 0
    this.updateGarageShowcase(0.016, this.clock.elapsedTime);
    this.myMap?.render();
  }

  private getShowcasePedestalOrigin(): {
    pedX: number;
    pedY: number;
    pedZ: number;
    viewYaw: number;
  } {
    if (this.activeProceduralMap) {
      const sp = this.activeProceduralMap.spawnPose;
      return {
        pedX: sp.x,
        pedY: Math.max(sp.y + 6.8, 9.5),
        pedZ: sp.z,
        viewYaw: sp.yaw,
      };
    }
    return { pedX: 6, pedY: 14.5, pedZ: 20, viewYaw: 0 };
  }

  public triggerGaragePurchaseFeedback(): void {
    this.audio.unlock();
    this.audio.playCompletionChord();
    const pedPos = this.vehicleEvolutionRig.pedestalRoot.position;
    this.flight.x = pedPos.x;
    this.flight.y = pedPos.y + 1.55;
    this.flight.z = pedPos.z;
    this.spawnBurstWake(18, 3.8, 1.4, this.garageShowcaseMods.resolvedNitroColorNum);
  }

  private updateGarageShowcase(dt: number, elapsed: number): void {
    this.garageShowcaseAngle += dt * 0.42;
    const { pedX, pedY, pedZ, viewYaw } = this.getShowcasePedestalOrigin();
    this.vehicleEvolutionRig.setPedestalVisible(true, pedX, pedY, pedZ);

    const spec = getCourierVehicleSpec(this.garageShowcaseVehicleId);
    const vehicleYaw = viewYaw + this.garageShowcaseAngle;
    const hoverBob = Math.sin(elapsed * 2.4) * 0.12;

    if (spec.openWorldMode === 'ride') {
      this.setSpiritVisible(false);
      if (spec.loadoutPatch.rider === 'hoverboard') {
        this.kart.root.visible = false;
        this.kart.shadowDisc.visible = false;
        this.motorcycleRig.setVisible(false);
        this.setHoverboardVisible(true);
        const by = pedY + 0.72 + hoverBob;
        const roll = Math.sin(elapsed * 1.5) * 0.08;
        updateHoverboardRig(
          this.hoverboardRig,
          {
            x: pedX,
            y: by,
            z: pedZ,
            yaw: vehicleYaw,
            pitch: 0.03,
            roll,
            speed: 22,
            vy: 0,
            grounded: true,
            isFlipping: false,
            isFastDropping: false,
            isCrashing: false,
            crashTimer: 0,
            landingSquash: 0,
            hoverFloat: hoverBob,
            boostTimer: 0,
            roadColorHex: this.garageShowcaseMods.resolvedNitroColorNum,
            submergeMorph: 0,
            morphPulse: 0,
            carveLean: Math.sin(elapsed * 1.5) * 0.18,
            tuck: 0,
            flipRot: 0,
            crestPopCharge: 0,
          },
          elapsed,
        );
        this.vehicleEvolutionRig.update(dt, elapsed, pedX, by, pedZ, vehicleYaw, 0.03, roll, 0.55);
        this.deliveryParcels.updateVehicleParcel(elapsed, pedX, by, pedZ, vehicleYaw, 0.03, roll, 100);
      } else if (this.garageShowcaseVehicleId === 'motorcycle') {
        this.setHoverboardVisible(false);
        this.kart.root.visible = false;
        this.kart.shadowDisc.visible = false;
        this.motorcycleRig.setVisible(true);
        const my = pedY + 0.24;
        this.motorcycleRig.update({
          x: pedX,
          y: my,
          z: pedZ,
          yaw: vehicleYaw,
          pitch: 0,
          roll: 0,
          steerAngle: Math.sin(elapsed * 1.2) * 0.2,
          wheelAngle: elapsed * 3.0,
          wheeliePitch: 0,
          speed: 18,
          boostTimer: 0.4,
          brakeIntensity: 0,
          elapsed,
          dt,
        });
        this.vehicleEvolutionRig.update(dt, elapsed, pedX, my, pedZ, vehicleYaw, 0, 0, 0.55);
        this.deliveryParcels.updateVehicleParcel(
          elapsed,
          pedX,
          my,
          pedZ,
          vehicleYaw,
          0,
          0,
          100,
          this.motorcycleRig.tailMountAnchor,
        );
      } else {
        this.setHoverboardVisible(false);
        this.motorcycleRig.setVisible(false);
        this.kart.root.visible = true;
        this.kart.shadowDisc.visible = false;
        const ky = pedY + 0.28;
        this.kart.root.position.set(pedX, ky, pedZ);
        this.kart.root.rotation.order = 'YXZ';
        this.kart.root.rotation.set(0, vehicleYaw, 0);
        this.vehicleEvolutionRig.update(dt, elapsed, pedX, ky, pedZ, vehicleYaw, 0, 0, 0.5);
        this.deliveryParcels.updateVehicleParcel(elapsed, pedX, ky, pedZ, vehicleYaw, 0, 0, 100);
      }
    } else {
      this.kart.root.visible = false;
      this.kart.shadowDisc.visible = false;
      this.motorcycleRig.setVisible(false);
      this.setHoverboardVisible(false);
      this.setSpiritVisible(true);
      const fy = pedY + 1.55 + hoverBob;
      this.flight.x = pedX;
      this.flight.y = fy;
      this.flight.z = pedZ;
      this.flight.yaw = vehicleYaw;
      this.flight.pitch = 0.04;
      this.flight.roll = Math.sin(elapsed * 1.4) * 0.1;
      this.flight.spiralAngle = 0;
      this.flight.swimFactor = 0;
      this.flight.tuckFactor = 0;
      this.flight.speed = 19;
      this.flight.tailPhase += dt * 4.2;
      this.flight.wingSpread = 0.96 + Math.sin(elapsed * 1.8) * 0.04;
      this.syncSpiritVisual(elapsed, dt);
      this.vehicleEvolutionRig.update(dt, elapsed, pedX, fy, pedZ, vehicleYaw, 0.04, this.flight.roll, 0.65);
      this.deliveryParcels.updateVehicleParcel(elapsed, pedX, fy, pedZ, vehicleYaw, 0.04, this.flight.roll, 100);
    }

    // Offset look-target slightly left of pedestal so the rotating hero vehicle sits centered
    // in the open RIGHT half of the screen with the selected map's vista & highway behind it!
    const fwdX = -Math.sin(viewYaw);
    const fwdZ = -Math.cos(viewYaw);
    const rightX = Math.cos(viewYaw);
    const rightZ = -Math.sin(viewYaw);
    const isPlaneCam =
      this.garageShowcaseVehicleId === 'plane' ||
      this.garageShowcaseVehicleId === 'classic-plane';
    const camBack = isPlaneCam ? 8.3 : 7.5;
    const camLeftShift = isPlaneCam ? 2.45 : 2.25;
    const camX = pedX - fwdX * camBack - rightX * 0.45;
    const camY = pedY + (isPlaneCam ? 2.65 : 2.35);
    const camZ = pedZ - fwdZ * camBack - rightZ * 0.45;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(
      pedX - rightX * camLeftShift,
      pedY + 1.35,
      pedZ - rightZ * camLeftShift,
    );
  }

  public startDeliveryRun(
    contract: DeliveryContract,
    expressGuarantee: boolean,
    vehicleId: CourierVehicleId,
    fromUserGesture = true,
    upgradeRecord?: VehicleUpgradeRecord,
  ): void {
    this.mode = 'delivery';
    this.garageShowcaseActive = false;
    this.vehicleEvolutionRig.setPedestalVisible(false);
    if (fromUserGesture) {
      this.audio.unlock();
    }

    const vehicleSpec = getCourierVehicleSpec(vehicleId);
    this.setLoadout(vehicleSpec.loadoutPatch);
    this.openWorldMode = vehicleSpec.openWorldMode;
    this.activeDeliveryUpgradeMods = computeVehiclePhysicsModifiers(
      upgradeRecord ?? createDefaultVehicleUpgradeRecord(vehicleId),
      vehicleId,
    );

    // Mount the contract's unique procedural bizarre morph realm (or fallback to Glade weather)
    if (contract.isProceduralRealm) {
      const procMap = buildProceduralMapForContract(contract);
      this.mountProceduralMap(procMap);
    } else {
      this.clearProceduralMap();
      this.myMap?.setWeather(contract.weatherId, true, true);
    }

    this.telemetryHistory = [];
    this.lastTelemetrySample = -1;
    this.wasInWindStream = false;
    this.wasInThermal = false;
    this.lastProcessedMoveSeq = 0;
    const firstStopName = contract.stops[0]?.name ?? contract.destinationName;
    this.moveBannerText = `Stop 1/${contract.stops.length} · ${firstStopName}`;
    this.moveBannerTimer = 2.8;
    this.breezeRingCooldowns.fill(0);
    this.kbSteerX = 0;
    this.kbSteerY = 0;
    this.camSpringDist = 7.4;

    this.skyClimbScene?.setVisible(false);
    this.journeyPropsGroup.visible = false;
    this.inkRoadWorldGroup.visible = false;
    this.inkDeck.group.visible = false;
    this.inkBrushDropGroup.visible = false;
    resetStreetSpraySmokeSystem(this.streetSpraySmoke);
    this.streetSpraySmoke.points.visible = false;
    this.roadConstructionVfx.group.visible = false;
    this.freeLookYawOffset = 0;
    this.freeLookPitchOffset = 0;
    this.freeLookHoldTimer = 0;
    this.kart.root.visible = false;
    this.kart.shadowDisc.visible = false;
    this.motorcycleRig.setVisible(false);
    this.setHoverboardVisible(false);
    this.landingRingVisual.group.visible = false;
    this.aiKartStates = [];
    this.aiKarts.forEach((k) => {
      k.root.visible = false;
    });

    const spawn = getContractSpawnPose(contract);
    this.deliveryDestX = spawn.destX;
    this.deliveryDestY = spawn.destWorldY;
    this.deliveryDestZ = spawn.destZ;
    this.deliveryDestRadius = spawn.destRadius;

    this.deliveryState = createDeliveryRunState(contract, expressGuarantee, vehicleId);
    this.deliveryPrevSpeed = 0;
    this.deliveryPrevHoverCrashed = false;
    this.deliveryPrevInWater = false;
    this.deliveryPrevAirborne = false;
    this.deliveryVehAnim = createInitialVehicleAnimationState();
    this.deliveryLastRoughLandingTimer = 0;
    this.deliveryParkProgress = 0;
    this.deliveryParkPrompt = 'none';
    this.deliveryWheelieActive = false;
    this.deliveryWheeliePitch = 0;
    this.deliveryLastBumpId = null;
    this.deliveryNearMissCount = 0;
    this.deliveryCollisionCount = 0;
    this.deliveryLastObstacleHitAt = -10;
    this.lastDeliveryMinimapRender = -1;
    this.lastDeliveryHudSync = 0;

    // Reset dropped parcels, throw arc, and Origami Context Morph state
    this.deliveryThrowState = createInitialParcelThrowState();
    this.deliveryThrowAim = null;
    this.deliveryMorphState = createInitialDeliveryMorphState();
    this.pendingDeliveryMorph = null;
    this.deliveryMorphHitstopTimer = 0;
    this.deliverySkillTickAccum = 0;
    this.highSpeedSpTickAccum = 0;
    this.motorcycleRig.root.scale.set(1, 1, 1);
    this.kart.root.scale.set(1, 1, 1);
    this.hoverboardRig.group.scale.set(1, 1, 1);
    if (this.sciFiPlane) this.sciFiPlane.root.scale.set(1, 1, 1);
    if (this.classicPlane) this.classicPlane.root.scale.set(1, 1, 1);
    if (this.watercraft) this.watercraft.root.scale.set(1, 1, 1);
    this.droneRig.group.scale.set(1, 1, 1);
    this.spirit.root.scale.set(1, 1, 1);
    this.deliveryParcels.updateThrowAimArc(null, 0, false);
    this.deliveryParcels.updateThrownParcel(false, 0, 0, 0, 0, contract.cargoType);
    this.deliveryParcels.clearDroppedParcels();
    this.applyCourierCustomizationVisuals(vehicleId, this.activeDeliveryUpgradeMods);
    this.vehicleEvolutionRig.setVisible(true);
    this.deliveryParcels.setVisible(true);

    this.deliveryTraffic = this.activeProceduralMap ? [] : createDeliveryTrafficRoster();
    this.deliveryTrafficScene.setVisible(!this.activeProceduralMap);
    if (!this.activeProceduralMap) {
      this.deliveryTrafficScene.sync(this.deliveryTraffic, this.sampleDrivableGroundHeight);
    }

    // Task 5 Aerial reset: altitude-tiered obstacles + Aviation Fuel for Plane & Spirit Bird, battery + induction for Drone
    this.deliveryDroneBattery = createInitialDroneBatteryState();
    this.deliveryPlaneFuel = createInitialPlaneFuelState();
    this.deliveryVehicleResources = createInitialVehicleResourceBank();
    this.deliveryActiveResource = getActiveVehicleResourceSnapshot(
      this.deliveryVehicleResources,
      vehicleId,
      false,
      this.deliveryPlaneFuel,
      this.deliveryDroneBattery,
    );
    this.deliveryAerialAgl = 12;
    this.deliveryAerialBand = 'low';
    this.deliveryAerialBandLabel = 'Low Band · Ground Effect';
    this.deliveryAerialSpeedMult = 1.0;
    this.deliveryAerialAtCeiling = false;
    this.deliveryAerialLastHitAt = -10;
    this.deliveryLastArcSoundAt = -10;
    this.lastPlaneCrashSeq = 0;
    this.planeTerrainWarnAt = -10;
    this.deliveryAerialScene.setObstaclesVisible(!this.activeProceduralMap && isPlaneOrBirdVehicle(vehicleId));
    this.deliveryAerialScene.updateDroneArc(false, null, 0, 0, 0, 0);

    // Task 6 Pickups Ecosystem reset: Good, Sky Fuel, Legendary, Bad Hazards & 3 Hidden Vault Drops
    this.deliveryPickups = createDeliveryPickupsForContract(contract, this.activeProceduralMap);
    this.deliveryPickupMods = computeActivePickupModifiers(this.deliveryPickups);
    this.deliveryPickupsScene.setEntities(this.deliveryPickups.entities);
    this.deliveryPickupsScene.setVisible(true);

    // Task 7 Clean-Streak Flow reset
    this.deliveryFlow = createInitialDeliveryFlowState();
    this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);

    // Task 8 Stylized VFX & Camera Juice reset
    this.deliveryVfx = createInitialDeliveryVfxState();
    this.deliveryVfxFovPunch = 0;
    this.deliveryVfxShake = 0;
    this.deliveryVfxScene.setVisible(true);

    // Seed initial road surface telemetry & morph starting terrain context
    const initSurf = this.sampleActiveRoadSurface(spawn.x, spawn.z);
    const initMod = computeSurfaceModifiers(vehicleId, initSurf.surfaceKind, false);
    this.deliveryOnRoad = initMod.onRoad;
    this.deliverySurfaceKind = initMod.surfaceKind;
    this.deliverySurfaceLabel = initMod.surfaceLabel;
    this.deliverySurfaceSpeedScale = initMod.speedScale;
    this.deliverySurfaceDamageMult = initMod.damageMultiplier;
    this.deliveryMorphState.currentContext =
      vehicleSpec.openWorldMode === 'fly'
        ? 'air'
        : initSurf.surfaceKind !== 'offroad'
          ? 'road'
          : 'offroad';
    this.deliveryMorphState.pendingContext = this.deliveryMorphState.currentContext;

    this.deliveryBeacon.setDestination(
      spawn.destX,
      spawn.destWorldY,
      spawn.destZ,
      spawn.destRadius,
    );
    this.deliveryBeacon.setActive(true);

    const groundAtOrigin = this.mapData.groundHeightAt(spawn.x, spawn.z);
    const flySpawnY = Math.max(groundAtOrigin, WATER_LEVEL) + 12.5;

    this.flight = createInitialFlightState(
      {
        x: spawn.x,
        y: flySpawnY,
        z: spawn.z,
        yaw: spawn.yaw,
        pitch: 0,
      },
      this.getEffectiveFlightConfig(),
    );
    this.journey = createInitialJourneyState(this.mapData.gates);

    const fx = -Math.sin(spawn.yaw);
    const fz = -Math.cos(spawn.yaw);
    this.camPos.set(spawn.x - fx * 9.5, flySpawnY + 3.2, spawn.z - fz * 9.5);
    this.camLook.set(spawn.x + fx * 16, flySpawnY + 0.5, spawn.z + fz * 16);

    // Keep the Autumn Glade sky crisp during deliveries (hide Journey thermal/lagoon swirls)
    this.thermalGroups.forEach((g) => {
      g.visible = false;
    });
    this.lagoonDraftGroups.forEach((g) => {
      g.visible = false;
    });

    if (vehicleSpec.openWorldMode === 'ride') {
      this.setPhase('playing');
      this.enterOpenWorldGroundVehicle(spawn.x, spawn.z, spawn.yaw, false);
      this.moveBannerText = `Stop 1/${contract.stops.length} · ${firstStopName}`;
      this.moveBannerTimer = 2.8;
    } else {
      this.setSpiritVisible(true);
      this.resetSpiritKinematicsAtSpawn();
      this.syncSpiritVisual(this.clock.elapsedTime, 1 / 60);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.setPhase('playing');
    }

    const pos = this.getActivePlayerPose();
    this.deliveryBeacon.update(0, this.clock.elapsedTime, pos.x, pos.y, pos.z, pos.yaw);
    this.vehicleEvolutionRig.update(
      0,
      this.clock.elapsedTime,
      pos.x,
      pos.y,
      pos.z,
      pos.yaw,
      0,
      0,
      0.3,
    );
    this.deliveryParcels.updateVehicleParcel(
      this.clock.elapsedTime,
      pos.x,
      pos.y,
      pos.z,
      pos.yaw,
      0,
      0,
      100,
    );
    this.emitHudSnapshot();
    if (this.liveRefs.deliveryMinimapCanvasEl && this.deliveryState) {
      renderDeliveryMinimap(this.liveRefs.deliveryMinimapCanvasEl, {
        contract: this.deliveryState.contract,
        currentStopIndex: this.deliveryState.currentStopIndex,
        playerX: pos.x,
        playerZ: pos.z,
        playerYaw: pos.yaw,
        elapsed: this.clock.elapsedTime,
        pickups: this.deliveryPickups?.entities,
        highlightSkyFuel: isPlaneOrBirdVehicle(this.deliveryState.vehicleId),
        proceduralMap: this.activeProceduralMap,
      });
    }
    this.myMap?.render();
  }

  private getActivePlayerPose(): {
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
  } {
    if (this.openWorldMode === 'ride') {
      if (this.isHoverStyle() && this.hoverState) {
        return {
          x: this.hoverState.x,
          y: this.hoverState.y,
          z: this.hoverState.z,
          yaw: this.hoverState.yaw,
          speed: this.hoverState.speed,
        };
      }
      if (!this.isHoverStyle() && this.kartState) {
        return {
          x: this.kartState.x,
          y: this.kartState.y,
          z: this.kartState.z,
          yaw: this.kartState.yaw,
          speed: Math.abs(this.kartState.speed),
        };
      }
    }
    return {
      x: this.flight.x,
      y: this.flight.y,
      z: this.flight.z,
      yaw: this.flight.yaw,
      speed: this.flight.speed,
    };
  }

  private handlePickupCollectionEvent(evt: ReturnType<typeof applyPickupKindToState>): void {
    const ds = this.deliveryState;
    if (!ds) return;

    if (evt.cashDelta > 0) {
      ds.bonusCashTips += evt.cashDelta;
    }
    if (evt.sealDelta > 0) {
      ds.vaultSealsFound += evt.sealDelta;
    }
    if (evt.boostBatteryDelta > 0) {
      this.deliveryDroneBattery.battery = Math.min(
        100,
        this.deliveryDroneBattery.battery + evt.boostBatteryDelta,
      );
      if (ds.vehicleId !== 'plane' && ds.vehicleId !== 'drone') {
        refillVehicleResource(this.deliveryVehicleResources, ds.vehicleId, evt.boostBatteryDelta, {
          triggerSurge: evt.kind === 'sky_fuel' || evt.kind === 'nitro_cell',
        });
      }
      if (this.kartState && !this.deliveryActiveResource.boostDisabled) {
        this.kartState.boostTimer = Math.max(this.kartState.boostTimer, 1.45);
        this.kartState.speed = Math.min(44, this.kartState.speed + 5.5);
      }
      if (this.hoverState && !this.deliveryActiveResource.boostDisabled) {
        this.hoverState.boostTimer = Math.max(this.hoverState.boostTimer, 1.45);
      }
    }
    if (evt.planeFuelDelta > 0) {
      refillPlaneFuel(this.deliveryPlaneFuel, evt.planeFuelDelta, 2.4);
      // Sky Fuel canisters also top up ground Gas / Hoverboard Charge / Spirit Bird Stamina!
      if (evt.kind === 'sky_fuel' && ds.vehicleId !== 'plane' && ds.vehicleId !== 'drone') {
        refillVehicleResource(this.deliveryVehicleResources, ds.vehicleId, 45, {
          triggerSurge: true,
        });
      }
    }

    const pos = this.getActivePlayerPose();

    if (evt.kind === 'sky_fuel') {
      this.audio.playSkyFuelRefill();
      this.spawnBurstWake(14, 3.8, 1.25, 0xffae24);
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.8,
        z: pos.z,
        yaw: pos.yaw,
        colorHex: 0xffae24,
        orientation: 'vertical',
        startRadius: 0.9,
        endRadius: 5.2,
        duration: 0.48,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 0.8,
        z: pos.z,
        colorHex: 0xffae24,
        scale: 2.3,
        duration: 0.24,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.8, pos.z, 0xffae24, 18, 9.0);
      triggerImpactFlash(this.deliveryVfx, '#fbbf24', 0.54);
      triggerFovPunch(this.deliveryVfx, 2.4);
      pushKineticCallout(this.deliveryVfx, 'SKY FUEL +42%', 'Afterburner Ready', '#d97706', 'pickup', 1.85);
      addFlowBurst(this.deliveryFlow, 10, 'Sky Fuel');
    } else if (evt.category === 'vault') {
      this.audio.playVaultSealFound();
      this.spawnBurstWake(22, 4.8, 1.5, 0xffd147);
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.6,
        z: pos.z,
        colorHex: 0xffd147,
        orientation: 'flat',
        startRadius: 1.0,
        endRadius: 7.5,
        duration: 0.68,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 1.0,
        z: pos.z,
        colorHex: 0xffd147,
        scale: 3.2,
        duration: 0.3,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 1.0, pos.z, 0xffd147, 28, 11.0);
      triggerImpactFlash(this.deliveryVfx, '#fbbf24', 0.72);
      triggerFovPunch(this.deliveryVfx, 3.4);
      triggerEdgePulse(this.deliveryVfx, 'celebration', '#f59e0b', 0.72);
      pushKineticCallout(this.deliveryVfx, 'SUNBURST VAULT!', '+1 Rare Seal · +$120', '#d97706', 'delivery', 2.4);
      addFlowBurst(this.deliveryFlow, 18, 'Vault Seal');
    } else if (evt.category === 'legendary') {
      this.audio.playPickupLegendary();
      if (evt.kind === 'low_g_thruster') {
        this.audio.playLowGActivate();
      }
      const legColor = evt.kind === 'low_g_thruster' ? 0xb18cff : 0xffd23f;
      this.spawnBurstWake(22, 5.0, 1.5, legColor);
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.8,
        z: pos.z,
        colorHex: legColor,
        orientation: 'flat',
        startRadius: 1.0,
        endRadius: 7.8,
        duration: 0.65,
      });
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 1.0,
        z: pos.z,
        yaw: pos.yaw,
        colorHex: legColor,
        orientation: 'vertical',
        startRadius: 1.0,
        endRadius: 6.4,
        duration: 0.54,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 1.1,
        z: pos.z,
        colorHex: legColor,
        scale: 3.4,
        duration: 0.32,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 1.0, pos.z, legColor, 30, 11.5);
      if (evt.kind === 'apex_overdrive') {
        triggerImpactFlash(this.deliveryVfx, '#fbbf24', 0.8);
        triggerFovPunch(this.deliveryVfx, 5.5);
        triggerEdgePulse(this.deliveryVfx, 'apex', '#f59e0b', 0.86);
        pushKineticCallout(this.deliveryVfx, 'APEX OVERDRIVE', '10s Invincible · Max Speed', '#d97706', 'pickup', 2.5);
      } else {
        triggerImpactFlash(this.deliveryVfx, '#a78bfa', 0.72);
        triggerFovPunch(this.deliveryVfx, 4.2);
        triggerEdgePulse(this.deliveryVfx, 'low_g', '#8b5cf6', 0.8);
        pushKineticCallout(this.deliveryVfx, 'LOW-G THRUSTER', '10s Float · Rooftop Skip', '#7c3aed', 'pickup', 2.5);
      }
      addFlowBurst(this.deliveryFlow, 20, evt.label);
    } else if (evt.category === 'bad') {
      this.audio.playPickupBad();
      this.kartCamShake = Math.max(this.kartCamShake, 0.3);
      if (evt.kind === 'emp_shock') {
        this.audio.playEmpStall();
        this.deliveryVfxScene.spawnShockwave({
          x: pos.x,
          y: pos.y + 0.8,
          z: pos.z,
          colorHex: 0x38bdf8,
          orientation: 'flat',
          startRadius: 0.9,
          endRadius: 5.5,
          duration: 0.48,
        });
        this.deliveryVfxScene.spawnImpactFlash({
          x: pos.x,
          y: pos.y + 0.9,
          z: pos.z,
          colorHex: 0x38bdf8,
          scale: 2.5,
          duration: 0.25,
        });
        this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.8, pos.z, 0x38bdf8, 22, 8.8);
        triggerImpactFlash(this.deliveryVfx, '#38bdf8', 0.62);
        addCameraTrauma(this.deliveryVfx, 0.45);
        triggerFovPunch(this.deliveryVfx, -2.6);
        triggerEdgePulse(this.deliveryVfx, 'emp', '#38bdf8', 0.78);
        pushKineticCallout(this.deliveryVfx, 'EMP SHOCK', 'Boost Stalled Temporarily', '#0284c7', 'hazard', 2.1);
      } else if (evt.kind === 'glitch_orb') {
        this.audio.playGlitchInvert();
        this.deliveryVfxScene.spawnShockwave({
          x: pos.x,
          y: pos.y + 0.9,
          z: pos.z,
          yaw: pos.yaw,
          colorHex: 0xc026d3,
          orientation: 'vertical',
          startRadius: 0.9,
          endRadius: 5.4,
          duration: 0.5,
        });
        this.deliveryVfxScene.spawnImpactFlash({
          x: pos.x,
          y: pos.y + 0.95,
          z: pos.z,
          colorHex: 0xc026d3,
          scale: 2.5,
          duration: 0.25,
        });
        this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.9, pos.z, 0xc026d3, 20, 8.5);
        triggerImpactFlash(this.deliveryVfx, '#c026d3', 0.64);
        addCameraTrauma(this.deliveryVfx, 0.32);
        triggerEdgePulse(this.deliveryVfx, 'glitch', '#c026d3', 0.8);
        pushKineticCallout(this.deliveryVfx, 'GLITCH ORB', 'Steering Inverted!', '#9333ea', 'hazard', 2.2);
      } else if (evt.kind === 'ice_tires') {
        this.audio.playIceSkid();
        this.deliveryVfxScene.spawnShockwave({
          x: pos.x,
          y: pos.y + 0.4,
          z: pos.z,
          colorHex: 0x60a5fa,
          orientation: 'flat',
          startRadius: 0.9,
          endRadius: 5.6,
          duration: 0.52,
        });
        this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.6, pos.z, 0x93c5fd, 20, 7.6);
        triggerImpactFlash(this.deliveryVfx, '#60a5fa', 0.52);
        triggerEdgePulse(this.deliveryVfx, 'ice', '#60a5fa', 0.74);
        pushKineticCallout(this.deliveryVfx, 'ICE TIRES', 'Low-Friction Slide', '#2563eb', 'hazard', 2.0);
      } else if (evt.kind === 'hyper_torque') {
        this.deliveryVfxScene.spawnShockwave({
          x: pos.x,
          y: pos.y + 0.8,
          z: pos.z,
          yaw: pos.yaw,
          colorHex: 0xf97316,
          orientation: 'vertical',
          startRadius: 0.9,
          endRadius: 5.8,
          duration: 0.5,
        });
        this.deliveryVfxScene.spawnImpactFlash({
          x: pos.x,
          y: pos.y + 0.8,
          z: pos.z,
          colorHex: 0xf97316,
          scale: 2.5,
          duration: 0.25,
        });
        this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.8, pos.z, 0xf97316, 22, 10.0);
        triggerImpactFlash(this.deliveryVfx, '#f97316', 0.62);
        triggerFovPunch(this.deliveryVfx, 3.6);
        triggerEdgePulse(this.deliveryVfx, 'hyper_torque', '#f97316', 0.78);
        pushKineticCallout(this.deliveryVfx, 'HYPER-TORQUE', 'Forced Full Throttle!', '#ea580c', 'hazard', 2.0);
      } else {
        addCameraTrauma(this.deliveryVfx, 0.28);
        pushKineticCallout(this.deliveryVfx, 'SMOKE CANISTER', 'Use Minimap & Edges', '#78716c', 'hazard', 2.0);
      }
      this.spawnBurstWake(12, 3.2, 1.05, 0xe1493e);
      trimFlowOnHazard(this.deliveryFlow, 18);
    } else {
      this.audio.playPickupGood();
      const goodHex = evt.kind === 'bubble_wrap' ? 0x20d9a3 : evt.kind === 'magnet_pulse' ? 0xff5a8a : 0x26e8ff;
      const goodHexCss = evt.kind === 'bubble_wrap' ? '#20d9a3' : evt.kind === 'magnet_pulse' ? '#f43f5e' : '#38bdf8';
      this.spawnBurstWake(10, 3.2, 1.05, goodHex);
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.6,
        z: pos.z,
        colorHex: goodHex,
        orientation: 'flat',
        startRadius: 0.8,
        endRadius: 4.8,
        duration: 0.44,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 0.8,
        z: pos.z,
        colorHex: goodHex,
        scale: 2.0,
        duration: 0.22,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.7, pos.z, goodHex, 14, 7.5);
      triggerImpactFlash(this.deliveryVfx, goodHexCss, 0.45);
      if (evt.kind === 'bubble_wrap') {
        triggerEdgePulse(this.deliveryVfx, 'shield_absorb', '#20d9a3', 0.58);
        pushKineticCallout(this.deliveryVfx, 'BUBBLE-WRAP SHIELD', 'Next Hit: 0% Damage', '#0f766e', 'pickup', 1.9);
      } else if (evt.kind === 'nitro_cell') {
        triggerFovPunch(this.deliveryVfx, 2.5);
        pushKineticCallout(this.deliveryVfx, 'NITRO CELL', '+Speed & Battery', '#0284c7', 'pickup', 1.5);
      } else if (evt.kind === 'magnet_pulse') {
        pushKineticCallout(this.deliveryVfx, 'MAGNET PULSE', 'Pulling Nearby Loot', '#db2777', 'pickup', 1.6);
      }
      addFlowBurst(this.deliveryFlow, 7, evt.label);
    }
    this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);

    this.moveBannerText = `${evt.label} · ${evt.detail}`;
    this.moveBannerTimer = evt.category === 'legendary' || evt.category === 'vault' ? 3.0 : 2.1;
    this.emitHudSnapshot();
  }

  private applyDeliveryDamage(rawDmg: number, reason: string, cooldownSec = 0.65): number {
    const ds = this.deliveryState;
    if (!ds || ds.completed || rawDmg <= 0) return 0;

    // Legendary Apex Overdrive grants full obstacle & impact immunity!
    if (this.deliveryPickupMods.obstacleImmune) {
      return 0;
    }

    const pos = this.getActivePlayerPose();

    // Bubble-Wrap Shield absorbs the next collision or hard landing for 0% cargo damage!
    if (this.deliveryPickups && consumeBubbleWrapShield(this.deliveryPickups)) {
      this.deliveryPickupMods = computeActivePickupModifiers(this.deliveryPickups);
      this.audio.playShieldAbsorb();
      this.spawnBurstWake(16, 4.0, 1.35, 0x3ef0be);
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.9,
        z: pos.z,
        colorHex: 0x3ef0be,
        orientation: 'flat',
        startRadius: 1.4,
        endRadius: 6.2,
        duration: 0.55,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 1.0,
        z: pos.z,
        colorHex: 0x3ef0be,
        scale: 3.0,
        duration: 0.28,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 1.0, pos.z, 0x3ef0be, 26, 9.6);
      triggerImpactFlash(this.deliveryVfx, '#20d9a3', 0.65);
      triggerEdgePulse(this.deliveryVfx, 'shield_absorb', '#20d9a3', 0.85);
      addCameraTrauma(this.deliveryVfx, 0.28);
      pushKineticCallout(this.deliveryVfx, 'SHIELD ABSORBED!', '0% Cargo Damage', '#0f766e', 'pickup', 1.9);
      this.moveBannerText = `Bubble-Wrap Absorbed ${reason}! · 0% Damage`;
      this.moveBannerTimer = 2.0;
      this.emitHudSnapshot();
      return 0;
    }

    const effectiveScale =
      this.activeDeliveryUpgradeMods.cargoDamageScale * this.deliverySurfaceDamageMult;
    const applied = applyCargoImpact(ds, rawDmg, reason, cooldownSec, effectiveScale);
    if (applied > 0) {
      const hadFlow = resetFlowOnImpact(this.deliveryFlow);
      this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
      if (hadFlow) {
        this.audio.playFlowReset();
      }
      this.audio.playWaterPlunge();
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 0.85,
        z: pos.z,
        colorHex: 0xf97316,
        scale: 2.4,
        duration: 0.22,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, pos.y + 0.7, pos.z, 0xdc4a3d, 18, 8.2);
      triggerImpactFlash(this.deliveryVfx, '#ef4444', 0.56);
      addCameraTrauma(this.deliveryVfx, 0.42);
      triggerFovPunch(this.deliveryVfx, -2.2);
      triggerEdgePulse(this.deliveryVfx, 'impact', '#dc4a3d', 0.66);
      const offRoadTag =
        !this.deliveryOnRoad && this.openWorldMode === 'ride' ? ' (Off-Road!)' : '';
      const flowTag = hadFlow ? ' · Flow Reset' : '';
      this.moveBannerText = `${reason}${offRoadTag} · -${applied}% Cargo${flowTag}`;
      this.moveBannerTimer = 1.85;
      this.emitHudSnapshot();
    }
    return applied;
  }

  private updateDeliveryTracking(dt: number, elapsed: number): void {
    const ds = this.deliveryState;
    if (!ds || ds.completed) return;

    stepDeliveryRunTimers(ds, dt);

    // Step moving village traffic (only in Autumn Glade; procedural realms focus on morph terrain & landmarks)
    if (!this.activeProceduralMap) {
      stepDeliveryTraffic(this.deliveryTraffic, dt);
      this.deliveryTrafficScene.sync(this.deliveryTraffic, this.sampleDrivableGroundHeight, elapsed);
    }
    this.deliveryParcels.updateDroppedParcels(dt);

    const pos = this.getActivePlayerPose();

    // Task 6: Step Pickups Ecosystem (Magnet pull, collection, active timers & 3D auras)
    if (this.deliveryPickups) {
      const pickupEvents = stepDeliveryPickups(
        this.deliveryPickups,
        pos.x,
        pos.y,
        pos.z,
        dt,
        this.openWorldMode !== 'ride',
      );
      for (let i = 0; i < pickupEvents.length; i += 1) {
        this.handlePickupCollectionEvent(pickupEvents[i]);
      }
      this.deliveryPickupMods = computeActivePickupModifiers(this.deliveryPickups);
      this.deliveryPickupsScene.update(
        elapsed,
        this.deliveryPickups.entities,
        pos.x,
        pos.y,
        pos.z,
        this.deliveryPickupMods,
        isPlaneOrBirdVehicle(ds.vehicleId),
      );
    }

    // Update road vs off-road surface classification & speed/damage multipliers
    const surfSample = this.sampleActiveRoadSurface(pos.x, pos.z);
    const surfMod = computeSurfaceModifiers(
      ds.vehicleId,
      surfSample.surfaceKind,
      this.deliveryWheelieActive,
    );
    this.deliveryOnRoad = surfMod.onRoad;
    this.deliverySurfaceKind = surfMod.surfaceKind;
    this.deliverySurfaceLabel = surfMod.surfaceLabel;
    this.deliverySurfaceSpeedScale = surfMod.speedScale;
    this.deliverySurfaceDamageMult = surfMod.damageMultiplier;

    // Task 7: Step Clean-Streak Flow momentum & tier escalation
    const flowRes = stepDeliveryFlow(this.deliveryFlow, {
      dt,
      speedMps: pos.speed,
      vehicleId: ds.vehicleId,
      onRoad: this.deliveryOnRoad,
      inDropZone: this.deliveryParkPrompt !== 'none',
      lowAltitudeSkim:
        isPlaneOrBirdVehicle(ds.vehicleId) &&
        this.deliveryAerialBand === 'low' &&
        !this.deliveryPlaneFuel.isReserveGlide,
      droneCharging: ds.vehicleId === 'drone' && this.deliveryDroneBattery.isCharging,
      wheelieOrDriftActive:
        this.deliveryWheelieActive || (this.kartState?.isDrifting ?? false),
      apexOverdriveActive: this.deliveryPickupMods.apexActive,
    });
    this.deliveryFlowMods = flowRes.modifiers;
    ds.flowBonusCash = computeFlowReceiptBonus(this.deliveryFlow);
    ds.peakFlowTier = this.deliveryFlow.peakTier;
    ds.longestCleanStreakSec = this.deliveryFlow.longestCleanStreakSec;
    if (flowRes.tieredUp && flowRes.newTier > 0) {
      this.audio.playFlowTierUp(flowRes.newTier as 1 | 2 | 3 | 4);
      this.spawnBurstWake(14, 4.0, 1.25, flowRes.modifiers.spec.colorNum);
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.9,
        z: pos.z,
        yaw: pos.yaw,
        colorHex: flowRes.modifiers.spec.colorNum,
        orientation: 'vertical',
        startRadius: 1.0,
        endRadius: 5.8 + flowRes.newTier * 0.4,
        duration: 0.54,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: pos.x,
        y: pos.y + 1.0,
        z: pos.z,
        colorHex: flowRes.modifiers.spec.colorNum,
        scale: 2.6 + flowRes.newTier * 0.22,
        duration: 0.26,
      });
      this.deliveryVfxScene.spawnEventSparks(
        pos.x,
        pos.y + 0.9,
        pos.z,
        flowRes.modifiers.spec.colorNum,
        16 + flowRes.newTier * 4,
        9.0,
      );
      triggerImpactFlash(this.deliveryVfx, flowRes.modifiers.spec.colorHex, 0.58);
      triggerFovPunch(this.deliveryVfx, 2.2 + flowRes.newTier * 0.45);
      triggerEdgePulse(this.deliveryVfx, 'flow_tier', flowRes.modifiers.spec.colorHex, 0.66);
      pushKineticCallout(
        this.deliveryVfx,
        `FLOW TIER ${flowRes.newTier} · ${flowRes.modifiers.spec.name.toUpperCase()}`,
        `+${flowRes.modifiers.speedBonusPct}% Top Speed`,
        flowRes.modifiers.spec.colorHex,
        'flow',
        2.0,
      );
      this.moveBannerText = `Flow Tier ${flowRes.newTier} · ${flowRes.modifiers.spec.name} (+${flowRes.modifiers.speedBonusPct}% Speed)`;
      this.moveBannerTimer = 2.0;
    }

    // Surface / Water / Airborne evaluation (shared with VFX splashes + 4-Domain Context Morph!)
    const rawOnRoad = surfSample.surfaceKind !== 'offroad';
    const groundYHere = this.mapData.groundHeightAt(pos.x, pos.z);
    const aglHere = Math.max(0, pos.y - Math.max(groundYHere, WATER_LEVEL));
    const isSwimmingNow = this.openWorldMode !== 'ride' && this.flight.isSwimming;
    const isInWater =
      isSwimmingNow ||
      (this.openWorldMode === 'ride' &&
        (this.kartState?.isSubmerged ||
          this.hoverState?.isSubmerged ||
          (groundYHere < WATER_LEVEL + 0.18 && pos.y <= WATER_LEVEL + 1.25))) ||
      (this.openWorldMode !== 'ride' &&
        pos.y <= WATER_LEVEL + 1.85 &&
        groundYHere < WATER_LEVEL - 0.12);
    const isAirborneGround =
      this.openWorldMode === 'ride' &&
      !isInWater &&
      ((this.isHoverStyle() && this.hoverState ? !this.hoverState.onSurface : false) ||
        aglHere >= 0.72);

    // Per-Vehicle Resource Mechanics: Gas (Moto/Car/Rally), Charge (Hoverboard),
    // Fuel (Plane), Battery (Drone), Spirit Stamina (Bird — recovers underwater!) + deck recovery
    const throttleActiveNow =
      this.keysPressed.has('KeyW') ||
      this.keysPressed.has('ArrowUp') ||
      this.touchKartThrottle ||
      this.touchSurge ||
      this.gamepadSnap.rightTrigger > 0.15 ||
      this.gamepadSnap.primaryHeld ||
      (this.openWorldMode !== 'ride' && pos.speed > 4);
    const boostInputActiveNow = Boolean(
      (this.kartState && this.kartState.boostTimer > 0) ||
        (this.hoverState && this.hoverState.boostTimer > 0) ||
        this.deliveryWheelieActive ||
        this.keysPressed.has('ShiftLeft') ||
        this.keysPressed.has('ShiftRight'),
    );
    this.deliveryActiveResource = stepVehicleResourceBank(this.deliveryVehicleResources, {
      dt,
      activeVehicleId: ds.vehicleId,
      speedMps: pos.speed,
      throttleActive: throttleActiveNow,
      isBoosting: boostInputActiveNow,
      isSwimming: isSwimmingNow,
      efficiencyScale: this.activeDeliveryUpgradeMods.speedScale,
      planeFuel: this.deliveryPlaneFuel,
      droneBattery: this.deliveryDroneBattery,
    });

    // Stylized Water-Entry Splash & Airtime Touchdown Shockwaves
    if (isInWater && !this.deliveryPrevInWater && pos.speed > 5.5) {
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: Math.max(WATER_LEVEL + 0.08, pos.y - 0.1),
        z: pos.z,
        colorHex: 0x38bdf8,
        orientation: 'flat',
        startRadius: 0.7,
        endRadius: 5.2,
        duration: 0.52,
      });
      this.deliveryVfxScene.spawnEventSparks(pos.x, Math.max(WATER_LEVEL + 0.2, pos.y), pos.z, 0x7dd3fc, 22, 8.4);
    } else if (!isAirborneGround && this.deliveryPrevAirborne && this.openWorldMode === 'ride' && pos.speed > 6.5) {
      this.deliveryVfxScene.spawnShockwave({
        x: pos.x,
        y: pos.y + 0.16,
        z: pos.z,
        colorHex: this.deliveryOnRoad ? 0xfbbf24 : 0x34d399,
        orientation: 'flat',
        startRadius: 0.6,
        endRadius: 4.1,
        duration: 0.4,
      });
      this.deliveryVfxScene.spawnEventSparks(
        pos.x,
        pos.y + 0.25,
        pos.z,
        this.deliveryOnRoad ? 0xfde047 : 0x86efac,
        14,
        7.0,
      );
      triggerSuspensionImpulse(this.deliveryVehAnim, 1.15);
    }
    this.deliveryPrevInWater = isInWater;
    this.deliveryPrevAirborne = isAirborneGround;

    // Task 8: Step Stylized VFX & Camera Juice + 3D Shockwaves / Shards / Flow Ribbons
    const vfxStep = stepDeliveryVfx(this.deliveryVfx, dt);
    this.deliveryVfxFovPunch = vfxStep.fovPunchDeg;
    this.deliveryVfxShake = vfxStep.shakeAmount;
    if (vfxStep.shakeAmount > 0.01) {
      this.kartCamShake = Math.max(this.kartCamShake, vfxStep.shakeAmount * 0.42);
    }
    const boostActiveNow = Boolean(
      (this.kartState && this.kartState.boostTimer > 0) ||
        (this.hoverState && this.hoverState.boostTimer > 0) ||
        (this.openWorldMode !== 'ride' && this.flight.surgeFactor > 0.25) ||
        this.deliveryPickupMods.apexActive,
    );
    this.deliveryVfxScene.update(dt, elapsed, {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw: pos.yaw,
      speed: pos.speed,
      flowTier: this.deliveryFlow.tier,
      flowColorHex: this.deliveryFlowMods.spec.colorNum,
      apexActive: this.deliveryPickupMods.apexActive,
      lowGActive: this.deliveryPickupMods.lowGActive,
      empActive: this.deliveryPickupMods.boostDisabled,
      driftingOrWheelie: this.deliveryWheelieActive || (this.kartState?.isDrifting ?? false),
      lowSkimActive:
        isPlaneOrBirdVehicle(ds.vehicleId) &&
        this.deliveryAerialBand === 'low' &&
        !this.deliveryPlaneFuel.isReserveGlide,
      nitroColorHex: this.activeDeliveryUpgradeMods.resolvedNitroColorNum,
      isAerial: this.openWorldMode !== 'ride',
      onRoad: this.deliveryOnRoad,
      inWater: isInWater,
      boostActive: boostActiveNow,
    });

    // Non-lethal cargo impact detection (never kills or ends the run)
    let impactDmg = 0;
    let impactReason = '';

    if (this.openWorldMode === 'ride') {
      if (this.isHoverStyle() && this.hoverState) {
        if (this.hoverState.crashed && !this.deliveryPrevHoverCrashed) {
          impactDmg = 16;
          impactReason = 'Hard Wipeout';
        } else if (
          this.hoverState.lastLandingRating === 'rough' &&
          this.hoverState.lastLandingTimer > this.deliveryLastRoughLandingTimer + 0.05
        ) {
          impactDmg = 8;
          impactReason = 'Rough Landing';
        }
        this.deliveryPrevHoverCrashed = this.hoverState.crashed;
        this.deliveryLastRoughLandingTimer = this.hoverState.lastLandingTimer;
      } else if (this.kartState) {
        const speedDrop = this.deliveryPrevSpeed - pos.speed;
        if (speedDrop > 11.5 && this.deliveryPrevSpeed > 16) {
          impactDmg = 10;
          impactReason = 'Hard Impact';
        }
      }
    } else {
      // Aerial solid obstacle collision against BOTH Procedural Worlds AND Autumn Glade!
      const airProfile = getVehicleCollisionProfile(ds.vehicleId);
      const airCol =
        this.activeProceduralMap && this.proceduralWorldScene
          ? resolveCircleObstaclesCollision(
              pos.x,
              pos.z,
              this.flight.vx,
              this.flight.vz,
              airProfile.radius,
              pos.y,
              this.proceduralWorldScene.obstacleColliders,
              true,
              airProfile.height,
            )
          : resolveWorldObstacleCollisions(
              pos.x,
              pos.z,
              this.flight.vx,
              this.flight.vz,
              airProfile.radius,
              pos.y,
              true,
              airProfile.height,
            );
      if (airCol.hit) {
        this.flight.x = airCol.x;
        this.flight.z = airCol.z;
        this.flight.vx = airCol.vx;
        this.flight.vz = airCol.vz;
        // Deflect heading realistically along the glancing tangent so aircraft never nose-clip back into walls!
        const outHoriz = Math.hypot(airCol.vx, airCol.vz);
        if (outHoriz > 1.2) {
          const targetYaw = Math.atan2(-airCol.vx, -airCol.vz);
          const diff = ((targetYaw - this.flight.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          this.flight.yaw += diff * (airCol.isGlancing ? 0.55 : 0.72);
        }
        const fxA = -Math.sin(this.flight.yaw);
        const fzA = -Math.cos(this.flight.yaw);
        const crossSide = fxA * airCol.normalZ - fzA * airCol.normalX;
        this.flight.roll = Math.max(-0.9, Math.min(0.9, this.flight.roll + crossSide * 0.42));
        this.flight.speed = Math.max(
          airCol.isGlancing ? 8.5 : 4.5,
          Math.min(this.flight.speed, Math.max(outHoriz, this.flight.speed * (airCol.isGlancing ? 0.84 : 0.52))),
        );
        this.deliveryCollisionCount += 1;
        if (airCol.impactSpeed > 3.5 && elapsed - this.deliveryLastObstacleHitAt > 0.65) {
          this.deliveryLastObstacleHitAt = elapsed;
          this.audio.playCollisionThud(Math.min(1.2, airCol.impactSpeed / 14));
          this.deliveryVfxScene.spawnEventSparks(
            airCol.x,
            pos.y,
            airCol.z,
            0xffc864,
            Math.min(20, Math.round(6 + airCol.impactSpeed * 0.7)),
            7.5,
          );
          impactDmg = Math.min(14, Math.max(4, Math.round(airCol.impactSpeed * 0.68)));
          impactReason = `${airCol.obstacleLabel} Bump`;
        }
      } else if (pos.speed >= 18.5 && aglHere <= 18) {
        this.checkSpatialNearMiss(
          pos.x,
          pos.z,
          pos.y,
          pos.speed,
          airProfile.radius,
          airProfile.height,
          true,
          elapsed,
        );
      }
      const groundY = this.mapData.groundHeightAt(pos.x, pos.z);
      if (
        impactDmg === 0 &&
        !this.flight.isSwimming &&
        pos.y - Math.max(groundY, WATER_LEVEL) < 1.35 &&
        pos.speed > 15
      ) {
        this.audio.playCollisionThud(0.65);
        impactDmg = 9;
        impactReason = 'Terrain Graze';
      }
    }
    this.deliveryPrevSpeed = pos.speed;

    if (impactDmg > 0) {
      this.applyDeliveryDamage(impactDmg, impactReason, 0.7);
    }

    // Update 3D visual evolution rig + 3D Delivery Parcel Box mounted on active courier vehicle
    const posePitch =
      this.openWorldMode === 'ride'
        ? this.isHoverStyle()
          ? (this.hoverState?.pitch ?? 0)
          : (this.kartState?.pitch ?? 0) + this.deliveryWheeliePitch
        : this.flight.pitch;
    const poseRoll =
      this.openWorldMode === 'ride'
        ? this.isHoverStyle()
          ? (this.hoverState?.roll ?? 0)
          : (this.kartState?.roll ?? 0)
        : this.flight.roll;
    this.vehicleEvolutionRig.update(
      dt,
      elapsed,
      pos.x,
      pos.y,
      pos.z,
      pos.yaw,
      posePitch,
      poseRoll,
      Math.min(1, pos.speed / 36),
    );
    this.deliveryParcels.updateVehicleParcel(
      elapsed,
      pos.x,
      pos.y,
      pos.z,
      pos.yaw,
      posePitch,
      poseRoll,
      ds.packageCondition,
      this.isActiveDeliveryMotorcycle() ? this.motorcycleRig.tailMountAnchor : null,
    );

    // Skill Points passive tick for sustained Wheelie, Low-Altitude Skim, or Drone Inductive Charge
    const motoBalNow = this.kartState?.wheelieBalance ?? 0;
    const activeSkillCruise =
      this.deliveryWheelieActive ||
      (isPlaneOrBirdVehicle(ds.vehicleId) &&
        this.deliveryAerialBand === 'low' &&
        !this.deliveryPlaneFuel.isReserveGlide &&
        (this.flight.crashRecoveryTimer ?? 0) <= 0 &&
        pos.speed > 16.5) ||
      (ds.vehicleId === 'drone' && this.deliveryDroneBattery.isCharging);
    if (activeSkillCruise) {
      this.deliverySkillTickAccum += dt;
      if (this.deliverySkillTickAccum >= 1.55) {
        this.deliverySkillTickAccum = 0;
        const src: SkillPointSource = this.deliveryWheelieActive
          ? 'wheelie'
          : ds.vehicleId === 'drone'
            ? 'drone-charge'
            : 'low-skim';
        const sub = this.deliveryWheelieActive
          ? motoBalNow >= 0.4 && motoBalNow <= 0.76
            ? 'Sweet Spot Balance!'
            : 'Rear-Wheel Stunt'
          : ds.vehicleId === 'drone'
            ? 'Power Link Charge'
            : 'Low Altitude Skim';
        this.grantSkillPoints(src, {
          subtitle: sub,
          pos,
          shockwave: this.deliveryWheelieActive && motoBalNow >= 0.4,
        });
      }
    } else {
      this.deliverySkillTickAccum = Math.max(0, this.deliverySkillTickAccum - dt * 0.5);
    }

    // High-Speed SP Earning: hitting & holding high speed earns Skill Points across every vehicle!
    const highSpeedThreshold = this.openWorldMode === 'ride' ? 19.5 : 24.5;
    const isWipingOutMoto =
      this.isActiveDeliveryMotorcycle() && (this.kartState?.wheelieWipeoutTimer ?? 0) > 0;
    if (pos.speed >= highSpeedThreshold && !isWipingOutMoto) {
      this.highSpeedSpTickAccum += dt;
      if (this.highSpeedSpTickAccum >= 1.45) {
        this.highSpeedSpTickAccum = 0;
        this.grantSkillPoints('high-speed', {
          subtitle: `${Math.round(pos.speed * 4.2)} km/h Surge`,
          pos,
        });
      }
    } else {
      this.highSpeedSpTickAccum = Math.max(0, this.highSpeedSpTickAccum - dt * 0.6);
    }

    // 4-Domain Origami Context Morph: detect real terrain (Road / Off-Road / Air / Water)
    // Uses `rawOnRoad` from surfSample (NOT `this.deliveryOnRoad`) so aerial craft flying low over grass detect Off-Road!
    const surfaceCtx = detectMorphSurfaceContext({
      inWater: isInWater,
      isAirborne: isAirborneGround,
      aglMeters: aglHere,
      onRoad: rawOnRoad,
      isAerialVehicle: this.openWorldMode !== 'ride',
      isSwimming: isSwimmingNow,
    });
    const morphStep = stepDeliveryMorphState(this.deliveryMorphState, {
      dt,
      surfaceContext: surfaceCtx,
      currentVehicleId: ds.vehicleId,
      settings: this.courierSettings,
      currentSpeedMps: pos.speed,
    });
    if (morphStep.windowJustOpened) {
      this.audio.playSkillPointChime();
      this.emitHudSnapshot();
    } else if (morphStep.windowChanged) {
      this.emitHudSnapshot();
    }

    // Step active Morph VFX (Kaze Slipstream by default, or Origami Paper) & commit swap at apex!
    const activeMorph = this.getActiveMorphVfx();
    const isPaperMorph = this.courierSettings.morphLook === 'paper';
    activeMorph.update(dt, pos.x, pos.y, pos.z, pos.yaw, this.camera);
    const morphCamStep = activeMorph.getCameraChoreography();
    if (morphCamStep.shakeIntensity > 0.01) {
      this.kartCamShake = Math.max(this.kartCamShake, morphCamStep.shakeIntensity);
    }
    if (
      this.pendingDeliveryMorph &&
      (!activeMorph.isActive() || activeMorph.getProgress() >= this.getActiveMorphApex())
    ) {
      this.commitPendingDeliveryMorph();
    }
    const morphActive = activeMorph.isActive();
    const morphProgress = morphActive ? activeMorph.getProgress() : 0;
    this.origamiVehicleStyle.setMorphPulse(
      morphActive && isPaperMorph ? computeOrigamiHingeKinematics(morphProgress).vehicleCreaseFold : 0,
    );
    const morphScale = morphActive
      ? isPaperMorph
        ? computeOrigamiVehicleScale(morphProgress)
        : computeKazeVehicleScale(morphProgress)
      : { scaleX: 1, scaleY: 1, scaleZ: 1 };
    this.motorcycleRig.root.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    this.kart.root.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    this.hoverboardRig.group.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    if (this.sciFiPlane) {
      this.sciFiPlane.root.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    }
    if (this.classicPlane) {
      this.classicPlane.root.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    }
    if (this.watercraft) {
      this.watercraft.root.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    }
    this.droneRig.group.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    this.spirit.root.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    if (this.vehicleEvolutionRig) {
      this.vehicleEvolutionRig.root.scale.set(morphScale.scaleX, morphScale.scaleY, morphScale.scaleZ);
    }
    if (this.deliveryParcels) {
      this.deliveryParcels.vehicleParcelRoot.scale.set(
        morphScale.scaleX,
        morphScale.scaleY,
        morphScale.scaleZ,
      );
    }

    // Update 3D destination pillar & overhead guide chevron
    this.deliveryBeacon.update(dt, elapsed, pos.x, pos.y, pos.z, pos.yaw);

    // Update live 2D Route Minimap (rate scaled by Graphics Quality preset: 6Hz Low, 10Hz Medium, 15Hz Ultra!)
    const minimapInterval = 1 / getGraphicsQualityPreset(this.graphicsQuality).minimapHz;
    if (
      this.liveRefs.deliveryMinimapCanvasEl &&
      elapsed - this.lastDeliveryMinimapRender >= minimapInterval
    ) {
      this.lastDeliveryMinimapRender = elapsed;
      renderDeliveryMinimap(this.liveRefs.deliveryMinimapCanvasEl, {
        contract: ds.contract,
        currentStopIndex: ds.currentStopIndex,
        playerX: pos.x,
        playerZ: pos.z,
        playerYaw: pos.yaw,
        elapsed,
        pickups: this.deliveryPickups?.entities,
        highlightSkyFuel: isPlaneOrBirdVehicle(ds.vehicleId),
        proceduralMap: this.activeProceduralMap,
      });
    }

    // Throw Parcel Mode: update 3D parabolic aim arc + landing reticle & step in-flight parcel!
    let deliveredViaThrow = false;
    if (this.courierSettings.dropMode === 'throw') {
      if (this.deliveryThrowState.active) {
        this.deliveryThrowAim = null;
        this.deliveryParcels.updateThrowAimArc(null, elapsed, false);
        const throwStep = stepParcelThrow(
          this.deliveryThrowState,
          dt,
          this.mapData.groundHeightAt,
        );
        this.deliveryParcels.updateThrownParcel(
          this.deliveryThrowState.active,
          this.deliveryThrowState.x,
          this.deliveryThrowState.y,
          this.deliveryThrowState.z,
          this.deliveryThrowState.spinAngle,
          ds.contract.cargoType,
        );
        if (throwStep.event === 'landed-hit') {
          deliveredViaThrow = true;
        } else if (throwStep.event === 'landed-miss') {
          pushKineticCallout(
            this.deliveryVfx,
            'CLOSE TOSS!',
            'Press E to Throw Again',
            '#d97706',
            'skill',
            1.5,
          );
        }
      } else {
        const aim = evaluateParcelThrowAim({
          playerX: pos.x,
          playerY: pos.y,
          playerZ: pos.z,
          playerYaw: pos.yaw,
          isAerial: this.openWorldMode !== 'ride',
          destX: this.deliveryDestX,
          destY: this.deliveryDestY,
          destZ: this.deliveryDestZ,
        });
        this.deliveryThrowAim = aim;
        this.deliveryParcels.updateThrowAimArc(aim, elapsed, aim.inRange);
      }
    } else {
      this.deliveryThrowAim = null;
      this.deliveryParcels.updateThrowAimArc(null, elapsed, false);
    }

    // Park-to-Deliver at active cottage stop (active in 'park' mode AND always allowed as fallback in 'throw' mode)
    const horizDist = Math.hypot(this.deliveryDestX - pos.x, this.deliveryDestZ - pos.z);
    const vertDist = Math.abs(pos.y - this.deliveryDestY);
    const arriveRadius =
      this.openWorldMode === 'ride'
        ? this.deliveryDestRadius + 4.2
        : this.deliveryDestRadius + 7.5;
    const vertOk = this.openWorldMode === 'ride' ? vertDist <= 8.5 : vertDist <= 42;
    const inZone = horizDist <= arriveRadius && vertOk;

    const parkRes = stepParkToDeliver({
      inZone,
      speed: pos.speed,
      isAerial: this.openWorldMode !== 'ride',
      currentProgress: this.deliveryParkProgress,
      dt,
    });
    this.deliveryParkProgress = parkRes.progress;
    this.deliveryParkPrompt = parkRes.prompt;
    this.deliveryBeacon.setParkState(parkRes.progress, parkRes.prompt);

    if (parkRes.delivered || deliveredViaThrow) {
      this.deliveryParkProgress = 0;
      this.deliveryParkPrompt = 'none';
      this.deliveryBeacon.setParkState(0, 'none');
      this.deliveryThrowState.active = false;
      this.deliveryThrowAim = null;
      this.deliveryParcels.updateThrowAimArc(null, elapsed, false);
      this.deliveryParcels.updateThrownParcel(false, 0, 0, 0, 0, ds.contract.cargoType);

      // Award Skill Points, re-arm morph timing window for next route leg, & refill resources!
      rearmMorphWindowForNewStop(this.deliveryMorphState);
      this.grantSkillPoints('delivery-drop', {
        label: deliveredViaThrow ? 'SNIPE DROP' : 'DROP COMPLETE',
        subtitle: deliveredViaThrow ? 'Precision Throw Bonus' : 'Courier Stop Cleared',
        silentChime: true,
      });
      refillAllVehiclesOnDeliveryStop(
        this.deliveryVehicleResources,
        ds.vehicleId,
        this.deliveryPlaneFuel,
        this.deliveryDroneBattery,
      );

      // Visually drop a physical 3D Aero-Pod onto the cottage drop-off porch!
      this.deliveryParcels.spawnDroppedParcel(
        this.deliveryDestX,
        this.deliveryDestY,
        this.deliveryDestZ,
        ds.contract.cargoType,
      );

      const dropX = this.deliveryDestX;
      const dropY = this.deliveryDestY;
      const dropZ = this.deliveryDestZ;

      const stopAdvance = advanceDeliveryStop(ds);
      if (!stopAdvance.finished && stopAdvance.nextStop) {
        const nextStop = stopAdvance.nextStop;
        this.deliveryDestX = nextStop.x;
        this.deliveryDestY = nextStop.worldY;
        this.deliveryDestZ = nextStop.z;
        this.deliveryDestRadius = nextStop.radius;
        this.deliveryBeacon.setDestination(
          nextStop.x,
          nextStop.worldY,
          nextStop.z,
          nextStop.radius,
        );
        this.audio.playGateChime(ds.currentStopIndex);
        this.audio.playParcelDropCelebration(false, false);
        this.spawnBurstWake(16, 4.2, 1.45, 0x34d399);
        this.deliveryVfxScene.spawnCelebrationBurst(dropX, dropY + 1.2, dropZ, 48, false);
        this.deliveryVfxScene.spawnShockwave({
          x: dropX,
          y: dropY + 0.45,
          z: dropZ,
          colorHex: 0x34d399,
          orientation: 'flat',
          startRadius: 1.0,
          endRadius: 7.4,
          duration: 0.65,
        });
        this.deliveryVfxScene.spawnImpactFlash({
          x: dropX,
          y: dropY + 1.25,
          z: dropZ,
          colorHex: 0x34d399,
          scale: 3.1,
          duration: 0.3,
        });
        triggerArrivalCelebration(this.deliveryVfx, false);
        pushKineticCallout(
          this.deliveryVfx,
          deliveredViaThrow
            ? `BULLSEYE THROW! STOP ${ds.currentStopIndex}/${ds.contract.stops.length}`
            : `STOP ${ds.currentStopIndex}/${ds.contract.stops.length} DELIVERED!`,
          `+18 SP · Next: ${nextStop.name}`,
          '#10b981',
          'delivery',
          2.3,
        );
        addFlowBurst(this.deliveryFlow, deliveredViaThrow ? 20 : 16, deliveredViaThrow ? 'Throw Drop' : 'Stop Delivered');
        this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
        this.moveBannerText = `Parcel Dropped! Stop ${ds.currentStopIndex}/${ds.contract.stops.length} · Next: ${nextStop.name}`;
        this.moveBannerTimer = 2.8;
        this.emitHudSnapshot();
        if (this.liveRefs.deliveryMinimapCanvasEl) {
          renderDeliveryMinimap(this.liveRefs.deliveryMinimapCanvasEl, {
            contract: ds.contract,
            currentStopIndex: ds.currentStopIndex,
            playerX: pos.x,
            playerZ: pos.z,
            playerYaw: pos.yaw,
            elapsed,
            pickups: this.deliveryPickups?.entities,
            highlightSkyFuel: isPlaneOrBirdVehicle(ds.vehicleId),
            proceduralMap: this.activeProceduralMap,
          });
        }
        return;
      }

      ds.completed = true;
      ds.flowBonusCash = computeFlowReceiptBonus(this.deliveryFlow);
      ds.peakFlowTier = this.deliveryFlow.peakTier;
      ds.longestCleanStreakSec = this.deliveryFlow.longestCleanStreakSec;
      ds.totalMorphCount = this.deliveryMorphState.totalMorphCount;
      ds.timedMorphCount = this.deliveryMorphState.timedMorphCount;
      const receipt = evaluateDeliveryReceipt(ds);
      ds.receipt = receipt;
      this.deliveryBeacon.setActive(false);
      this.deliveryParcels.setVisible(false);
      this.audio.playCompletionChord();
      this.audio.playParcelDropCelebration(true, receipt.grade === 'S');
      this.spawnBurstWake(22, 4.8, 1.65, 0xffd25a);
      this.deliveryVfxScene.spawnCelebrationBurst(dropX, dropY + 1.4, dropZ, 76, true);
      this.deliveryVfxScene.spawnShockwave({
        x: dropX,
        y: dropY + 0.5,
        z: dropZ,
        colorHex: 0xffd25a,
        orientation: 'flat',
        startRadius: 1.2,
        endRadius: 9.2,
        duration: 0.78,
      });
      this.deliveryVfxScene.spawnImpactFlash({
        x: dropX,
        y: dropY + 1.45,
        z: dropZ,
        colorHex: 0xfde047,
        scale: 3.8,
        duration: 0.35,
      });
      triggerArrivalCelebration(this.deliveryVfx, true);
      pushKineticCallout(
        this.deliveryVfx,
        receipt.grade === 'S' ? 'S-RANK DELIVERY!' : 'PARCEL DELIVERED!',
        `+$${receipt.totalCash.toLocaleString()} Earned`,
        '#d97706',
        'delivery',
        2.6,
      );
      this.emitHudSnapshot();
      this.onDeliveryComplete?.(receipt);
      this.setPhase('gameover');
      return;
    }

    // Sync Delivery HUD smoothly (faster during active park or morph timing window for crisp bar animation)
    const hudInterval =
      parkRes.prompt !== 'none' || this.deliveryMorphState.windowActive ? 0.05 : 0.1;
    if (elapsed - this.lastDeliveryHudSync >= hudInterval) {
      this.lastDeliveryHudSync = elapsed;
      this.emitHudSnapshot();
    }
  }

  public startNewRandomInkRoad(): void {
    this.mode = 'inkroad';
    this.inkIsCustomRandom = true;
    this.startNewFlight('inkroad', true);
  }

  public redrawSameInkRoad(): void {
    if (!this.inkLevel) {
      this.startNewFlight('inkroad', true);
      return;
    }
    this.mode = 'inkroad';
    this.audio.unlock();
    this.setupInkRoadPuzzle(this.inkSeed, true);
    this.setPhase('playing');
    this.emitHudSnapshot();
    this.renderInkMinimap();
  }

  public raceAgainInkRoad(): void {
    if (!this.inkDraw || this.inkDraw.nodes.length < 2) {
      this.startNewRandomInkRoad();
      return;
    }
    this.mode = 'inkroad';
    this.audio.unlock();
    this.enterInkRacingStage(false);
    this.setPhase('playing');
    this.emitHudSnapshot();
    this.renderInkMinimap();
  }

  public startInkRoadRacingPreview(inkLevelNumber?: number): void {
    this.mode = 'inkroad';
    if (inkLevelNumber !== undefined) {
      this.inkLevelNumber = Math.max(1, Math.min(10, Math.round(inkLevelNumber)));
      this.inkIsCustomRandom = false;
    }
    this.setupInkRoadPuzzle(this.inkSeed, false);
    if (!this.inkLevel || !this.inkDraw) return;
    this.inkLevel.keystones.forEach((k) => {
      k.collected = true;
    });
    const nodes = buildScenicTestRoadNodes(this.inkLevel, this.mapData.groundHeightAt);
    this.inkDraw.nodes = nodes;
    this.inkRaceNodes = nodes;
    this.inkDraw.totalLength = nodes[nodes.length - 1]?.dist ?? 0;
    this.inkDraw.inkRemaining = Math.max(0, this.inkDraw.inkMax - this.inkDraw.totalLength * 0.85);
    this.inkDraw.completedDraw = true;
    this.enterInkRacingStage(false);
    this.setPhase('playing');
    this.emitHudSnapshot();
    this.renderInkMinimap();
  }

  public debugSubmergeForPreview(): void {
    if (this.mode === 'inkroad' && this.inkStage === 'racing' && this.inkRaceNodes.length > 2) {
      let bestNode = this.inkRaceNodes[0];
      for (const n of this.inkRaceNodes) {
        if (n.y < bestNode.y) bestNode = n;
      }
      if (bestNode.y < WATER_LEVEL - 0.5) {
        const idx = this.inkRaceNodes.indexOf(bestNode);
        const nextNode = this.inkRaceNodes[Math.min(this.inkRaceNodes.length - 1, idx + 1)];
        const yaw = Math.atan2(-(nextNode.x - bestNode.x), -(nextNode.z - bestNode.z));
        if (this.isHoverStyle() && this.hoverState) {
          this.hoverState.x = bestNode.x;
          this.hoverState.y = bestNode.y;
          this.hoverState.z = bestNode.z;
          this.hoverState.yaw = yaw;
          this.hoverState.pitch = 0;
          this.hoverState.speed = 26;
          this.hoverState.progressDist = bestNode.dist;
          this.hoverState.isSubmerged = true;
          this.hoverSubmergeMorph = 1.0;
          this.prevHoverSubmerged = true;
          this.hoverMorphPulse = 0.28;
        } else if (this.kartState) {
          this.kartState.x = bestNode.x;
          this.kartState.y = bestNode.y;
          this.kartState.z = bestNode.z;
          this.kartState.yaw = yaw;
          this.kartState.pitch = 0;
          this.kartState.speed = 24;
          this.kartState.vx = -Math.sin(yaw) * 24;
          this.kartState.vz = -Math.cos(yaw) * 24;
          this.kartState.progressDist = bestNode.dist;
          this.kartState.isSubmerged = true;
          this.kartSubmergeMorph = 1.0;
          this.prevKartSubmerged = true;
          this.kartMorphPulse = 0.28;
        }
        this.kartCamYaw = yaw;
        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        this.camPos.set(bestNode.x - fx * 6.2 + fz * 2.2, bestNode.y + 1.85, bestNode.z - fz * 6.2 - fx * 2.2);
        this.camLook.set(bestNode.x + fx * 3.0, bestNode.y + 0.5, bestNode.z + fz * 3.0);
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
        this.emitHudSnapshot();
      }
      return;
    }

    // Flight / drawing submerged preview: dive into nearest deep lake basin
    const targetX = -52;
    const targetZ = 18;
    const lakeY = WATER_LEVEL - 3.4;
    this.flight.x = targetX;
    this.flight.y = lakeY;
    this.flight.z = targetZ;
    this.flight.isSwimming = true;
    this.flight.pitch = -0.04;
    this.flight.roll = 0.14;
    this.flight.speed = 24;
    this.planeSubmergeMorph = 1.0;
    this.prevPlaneSubmerged = true;
    this.planeMorphPulse = 0.28;
    const fx = -Math.sin(this.flight.yaw);
    const fz = -Math.cos(this.flight.yaw);
    this.camPos.set(targetX - fx * 7.2 + fz * 2.4, lakeY + 1.9, targetZ - fz * 7.2 - fx * 2.4);
    this.camLook.set(targetX + fx * 3.2, lakeY + 0.2, targetZ + fz * 3.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  public rewindInkRoadAction(): void {
    if (this.phase !== 'playing' || this.mode !== 'inkroad' || this.inkStage !== 'drawing') return;
    if (!this.inkDraw || !this.inkLevel) return;
    this.audio.unlock();
    const res = rewindInkRoad(this.inkDraw, this.inkLevel, 14, this.isHoverStyle());
    if (!res.rewound) {
      this.moveBannerText = 'At Start Pad';
      this.moveBannerTimer = 1.2;
      return;
    }
    const anchor = res.anchorNode;
    const prevNode =
      this.inkDraw.nodes.length >= 2
        ? this.inkDraw.nodes[this.inkDraw.nodes.length - 2]
        : anchor;
    const dx = anchor.x - prevNode.x;
    const dz = anchor.z - prevNode.z;
    const dy = anchor.y - prevNode.y;
    const horiz = Math.hypot(dx, dz);
    const targetYaw = horiz > 0.01 ? Math.atan2(-dx, -dz) : this.inkLevel.start.yaw;
    const targetPitch = horiz > 0.01 ? Math.max(-0.5, Math.min(0.5, Math.atan2(dy, horiz))) : 0;

    this.flight.x = anchor.x;
    this.flight.y = Math.max(WATER_LEVEL + 4.0, anchor.y + ROAD_Y_OFFSET);
    this.flight.z = anchor.z;
    this.flight.yaw = targetYaw;
    this.flight.pitch = targetPitch;
    this.flight.roll = 0;
    const spd = Math.max(this.flightConfig.minSpeed, Math.min(this.flightConfig.cruiseSpeed, this.flight.speed));
    this.flight.speed = spd;
    this.flight.vx = -Math.sin(targetYaw) * Math.cos(targetPitch) * spd;
    this.flight.vy = Math.sin(targetPitch) * spd;
    this.flight.vz = -Math.cos(targetYaw) * Math.cos(targetPitch) * spd;

    syncInkDrawRibbonGeometry(
      this.inkDeck,
      this.inkDraw.nodes,
      this.computeLiveInkTip(),
      this.mapData.theme.isMeadowNature,
      this.guardrailsEnabled,
      this.graffitiSprayMode,
    );
    this.resetSpiritKinematicsAtSpawn();
    this.audio.playWingBeatWhoosh();
    this.moveBannerText = 'Road Rewound';
    this.moveBannerTimer = 1.4;
    this.emitHudSnapshot();
    this.renderInkMinimap();
  }

  public setGuardrailsEnabled(enabled: boolean): void {
    this.guardrailsEnabled = enabled;
    if (this.mode === 'inkroad') {
      if (this.inkStage === 'drawing' && this.inkDraw) {
        syncInkDrawRibbonGeometry(
          this.inkDeck,
          this.inkDraw.nodes,
          this.computeLiveInkTip(),
          this.mapData.theme.isMeadowNature,
          this.guardrailsEnabled,
          this.graffitiSprayMode,
        );
      } else if (this.inkStage === 'racing' && this.inkRaceNodes.length >= 2) {
        syncInkHighwayGeometry(
          this.inkDeck,
          this.inkRaceNodes,
          ROAD_HALF_WIDTH,
          ROAD_CURB_WIDTH,
          this.mapData.theme.isMeadowNature,
          this.guardrailsEnabled,
        );
      }
      this.moveBannerText = enabled ? 'Side Barriers Active' : 'Open Road Edges';
      this.moveBannerTimer = 1.6;
    }
    this.emitHudSnapshot();
  }

  public setAiRacersEnabled(enabled: boolean): void {
    this.aiRacersEnabled = enabled;
    if (this.mode === 'inkroad' && this.inkStage === 'racing' && this.inkRaceNodes.length >= 2) {
      if (enabled) {
        const baseDist = this.kartState?.progressDist ?? 0;
        this.aiKartStates = createInitialAiKarts(this.inkRaceNodes, baseDist);
        for (let i = 0; i < this.aiKarts.length; i++) {
          const rig = this.aiKarts[i];
          const st = this.aiKartStates[i];
          if (st) {
            rig.root.visible = true;
            rig.root.position.set(st.x, st.y, st.z);
            rig.root.rotation.order = 'YXZ';
            rig.root.rotation.set(st.pitch, st.yaw, st.roll);
          }
        }
        this.moveBannerText = 'AI Rivals Joined Race!';
        this.moveBannerTimer = 1.8;
      } else {
        this.aiKartStates = [];
        this.aiKarts.forEach((k) => {
          k.root.visible = false;
        });
        this.moveBannerText = 'Solo Time Trial';
        this.moveBannerTimer = 1.4;
      }
      this.renderInkMinimap();
    }
    this.emitHudSnapshot();
  }

  public setGraffitiSprayMode(enabled: boolean): void {
    this.graffitiSprayMode = enabled;
    if (!enabled) {
      resetStreetSpraySmokeSystem(this.streetSpraySmoke);
      this.streetSpraySmoke.points.visible = false;
      this.roadRevealSmooth = 1;
    } else {
      this.roadRevealSmooth = 0;
    }
    if (this.mode === 'inkroad' && this.inkStage === 'drawing' && this.inkDraw) {
      syncInkDrawRibbonGeometry(
        this.inkDeck,
        this.inkDraw.nodes,
        this.computeLiveInkTip(),
        this.mapData.theme.isMeadowNature,
        this.guardrailsEnabled,
        this.graffitiSprayMode,
        !enabled || this.roadRevealSmooth > 0.06,
      );
      this.moveBannerText = enabled ? 'Street Spray Smoke Active' : 'Clean Road Preview';
      this.moveBannerTimer = 1.6;
    }
    this.emitHudSnapshot();
  }

  public isInkTopDownCamera(): boolean {
    return this.inkTopDownCamEnabled;
  }

  public setInkTouchVertical(dir: -1 | 0 | 1): void {
    this.inkTouchVerticalDir = dir;
  }

  public toggleInkRoadCamera(): void {
    this.inkTopDownCamEnabled = !this.inkTopDownCamEnabled;
    if (this.mode === 'inkroad') {
      if (this.inkTopDownCamEnabled && this.inkStage === 'drawing') {
        this.roadRevealSmooth = 1;
        this.sprayVisibilitySmooth = 0;
        this.roadConstructionVfx.group.visible = false;
        this.streetSpraySmoke.points.visible = false;
      } else if (this.inkStage === 'racing' && this.inkTopDownCamEnabled) {
        this.inkRaceTopDownYaw =
          (this.isHoverStyle() ? this.hoverState?.yaw : this.kartState?.yaw) ?? this.inkTopDownYaw;
      }
      this.moveBannerText = this.inkTopDownCamEnabled ? 'Top-Down Puzzle View' : '3D Chase View';
      this.moveBannerTimer = 1.6;
      this.emitHudSnapshot();
    }
  }

  public getLoadout(): VehicleLoadout {
    return { ...this.loadout };
  }

  public setLoadout(partial: Partial<VehicleLoadout>, silent = false): void {
    const next = normalizeLoadout({ ...this.loadout, ...partial });
    const flyerChanged = next.flyer !== this.loadout.flyer;
    const riderChanged = next.rider !== this.loadout.rider;
    const roadChanged = next.road !== this.loadout.road;
    if (!flyerChanged && !riderChanged && !roadChanged) return;

    this.loadout = next;
    this.vehicleStyle = legacyStyleFromLoadout(next);
    this.sciFiMode = next.rider === 'scifi-car';
    this.audio.unlock();
    if (!silent) {
      this.audio.playSciFiToggle(next.road !== 'street-asphalt' || next.flyer !== 'spirit');
    }

    this.kartSubmergeMorph = this.kartState && this.kartState.y < WATER_LEVEL ? 1 : 0;
    this.prevKartSubmerged = this.kartSubmergeMorph > 0.5;
    this.kartMorphPulse = 0;
    this.hoverSubmergeMorph = this.hoverState && this.hoverState.y < WATER_LEVEL ? 1 : 0;
    this.prevHoverSubmerged = this.hoverSubmergeMorph > 0.5;
    this.hoverMorphPulse = 0;
    this.planeSubmergeMorph = this.flight.isSwimming || this.flight.y < WATER_LEVEL - 0.15 ? 1 : 0;
    this.prevPlaneSubmerged = this.planeSubmergeMorph > 0.5;
    this.planeMorphPulse = 0;

    if (next.flyer === 'drone') {
      this.clearWakeParticles();
    }

    // 1. Live-swap Flying Vehicle visibility & ribbon colors
    const ridingOpenWorld = this.isOpenWorldRiding();
    const shouldShowFlyer =
      !(this.mode === 'inkroad' && this.inkStage === 'racing') && !ridingOpenWorld;
    this.setSpiritVisible(shouldShowFlyer);
    this.syncRibbonThemeColors();

    // 2. Live-rebuild Road Vehicle & swap Hoverboard vs Hypercar/Kart if currently racing OR riding in Open World
    if (riderChanged) {
      this.rebuildKartMesh();
    }
    if (this.mode === 'inkroad' && this.inkStage === 'racing' && this.inkRaceNodes.length >= 2) {
      if (next.rider === 'hoverboard') {
        this.kart.root.visible = false;
        this.aiKarts.forEach((k) => {
          k.root.visible = false;
        });
        if (!this.hoverState) {
          this.hoverState = createInitialHoverboardState(this.inkRaceNodes);
        } else if (this.kartState && riderChanged) {
          this.hoverState.x = this.kartState.x;
          this.hoverState.y = this.kartState.y + 0.35;
          this.hoverState.z = this.kartState.z;
          this.hoverState.yaw = this.kartState.yaw;
          this.hoverState.progressDist = this.kartState.progressDist;
        }
        this.setHoverboardVisible(true);
      } else {
        this.setHoverboardVisible(false);
        this.landingRingVisual.group.visible = false;
        if (!this.kartState) {
          this.kartState = createInitialKartState(this.inkRaceNodes);
        } else if (this.hoverState && riderChanged) {
          this.kartState.x = this.hoverState.x;
          this.kartState.y = this.hoverState.y;
          this.kartState.z = this.hoverState.z;
          this.kartState.yaw = this.hoverState.yaw;
          this.kartState.progressDist = this.hoverState.progressDist;
        }
        this.kart.root.visible = true;
        this.kart.root.position.set(this.kartState.x, this.kartState.y, this.kartState.z);
        this.kart.root.rotation.order = 'YXZ';
        this.kart.root.rotation.set(this.kartState.pitch, this.kartState.yaw, this.kartState.roll);
      }
    } else if (ridingOpenWorld && !silent) {
      const livePose = this.getActivePlayerPose();
      this.enterOpenWorldGroundVehicle(livePose.x, livePose.z, livePose.yaw, false);
    } else if (!ridingOpenWorld) {
      this.setHoverboardVisible(false);
      this.landingRingVisual.group.visible = false;
    }

    // 3. Live-switch Drawn Road Surface (3-Color Holo / Cyan Holo / Street Asphalt)
    setInkDeckSciFiMode(this.inkDeck, this.isHologramStyle(), this.terrainShaderTime.value);
    resetStreetSpraySmokeSystem(this.streetSpraySmoke);

    const flyerName =
      next.flyer === 'drone'
        ? 'Holo Drone'
        : next.flyer === 'jet'
          ? 'Sci-Fi Jet'
          : next.flyer === 'classic-plane'
            ? 'Classic Plane'
            : next.flyer === 'watercraft'
              ? 'Hydro-Sub'
              : 'Sky Spirit';
    const riderName =
      next.rider === 'hoverboard'
        ? 'Hoverboard'
        : next.rider === 'scifi-car'
          ? 'Hypercar'
          : 'Street Kart';
    this.moveBannerText = `${flyerName} · ${riderName}`;
    this.moveBannerTimer = 1.8;
    this.emitHudSnapshot();
  }

  public setFlyerType(flyer: FlyerType): void {
    this.setLoadout({ flyer });
  }

  public setRiderType(rider: RiderType): void {
    this.setLoadout({ rider });
  }

  public setRoadVisualType(road: RoadVisualType): void {
    this.setLoadout({ road });
  }

  public setVehicleStyle(style: VehicleStyle): void {
    this.setLoadout(loadoutFromLegacyStyle(style));
  }

  public setSciFiMode(enabled: boolean): void {
    this.setVehicleStyle(enabled ? 'scifi' : 'classic');
  }

  public toggleInkPainting(forceState?: boolean): void {
    const next = forceState !== undefined ? forceState : !this.inkPaintActive;
    if (this.inkPaintActive === next) return;
    this.inkPaintActive = next;
    this.prevPaintHeld = next;
    if (this.inkDraw) {
      this.inkDraw.isPainting = next && !(this.isMultiColorHoloRoad() && this.inkDraw.outOfInk);
    }
    this.audio.unlock();
    this.audio.playInkToggle(next);
    this.moveBannerText = next
      ? 'Painting ON · Press Space to Pause'
      : 'Ink Paused · Press Space to Paint';
    this.moveBannerTimer = 1.5;
    this.emitHudSnapshot();
  }

  public setActiveRoadInkType(roadType: RoadInkType): void {
    if (this.activeRoadInkType === roadType) return;
    this.activeRoadInkType = roadType;
    this.audio.unlock();
    this.audio.playInkColorSwitch(roadType);
    this.syncRibbonThemeColors();
    const meta = ROAD_INK_TYPE_META[roadType];
    this.moveBannerText = `${meta.label} Ink (${meta.shortLabel})`;
    this.moveBannerTimer = 1.5;
    this.emitHudSnapshot();
  }

  public cycleActiveRoadInkType(dir: 1 | -1 = 1): void {
    this.setActiveRoadInkType(cycleRoadInkType(this.activeRoadInkType, dir));
  }

  private resetSpiritKinematicsAtSpawn(): void {
    this.spirit.root.position.set(this.flight.x, this.flight.y, this.flight.z);
    this.spirit.root.rotation.order = 'YXZ';
    this.spirit.root.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
    this.spirit.spinGroup.rotation.z = 0;
    this.spirit.bodyGroup.position.y = 0;
    this.spirit.bodyGroup.rotation.set(0, 0, 0);
    this.spirit.headGroup.rotation.set(0, 0, 0);
    this.spirit.antlerPivot.rotation.set(0, 0, 0);
    this.spirit.leftWing.rotation.set(0, 0, 0);
    this.spirit.rightWing.rotation.set(0, 0, 0);
    this.spirit.leftOuterWing.rotation.set(0, 0, 0);
    this.spirit.rightOuterWing.rotation.set(0, 0, 0);
    this.spirit.harmonicMat.opacity = 0;
    this.visualWingStroke = 0;
    this.visualElbowLag = 0;
    this.wingBeatPhase = 0;
    this.inkBoostGlow = 0;
    this.flyCamYaw = this.flight.yaw;
    this.flyCamPitch = this.flight.pitch;
    this.flyCamInit = false;
    this.spirit.root.updateMatrixWorld(true);
    if (this.sciFiPlane) {
      this.sciFiPlane.root.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.sciFiPlane.root.rotation.order = 'YXZ';
      this.sciFiPlane.root.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
      this.sciFiPlane.spinGroup.rotation.z = 0;
      this.sciFiPlane.bodyGroup.position.y = 0;
      this.sciFiPlane.bodyGroup.rotation.set(0, 0, 0);
      this.sciFiPlane.root.updateMatrixWorld(true);
    }
    if (this.classicPlane) {
      this.classicPlane.root.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.classicPlane.root.rotation.order = 'YXZ';
      this.classicPlane.root.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
      this.classicPlane.spinGroup.rotation.z = 0;
      this.classicPlane.bodyGroup.position.y = 0;
      this.classicPlane.bodyGroup.rotation.set(0, 0, 0);
      this.classicPlane.root.updateMatrixWorld(true);
    }
    if (this.watercraft) {
      this.watercraft.root.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.watercraft.root.rotation.order = 'YXZ';
      this.watercraft.root.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
      this.watercraft.spinGroup.rotation.z = 0;
      this.watercraft.bodyGroup.position.y = 0;
      this.watercraft.bodyGroup.rotation.set(0, 0, 0);
      this.watercraft.root.updateMatrixWorld(true);
    }
    if (this.droneRig) {
      this.droneRig.group.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.droneRig.group.rotation.order = 'YXZ';
      this.droneRig.group.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
      this.droneRig.group.updateMatrixWorld(true);
    }

    this.spirit.root.matrixWorld.extractBasis(_vec3Right, _vec3Up, _vec3Back);
    this.spirit.tailRootAnchor.getWorldPosition(_vec3Anchor);
    resetSpineChain(
      this.spineChain,
      _vec3Anchor.x,
      _vec3Anchor.y,
      _vec3Anchor.z,
      _vec3Back.x,
      _vec3Back.y,
      _vec3Back.z,
    );

    if (this.loadout.flyer === 'jet' && this.sciFiPlane) {
      this.sciFiPlane.leftWingTip.getWorldPosition(_vec3TipL);
      this.sciFiPlane.rightWingTip.getWorldPosition(_vec3TipR);
    } else if (this.loadout.flyer === 'classic-plane' && this.classicPlane) {
      this.classicPlane.leftWingTip.getWorldPosition(_vec3TipL);
      this.classicPlane.rightWingTip.getWorldPosition(_vec3TipR);
    } else if (this.loadout.flyer === 'watercraft' && this.watercraft) {
      this.watercraft.leftWingTip.getWorldPosition(_vec3TipL);
      this.watercraft.rightWingTip.getWorldPosition(_vec3TipR);
    } else {
      this.spirit.leftWingTip.getWorldPosition(_vec3TipL);
      this.spirit.rightWingTip.getWorldPosition(_vec3TipR);
    }
    this.resetWingRibbon(this.leftRibbon, _vec3TipL, _vec3Back);
    this.resetWingRibbon(this.rightRibbon, _vec3TipR, _vec3Back);
  }

  private resetWingRibbon(trail: WingRibbonTrail, tip: THREE.Vector3, backDir: THREE.Vector3): void {
    for (let i = 0; i < trail.sampleCount; i++) {
      const offset = i * 0.16;
      trail.history[i * 3] = tip.x + backDir.x * offset;
      trail.history[i * 3 + 1] = tip.y + backDir.y * offset;
      trail.history[i * 3 + 2] = tip.z + backDir.z * offset;
    }
    trail.initialized = true;
  }

  public resumeFlight(): void {
    this.audio.unlock();
    this.setPhase('playing');
  }

  private isOpenWorldRiding(): boolean {
    return (
      this.phase === 'playing' &&
      this.mode !== 'inkroad' &&
      this.mode !== 'skyclimb' &&
      this.openWorldMode === 'ride'
    );
  }

  public getOpenWorldMode(): OpenWorldTravelMode {
    return this.openWorldMode;
  }

  public setOpenWorldMode(next: OpenWorldTravelMode): void {
    if (this.openWorldMode === next) return;
    this.openWorldMode = next;
    this.audio.unlock();

    if (this.phase === 'playing' && this.mode !== 'inkroad' && this.mode !== 'skyclimb') {
      if (next === 'ride') {
        this.enterOpenWorldGroundVehicle(this.flight.x, this.flight.z, this.flight.yaw, true);
      } else {
        const rx = this.isHoverStyle()
          ? (this.hoverState?.x ?? this.flight.x)
          : (this.kartState?.x ?? this.flight.x);
        const ry = this.isHoverStyle()
          ? (this.hoverState?.y ?? this.flight.y)
          : (this.kartState?.y ?? this.flight.y);
        const rz = this.isHoverStyle()
          ? (this.hoverState?.z ?? this.flight.z)
          : (this.kartState?.z ?? this.flight.z);
        const rYaw = this.isHoverStyle()
          ? (this.hoverState?.yaw ?? this.flight.yaw)
          : (this.kartState?.yaw ?? this.flight.yaw);

        const groundY = this.mapData.groundHeightAt(rx, rz);
        const launchY = Math.max(ry + 3.2, Math.max(groundY, WATER_LEVEL) + 4.8);
        const fx = -Math.sin(rYaw);
        const fz = -Math.cos(rYaw);
        const launchSpd = Math.max(this.flightConfig.cruiseSpeed * 0.95, 19);

        this.flight.x = rx;
        this.flight.y = launchY;
        this.flight.z = rz;
        this.flight.yaw = rYaw;
        this.flight.pitch = 0.08;
        this.flight.roll = 0;
        this.flight.speed = launchSpd;
        this.flight.vx = fx * launchSpd;
        this.flight.vy = 2.4;
        this.flight.vz = fz * launchSpd;
        this.flight.isSwimming = false;
        this.flight.swimFactor = 0;

        this.kart.root.visible = false;
        this.kart.shadowDisc.visible = false;
        this.setHoverboardVisible(false);
        this.landingRingVisual.group.visible = false;
        this.setSpiritVisible(true);
        this.resetSpiritKinematicsAtSpawn();
        this.audio.playWaterTransform(false);
        this.spawnBurstWake(14, 3.8, 1.25, this.getActiveHoloHex());
        this.moveBannerText = 'Flight Mode Engaged';
        this.moveBannerTimer = 1.6;
      }
    }
    this.emitHudSnapshot();
  }

  public toggleOpenWorldMode(): void {
    // In Delivery Mode, NEVER bypass the 4-Domain Origami Morph system!
    if (this.mode === 'delivery' && this.phase === 'playing' && this.deliveryState) {
      this.triggerDeliveryContextMorph();
      return;
    }
    // In Free Roam / Journey, morphing ALSO requires 30 Skill Points earned via High Speed or Tricks!
    if (this.phase === 'playing') {
      if (!canAffordMorph(this.deliveryMorphState)) {
        const missing = Math.max(1, Math.ceil(MORPH_SKILL_COST - this.deliveryMorphState.skillPoints));
        this.moveBannerText = `Need ${missing} more SP · High Speed or Tricks to Morph`;
        this.moveBannerTimer = 1.65;
        this.emitHudSnapshot();
        return;
      }
      this.deliveryMorphState.skillPoints = Math.max(
        0,
        this.deliveryMorphState.skillPoints - MORPH_SKILL_COST,
      );
      const nextMode = this.openWorldMode === 'ride' ? 'fly' : 'ride';
      const posNow = this.getActivePlayerPose();
      const targetTerrain: MorphTerrain =
        nextMode === 'fly' ? 'air' : this.isHoverStyle() ? 'offroad' : 'road';
      this.getActiveMorphVfx().trigger(
        posNow.x,
        posNow.y,
        posNow.z,
        posNow.yaw,
        'great',
        targetTerrain,
      );
      this.audio.playOrigamiMorph('great');
    }
    this.setOpenWorldMode(this.openWorldMode === 'ride' ? 'fly' : 'ride');
  }

  private enterOpenWorldGroundVehicle(
    x: number,
    z: number,
    yaw: number,
    playFx: boolean,
  ): void {
    const useHover = this.isHoverStyle();
    this.setSpiritVisible(false);
    this.aiKartStates = [];
    this.aiKarts.forEach((k) => {
      k.root.visible = false;
    });

    this.hoverState = createInitialOpenWorldHoverboardState(
      x,
      z,
      yaw,
      this.sampleDrivableGroundHeight,
      this.activeRoadInkType,
    );
    this.kartState = createInitialOpenWorldCarState(x, z, yaw, this.sampleDrivableGroundHeight);
    this.lastLandingPreview = null;
    this.hoverJumpJustPressed = false;
    this.prevHoverFlipHold = false;
    this.kartSubmergeMorph = this.kartState.isSubmerged ? 1 : 0;
    this.prevKartSubmerged = this.kartState.isSubmerged;
    this.kartMorphPulse = 0;
    this.hoverSubmergeMorph = 0;
    this.prevHoverSubmerged = false;
    this.hoverMorphPulse = 0;

    const useMoto = !useHover && this.isActiveDeliveryMotorcycle();
    this.kart.root.visible = !useHover && !useMoto;
    this.kart.shadowDisc.visible = !useHover && !useMoto;
    this.motorcycleRig.setVisible(useMoto);
    this.setHoverboardVisible(useHover, true);
    this.landingRingVisual.group.visible = false;

    const anchorY = useHover ? this.hoverState.y : this.kartState.y;
    this.flight.x = x;
    this.flight.y = anchorY + 1.0;
    this.flight.z = z;
    this.flight.yaw = yaw;
    this.flight.isSwimming = false;
    this.flight.swimFactor = 0;

    if (useHover) {
      resetHoverboardTrails(this.hoverboardRig);
      updateHoverboardRig(
        this.hoverboardRig,
        {
          x: this.hoverState.x,
          y: this.hoverState.y,
          z: this.hoverState.z,
          yaw: this.hoverState.yaw,
          pitch: this.hoverState.pitch,
          roll: this.hoverState.roll,
          speed: this.hoverState.speed,
          vy: this.hoverState.vy,
          grounded: true,
          isFlipping: false,
          isFastDropping: false,
          isCrashing: false,
          crashTimer: 0,
          landingSquash: 0,
          hoverFloat: this.hoverState.hoverFloat,
          boostTimer: 0,
          roadColorHex: this.getActiveHoloHex(),
          submergeMorph: 0,
          morphPulse: 0,
          carveLean: 0,
          carveEnergy: 0,
          steerInput: 0,
          tuck: 0,
          dropCrouch: 0,
          throttleBoost: 0,
        },
        this.clock.elapsedTime,
      );
    } else if (useMoto) {
      this.motorcycleRig.update({
        x: this.kartState.x,
        y: this.kartState.y,
        z: this.kartState.z,
        yaw: this.kartState.yaw,
        pitch: this.kartState.pitch,
        roll: this.kartState.roll,
        steerAngle: 0,
        wheelAngle: 0,
        wheeliePitch: 0,
        speed: this.kartState.speed,
        boostTimer: 0,
        brakeIntensity: 0,
        elapsed: this.clock.elapsedTime,
        dt: 1 / 60,
        suspOffset: 0,
        squatPitch: 0,
        tuckFactor: 0,
        flowTier: 0,
      });
      this.motorcycleRig.root.updateMatrixWorld(true);
    } else {
      this.kart.root.position.set(this.kartState.x, this.kartState.y, this.kartState.z);
      this.kart.root.rotation.order = 'YXZ';
      this.kart.root.rotation.set(this.kartState.pitch, this.kartState.yaw, this.kartState.roll);
      this.kart.chassisGroup.position.y = 0.42;
      this.kart.chassisGroup.rotation.set(0, 0, 0);
      this.kart.driverGroup.rotation.set(0, 0, 0);
      this.kart.frontWheelSteerPivots[0].rotation.y = 0;
      this.kart.frontWheelSteerPivots[1].rotation.y = 0;
    }

    this.clearSkidmarks();
    this.kartCamYaw = yaw;
    this.kartCamPitch = useHover ? this.hoverState.pitch : this.kartState.pitch;
    this.kartCamDist = useHover ? 6.8 : 5.4;
    this.kartCamHeight = useHover ? 2.55 : 2.05;
    this.kartCamLookLat = 0;
    this.kartCamShake = 0;
    this.kartCamSpringOffset = 0;
    this.hoverCamRoll = 0;
    this.hoverCamLateral = 0;
    this.prevHoverCrashed = false;

    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const initCamX = x - fx * this.kartCamDist;
    const initCamZ = z - fz * this.kartCamDist;
    const initCamY = Math.max(
      anchorY + this.kartCamHeight,
      this.mapData.groundHeightAt(initCamX, initCamZ) + 1.4,
    );
    this.camPos.set(initCamX, initCamY, initCamZ);
    this.camLook.set(x + fx * 10, anchorY + 0.8, z + fz * 10);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (playFx) {
      this.audio.playWaterTransform(true);
      this.spawnBurstWake(16, 4.0, 1.3, this.getActiveHoloHex());
    }
    const riderLabel =
      this.loadout.rider === 'hoverboard'
        ? 'Hoverboard Open World · Space Jump/Flip'
        : this.loadout.rider === 'scifi-car'
          ? 'Hypercar Open World · WASD Drive · Space Drift'
          : 'Street Kart Open World · WASD Drive · Space Drift';
    this.moveBannerText = riderLabel;
    this.moveBannerTimer = 2.0;
  }

  public setGameMode(mode: GameMode): void {
    const prevMode = this.mode;
    this.mode = mode;

    if (this.phase === 'title') {
      this.journeyPropsGroup.visible =
        mode !== 'inkroad' && mode !== 'skyclimb' && mode !== 'delivery';
      this.deliveryBeacon.setActive(false);
      this.deliveryParcels.setVisible(false);
      this.deliveryTrafficScene.setVisible(false);
      this.deliveryAerialScene.setObstaclesVisible(false);
      this.deliveryAerialScene.updateDroneArc(false, null, 0, 0, 0, 0);
      this.deliveryPickupsScene?.setVisible(false);
      this.deliveryVfxScene?.setVisible(false);
      this.deliveryVfxScene?.setVisible(false);
      this.resetCourierVehicleCustomColors();
      this.motorcycleRig.setVisible(false);
      this.vehicleEvolutionRig.setVisible(false);
      this.inkRoadWorldGroup.visible = false;
      this.inkDeck.group.visible = false;
      this.inkBrushDropGroup.visible = false;
      this.streetSpraySmoke.points.visible = false;
      this.roadConstructionVfx.group.visible = false;
      this.kart.root.visible = false;
      this.kart.shadowDisc.visible = false;
      this.setHoverboardVisible(false);
      this.landingRingVisual.group.visible = false;
      this.aiKartStates = [];
      this.aiKarts.forEach((k) => {
        k.root.visible = false;
      });
      if (mode !== 'delivery') {
        this.clearProceduralMap();
      }
      if (mode === 'skyclimb') {
        this.ensureSkyClimbScenePreview();
        this.skyClimbScene?.setVisible(true);
      } else {
        this.skyClimbScene?.setVisible(false);
      }
      this.setSpiritVisible(true);
      this.gateVisuals.forEach((v, id) => {
        v.passed = this.journey.passedGateIds.includes(id);
        v.recommended = !this.journey.completed && id === this.journey.nextRecommendedGateId;
        this.refreshGateVisualColors(v);
      });
    } else if (prevMode !== mode && (mode === 'inkroad' || mode === 'skyclimb' || mode === 'delivery')) {
      if (mode !== 'delivery') {
        this.clearProceduralMap();
      }
      this.startNewFlight(mode, true);
      return;
    } else if (
      (prevMode === 'inkroad' || prevMode === 'skyclimb' || prevMode === 'delivery') &&
      mode !== 'inkroad' &&
      mode !== 'skyclimb' &&
      mode !== 'delivery'
    ) {
      this.clearProceduralMap();
      this.deliveryBeacon.setActive(false);
      this.deliveryParcels.setVisible(false);
      this.deliveryTrafficScene.setVisible(false);
      this.deliveryAerialScene.setObstaclesVisible(false);
      this.deliveryAerialScene.updateDroneArc(false, null, 0, 0, 0, 0);
      this.deliveryPickupsScene?.setVisible(false);
      this.resetCourierVehicleCustomColors();
      this.motorcycleRig.setVisible(false);
      this.vehicleEvolutionRig.setVisible(false);
      this.skyClimbScene?.setVisible(false);
      this.journeyPropsGroup.visible = true;
      this.inkRoadWorldGroup.visible = false;
      this.inkDeck.group.visible = false;
      this.inkBrushDropGroup.visible = false;
      this.streetSpraySmoke.points.visible = false;
      this.roadConstructionVfx.group.visible = false;
      this.kart.root.visible = false;
      this.kart.shadowDisc.visible = false;
      this.setHoverboardVisible(false);
      this.landingRingVisual.group.visible = false;
      this.aiKartStates = [];
      this.aiKarts.forEach((k) => {
        k.root.visible = false;
      });
      this.setSpiritVisible(true);
      this.startNewFlight(mode, true);
      return;
    } else {
      this.gateVisuals.forEach((v, id) => {
        v.passed = this.journey.passedGateIds.includes(id);
        v.recommended = !this.journey.completed && id === this.journey.nextRecommendedGateId;
        this.refreshGateVisualColors(v);
      });
    }
    this.emitHudSnapshot();
  }

  private ensureSkyClimbScenePreview(): void {
    if (!this.skyClimbScene) {
      this.skyClimbScene = createSkyClimbSceneController(
        this.renderer.capabilities.getMaxAnisotropy(),
        this.isSoftwareGl,
      );
      this.scene.add(this.skyClimbScene.root);
    }
    if (!this.skyClimbState) {
      const init = createInitialSkyClimbState(
        this.mapData.groundHeightAt,
        this.skyClimbSeed,
        this.skyClimbBestEver,
      );
      this.skyClimbState = init.skyState;
      this.skyClimbScene.addGeneratedBatch(
        init.skyState.cliffs,
        init.skyState.powerUps,
        init.skyState.draftRings,
      );
    }
  }

  private enterSkyClimbBirdVisual(): void {
    this.setHoverboardVisible(false);
    this.landingRingVisual.group.visible = false;
    if (this.droneRig) this.droneRig.group.visible = false;
    if (this.sciFiPlane) this.sciFiPlane.root.visible = false;
    if (this.classicPlane) this.classicPlane.root.visible = false;
    if (this.watercraft) this.watercraft.root.visible = false;
    this.spirit.root.visible = true;
    this.spirit.tailWorldRoot.visible = true;
    this.leftRibbon.mesh.visible = false;
    this.rightRibbon.mesh.visible = false;
    if (this.skyClimbState) {
      const b = this.skyClimbState.bird;
      this.flight.x = b.x;
      this.flight.y = b.y;
      this.flight.z = b.z;
      this.flight.yaw = b.yaw;
      this.flight.pitch = b.pitch;
      this.flight.roll = b.roll;
      this.flight.speed = b.speed;
      this.flight.isSwimming = false;
      this.flight.swimFactor = 0;
      this.resetSpiritKinematicsAtSpawn();
    }
  }

  private exitSkyClimbBirdVisual(): void {
    this.spirit.root.visible = false;
    this.spirit.tailWorldRoot.visible = false;
    if (this.droneRig) this.droneRig.group.visible = false;
    if (this.sciFiPlane) this.sciFiPlane.root.visible = false;
    if (this.classicPlane) this.classicPlane.root.visible = false;
    if (this.watercraft) this.watercraft.root.visible = false;
    this.setHoverboardVisible(true);
    resetHoverboardTrails(this.hoverboardRig);
  }

  private setupSkyClimb(): void {
    this.journeyPropsGroup.visible = false;
    this.inkRoadWorldGroup.visible = false;
    this.inkDeck.group.visible = false;
    this.inkBrushDropGroup.visible = false;
    resetStreetSpraySmokeSystem(this.streetSpraySmoke);
    this.streetSpraySmoke.points.visible = false;
    this.roadConstructionVfx.group.visible = false;
    this.kart.root.visible = false;
    this.kart.shadowDisc.visible = false;
    this.aiKartStates = [];
    this.aiKarts.forEach((k) => {
      k.root.visible = false;
    });
    this.setSpiritVisible(false);
    this.freeLookYawOffset = 0;
    this.freeLookPitchOffset = 0;
    this.freeLookHoldTimer = 0;

    if (this.skyClimbScene) {
      this.scene.remove(this.skyClimbScene.root);
      this.skyClimbScene.dispose();
      this.skyClimbScene = null;
    }
    this.skyClimbScene = createSkyClimbSceneController(
      this.renderer.capabilities.getMaxAnisotropy(),
      this.isSoftwareGl,
    );
    this.scene.add(this.skyClimbScene.root);
    this.skyClimbScene.setVisible(true);

    const init = createInitialSkyClimbState(
      this.mapData.groundHeightAt,
      this.skyClimbSeed,
      this.skyClimbBestEver,
    );
    this.skyClimbState = init.skyState;
    this.skyClimbScene.addGeneratedBatch(
      init.skyState.cliffs,
      init.skyState.powerUps,
      init.skyState.draftRings,
    );

    this.hoverState = createInitialOpenWorldHoverboardState(
      init.spawnX,
      init.spawnZ,
      init.spawnYaw,
      this.mapData.groundHeightAt,
      'speed',
    );
    this.hoverState.y = init.spawnY;
    this.prevHoverFlipHold = false;
    this.prevHoverSubmerged = false;
    this.hoverSubmergeMorph = 0;
    this.hoverMorphPulse = 0;
    this.prevHoverCrashed = false;
    this.setHoverboardVisible(true);
    resetHoverboardTrails(this.hoverboardRig);
    this.landingRingVisual.group.visible = false;

    this.flight.x = init.spawnX;
    this.flight.y = init.spawnY + 1.0;
    this.flight.z = init.spawnZ;
    this.flight.yaw = init.spawnYaw;
    this.flight.speed = 0;

    this.kartCamYaw = init.spawnYaw;
    this.kartCamDist = 6.4;
    this.kartCamHeight = 2.35;
    this.hoverCamLateral = 0;
    this.kartCamLookLat = 0;
    this.hoverCamRoll = 0;
    this.skyCamDip = 0;
    this.skyCamFovPunch = 0;
    this.camPos.set(init.spawnX, init.spawnY + 2.35, init.spawnZ + 6.4);
    this.camLook.set(init.spawnX, init.spawnY + 5.6, init.spawnZ - 26);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.moveBannerText = 'Infinite Sky Climb · Ride Up the Cliffs!';
    this.moveBannerTimer = 2.6;
  }

  public setTouchInput(steerX: number, steerY: number): void {
    this.touchSteerX = steerX;
    this.touchSteerY = steerY;
  }

  public setTouchControlsEnabled(enabled: boolean): void {
    this.touchControlsEnabled = enabled;
  }

  public setGyroInput(steerX: number, steerY: number): void {
    this.gyroSteerX = steerX;
    this.gyroSteerY = steerY;
  }

  public setTouchSurge(active: boolean): void {
    if (active && !this.touchSurge) {
      this.surgeJustPressed = true;
    }
    this.touchSurge = active;
  }

  public setTouchTuck(active: boolean): void {
    this.touchTuck = active;
  }

  public setTouchKartThrottle(active: boolean): void {
    this.touchKartThrottle = active;
  }

  public setTouchKartBrake(active: boolean): void {
    this.touchKartBrake = active;
  }

  public setTouchKartDrift(active: boolean): void {
    this.touchKartDrift = active;
  }

  public setTouchMotoWheelie(active: boolean): void {
    this.touchMotoWheelie = active;
  }

  public setTouchInkPaint(active: boolean): void {
    this.touchInkPaint = active;
    if (active) {
      this.toggleInkPainting();
    }
  }

  public setTouchFlyRoll(dir: -1 | 0 | 1): void {
    this.touchFlyRoll = dir;
  }

  public setTouchHoverJump(active: boolean): void {
    if (active && !this.touchHoverJump) {
      this.hoverJumpJustPressed = true;
    }
    this.touchHoverJump = active;
  }

  public setTouchHoverDrop(active: boolean): void {
    this.touchHoverDrop = active;
  }

  public setTouchHoverRoll(dir: -1 | 0 | 1): void {
    this.touchHoverRoll = dir;
  }

  public triggerSpiralRoll(dir?: -1 | 1): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    const resolvedDir =
      dir ?? (this.touchSteerX + this.gyroSteerX < -0.15 ? -1 : 1);
    if (resolvedDir < 0) {
      this.spiralLeftJustPressed = true;
    } else {
      this.spiralRightJustPressed = true;
    }
  }

  public setInvertPitch(invert: boolean): void {
    this.invertPitch = invert;
  }

  private refreshGateVisualColors(v: GateVisual): void {
    const isCel = this.isCelShaded();
    const celPal = getCelPalette(this.mapData.id);
    const theme = this.mapData.theme;
    const isGateMode = this.mode === 'journey';
    const innerMat = v.innerHalo.material as THREE.MeshBasicMaterial;
    if (v.passed) {
      v.haloMat.color.setHex(0xf6dfb8);
      v.haloMat.emissive.setHex(0xe8bc7a);
      v.haloMat.emissiveIntensity = isCel ? 0.95 : 0.65;
      innerMat.color.setHex(0xf9ebd0);
      innerMat.opacity = isCel ? 0.3 : 0.22;
    } else if (v.recommended && isGateMode) {
      const recCol = isCel ? celPal.gateRecommendedColor : theme.gateRecommendedColor;
      const recEm = isCel ? celPal.gateRecommendedColor : theme.gateRecommendedEmissive;
      v.haloMat.color.setHex(recCol);
      v.haloMat.emissive.setHex(recEm);
      v.haloMat.emissiveIntensity = isCel ? 1.15 : 0.85;
      innerMat.color.setHex(recCol);
      innerMat.opacity = isCel ? 0.36 : 0.28;
    } else {
      const idleCol = isCel ? celPal.gateIdleColor : theme.gateIdleColor;
      const idleEm = isCel ? celPal.gateIdleColor : theme.gateIdleEmissive;
      v.haloMat.color.setHex(idleCol);
      v.haloMat.emissive.setHex(idleEm);
      v.haloMat.emissiveIntensity = isCel ? 0.72 : 0.45;
      innerMat.color.setHex(idleCol);
      innerMat.opacity = isCel ? 0.2 : 0.14;
    }
  }

  private getCompositeInput(dt: number): FlightInput {
    let rawKbX = 0;
    let rawKbY = 0;
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) rawKbX -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) rawKbX += 1;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) rawKbY += 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) rawKbY -= 1;

    // Progressive keyboard ramp driven by FlightConfig so delicate micro-taps stay silky & accurate
    if (rawKbX !== 0) {
      const stepX = this.flightConfig.kbRampX * dt;
      if (this.kbSteerX < rawKbX) this.kbSteerX = Math.min(rawKbX, this.kbSteerX + stepX);
      else if (this.kbSteerX > rawKbX) this.kbSteerX = Math.max(rawKbX, this.kbSteerX - stepX);
    } else {
      this.kbSteerX = damp(this.kbSteerX, 0, 14.0, dt);
      if (Math.abs(this.kbSteerX) < 0.01) this.kbSteerX = 0;
    }

    if (rawKbY !== 0) {
      const stepY = this.flightConfig.kbRampY * dt;
      if (this.kbSteerY < rawKbY) this.kbSteerY = Math.min(rawKbY, this.kbSteerY + stepY);
      else if (this.kbSteerY > rawKbY) this.kbSteerY = Math.max(rawKbY, this.kbSteerY - stepY);
    } else {
      this.kbSteerY = damp(this.kbSteerY, 0, 16.0, dt);
      if (Math.abs(this.kbSteerY) < 0.01) this.kbSteerY = 0;
    }

    let steerX = this.touchSteerX + this.gyroSteerX + this.kbSteerX + this.gamepadSnap.moveX;
    let steerY = this.touchSteerY + this.gyroSteerY + this.kbSteerY + this.gamepadSnap.moveY;
    // Canvas touch/drag orbits camera free-look instead of steering the creature!

    if (this.invertPitch) {
      steerY = -steerY;
    }

    // Task 6 Bad Pickups: Glitch Orb inverts aerial left/right & up/down; EMP Shock disables surge/boost
    const deliveryMods = this.mode === 'delivery' && this.deliveryState ? this.deliveryPickupMods : null;
    if (deliveryMods?.invertControls) {
      steerX = -steerX;
      steerY = -steerY;
    }

    // Normal arcade plane controls:
    // - Left Stick X / A-D / Left-Right steer left & right WITH automatic wing banking & coordinated turn!
    // - L1 / R1 steer left & right WITH rotation/bank already built in (zero flat sideways slide on planes/watercraft).
    // - Left Stick Y / W-S / Up-Down pitch nose naturally; R2 / Space / A surge; L2 / Shift / B tuck/airbrake.
    const isDroneFlyer = this.loadout.flyer === 'drone';
    const isWatercraft = this.loadout.flyer === 'watercraft';
    const arcadeBankTurn = !isDroneFlyer;

    let rawBumperTurn = 0;
    if (this.gamepadSnap.leftBumperHeld) rawBumperTurn -= 1;
    if (this.gamepadSnap.rightBumperHeld) rawBumperTurn += 1;
    if (deliveryMods?.invertControls) rawBumperTurn = -rawBumperTurn;

    // Smooth responsive L1/R1 ramp: nose banks & rotates cleanly while forward momentum carries the flight path!
    const bumperRampRate = 4.2;
    if (rawBumperTurn !== 0) {
      const rampStep = bumperRampRate * dt;
      if (this.bumperSteerX < rawBumperTurn) {
        this.bumperSteerX = Math.min(rawBumperTurn, this.bumperSteerX + rampStep);
      } else if (this.bumperSteerX > rawBumperTurn) {
        this.bumperSteerX = Math.max(rawBumperTurn, this.bumperSteerX - rampStep);
      }
    } else {
      this.bumperSteerX = damp(this.bumperSteerX, 0, 8.8, dt);
      if (Math.abs(this.bumperSteerX) < 0.01) this.bumperSteerX = 0;
    }
    const bumperTurn = this.bumperSteerX;

    if (arcadeBankTurn) {
      steerX += bumperTurn * 0.85;
    }

    // In Ink Road drawing mode, Space/A/RT toggles painting ON/OFF instead of flapping!
    const inkDrawingMode = this.mode === 'inkroad' && this.inkStage === 'drawing';
    const rawSurge = inkDrawingMode
      ? this.touchSurge || this.gamepadSnap.leftTrigger > 0.35
      : this.touchSurge ||
        this.keysPressed.has('Space') ||
        this.gamepadSnap.primaryHeld ||
        this.gamepadSnap.rightTrigger > 0.2;
    const surge = deliveryMods?.boostDisabled ? false : rawSurge || Boolean(deliveryMods?.forceMaxSurge);
    const tuck =
      this.touchTuck ||
      this.keysPressed.has('ShiftLeft') ||
      this.keysPressed.has('ShiftRight') ||
      this.gamepadSnap.secondaryHeld ||
      this.gamepadSnap.leftTrigger > 0.25;

    // Drone keeps direct lateral strafe on L1/R1; planes & watercraft use L1/R1 for coordinated banked turns!
    const strafeX = isDroneFlyer ? bumperTurn : 0;

    // Optional manual Q/E roll nudge on Drone only (planes bank & auto-level naturally like standard arcade games!)
    let rollInput = -this.touchFlyRoll;
    if (this.keysPressed.has('KeyQ')) rollInput += 1;
    if (this.keysPressed.has('KeyE')) rollInput -= 1;
    rollInput = Math.max(-1, Math.min(1, rollInput));

    const surgeJustPressed =
      inkDrawingMode || deliveryMods?.boostDisabled
        ? false
        : this.surgeJustPressed || this.gamepadSnap.primaryJustPressed;
    const spiralLeft = inkDrawingMode ? false : this.spiralLeftJustPressed;
    const spiralRight = inkDrawingMode ? false : this.spiralRightJustPressed;
    this.surgeJustPressed = false;
    this.spiralLeftJustPressed = false;
    this.spiralRightJustPressed = false;

    return {
      steerX: Math.max(-1, Math.min(1, steerX)),
      steerY: Math.max(-1, Math.min(1, steerY)),
      surge,
      surgeJustPressed,
      tuck,
      rollInput,
      strafeX,
      spiralLeft,
      spiralRight,
      arcadeBankTurn,
      isWatercraft,
      flyerType: this.loadout.flyer,
    };
  }

  /**
   * Computes camera-relative XZ movement vector for Hoverboard direct joystick/keyboard/L1-R1 control.
   * Joystick & WASD/L1-R1 MOVE the board directly while heading yaw, lean & airborne alignment happen automatically!
   */
  private computeHoverboardDirectMove(invertControls: boolean): {
    directMoveX: number;
    directMoveZ: number;
    steerX: number;
  } {
    // Smooth progressive curve (gamepadSnap already has hardware deadzone applied, so avoid double-deadzone!)
    const shapeAxis = (raw: number, deadzone = 0.02, exponent = 1.68): number => {
      const abs = Math.abs(raw);
      if (abs <= deadzone) return 0;
      const norm = Math.min(1, (abs - deadzone) / (1 - deadzone));
      return Math.sign(raw) * Math.pow(norm, exponent);
    };

    const analogRight = shapeAxis(this.gamepadSnap.moveX, 0.015, 1.65);
    const touchRight = shapeAxis(this.touchSteerX + this.gyroSteerX, 0.06, 1.68);
    let localRight = analogRight + touchRight;
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) localRight -= 0.85;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) localRight += 0.85;
    if (this.gamepadSnap.leftBumperHeld) localRight -= 0.78;
    if (this.gamepadSnap.rightBumperHeld) localRight += 0.78;
    localRight = Math.max(-1, Math.min(1, localRight));

    let localFwd = shapeAxis(this.gamepadSnap.moveY, 0.015, 1.45);
    if (
      this.keysPressed.has('KeyW') ||
      this.keysPressed.has('ArrowUp') ||
      this.touchKartThrottle
    ) {
      localFwd += 1;
    }
    if (this.gamepadSnap.rightTrigger > 0.2) {
      localFwd += this.gamepadSnap.rightTrigger;
    }
    localFwd = Math.max(-1, Math.min(1, localFwd));

    if (invertControls) {
      localRight = -localRight;
      localFwd = -localFwd;
    }

    // While cruising forward without pushing back on the stick, gently blend forward momentum into
    // small lateral stick nudges so a light tap left/right curves smoothly instead of snapping 90° sideways!
    const currentSpeed = this.hoverState?.speed ?? 0;
    const lateralForVec =
      localFwd > 0.15
        ? localRight * 0.72
        : Math.abs(localRight) > 0.001 && localFwd >= -0.05 && currentSpeed > 2.5
          ? localRight * 0.78
          : localRight;
    const forwardForVec =
      Math.abs(localRight) > 0.001 && localFwd >= -0.05 && localFwd < 0.25 && currentSpeed > 2.5
        ? Math.max(localFwd, Math.min(0.85, currentSpeed / 14) * (1 - Math.abs(localRight) * 0.55))
        : localFwd;

    let cfx: number;
    let cfz: number;
    if (this.mode === 'inkroad' && this.inkTopDownCamEnabled) {
      const topYaw =
        (this.inkStage === 'racing' ? this.inkRaceTopDownYaw : this.inkTopDownYaw) +
        this.freeLookYawOffset;
      cfx = -Math.sin(topYaw);
      cfz = -Math.cos(topYaw);
    } else {
      this.camera.getWorldDirection(_vec3Anchor);
      cfx = _vec3Anchor.x;
      cfz = _vec3Anchor.z;
      const camLen = Math.hypot(cfx, cfz);
      if (camLen > 1e-4) {
        cfx /= camLen;
        cfz /= camLen;
      } else {
        const fallbackYaw = this.hoverState?.yaw ?? this.flight.yaw;
        cfx = -Math.sin(fallbackYaw);
        cfz = -Math.cos(fallbackYaw);
      }
    }
    // Right-hand XZ perpendicular to forward (fx, 0, fz) x (0, 1, 0) = (-fz, 0, fx)
    const crx = -cfz;
    const crz = cfx;

    let directMoveX = cfx * forwardForVec + crx * lateralForVec;
    let directMoveZ = cfz * forwardForVec + crz * lateralForVec;
    const moveMag = Math.hypot(directMoveX, directMoveZ);
    if (moveMag > 1) {
      directMoveX /= moveMag;
      directMoveZ /= moveMag;
    }

    return {
      directMoveX,
      directMoveZ,
      steerX: localRight,
    };
  }

  private scheduleNextFrame(): void {
    if (this.isWebGlContextLost()) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.isWebGlContextLost()) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 90);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const startMs = performance.now();
    const poll = () => {
      if (this.isWebGlContextLost()) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED && performance.now() - startMs < 5000) {
        this.frameId = window.setTimeout(poll, 16);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 90);
      }
    };
    this.frameId = window.setTimeout(poll, 16);
  }

  private tick(): void {
    if (this.isWebGlContextLost()) return;
    if (this.inspectFreeze) {
      this.frameId = window.setTimeout(() => this.tick(), 120);
      return;
    }

    const rawDt = this.clock.getDelta();
    const clampedDt = Math.min(Math.max(rawDt, 0.001), 0.05);
    let dt = clampedDt;
    if (this.deliveryMorphHitstopTimer > 0) {
      this.deliveryMorphHitstopTimer = Math.max(0, this.deliveryMorphHitstopTimer - clampedDt);
      dt = clampedDt * 0.16;
    }
    const elapsed = this.clock.elapsedTime;

    // Poll HTML5 Gamepad API every frame (supports Xbox, DualSense/DualShock, Switch Pro & standard controllers)
    this.gamepadSnap = pollBrowserGamepad(this.gamepadSnap);
    if (this.gamepadSnap.connected !== this.lastGamepadConnected) {
      this.lastGamepadConnected = this.gamepadSnap.connected;
      this.emitHudSnapshot();
    }
    if (this.gamepadSnap.startJustPressed) {
      if (this.phase === 'title') {
        this.startNewFlight();
      } else if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.resumeFlight();
      }
    }
    if (this.phase === 'playing' && this.gamepadSnap.connected) {
      // Right stick smoothly orbits camera free-look while flying/drawing (unclamped 360° — never stalls at 180°!)
      const isActiveHoverboard =
        (this.mode === 'inkroad' && this.inkStage === 'racing' && this.isHoverStyle()) ||
        (this.mode === 'skyclimb' && !this.skyClimbState?.bird.active) ||
        (this.mode !== 'inkroad' && this.mode !== 'skyclimb' && this.openWorldMode === 'ride' && this.isHoverStyle());
      if (Math.abs(this.gamepadSnap.lookX) > 0.05 || Math.abs(this.gamepadSnap.lookY) > 0.05) {
        if (!isActiveHoverboard) {
          this.freeLookYawOffset = wrapAngleRad(
            this.freeLookYawOffset - this.gamepadSnap.lookX * 2.4 * dt,
          );
          this.freeLookPitchOffset = Math.max(
            -0.52,
            Math.min(0.62, this.freeLookPitchOffset + this.gamepadSnap.lookY * 1.6 * dt),
          );
          this.freeLookHoldTimer = 0.7;
        }
      }
      if (this.mode === 'inkroad' && this.inkStage === 'drawing') {
        if (this.gamepadSnap.primaryJustPressed || this.gamepadSnap.rightTriggerJustPressed) {
          this.toggleInkPainting();
        }
        if (this.isMultiColorHoloRoad() && this.gamepadSnap.xJustPressed) {
          this.cycleActiveRoadInkType(1);
        }
        if (this.gamepadSnap.yJustPressed) {
          this.rewindInkRoadAction();
        }
      } else if (this.mode === 'delivery' && this.gamepadSnap.yJustPressed) {
        // Triangle / Y on controller triggers the real 4-Domain Origami Morph (spends SP, plays VFX, zero teleport!)
        this.triggerDeliveryContextMorph();
      } else if (this.mode !== 'inkroad' && this.mode !== 'skyclimb' && this.gamepadSnap.yJustPressed) {
        this.toggleOpenWorldMode();
      }
    }

    // Update animated gameplay shaders (wind currents, lagoon drafts & thermals)
    this.terrainShaderTime.value = elapsed;
    for (let i = 0; i < this.foliageTimeUniforms.length; i++) {
      this.foliageTimeUniforms[i].value = elapsed;
    }
    for (let i = 0; i < this.windStreamMaterials.length; i++) {
      this.windStreamMaterials[i].uniforms.uTime.value = elapsed;
    }
    for (let i = 0; i < this.thermalMaterials.length; i++) {
      this.thermalMaterials[i].uniforms.uTime.value = elapsed;
    }
    for (let i = 0; i < this.thermalGroups.length; i++) {
      this.thermalGroups[i].rotation.y += dt * 0.42;
    }
    for (let i = 0; i < this.lagoonDraftMaterials.length; i++) {
      this.lagoonDraftMaterials[i].uniforms.uTime.value = elapsed;
    }
    for (let i = 0; i < this.lagoonDraftGroups.length; i++) {
      this.lagoonDraftGroups[i].rotation.y -= dt * 0.35;
    }

    // Rotate gate halos & counter-rotate inner veils smoothly
    const isGateMode = this.mode === 'journey';
    const isCel = this.isCelShaded();
    this.gateVisuals.forEach((v) => {
      v.haloRing.rotation.z += dt * (v.recommended ? 0.95 : 0.42);
      v.innerHalo.rotation.z -= dt * (v.recommended ? 0.65 : 0.25);
      if (v.recommended && !v.passed && isGateMode) {
        v.haloMat.emissiveIntensity = (isCel ? 1.05 : 0.8) + Math.sin(elapsed * 2.8) * 0.16;
      }
      if (Math.abs(v.pulseScale - 1.0) > 0.002) {
        v.pulseScale = damp(v.pulseScale, 1.0, 5.2, dt);
        v.group.scale.setScalar(v.pulseScale);
      }
    });

    // Gentle floating bob + shimmer rotation for Breeze Rings
    for (let i = 0; i < this.breezeRingVisuals.length; i++) {
      const rv = this.breezeRingVisuals[i];
      rv.innerRing.rotation.z -= dt * 1.1;
      rv.group.position.y = rv.baseY + Math.sin(elapsed * 1.5 + i * 0.8) * 0.28;
      if (Math.abs(rv.pulseScale - 1.0) > 0.002) {
        rv.pulseScale = damp(rv.pulseScale, 1.0, 5.5, dt);
        rv.group.scale.setScalar(rv.pulseScale);
      }
      const onCooldown = this.breezeRingCooldowns[i] > 0;
      rv.ringMat.opacity = damp(rv.ringMat.opacity, onCooldown ? 0.34 : 0.86, 6.0, dt);
      rv.veilMat.opacity = damp(rv.veilMat.opacity, onCooldown ? 0.04 : 0.14, 6.0, dt);
    }

    if (this.garageShowcaseActive) {
      this.updateGarageShowcase(dt, elapsed);
      this.audio.updateFlightSound(0, 0, false);
      this.audio.updateKartSound(null);
    } else if (this.phase === 'title') {
      this.updateTitleTour(dt, elapsed);
      this.audio.updateFlightSound(0, 0, false);
      this.audio.updateKartSound(null);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt, elapsed);
    } else {
      // Paused or gameover: quiet audio, keep ambient petals gently floating
      this.audio.updateFlightSound(0, 0, false);
      this.audio.updateKartSound(null);
    }

    if (this.inkDeck?.drawRibbonMat?.uniforms?.uTime) {
      this.inkDeck.drawRibbonMat.uniforms.uTime.value = elapsed;
    }

    const activeHover =
      ((this.mode === 'inkroad' && this.inkStage === 'racing') || this.isOpenWorldRiding()) &&
      this.isHoverStyle() &&
      this.hoverState;
    const activeKart =
      ((this.mode === 'inkroad' && this.inkStage === 'racing') || this.isOpenWorldRiding()) &&
      !this.isHoverStyle() &&
      this.kartState;
    const activeRiderY = activeHover ? activeHover.y : activeKart ? activeKart.y : this.flight.y;
    const isSubmergedPlay =
      this.phase === 'playing' &&
      (this.flight.isSwimming ||
        Boolean((activeKart || activeHover) && (activeRiderY < WATER_LEVEL || this.camera.position.y < WATER_LEVEL)));
    this.audio.updateMusicMood(this.phase === 'playing', isSubmergedPlay, this.isHologramStyle());

    const focusX = activeHover ? activeHover.x : activeKart ? activeKart.x : this.flight.x;
    const focusY = activeHover ? activeHover.y : activeKart ? activeKart.y : this.flight.y;
    const focusZ = activeHover ? activeHover.z : activeKart ? activeKart.z : this.flight.z;

    // Drive either the active Procedural Bizarre Morph World OR the Autumn Glade world
    if (this.activeProceduralMap && this.proceduralWorldScene) {
      this.proceduralWorldScene.update(dt, elapsed);
      this.myMap.atmosphere.update(dt, elapsed, this.camera.position);
      this.myMap.atmosphere.getSunDirection(this.sunDirection);
      this.myMap.atmosphere.setShadowCenter(focusX, focusZ, 64);
    } else {
      this.myMap.update(dt, elapsed, this.camera.position, focusX, focusZ);
    }

    // Serene underwater lagoon fog tinting ONLY while submerged; restore MyMap fog on surfacing
    const camSubmerged = isSubmergedPlay
      ? Math.max(0, Math.min(1, (WATER_LEVEL - Math.min(this.camera.position.y, activeKart || activeHover ? activeRiderY : this.camera.position.y)) * 1.45))
      : 0;
    if (this.scene.fog instanceof THREE.FogExp2) {
      if (camSubmerged > 0.01) {
        if (!this.wasSubmerged) {
          this.savedFogColor.copy(this.scene.fog.color);
          this.savedFogDensity = this.scene.fog.density;
          this.wasSubmerged = true;
        }
        _fogColorB.setHex(0x166e6e);
        _fogColorA.copy(this.savedFogColor).lerp(_fogColorB, camSubmerged);
        this.scene.fog.color.copy(_fogColorA);
        this.scene.fog.density = this.savedFogDensity + camSubmerged * 0.0055;
      } else if (this.wasSubmerged) {
        this.scene.fog.color.copy(this.savedFogColor);
        this.scene.fog.density = this.savedFogDensity;
        this.wasSubmerged = false;
      }
    }

    const boostActive = activeKart
      ? activeKart.boostTimer > 0
      : this.flight.surgeFactor > 0.35 || this.flight.windStreamFactor > 0.35;
    const boostMix = activeKart
      ? Math.min(1, activeKart.boostTimer * 1.4 + this.inkBoostGlow)
      : Math.min(1, Math.max(this.flight.surgeFactor, this.flight.windStreamFactor, this.flight.flapIntensity * 0.75));
    this.heroLight.position.set(focusX, focusY + 1.1, focusZ);
    this.heroLight.color.setHex(
      camSubmerged > 0.25
        ? 0x6ef2ff
        : boostActive
          ? 0x7efae6
          : 0xfff0b8,
    );
    this.heroLight.intensity = damp(
      this.heroLight.intensity,
      0.28 + boostMix * 0.95 + camSubmerged * 0.75,
      8.0,
      dt,
    );

    this.updateParticles(dt, elapsed);
    if (this.isWebGlContextLost()) return;
    this.myMap.render();

    if (this.phase === 'playing' && elapsed - this.lastHudEmit > 0.2) {
      this.lastHudEmit = elapsed;
      this.emitHudSnapshot();
    }

    this.scheduleNextFrame();
  }

  private updateTitleTour(dt: number, elapsed: number): void {
    if (this.garageShowcaseActive) {
      this.updateGarageShowcase(dt, elapsed);
      return;
    }
    this.titleOrbitAngle += dt * 0.16;
    // Graceful figure-eight flight over MyMap's Crimson Maple Trail, Wooden Bridge & Stone Archway
    const cx = 10;
    const cz = -6;
    const rx = 11;
    const rz = 9;
    const nextX = cx + Math.sin(this.titleOrbitAngle) * rx;
    const nextZ = cz + Math.sin(this.titleOrbitAngle * 2) * rz * 0.55;
    const nextY = 14.8 + Math.sin(elapsed * 0.85) * 1.15;

    const dx = nextX - this.flight.x;
    const dz = nextZ - this.flight.z;
    const dy = nextY - this.flight.y;
    const teleported = dx * dx + dy * dy + dz * dz > 64;
    const horiz = Math.hypot(dx, dz);

    this.flight.x = nextX;
    this.flight.y = nextY;
    this.flight.z = nextZ;
    if (horiz > 0.001) {
      this.flight.yaw = Math.atan2(-dx, -dz);
      this.flight.pitch = Math.atan2(dy, horiz);
    }
    this.flight.roll = Math.cos(this.titleOrbitAngle) * 0.28;
    this.flight.headLookYaw = -this.flight.roll * 0.28;
    this.flight.headLookPitch = Math.sin(elapsed * 0.85) * 0.06;
    this.flight.tailPhase += dt * 4.8;
    this.flight.wingSpread = 0.92 + Math.sin(elapsed * 1.4) * 0.08;

    if (teleported) {
      this.resetSpiritKinematicsAtSpawn();
    }
    this.syncSpiritVisual(elapsed, dt);

    if (this.mode === 'skyclimb') {
      // Dramatic open-air Sky Climb vista high above ground trees/bridges looking upward toward the cliffs & sky vortex
      if (this.skyClimbState && this.skyClimbScene) {
        this.skyClimbScene.syncFromState(this.skyClimbState, 32, elapsed, dt);
      }
      const vistaAngle = Math.sin(this.titleOrbitAngle * 0.4) * 0.24;
      _camTargetPos.set(
        4 + Math.sin(vistaAngle) * 14,
        34 + Math.sin(elapsed * 0.35) * 1.4,
        42 + Math.cos(vistaAngle) * 6,
      );
      if (this.camera.position.distanceToSquared(_camTargetPos) > 400) {
        this.camera.position.copy(_camTargetPos);
      } else {
        this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.2 * dt));
      }
      _camLookAtPos.set(-4, 54, -56);
      this.camera.lookAt(_camLookAtPos);
      return;
    }

    if (this.mode === 'delivery' && this.activeProceduralMap) {
      // Sweeping diorama vista across the active Procedural Bizarre Morph Realm — elevated cleanly above foreground
      // pillars to showcase curved highways, hero surreal megastructure, floating sky islands, launch ramps & water!
      const pMap = this.activeProceduralMap;
      const orbitA = this.titleOrbitAngle * 0.38;
      const vistaX = -26 + Math.sin(orbitA) * 26;
      const vistaZ = 72 + Math.cos(orbitA) * 18;
      const groundUnderCam = pMap.groundHeightAt(vistaX, vistaZ);
      const vistaY = Math.max(groundUnderCam + 24, 30) + Math.sin(elapsed * 0.4) * 1.2;
      _camTargetPos.set(vistaX, vistaY, vistaZ);
      if (this.camera.position.distanceToSquared(_camTargetPos) > 1600) {
        this.camera.position.copy(_camTargetPos);
      } else {
        this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.4 * dt));
      }
      // Shift look target left so the surreal landmarks & floating islands frame heroically in the open right 60%
      _camLookAtPos.set(-18, 8.5, -18);
      this.camera.lookAt(_camLookAtPos);
      return;
    }

    if (this.mode === 'inkroad' && this.inkTopDownCamEnabled && this.inkLevel) {
      // Serene 3/4 Elevated Puzzle Diorama preview over Start -> Rings -> Pillars
      const vistaAngle = Math.sin(this.titleOrbitAngle * 0.28) * 0.16;
      const baseYaw = this.inkLevel.start.yaw + vistaAngle;
      const backX = Math.sin(baseYaw);
      const backZ = Math.cos(baseYaw);
      const midX = (this.inkLevel.start.x + this.inkLevel.finish.x) * 0.35 + this.inkLevel.start.x * 0.65;
      const midZ = (this.inkLevel.start.z + this.inkLevel.finish.z) * 0.35 + this.inkLevel.start.z * 0.65;
      _camTargetPos.set(
        midX + backX * 54,
        38 + Math.sin(elapsed * 0.35) * 0.9,
        midZ + backZ * 54,
      );
      if (this.camera.position.distanceToSquared(_camTargetPos) > 2500) {
        this.camera.position.copy(_camTargetPos);
      } else {
        this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.0 * dt));
      }
      _camLookAtPos.set(midX - backX * 14, 11, midZ - backZ * 14);
      this.camera.lookAt(_camLookAtPos);
      return;
    }

    // Elevated panoramic Crimson Maple Trail overlook keeping the left title card clean & uncluttered
    const camAngle = 0.14 + Math.sin(this.titleOrbitAngle * 0.35) * 0.12;
    _camTargetPos.set(
      6 + Math.sin(camAngle) * 9,
      18.6 + Math.sin(elapsed * 0.38) * 0.85,
      36 + Math.cos(camAngle) * 5,
    );
    this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.0 * dt));
    _camLookAtPos.set(-10 + this.flight.x * 0.28, 10.6, -24);
    this.camera.lookAt(_camLookAtPos);
  }

  private enterInkRacingStage(playChime = true): void {
    if (!this.inkDraw || this.inkDraw.nodes.length < 2) return;
    if (this.inkRaceNodes.length < 2) {
      this.inkRaceNodes = smoothRoadNodesForRacing(this.inkDraw.nodes);
    }
    syncInkHighwayGeometry(
      this.inkDeck,
      this.inkRaceNodes,
      ROAD_HALF_WIDTH,
      ROAD_CURB_WIDTH,
      this.mapData.theme.isMeadowNature,
      this.guardrailsEnabled,
    );
    this.inkDeck.group.visible = true;
    this.inkBrushDropGroup.visible = false;
    this.streetSpraySmoke.points.visible = false;
    resetStreetSpraySmokeSystem(this.streetSpraySmoke);
    this.roadConstructionVfx.group.visible = false;
    this.inkDeck.highwayMesh.visible = true;
    this.inkDeck.guardrailMesh.visible = this.guardrailsEnabled;
    this.inkStage = 'racing';
    this.lastInkStatusKey = '';
    this.kartState = createInitialKartState(this.inkRaceNodes);
    this.hoverState = createInitialHoverboardState(this.inkRaceNodes);
    this.lastLandingPreview = null;
    this.hoverJumpJustPressed = false;
    this.prevHoverFlipHold = false;
    this.kartSubmergeMorph = this.kartState.y < WATER_LEVEL ? 1 : 0;
    this.prevKartSubmerged = this.kartSubmergeMorph > 0.5;
    this.kartMorphPulse = 0;
    this.hoverSubmergeMorph = this.hoverState.y < WATER_LEVEL ? 1 : 0;
    this.prevHoverSubmerged = this.hoverSubmergeMorph > 0.5;
    this.hoverMorphPulse = 0;
    this.aiKartSubmergeMorphs = [0, 0];

    const useHover = this.isHoverStyle();
    if (!useHover && this.aiRacersEnabled) {
      this.aiKartStates = createInitialAiKarts(this.inkRaceNodes, 0);
      for (let i = 0; i < this.aiKarts.length; i++) {
        const rig = this.aiKarts[i];
        const st = this.aiKartStates[i];
        if (st) {
          rig.root.visible = true;
          rig.shadowDisc.visible = true;
          rig.root.position.set(st.x, st.y, st.z);
          rig.root.rotation.order = 'YXZ';
          rig.root.rotation.set(st.pitch, st.yaw, st.roll);
          rig.chassisGroup.position.y = 0.42;
          rig.chassisGroup.rotation.set(0, 0, 0);
          rig.driverGroup.rotation.set(0, 0, 0);
        } else {
          rig.root.visible = false;
        }
      }
    } else {
      this.aiKartStates = [];
      this.aiKarts.forEach((k) => {
        k.root.visible = false;
      });
    }

    // Clear residual flight mist/fog factors so racing view is crisp
    this.flight.cloudFactor = 0;
    this.flight.skimIntensity = 0;
    this.flight.windStreamFactor = 0;
    this.flight.thermalFactor = 0;

    this.setSpiritVisible(false);
    this.kart.root.visible = !useHover;
    this.kart.shadowDisc.visible = !useHover;
    this.setHoverboardVisible(useHover, true);
    this.landingRingVisual.group.visible = false;

    if (useHover && this.hoverState) {
      resetHoverboardTrails(this.hoverboardRig);
      const roadColorHex = ROAD_INK_TYPE_META[this.hoverState.currentRoadType].colorHex;
      updateHoverboardRig(
        this.hoverboardRig,
        {
          x: this.hoverState.x,
          y: this.hoverState.y,
          z: this.hoverState.z,
          yaw: this.hoverState.yaw,
          pitch: this.hoverState.pitch,
          roll: this.hoverState.roll,
          speed: this.hoverState.speed,
          vy: this.hoverState.vy,
          grounded: true,
          isFlipping: false,
          isFastDropping: false,
          isCrashing: false,
          crashTimer: 0,
          landingSquash: 0,
          hoverFloat: this.hoverState.hoverFloat,
          boostTimer: 0,
          roadColorHex,
          submergeMorph: this.hoverSubmergeMorph,
          morphPulse: 0,
          carveLean: 0,
          carveEnergy: 0,
          steerInput: 0,
          tuck: 0,
          dropCrouch: 0,
          throttleBoost: 0,
        },
        this.clock.elapsedTime,
      );
    }

    this.kart.root.position.set(this.kartState.x, this.kartState.y, this.kartState.z);
    this.kart.root.rotation.order = 'YXZ';
    this.kart.root.rotation.set(this.kartState.pitch, this.kartState.yaw, this.kartState.roll);
    this.kart.chassisGroup.position.y = 0.42;
    this.kart.chassisGroup.rotation.set(0, 0, 0);
    this.kart.driverGroup.rotation.set(0, 0, 0);
    this.kart.frontWheelSteerPivots[0].rotation.y = 0;
    this.kart.frontWheelSteerPivots[1].rotation.y = 0;
    this.kart.brakeLightsMat.emissiveIntensity = 0.35;
    this.kart.exhaustMat.opacity = 0;
    this.kart.exhaustInnerMat.opacity = 0;

    // Clear old skidmarks and initialize AAA velocity-coupled chase camera state
    this.clearSkidmarks();
    this.kart.activeWingPivot.rotation.x = 0;
    this.kart.brakeDiscMat.emissiveIntensity = 0;
    this.kartCamYaw = this.kartState.yaw;
    this.kartCamPitch = this.kartState.pitch;
    this.kartCamDist = useHover ? 7.2 : 5.25;
    this.kartCamHeight = useHover ? 2.65 : 1.98;
    this.kartCamLookLat = 0;
    this.kartCamShake = 0;
    this.kartCamSpringOffset = 0;
    this.hoverCamRoll = 0;
    this.hoverCamLateral = 0;
    this.prevHoverCrashed = false;
    this.lastMinimapRender = -1;
    this.inkRaceTopDownYaw = this.kartState.yaw;

    const fx = -Math.sin(this.kartState.yaw);
    const fz = -Math.cos(this.kartState.yaw);
    if (this.inkTopDownCamEnabled) {
      const groundUnder = this.mapData.groundHeightAt(this.kartState.x - fx * 38, this.kartState.z - fz * 38);
      this.camPos.set(
        this.kartState.x - fx * 38,
        Math.max(this.kartState.y + 24, groundUnder + 16, WATER_LEVEL + 14),
        this.kartState.z - fz * 38,
      );
      this.camLook.set(this.kartState.x + fx * 7, this.kartState.y + 0.5, this.kartState.z + fz * 7);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
    } else {
      this.camPos.set(
        this.kartState.x - fx * this.kartCamDist,
        this.kartState.y + this.kartCamHeight,
        this.kartState.z - fz * this.kartCamDist,
      );
      this.camLook.set(
        this.kartState.x + fx * 9.0,
        this.kartState.y + 0.58,
        this.kartState.z + fz * 9.0,
      );
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    }

    if (playChime) {
      this.audio.playCompletionChord();
      this.spawnBurstWake(18, 4.4, 1.5, 0x2cf2d2);
    }
    this.moveBannerText = useHover ? 'Carve · Space Jump & Flip!' : 'Steer & Drift!';
    this.moveBannerTimer = 2.4;
    this.emitHudSnapshot();
  }

  private updateInkRoadProps(elapsed: number, dt: number): void {
    if (!this.inkLevel) return;
    const finishUnlocked =
      this.inkStage === 'racing' ||
      (this.inkDraw ? isInkFinishUnlocked(this.inkLevel, this.inkDraw) : false);
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;

    const pulseBeacon = (
      beacon: XRayBeaconHandle | undefined,
      wx: number,
      wy: number,
      wz: number,
      visible: boolean,
      phase: number,
      isFinish = false,
    ) => {
      if (!beacon) return;
      beacon.group.visible = visible;
      if (!visible) return;
      const dist = Math.hypot(wx - camX, wy - camY, wz - camZ);
      const distScale = Math.max(0.75, Math.min(3.4, dist / 65));
      const pulse = 1 + Math.sin(elapsed * (isFinish ? 4.4 : 3.6) + phase) * 0.14;
      const s = beacon.baseScale * distScale * pulse;
      beacon.sprite.scale.set(s, s, 1);
      beacon.spriteMat.opacity = (isFinish ? 0.9 : 0.78) + Math.sin(elapsed * 4.0 + phase) * 0.12;
      beacon.xrayRingMat.opacity = (isFinish ? 0.56 : 0.42) + Math.sin(elapsed * 3.2 + phase) * 0.12;
    };

    for (let i = 0; i < this.inkKeystoneVisuals.length; i++) {
      const { data, visual } = this.inkKeystoneVisuals[i];
      visual.crystal.rotation.y += dt * (data.collected ? 0.65 : 1.75);
      const torusR = Math.max(5.6, data.radius * 0.9);
      visual.crystal.position.y = torusR + 1.55 + Math.sin(elapsed * 2.4 + i) * 0.36;
      visual.ring.rotation.z += dt * (data.collected ? 0.7 : 1.35);
      if (data.collected) {
        visual.crystalMat.color.setHex(0x6de8c8);
        visual.crystalMat.emissive.setHex(0x2da88a);
        visual.crystalMat.emissiveIntensity = 0.55;
        visual.ringMat.color.setHex(0x6de8c8);
        visual.ringMat.emissive.setHex(0x2da88a);
        visual.ringMat.emissiveIntensity = 0.62;
        visual.veilMat.color.setHex(0x9ff5df);
        visual.veilMat.opacity = 0.28;
        pulseBeacon(visual.xrayBeacon, data.x, data.y, data.z, false, i);
      } else {
        const pulse = 0.95 + Math.sin(elapsed * 3.4 + i) * 0.22;
        visual.crystalMat.color.setHex(0xffd65c);
        visual.crystalMat.emissive.setHex(0xf59e0b);
        visual.crystalMat.emissiveIntensity = pulse;
        visual.ringMat.color.setHex(0xffdf6b);
        visual.ringMat.emissive.setHex(0xf59e0b);
        visual.ringMat.emissiveIntensity = pulse;
        visual.veilMat.color.setHex(0xffe8ad);
        visual.veilMat.opacity = 0.20 + Math.sin(elapsed * 3.2 + i) * 0.05;
        pulseBeacon(
          visual.xrayBeacon,
          data.x,
          data.y,
          data.z,
          this.inkStage === 'drawing',
          i * 1.1,
        );
      }
    }
    for (let i = 0; i < this.inkOrbVisuals.length; i++) {
      const { data, group } = this.inkOrbVisuals[i];
      group.visible = this.inkStage === 'drawing' && !data.collected;
      if (group.visible) {
        group.rotation.y += dt * 1.9;
        group.position.y = data.y + Math.sin(elapsed * 2.8 + i * 1.4) * 0.48;
      }
    }
    for (let i = 0; i < this.inkBoostVisuals.length; i++) {
      const { data, group } = this.inkBoostVisuals[i];
      const isGoldenChaos = data.modifierType === 'golden-chaos';
      group.rotation.z += dt * (isGoldenChaos ? 1.45 : 1.05);
      const pulse = 1 + Math.sin(elapsed * (isGoldenChaos ? 5.2 : 4.0) + i * 0.9) * (isGoldenChaos ? 0.08 : 0.05);
      group.scale.setScalar(pulse);
      const ringMat = group.userData.ringMat as THREE.MeshStandardMaterial | undefined;
      if (ringMat) {
        ringMat.emissiveIntensity =
          (isGoldenChaos ? 1.55 : 1.05) + Math.sin(elapsed * 4.8 + i) * (isGoldenChaos ? 0.42 : 0.28);
      }
      const chaosHaloA = group.userData.chaosHaloA as THREE.Mesh | undefined;
      const chaosHaloB = group.userData.chaosHaloB as THREE.Mesh | undefined;
      if (chaosHaloA) {
        chaosHaloA.rotation.x += dt * 1.9;
        chaosHaloA.rotation.y += dt * 1.3;
      }
      if (chaosHaloB) {
        chaosHaloB.rotation.x -= dt * 1.4;
        chaosHaloB.rotation.y -= dt * 2.1;
      }
      const beacon = group.userData.xrayBeacon as XRayBeaconHandle | undefined;
      pulseBeacon(beacon, data.x, data.y, data.z, this.inkStage === 'drawing', i * 1.7 + 0.5);
    }
    if (this.inkStartPadMesh) {
      this.inkStartPadMesh.visible = this.inkStage === 'drawing';
    }
    if (this.inkFinishArchGroup) {
      // Finish Arch stays COMPLETELY HIDDEN until all required Ink Rings & the level road rule are satisfied!
      this.inkFinishArchGroup.visible = finishUnlocked;
      if (finishUnlocked) {
        const s = 1 + Math.sin(elapsed * 3.8) * 0.055;
        this.inkFinishArchGroup.scale.setScalar(s);
        const crown = this.inkFinishArchGroup.userData.crown as THREE.Mesh | undefined;
        const veilMat = this.inkFinishArchGroup.userData.veilMat as THREE.MeshBasicMaterial | undefined;
        if (crown) {
          crown.rotation.z -= dt * 1.25;
        }
        if (veilMat) {
          veilMat.opacity = 0.26 + Math.sin(elapsed * 3.8) * 0.08;
        }
        const fBeacon = this.inkFinishArchGroup.userData.xrayBeacon as XRayBeaconHandle | undefined;
        pulseBeacon(
          fBeacon,
          this.inkLevel.finish.x,
          this.inkLevel.finish.y,
          this.inkLevel.finish.z,
          true,
          0,
          true,
        );
      }
    }
    for (let i = 0; i < this.inkObstacleGroups.length; i++) {
      const obGrp = this.inkObstacleGroups[i];
      const apex = obGrp.userData.apexCrystal as THREE.Mesh | undefined;
      const apexBaseY = (obGrp.userData.apexBaseY as number | undefined) ?? 12;
      const halo = obGrp.userData.halo as THREE.Mesh | undefined;
      const upperHalo = obGrp.userData.upperHalo as THREE.Mesh | undefined;
      if (apex) {
        apex.rotation.y += dt * 1.45;
        apex.position.y = apexBaseY + Math.sin(elapsed * 2.2 + i * 1.3) * 0.55;
      }
      if (halo) {
        halo.rotation.z += dt * 0.85;
      }
      if (upperHalo) {
        upperHalo.rotation.z -= dt * 1.25;
      }
    }
  }

  private renderInkMinimap(): void {
    const canvas = this.liveRefs.minimapCanvasEl;
    if (!canvas || !this.inkLevel || !this.inkDraw) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Soft radar background
    ctx.fillStyle = 'rgba(237, 245, 252, 0.96)';
    ctx.fillRect(0, 0, w, h);

    const { minX, maxX, minZ, maxZ } = this.inkBounds;
    const pad = 12;
    const drawSize = Math.min(w, h) - pad * 2;
    const span = Math.max(1, maxX - minX, maxZ - minZ);
    const toMapX = (wx: number) => pad + ((wx - minX) / span) * drawSize;
    const toMapY = (wz: number) => pad + ((wz - minZ) / span) * drawSize;
    const scaleR = drawSize / span;

    // Subtle radar grid crosshairs
    ctx.strokeStyle = 'rgba(92, 122, 150, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 4);
    ctx.lineTo(w * 0.5, h - 4);
    ctx.moveTo(4, h * 0.5);
    ctx.lineTo(w - 4, h * 0.5);
    ctx.stroke();

    // 1. Obstacle Blocker Pillars
    for (let i = 0; i < this.inkLevel.obstacles.length; i++) {
      const ob = this.inkLevel.obstacles[i];
      const ox = toMapX(ob.x);
      const oy = toMapY(ob.z);
      const or = Math.max(4.5, ob.radius * scaleR);
      ctx.beginPath();
      ctx.arc(ox, oy, or, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(218, 98, 114, 0.34)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#c45163';
      ctx.stroke();
    }

    // 2. Fixed-color Modifier Rings (diamonds in each modifier's signature hue)
    for (let i = 0; i < this.inkLevel.boostPads.length; i++) {
      const bp = this.inkLevel.boostPads[i];
      const bx = toMapX(bp.x);
      const by = toMapY(bp.z);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ROAD_MODIFIER_META[bp.modifierType].cssHex;
      ctx.fillRect(-4.0, -4.0, 8, 8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-4.0, -4.0, 8, 8);
      ctx.restore();
    }

    // 3. Ink Dewdrop Orbs
    for (let i = 0; i < this.inkLevel.inkOrbs.length; i++) {
      const orb = this.inkLevel.inkOrbs[i];
      const ox = toMapX(orb.x);
      const oy = toMapY(orb.z);
      ctx.beginPath();
      ctx.arc(ox, oy, 3.6, 0, Math.PI * 2);
      if (orb.collected) {
        ctx.strokeStyle = 'rgba(205, 148, 52, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#f2b84b';
        ctx.fill();
        ctx.strokeStyle = '#fff9e6';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // 4. Drawn Road Polyline (batched & subsampled so 1,000+ node tracks draw in <0.05ms with zero frame spikes!)
    const nodes =
      this.inkStage === 'racing' && this.inkRaceNodes.length >= 2
        ? this.inkRaceNodes
        : this.inkDraw.nodes;
    if (nodes.length >= 2) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const roadLineW = Math.max(5.5, Math.min(10.5, scaleR * ROAD_HALF_WIDTH * 2));
      ctx.lineWidth = roadLineW;
      const step = Math.max(1, Math.floor(nodes.length / 180));

      ctx.beginPath();
      ctx.moveTo(toMapX(nodes[0].x), toMapY(nodes[0].z));
      for (let i = step; i < nodes.length; i += step) {
        ctx.lineTo(toMapX(nodes[i].x), toMapY(nodes[i].z));
      }
      const lastNode = nodes[nodes.length - 1];
      ctx.lineTo(toMapX(lastNode.x), toMapY(lastNode.z));
      ctx.strokeStyle = '#35506b';
      ctx.stroke();

      // Overlay fixed-color painted Modifier strips
      for (let i = 0; i < nodes.length - 1; i += step) {
        const nextIdx = Math.min(nodes.length - 1, i + step);
        const a = nodes[i];
        const b = nodes[nextIdx];
        const mod = a.modifier ?? b.modifier ?? (a.isBoost || b.isBoost ? 'boost' : undefined);
        if (mod) {
          ctx.beginPath();
          ctx.moveTo(toMapX(a.x), toMapY(a.z));
          ctx.lineTo(toMapX(b.x), toMapY(b.z));
          ctx.strokeStyle = ROAD_MODIFIER_META[mod].cssHex;
          ctx.stroke();
        }
      }
    }

    // 5. Start & Finish Portals (Finish Portal hidden until required rings & level road rule are satisfied!)
    const sx = toMapX(this.inkLevel.start.x);
    const sy = toMapY(this.inkLevel.start.z);
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#6da9d4';
    ctx.fill();
    ctx.strokeStyle = '#1f3040';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    const finishUnlocked =
      this.inkStage === 'racing' || isInkFinishUnlocked(this.inkLevel, this.inkDraw);
    if (finishUnlocked) {
      const fx = toMapX(this.inkLevel.finish.x);
      const fy = toMapY(this.inkLevel.finish.z);
      ctx.beginPath();
      ctx.arc(fx, fy, 6.8, 0, Math.PI * 2);
      ctx.fillStyle = '#34d399';
      ctx.fill();
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // 6. Mandatory fly-through Ink Rings
    for (let i = 0; i < this.inkLevel.keystones.length; i++) {
      const ks = this.inkLevel.keystones[i];
      const kx = toMapX(ks.x);
      const ky = toMapY(ks.z);
      ctx.beginPath();
      ctx.arc(kx, ky, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = ks.collected ? 'rgba(56, 199, 163, 0.25)' : 'rgba(245, 184, 61, 0.22)';
      ctx.fill();
      ctx.strokeStyle = ks.collected ? '#24a886' : '#e69f28';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(kx, ky, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = ks.collected ? '#24a886' : '#f5b83d';
      ctx.fill();
    }

    // 6.5. AI Rival Spirit Kart pointers on minimap
    if (this.inkStage === 'racing' && this.aiRacersEnabled && this.aiKartStates.length > 0) {
      for (let i = 0; i < this.aiKartStates.length; i++) {
        const ai = this.aiKartStates[i];
        const ax = toMapX(ai.x);
        const ay = toMapY(ai.z);
        const afx = -Math.sin(ai.yaw);
        const afz = -Math.cos(ai.yaw);
        const aAngle = Math.atan2(afz, afx);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(aAngle);
        ctx.beginPath();
        ctx.moveTo(5.6, 0);
        ctx.lineTo(-3.8, 3.6);
        ctx.lineTo(-2.0, 0);
        ctx.lineTo(-3.8, -3.6);
        ctx.closePath();
        ctx.fillStyle = i === 0 ? '#2b8cf5' : '#f28b30';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 7. Player / Spirit Kart directional pointer
    const px = this.inkStage === 'racing' && this.kartState ? this.kartState.x : this.flight.x;
    const pz = this.inkStage === 'racing' && this.kartState ? this.kartState.z : this.flight.z;
    const pyaw = this.inkStage === 'racing' && this.kartState ? this.kartState.yaw : this.flight.yaw;
    const mx = toMapX(px);
    const my = toMapY(pz);
    const fwdX = -Math.sin(pyaw);
    const fwdZ = -Math.cos(pyaw);
    const angle = Math.atan2(fwdZ, fwdX);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(-4.5, 4.2);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, -4.2);
    ctx.closePath();
    ctx.fillStyle = this.inkStage === 'racing' ? '#e66c8e' : '#1d2d3d';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  private updateInkBrushDropGuide(): void {
    const show = this.mode === 'inkroad' && this.inkStage === 'drawing' && this.inkTopDownCamEnabled;
    this.inkBrushDropGroup.visible = show;
    if (!show) return;
    const fx = this.flight.x;
    const fy = this.flight.y;
    const fz = this.flight.z;
    const groundY = this.mapData.groundHeightAt(fx, fz);
    const underwater = fy < WATER_LEVEL - 0.15;
    const refY = underwater ? WATER_LEVEL : Math.max(groundY, WATER_LEVEL);
    const span = Math.max(0.4, Math.abs(fy - refY));
    const accent = underwater ? 0x38bdf8 : this.inkPaintActive ? 0x38e2c4 : 0x94a3b8;
    this.inkBrushDropMat.color.setHex(accent);
    this.inkBrushDropRingMat.color.setHex(accent);
    this.inkBrushDropLine.position.set(fx, (fy + refY) * 0.5, fz);
    this.inkBrushDropLine.scale.set(1, span, 1);
    this.inkBrushDropRing.position.set(fx, refY + 0.16, fz);
    const ringScale = 1 + Math.min(0.65, span * 0.018);
    this.inkBrushDropRing.scale.set(ringScale, ringScale, 1);
  }

  private updateInkTopDownCamera(
    dt: number,
    targetX: number,
    targetY: number,
    targetZ: number,
    vx: number,
    vz: number,
    camYaw: number,
    heightAbove: number,
    backDist: number,
    targetFov: number,
    lookAheadDist = 8.0,
  ): void {
    if (this.freeLookActive) {
      this.freeLookHoldTimer = 0.85;
    } else if (this.freeLookHoldTimer > 0) {
      this.freeLookHoldTimer = Math.max(0, this.freeLookHoldTimer - dt);
    } else {
      this.freeLookYawOffset = expDampAngle(this.freeLookYawOffset, 0, 3.6, dt);
      this.freeLookPitchOffset = damp(this.freeLookPitchOffset, 0, 3.6, dt);
      if (Math.abs(wrapAngleRad(this.freeLookYawOffset)) < 0.002) this.freeLookYawOffset = 0;
      if (Math.abs(this.freeLookPitchOffset) < 0.002) this.freeLookPitchOffset = 0;
    }

    const effYaw = camYaw + this.freeLookYawOffset;
    const fx = -Math.sin(effYaw);
    const fz = -Math.cos(effYaw);
    const pitchTilt = Math.max(-0.38, Math.min(0.45, this.freeLookPitchOffset));
    const effBack = Math.max(16, backDist + pitchTilt * 22);
    const effHeight = Math.max(14, heightAbove - pitchTilt * 18);

    const desiredCamX = targetX - fx * effBack;
    const desiredCamZ = targetZ - fz * effBack;
    const groundUnderCam = this.mapData.groundHeightAt(desiredCamX, desiredCamZ);
    const desiredCamY = Math.max(targetY + effHeight, groundUnderCam + 16, WATER_LEVEL + 14);

    const followRate = 5.4;
    this.camPos.x = damp(this.camPos.x, desiredCamX, followRate, dt);
    this.camPos.y = damp(this.camPos.y, desiredCamY, 4.6, dt);
    this.camPos.z = damp(this.camPos.z, desiredCamZ, followRate, dt);

    const leadScale = 0.24;
    const lookX = targetX + Math.max(-9, Math.min(9, vx * leadScale)) + fx * lookAheadDist;
    const lookZ = targetZ + Math.max(-9, Math.min(9, vz * leadScale)) + fz * lookAheadDist;
    this.camLook.x = damp(this.camLook.x, lookX, 6.2, dt);
    this.camLook.y = damp(this.camLook.y, targetY + 0.5, 5.2, dt);
    this.camLook.z = damp(this.camLook.z, lookZ, 6.2, dt);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, targetFov, 4.2, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateKartChaseCamera(dt: number, elapsed: number): void {
    if (!this.kartState) return;
    const ks = this.kartState;
    if (this.mode === 'inkroad' && this.inkTopDownCamEnabled) {
      const spdNorm = Math.max(0, Math.min(1, Math.abs(ks.speed) / 30));
      this.inkRaceTopDownYaw = expDampAngle(this.inkRaceTopDownYaw, ks.yaw, 1.5, dt);
      this.updateInkTopDownCamera(
        dt,
        ks.x,
        ks.y,
        ks.z,
        ks.vx,
        ks.vz,
        this.inkRaceTopDownYaw,
        24 + spdNorm * 4,
        38 + spdNorm * 4,
        48,
        7.0,
      );
      return;
    }
    const lookBack =
      (!this.isActiveDeliveryMotorcycle() &&
        (this.keysPressed.has('ShiftLeft') || this.keysPressed.has('ShiftRight'))) ||
      this.keysPressed.has('KeyC');

    // 1. Velocity-vector drift framing: blend camera toward velocity heading during drifts so you see
    //    the car's dramatic side profile, counter-steered front wheels, and twin exhaust flames!
    const hSpd = Math.hypot(ks.vx, ks.vz);
    const driftBlend = ks.isDrifting ? 0.56 : 0.26;
    const slipWeight =
      Math.max(0, Math.min(1, (hSpd - 3.0) / 11.0)) * (ks.speed >= 0 ? driftBlend : 0);
    const velYaw = hSpd > 1.0 ? Math.atan2(-ks.vx, -ks.vz) : ks.yaw;
    let slipDiff = velYaw - ks.yaw;
    while (slipDiff > Math.PI) slipDiff -= Math.PI * 2;
    while (slipDiff < -Math.PI) slipDiff += Math.PI * 2;
    const targetCamYaw = ks.yaw + slipDiff * slipWeight;

    // 2. Spring-damped chase yaw, pitch, longitudinal G-force stretch & apex look-ahead
    let yawErr = targetCamYaw - this.kartCamYaw;
    while (yawErr > Math.PI) yawErr -= Math.PI * 2;
    while (yawErr < -Math.PI) yawErr += Math.PI * 2;
    const yawDampRate = ks.isDrifting ? 7.8 : 11.2;
    this.kartCamYaw += yawErr * (1 - Math.exp(-yawDampRate * dt));
    this.kartCamPitch = damp(this.kartCamPitch, ks.pitch, 9.2, dt);

    const spdNorm = Math.max(0, Math.min(1, Math.abs(ks.speed) / 27.0));
    const gStretch = Math.max(-0.42, Math.min(0.68, ks.longitudinalG * 0.22));
    this.kartCamSpringOffset = damp(this.kartCamSpringOffset, gStretch, 7.5, dt);

    const motoWheelieBal = this.isActiveDeliveryMotorcycle()
      ? Math.max(0, Math.min(1, ks.wheelieBalance ?? 0))
      : 0;
    const targetDist =
      4.95 +
      spdNorm * 0.72 +
      this.kartCamSpringOffset +
      (ks.boostTimer > 0 ? 0.58 : 0) +
      motoWheelieBal * 0.62 -
      ks.brakeIntensity * 0.22;
    this.kartCamDist = damp(this.kartCamDist, targetDist, 9.0, dt);

    const apexLook =
      -ks.steerAngle * 0.85 - (ks.isDrifting ? ks.slipAngle * 1.45 : 0);
    this.kartCamLookLat = damp(this.kartCamLookLat, apexLook, 8.8, dt);

    // Tactile micro-shake from curbs, redline gearshifts, boost ignition, landing impacts & danger-zone wheelie
    const targetShake =
      ks.curbRumble * 0.055 +
      (ks.boostTimer > 0 ? 0.028 : 0) +
      (ks.shiftTimer > 0 ? 0.032 : 0) +
      (motoWheelieBal > 0.74 ? (motoWheelieBal - 0.74) * 0.14 : 0) +
      (spdNorm > 0.85 ? (spdNorm - 0.85) * 0.06 : 0);
    this.kartCamShake = damp(this.kartCamShake, targetShake, 14.0, dt);
    const shakeX = Math.sin(elapsed * 49.0) * this.kartCamShake;
    const shakeY = Math.cos(elapsed * 61.0) * this.kartCamShake * 0.7;

    if (this.freeLookActive) {
      this.freeLookHoldTimer = 0.85;
    } else if (this.freeLookHoldTimer > 0) {
      this.freeLookHoldTimer = Math.max(0, this.freeLookHoldTimer - dt);
    } else {
      this.freeLookYawOffset = damp(this.freeLookYawOffset, 0, 3.4, dt);
      this.freeLookPitchOffset = damp(this.freeLookPitchOffset, 0, 3.4, dt);
      if (Math.abs(this.freeLookYawOffset) < 0.002) this.freeLookYawOffset = 0;
      if (Math.abs(this.freeLookPitchOffset) < 0.002) this.freeLookPitchOffset = 0;
    }

    const effectiveYaw =
      (lookBack ? this.kartCamYaw + Math.PI : this.kartCamYaw) + this.freeLookYawOffset;
    const effectivePitch = Math.max(
      -0.62,
      Math.min(0.68, (lookBack ? -this.kartCamPitch * 0.5 : this.kartCamPitch) + this.freeLookPitchOffset),
    );
    const cosP = Math.cos(effectivePitch);
    const camFx = -Math.sin(effectiveYaw) * cosP;
    const camFy = Math.sin(effectivePitch);
    const camFz = -Math.cos(effectiveYaw) * cosP;
    const camRx = Math.cos(effectiveYaw);
    const camRz = -Math.sin(effectiveYaw);

    // 3. Car-anchored camera position (zero world-space jitter) with terrain & cottage-wall clearance
    let rawCamX = ks.x - camFx * this.kartCamDist + camRx * shakeX;
    let rawCamZ = ks.z - camFz * this.kartCamDist + camRz * shakeX;
    if (this.mode === 'delivery' && !this.activeProceduralMap) {
      const camCol = resolveWorldObstacleCollisions(rawCamX, rawCamZ, 0, 0, 0.85, ks.y + 1.5, false);
      if (camCol.hit && camCol.obstacleKind === 'house') {
        rawCamX = camCol.x;
        rawCamZ = camCol.z;
      }
    }
    // Cinematic AAA Wheelie Low-Hero Camera Angle: drops slightly lower & aims up slightly to hero-frame the lifted front wheel!
    const wheelieCamPitch = this.isActiveDeliveryMotorcycle() ? this.deliveryWheeliePitch : 0;
    let desiredRelY =
      -camFy * this.kartCamDist * 0.34 +
      1.92 -
      spdNorm * 0.08 -
      wheelieCamPitch * 0.48;
    const floorRelY = this.mapData.groundHeightAt(rawCamX, rawCamZ) + 1.15 - ks.y;
    if (desiredRelY < floorRelY) {
      desiredRelY = floorRelY;
    }
    this.kartCamHeight = damp(this.kartCamHeight, desiredRelY, 14.0, dt);

    this.camPos.set(rawCamX, ks.y + this.kartCamHeight + shakeY, rawCamZ);
    const lookLat = lookBack ? 0 : this.kartCamLookLat;
    this.camLook.set(
      ks.x + camFx * 9.5 + camRx * lookLat,
      ks.y + camFy * 4.6 + 0.62 + wheelieCamPitch * 0.56,
      ks.z + camFz * 9.5 + camRz * lookLat,
    );

    const morphCam = this.getActiveMorphVfx().getCameraChoreography();
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    const totalRoll =
      (!lookBack ? this.deliveryVehAnim.cameraBankRoll : 0) + morphCam.rollKickRad;
    if (Math.abs(totalRoll) > 0.0005) {
      this.camera.rotateZ(totalRoll);
    }

    // Dynamic PC Racing FOV surge + AAA Wheelie Hero FOV punch + Morph Warp Kick!
    const sciFiSpeedBonus = this.sciFiMode ? Math.min(6.5, (Math.abs(ks.speed) / 44) * 6.5) : 0;
    const deliveryFlowFov =
      this.mode === 'delivery' ? this.deliveryFlowMods.fovBonusDeg + this.deliveryVfxFovPunch : 0;
    const targetFov =
      57.5 +
      spdNorm * 9.5 +
      sciFiSpeedBonus +
      deliveryFlowFov +
      morphCam.fovOffsetDeg +
      motoWheelieBal * 3.4 +
      (ks.boostTimer > 0 ? 7.2 : 0) +
      (ks.isDrifting ? 1.8 : 0) -
      ks.brakeIntensity * 1.6;
    if (Math.abs(this.camera.fov - targetFov) > 0.04) {
      this.camera.fov = damp(
        this.camera.fov,
        targetFov,
        this.getActiveMorphVfx().isActive() ? 13.5 : 6.5,
        dt,
      );
      this.camera.updateProjectionMatrix();
    }
  }

  private setLeafText(el: HTMLElement | null | undefined, text: string): void {
    if (!el) return;
    const first = el.firstChild;
    if (first && first.nodeType === 3 && el.childNodes.length === 1) {
      if (first.nodeValue !== text) {
        first.nodeValue = text;
      }
    } else if (el.textContent !== text) {
      el.textContent = text;
    }
  }

  private setInkStatusBanner(msg: string, tone: 'warn' | 'good'): void {
    if (!this.liveRefs.inkStatusEl || msg === this.lastInkStatusKey) return;
    this.lastInkStatusKey = msg;
    this.setLeafText(this.liveRefs.inkStatusEl, msg);
    this.liveRefs.inkStatusEl.style.opacity = msg ? '1' : '0';
    if (tone === 'good') {
      this.liveRefs.inkStatusEl.style.backgroundColor = 'rgba(229, 250, 244, 0.94)';
      this.liveRefs.inkStatusEl.style.borderColor = 'rgba(72, 196, 165, 0.72)';
      this.liveRefs.inkStatusEl.style.color = '#175e4c';
    } else {
      this.liveRefs.inkStatusEl.style.backgroundColor = 'rgba(255, 236, 239, 0.94)';
      this.liveRefs.inkStatusEl.style.borderColor = 'rgba(226, 134, 150, 0.7)';
      this.liveRefs.inkStatusEl.style.color = '#7a2434';
    }
  }

  private updateInkRoadPlaying(dt: number, elapsed: number): void {
    if (!this.inkLevel || !this.inkDraw) return;
    this.updateInkRoadProps(elapsed, dt);

    if (this.inkStage === 'drawing') {
      if (this.inkTopDownCamEnabled) {
        let rawKbX = 0;
        let rawKbY = 0;
        if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) rawKbX -= 1;
        if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) rawKbX += 1;
        if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) rawKbY += 1;
        if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) rawKbY -= 1;

        const screenX = Math.max(
          -1,
          Math.min(1, rawKbX + this.touchSteerX + this.gyroSteerX + this.gamepadSnap.moveX),
        );
        const screenForward = Math.max(
          -1,
          Math.min(1, rawKbY + this.touchSteerY + this.gyroSteerY + this.gamepadSnap.moveY),
        );

        let vertIn = this.inkTouchVerticalDir as number;
        if (this.keysPressed.has('KeyE') || this.keysPressed.has('PageUp') || this.gamepadSnap.rightBumperHeld) {
          vertIn += 1;
        }
        if (this.keysPressed.has('KeyQ') || this.keysPressed.has('PageDown') || this.gamepadSnap.leftBumperHeld) {
          vertIn -= 1;
        }
        vertIn = Math.max(-1, Math.min(1, vertIn));

        const fastGlide =
          this.keysPressed.has('ShiftLeft') ||
          this.keysPressed.has('ShiftRight') ||
          this.touchSurge ||
          this.gamepadSnap.rightTrigger > 0.35;

        const topDownTargets: InkTopDownTarget[] = [];
        for (let i = 0; i < this.inkLevel.keystones.length; i++) {
          const ks = this.inkLevel.keystones[i];
          if (!ks.collected) topDownTargets.push(ks);
        }
        for (let i = 0; i < this.inkLevel.boostPads.length; i++) {
          topDownTargets.push(this.inkLevel.boostPads[i]);
        }
        for (let i = 0; i < this.inkLevel.inkOrbs.length; i++) {
          const orb = this.inkLevel.inkOrbs[i];
          if (!orb.collected) topDownTargets.push(orb);
        }
        if (isInkFinishUnlocked(this.inkLevel, this.inkDraw)) {
          topDownTargets.push(this.inkLevel.finish);
        }

        const effectiveYaw = this.inkTopDownYaw + this.freeLookYawOffset;
        this.flight = stepInkTopDownBrush(
          this.flight,
          {
            screenX,
            screenForward,
            verticalInput: vertIn,
            fastGlide,
            cameraYaw: effectiveYaw,
          },
          this.mapData.groundHeightAt,
          topDownTargets,
          Math.max(this.mapData.softRadius, this.inkLevel.worldRadius),
          dt,
          Math.max(58, this.mapData.ceilingHeight),
        );
      } else {
        const input = this.getCompositeInput(dt);
        this.flight = stepFlightPhysics(
          this.flight,
          input,
          this.mapData.groundHeightAt,
          [],
          dt,
          this.getEffectiveFlightConfig(),
          this.mapData.clouds,
          this.mapData.thermals,
          this.mapData.lagoonDrafts,
          Math.max(this.mapData.softRadius, this.inkLevel.worldRadius),
        );

        // Allow spirit creature to dive underwater in Ink Road drawing to paint submerged highways & link underwater Ink Rings!
        const minClearY = this.mapData.groundHeightAt(this.flight.x, this.flight.z) + 2.4;
        if (this.flight.y < minClearY) {
          this.flight.y = minClearY;
          if (this.flight.vy < 0) this.flight.vy = 0;
        }
      }

      const limitedInk = this.isMultiColorHoloRoad();
      const paintHeld = this.inkPaintActive;

      const drawRes = updateInkDrawingStep(
        this.inkDraw,
        this.inkLevel,
        this.flight.x,
        this.flight.y,
        this.flight.z,
        dt,
        this.mapData.groundHeightAt,
        {
          limitedInk,
          paintHeld,
          activeRoadType: this.isMultiColorHoloRoad() ? this.activeRoadInkType : 'speed',
          roll: this.flight.roll + this.flight.spiralAngle,
        },
      );

      if (drawRes.pushX !== null && drawRes.pushZ !== null) {
        this.flight.x = drawRes.pushX;
        this.flight.z = drawRes.pushZ;
        // Gently slide horizontal velocity around the cylinder edge
        let nearest = this.inkLevel.obstacles[0];
        let bestD2 = Infinity;
        for (let i = 0; i < this.inkLevel.obstacles.length; i++) {
          const ob = this.inkLevel.obstacles[i];
          const dx = drawRes.pushX - ob.x;
          const dz = drawRes.pushZ - ob.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            nearest = ob;
          }
        }
        if (nearest) {
          const nx = drawRes.pushX - nearest.x;
          const nz = drawRes.pushZ - nearest.z;
          const nLen = Math.max(0.01, Math.hypot(nx, nz));
          const ux = nx / nLen;
          const uz = nz / nLen;
          const inward = this.flight.vx * ux + this.flight.vz * uz;
          if (inward < 0) {
            this.flight.vx -= ux * inward * 1.15;
            this.flight.vz -= uz * inward * 1.15;
            this.flight.yaw = Math.atan2(-this.flight.vx, -this.flight.vz);
          }
        }
      }

      if (drawRes.orbCollected) {
        this.audio.playBreezeRingChime(3);
        this.spawnBurstWake(10, 3.2, 1.3, 0xffe078);
        this.inkBoostGlow = Math.max(this.inkBoostGlow, 0.85);
        this.moveBannerText = limitedInk ? '+28% Holo Ink Refilled!' : 'Shimmer Dewdrop!';
        this.moveBannerTimer = 1.8;
      }

      if (drawRes.keystoneCollected) {
        this.audio.playGateChime(drawRes.keystoneCollected.id + 1);
        this.spawnBurstWake(14, 3.8, 1.4, 0xffdc64);
        const leftCount = this.inkLevel.keystones.filter((k) => !k.collected).length;
        this.moveBannerText =
          leftCount === 0 ? 'All Ink Rings Cleared! Reach Finish!' : 'Ink Ring Linked!';
        this.moveBannerTimer = 2.5;
        this.emitHudSnapshot();
      }

      if (drawRes.modifierMarked) {
        const modMeta = ROAD_MODIFIER_META[drawRes.modifierMarked];
        this.audio.playModifierPickup(drawRes.modifierMarked);
        this.inkBoostGlow = Math.max(this.inkBoostGlow, 1.0);
        this.spawnBurstWake(
          drawRes.modifierMarked === 'golden-chaos' ? 18 : 12,
          drawRes.modifierMarked === 'golden-chaos' ? 4.4 : 3.8,
          1.35,
          modMeta.colorHex,
        );
        this.moveBannerText =
          drawRes.modifierMarked === 'golden-chaos'
            ? '★ Golden Wildcard Painted!'
            : `${modMeta.label} Painted!`;
        this.moveBannerTimer = 1.8;
        this.emitHudSnapshot();
      } else if (drawRes.boostMarked) {
        this.audio.playModifierPickup('boost');
        this.inkBoostGlow = Math.max(this.inkBoostGlow, 1.0);
        this.moveBannerText = 'Boost Strip Painted!';
        this.moveBannerTimer = 1.4;
      } else {
        this.inkBoostGlow = damp(this.inkBoostGlow, 0, 3.2, dt);
      }

      // Check Finish Arch unlock transition (all required rings + level road rule met!)
      const finishUnlockedNow = isInkFinishUnlocked(this.inkLevel, this.inkDraw);
      if (finishUnlockedNow && !this.wasFinishUnlocked) {
        this.wasFinishUnlocked = true;
        this.audio.playCompletionChord();
        this.spawnBurstWake(18, 4.4, 1.5, 0x34f5c5);
        this.moveBannerText = 'Finish Arch Revealed!';
        this.moveBannerTimer = 2.8;
        this.emitHudSnapshot();
      } else if (!finishUnlockedNow && this.wasFinishUnlocked) {
        this.wasFinishUnlocked = false;
        this.emitHudSnapshot();
      }

      if (this.moveBannerTimer > 0) {
        this.moveBannerTimer = Math.max(0, this.moveBannerTimer - dt);
      }

      this.journey.elapsedTime += dt;
      this.syncSpiritVisual(elapsed, dt);
      this.updateInkBrushDropGuide();
      if (this.inkTopDownCamEnabled) {
        const topSpdNorm = Math.max(0, Math.min(1, this.flight.speed / 24));
        this.updateInkTopDownCamera(
          dt,
          this.flight.x,
          this.flight.y,
          this.flight.z,
          this.flight.vx,
          this.flight.vz,
          this.inkTopDownYaw,
          36 + topSpdNorm * 3,
          48 + topSpdNorm * 3,
          47,
          8.0,
        );
      } else {
        this.updateChaseCamera(dt);
      }

      // Compute look-forward vs look-back angle (road is HIDDEN when looking normally forward,
      // and REVEALED with real Road-Construction VFX only when looking back!)
      const flCosP = Math.cos(this.flight.pitch);
      const flFwdX = -Math.sin(this.flight.yaw) * flCosP;
      const flFwdY = Math.sin(this.flight.pitch);
      const flFwdZ = -Math.cos(this.flight.yaw) * flCosP;
      const flHLen = Math.max(0.001, Math.hypot(flFwdX, flFwdZ));
      const flHorizX = flFwdX / flHLen;
      const flHorizZ = flFwdZ / flHLen;
      const flRightX = -flHorizZ;
      const flRightZ = flHorizX;

      const camDx = this.camLook.x - this.camPos.x;
      const camDz = this.camLook.z - this.camPos.z;
      const camHLen = Math.max(0.001, Math.hypot(camDx, camDz));
      const lookDot = (camDx / camHLen) * flHorizX + (camDz / camHLen) * flHorizZ;

      const smoothstep = (e0: number, e1: number, v: number) => {
        const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
        return t * t * (3 - 2 * t);
      };

      const rearKeyHeld =
        this.keysPressed.has('ShiftLeft') || this.keysPressed.has('ShiftRight');
      const lookBackProgress = rearKeyHeld
        ? 1.0
        : Math.max(
            smoothstep(0.28, -0.22, lookDot),
            smoothstep(1.22, 1.85, Math.abs(this.freeLookYawOffset)),
          );
      // In Top-Down Puzzle View (or Hologram roads), ALWAYS display the painted ribbon clearly!
      const useHoloVisuals = this.isHologramStyle();
      const targetRoadReveal =
        this.inkTopDownCamEnabled || useHoloVisuals
          ? 1.0
          : this.graffitiSprayMode
            ? lookBackProgress
            : 1.0;
      const isActivelyPainting = Boolean(this.inkDraw.isPainting);
      const targetSprayVis =
        !this.inkTopDownCamEnabled && this.graffitiSprayMode
          ? (isActivelyPainting ? 1.0 : 0.0) *
            (1.0 - smoothstep(0.04, 0.26, lookBackProgress)) *
            smoothstep(0.40, 0.80, lookDot)
          : 0;

      this.roadRevealSmooth = damp(this.roadRevealSmooth, targetRoadReveal, 14.0, dt);
      const sprayRate = targetSprayVis < this.sprayVisibilitySmooth ? 28.0 : 9.0;
      this.sprayVisibilitySmooth = damp(this.sprayVisibilitySmooth, targetSprayVis, sprayRate, dt);
      if (lookBackProgress > 0.35) {
        this.sprayVisibilitySmooth = Math.min(
          this.sprayVisibilitySmooth,
          Math.max(0, 1 - lookBackProgress * 1.65),
        );
      }

      const showRoadNow =
        this.inkTopDownCamEnabled || useHoloVisuals || !this.graffitiSprayMode || this.roadRevealSmooth > 0.06;
      const activeHoloHex = this.getActiveHoloHex();

      this.inkDeck.drawRibbonMat.uniforms.uTime.value = elapsed;
      const drawNodes = this.inkDraw.nodes;
      const isLookingBack = lookBackProgress > 0.14;
      // In Top-Down Puzzle View, draw all nodes flush right up to the live brush tip (trimTail = 0)
      const trimTail =
        this.inkTopDownCamEnabled || isLookingBack
          ? 0
          : useHoloVisuals
            ? drawNodes.length >= 4
              ? 1
              : 0
            : drawNodes.length >= 4
              ? 2
              : 0;
      const solidNodes = trimTail > 0 ? drawNodes.slice(0, drawNodes.length - trimTail) : drawNodes;
      const seamNode = solidNodes[solidNodes.length - 1];
      const prevSeamNode = solidNodes.length >= 2 ? solidNodes[solidNodes.length - 2] : null;
      const liveTip =
        trimTail === 0 && isActivelyPainting ? this.computeLiveInkTip() : null;

      syncInkDrawRibbonGeometry(
        this.inkDeck,
        solidNodes,
        liveTip,
        this.mapData.theme.isMeadowNature,
        this.guardrailsEnabled,
        this.graffitiSprayMode,
        showRoadNow,
      );

      setInkDeckSciFiMode(this.inkDeck, useHoloVisuals, elapsed);

      // Update polished Road-Construction VFX ONLY when looking back in 3D chase view
      const gantryReveal = !this.inkTopDownCamEnabled && isLookingBack ? lookBackProgress : 0;
      if (seamNode && isActivelyPainting && gantryReveal > 0.05) {
        let seamYaw = this.flight.yaw;
        let seamPitch = Math.max(-0.45, Math.min(0.45, this.flight.pitch * 0.65));
        if (prevSeamNode && !seamNode.gapBreak) {
          const sdx = seamNode.x - prevSeamNode.x;
          const sdy = seamNode.y - prevSeamNode.y;
          const sdz = seamNode.z - prevSeamNode.z;
          const sHoriz = Math.hypot(sdx, sdz);
          if (sHoriz > 0.05) {
            seamYaw = Math.atan2(-sdx, -sdz);
            seamPitch = Math.max(-0.45, Math.min(0.45, Math.atan2(sdy, sHoriz)));
          }
        }
        updateRoadConstructionVfxRig(
          this.roadConstructionVfx,
          dt,
          elapsed,
          gantryReveal,
          seamNode.x,
          seamNode.y,
          seamNode.z,
          seamYaw,
          seamPitch,
          this.renderPixelRatio,
          useHoloVisuals,
          activeHoloHex,
          this.camera.position.x,
          this.camera.position.y,
          this.camera.position.z,
        );
      } else {
        this.roadConstructionVfx.group.visible = false;
      }

      // Graffiti Spray (Classic) OR Hologram Colored Light (Sci-Fi / Drone) strictly below & behind flyer
      updateStreetSpraySmokeSystem(
        this.streetSpraySmoke,
        dt,
        elapsed,
        !this.inkTopDownCamEnabled && this.graffitiSprayMode && isActivelyPainting,
        this.sprayVisibilitySmooth,
        this.flight.x,
        this.flight.y,
        this.flight.z,
        flFwdX,
        flFwdY,
        flFwdZ,
        flRightX,
        flRightZ,
        this.flight.speed,
        this.renderPixelRatio,
        useHoloVisuals,
        activeHoloHex,
      );

      const carveIntensity = Math.min(
        1,
        Math.abs(this.flight.roll) / Math.max(0.15, this.flightConfig.maxBankAngle),
      );
      this.audio.updateKartSound(null);
      if (this.inkTopDownCamEnabled) {
        // Serene, non-intense ambient breeze sound during top-down puzzle sketching
        this.audio.updateFlightSound(
          Math.min(10, this.flight.speed * 0.4),
          0.05,
          false,
          0,
          carveIntensity * 0.25,
          this.flight.isSwimming ? 0.55 : 0,
        );
      } else {
        this.audio.updateFlightSound(this.flight.speed, 0.2, true, this.flight.skimIntensity, carveIntensity, 0);
      }

      // Live DOM HUD updates
      const speedRange = Math.max(1, this.flightConfig.maxSpeed - this.flightConfig.minSpeed);
      const speedNorm = Math.max(0, Math.min(1, (this.flight.speed - this.flightConfig.minSpeed) / speedRange));
      if (this.liveRefs.speedBarEl) {
        this.liveRefs.speedBarEl.style.transform = `scaleX(${(0.18 + speedNorm * 0.82).toFixed(3)})`;
      }
      this.setLeafText(this.liveRefs.speedValueEl, `${Math.round(this.flight.speed * 3.2)}`);
      if (this.liveRefs.timeValueEl) {
        const totalSec = Math.floor(this.journey.elapsedTime);
        this.setLeafText(
          this.liveRefs.timeValueEl,
          `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`,
        );
      }
      if (this.liveRefs.inkBarEl) {
        if (limitedInk) {
          const frac = Math.max(0, Math.min(1, this.inkDraw.inkRemaining / Math.max(1, this.inkDraw.inkMax)));
          this.liveRefs.inkBarEl.style.transform = `scaleX(${frac.toFixed(3)})`;
          this.liveRefs.inkBarEl.style.backgroundColor =
            frac < 0.16 ? '#ef4444' : ROAD_INK_TYPE_META[this.activeRoadInkType].cssHex;
        } else {
          this.liveRefs.inkBarEl.style.transform = 'scaleX(1)';
          this.liveRefs.inkBarEl.style.backgroundColor = '#34b399';
        }
      }
      this.setLeafText(
        this.liveRefs.inkTextEl,
        limitedInk
          ? `${Math.round(this.inkDraw.inkRemaining)}m / ${Math.round(this.inkDraw.inkMax)}m`
          : `∞ · ${Math.round(this.inkDraw.totalLength)}m`,
      );
      const statusMsg =
        this.inkDraw.outOfInk && limitedInk
          ? 'Out of Holo Ink! Hit an Ink Orb or press Z to Rewind!'
          : this.inkDraw.finishNeedsKeystonesTimer > 0
            ? 'Fly Through All Required Gold Rings First!'
            : this.inkDraw.finishNeedsRuleTimer > 0
              ? `Level Rule Needed: ${this.inkLevel.roadRule.description}`
              : this.inkDraw.blockedWarningTimer > 0
                ? 'Blocker Pillar — Steer Around!'
                : '';
      this.setInkStatusBanner(statusMsg, 'warn');

      if (this.liveRefs.flowBadgeEl) {
        const inkMeta = ROAD_INK_TYPE_META[this.activeRoadInkType];
        this.setLeafText(
          this.liveRefs.flowBadgeEl,
          this.moveBannerTimer > 0 && this.moveBannerText
            ? this.moveBannerText
            : finishUnlockedNow
              ? 'Finish Arch Revealed!'
              : !isActivelyPainting
                ? 'Ink Paused · Press Space'
                : limitedInk
                  ? `Painting ${inkMeta.label}`
                  : this.isHologramStyle()
                    ? 'Projecting Holo Light'
                    : 'Painting Street Road',
        );
        this.liveRefs.flowBadgeEl.style.opacity = '0.9';
      }

      if (elapsed - this.lastMinimapRender >= 0.05) {
        this.lastMinimapRender = elapsed;
        this.renderInkMinimap();
      }
      if (elapsed - this.lastRuleHudSync >= 0.25) {
        this.lastRuleHudSync = elapsed;
        this.emitHudSnapshot();
      }

      if (drawRes.finishedDraw) {
        this.enterInkRacingStage(true);
      }
      return;
    }

    // Stage 2A: FUTURISTIC AERO-HOVERBOARD RIDING (Main Mode — Sword of the Sea physics + 3-color Holo Roads!)
    if (this.isHoverStyle()) {
      this.updateHoverboardRacing(dt, elapsed);
      return;
    }

    // Stage 2B: Spirit Kart / Sci-Fi Future Car Racing with real car physics, drifting, modifiers & underwater drag!
    setInkDeckSciFiMode(this.inkDeck, this.isHologramStyle(), elapsed);
    if (!this.kartState || this.inkRaceNodes.length < 2) return;
    let rawKbCarX = 0;
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) rawKbCarX -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) rawKbCarX += 1;
    if (rawKbCarX !== 0) {
      const kbStep = 3.8 * dt;
      if (this.kbCarSteerX < rawKbCarX) this.kbCarSteerX = Math.min(rawKbCarX, this.kbCarSteerX + kbStep);
      else if (this.kbCarSteerX > rawKbCarX) this.kbCarSteerX = Math.max(rawKbCarX, this.kbCarSteerX - kbStep);
    } else {
      this.kbCarSteerX = damp(this.kbCarSteerX, 0, 11.0, dt);
      if (Math.abs(this.kbCarSteerX) < 0.01) this.kbCarSteerX = 0;
    }
    const rawSteerX = Math.max(
      -1,
      Math.min(1, this.touchSteerX + this.gyroSteerX + this.gamepadSnap.moveX + this.kbCarSteerX),
    );

    const kartInput: KartInput = {
      throttle:
        this.keysPressed.has('KeyW') ||
        this.keysPressed.has('ArrowUp') ||
        this.touchKartThrottle ||
        this.touchSurge ||
        this.gamepadSnap.rightTrigger > 0.15 ||
        this.gamepadSnap.primaryHeld,
      brake:
        this.keysPressed.has('KeyS') ||
        this.keysPressed.has('ArrowDown') ||
        this.touchKartBrake ||
        this.touchTuck ||
        this.gamepadSnap.leftTrigger > 0.15 ||
        this.gamepadSnap.secondaryHeld,
      steerX: rawSteerX,
      drift:
        this.keysPressed.has('Space') ||
        this.touchKartDrift ||
        this.gamepadSnap.rightBumperHeld ||
        this.gamepadSnap.xHeld,
    };

    const raceRes = stepKartOnRoad(
      this.kartState,
      this.inkRaceNodes,
      kartInput,
      dt,
      this.mapData.groundHeightAt,
      this.guardrailsEnabled,
      this.isSciFiCarRider(),
    );
    this.kartState = raceRes.next;

    // Step AI Rival Spirit Karts along the 3D Sky-Highway
    if (this.aiRacersEnabled && this.aiKartStates.length > 0) {
      this.aiKartStates = stepAiKartsOnRoad(
        this.aiKartStates,
        this.inkRaceNodes,
        this.kartState.progressDist,
        this.kartState.x,
        this.kartState.z,
        dt,
      );
      for (let i = 0; i < this.aiKarts.length; i++) {
        const rig = this.aiKarts[i];
        const st = this.aiKartStates[i];
        if (!st) {
          rig.root.visible = false;
          continue;
        }
        rig.root.visible = true;
        rig.root.position.set(st.x, st.y, st.z);
        rig.root.rotation.order = 'YXZ';
        rig.root.rotation.set(st.pitch, st.yaw, st.roll);
        const aiSpdNorm = Math.min(1, st.speed / 24.5);
        const aiLeanZ = -st.steerAngle * aiSpdNorm * 0.08;
        rig.chassisGroup.position.y = 0.42 - aiSpdNorm * 0.012;
        rig.chassisGroup.rotation.x = st.boostTimer > 0 ? 0.045 : 0.018;
        rig.chassisGroup.rotation.z = damp(rig.chassisGroup.rotation.z, aiLeanZ, 12.0, dt);
        rig.driverGroup.rotation.y = damp(rig.driverGroup.rotation.y, -st.steerAngle * 0.32, 14.0, dt);
        const aiWheelYaw = -st.steerAngle * 0.42;
        rig.frontWheelSteerPivots[0].rotation.y = aiWheelYaw;
        rig.frontWheelSteerPivots[1].rotation.y = aiWheelYaw;
        for (let w = 0; w < rig.wheels.length; w++) {
          rig.wheels[w].rotation.x = -st.wheelAngle;
        }
        const aiTurbineSpin = dt * (4.5 + Math.abs(st.speed) * 0.85 + (st.boostTimer > 0 ? 15 : 0));
        rig.exhaustTurbines[0].rotation.z += aiTurbineSpin;
        rig.exhaustTurbines[1].rotation.z -= aiTurbineSpin;
        rig.driverScarf.rotation.y =
          Math.sin(elapsed * (9 + aiSpdNorm * 8) + i * 2.1) * (0.14 + aiSpdNorm * 0.24) +
          st.steerAngle * 0.28;
        rig.driverScarf.rotation.x = 0.08 + aiSpdNorm * 0.18 + Math.cos(elapsed * 11 + i) * 0.06;

        rig.exhaustPlasmaMat.uniforms.uTime.value = elapsed + i * 1.7;
        if (st.boostTimer > 0) {
          rig.exhaustPlasmaMat.uniforms.uOuterColor.value.setHex(0x32f7dc);
          rig.exhaustPlasmaMat.uniforms.uCoreColor.value.setHex(0xffffff);
          rig.exhaustPlasmaMat.uniforms.uIntensity.value = 1.15;
          rig.exhaustInnerMat.color.setHex(0xffffff);
          rig.exhaustInnerMat.opacity = 0.85;
          const fs = 1.08 + Math.sin(elapsed * 18 + i) * 0.12;
          rig.exhaustFlames[0].scale.set(1.06, 1.06, fs);
          rig.exhaustFlames[1].scale.set(1.06, 1.06, fs);
          rig.exhaustInnerFlames[0].scale.set(0.95, 0.95, fs * 0.92);
          rig.exhaustInnerFlames[1].scale.set(0.95, 0.95, fs * 0.92);
        } else {
          rig.exhaustPlasmaMat.uniforms.uOuterColor.value.setHex(0x6ecbff);
          rig.exhaustPlasmaMat.uniforms.uCoreColor.value.setHex(0xe8faff);
          rig.exhaustPlasmaMat.uniforms.uIntensity.value = 0.45 + aiSpdNorm * 0.25;
          rig.exhaustInnerMat.opacity = 0.28;
          rig.exhaustFlames[0].scale.set(0.62, 0.62, 0.48 + aiSpdNorm * 0.16);
          rig.exhaustFlames[1].scale.set(0.62, 0.62, 0.48 + aiSpdNorm * 0.16);
          rig.exhaustInnerFlames[0].scale.set(0.45, 0.45, 0.42);
          rig.exhaustInnerFlames[1].scale.set(0.45, 0.45, 0.42);
        }
        if (this.sciFiMode && rig.sciFiMorph) {
          const aiSub = st.y < WATER_LEVEL ? 1 : 0;
          this.aiKartSubmergeMorphs[i] = damp(this.aiKartSubmergeMorphs[i] ?? 0, aiSub, 4.8, dt);
          updateSciFiCarWaterTransform(rig, this.aiKartSubmergeMorphs[i], elapsed + i * 1.1, 0);
        }
      }
    }

    // Keep particle anchors synced around the kart
    this.flight.x = this.kartState.x;
    this.flight.y = this.kartState.y + 1.2;
    this.flight.z = this.kartState.z;
    this.flight.speed = Math.abs(this.kartState.speed);
    this.flight.vx = this.kartState.vx;
    this.flight.vy = this.kartState.vy;
    this.flight.vz = this.kartState.vz;

    if (raceRes.hitChaosEffect) {
      const chaos = raceRes.hitChaosEffect;
      this.audio.playGoldenChaosRoll(chaos.isPositive);
      this.kartCamShake = Math.max(this.kartCamShake, 0.11);
      this.spawnBurstWake(24, 5.2, 1.55, 0xffd026);
      this.moveBannerText = `★ ${chaos.label}! (${chaos.shortLabel})`;
      this.moveBannerTimer = 2.6;
      this.emitHudSnapshot();
    } else if (raceRes.hitModifier) {
      const modMeta = ROAD_MODIFIER_META[raceRes.hitModifier];
      this.audio.playModifierPickup(raceRes.hitModifier);
      this.audio.playGearShiftPop(true);
      this.kartCamShake = Math.max(this.kartCamShake, 0.085);
      this.spawnBurstWake(18, 4.6, 1.4, modMeta.colorHex);
      this.moveBannerText = `${modMeta.label}!`;
      this.moveBannerTimer = 2.0;
      this.emitHudSnapshot();
    } else if (raceRes.hitBoostPad) {
      this.audio.playModifierPickup('boost');
      this.audio.playGearShiftPop(true);
      this.kartCamShake = Math.max(this.kartCamShake, 0.075);
      this.spawnBurstWake(16, 4.4, 1.35, 0x22c55e);
      this.moveBannerText = 'Nitro Boost!';
      this.moveBannerTimer = 1.6;
    }
    if (raceRes.downhillRushTriggered) {
      this.audio.playDownhillRush();
      this.kartCamShake = Math.max(this.kartCamShake, 0.06);
      this.spawnBurstWake(14, 4.2, 1.3, 0x45f5ff);
      if (this.moveBannerTimer <= 0.2) {
        this.moveBannerText = 'Downhill Overdrive!';
        this.moveBannerTimer = 1.7;
      }
    }
    if (raceRes.miniTurboTriggered) {
      const tier = raceRes.driftTierReleased;
      this.audio.playBreezeRingChime(3 + tier);
      this.audio.playGearShiftPop(true);
      this.kartCamShake = Math.max(this.kartCamShake, 0.055 + tier * 0.018);
      const tierColor = tier === 3 ? 0x28ffe8 : tier === 2 ? 0xffc438 : 0x5ed4ff;
      this.spawnBurstWake(14 + tier * 4, 4.2 + tier * 0.4, 1.4, tierColor);
      this.moveBannerText =
        tier === 3 ? 'OVERDRIVE TURBO!' : tier === 2 ? 'Super Drift Boost!' : 'Drift Mini-Turbo!';
      this.moveBannerTimer = 1.65;
    }
    if (raceRes.justShiftedUp) {
      this.audio.playGearShiftPop(false);
    }
    if (raceRes.justLanded > 0.15) {
      this.audio.playSuspensionThud(raceRes.justLanded);
      this.kartCamShake = Math.max(this.kartCamShake, raceRes.justLanded * 0.085);
    }
    if (this.moveBannerTimer > 0) {
      this.moveBannerTimer = Math.max(0, this.moveBannerTimer - dt);
    }

    // Update 3D Kart sprung chassis from real spring-damper suspension (unsprung wheels stay flush on asphalt!)
    const ks = this.kartState;
    this.kart.root.position.set(ks.x, ks.y, ks.z);
    this.kart.root.rotation.order = 'YXZ';
    this.kart.root.rotation.set(ks.pitch, ks.yaw, ks.roll);
    this.kart.shadowDisc.visible = ks.grounded;

    const spdNorm = Math.min(1, Math.abs(ks.speed) / 27.0);
    const curbVibY = ks.curbRumble > 0 ? Math.sin(elapsed * 68) * ks.curbRumble * 0.018 : 0;
    const curbVibRoll = ks.curbRumble > 0 ? Math.cos(elapsed * 54) * ks.curbRumble * 0.014 : 0;
    const targetChassisY = 0.42 + ks.suspensionY - spdNorm * 0.016 + curbVibY;
    this.kart.chassisGroup.position.y = damp(
      this.kart.chassisGroup.position.y,
      targetChassisY,
      24.0,
      dt,
    );
    this.kart.chassisGroup.rotation.x = damp(
      this.kart.chassisGroup.rotation.x,
      ks.suspensionPitch,
      18.0,
      dt,
    );
    this.kart.chassisGroup.rotation.z = damp(
      this.kart.chassisGroup.rotation.z,
      ks.suspensionRoll + curbVibRoll,
      18.0,
      dt,
    );

    // Active Aero Rear Wing: deploys upward as an airbrake under braking, flattens into low-drag DRS on boost!
    const targetWingTilt =
      ks.brakeIntensity > 0.15
        ? ks.brakeIntensity * 0.56
        : ks.boostTimer > 0
          ? -0.22
          : spdNorm * 0.06;
    this.kart.activeWingPivot.rotation.x = damp(
      this.kart.activeWingPivot.rotation.x,
      targetWingTilt,
      14.0,
      dt,
    );

    // Glowing cherry-hot brake rotors under heavy braking
    const targetRotorGlow = ks.brakeIntensity * Math.min(1, Math.abs(ks.speed) / 14) * 2.25;
    this.kart.brakeDiscMat.emissiveIntensity = damp(
      this.kart.brakeDiscMat.emissiveIntensity,
      targetRotorGlow,
      7.5,
      dt,
    );

    this.kart.driverGroup.rotation.y = damp(
      this.kart.driverGroup.rotation.y,
      -ks.steerAngle * 0.36 + ks.slipAngle * 0.25,
      14.0,
      dt,
    );
    this.kart.driverGroup.rotation.z = damp(
      this.kart.driverGroup.rotation.z,
      -ks.lateralG * 0.085,
      14.0,
      dt,
    );

    // Front wheels visibly counter-steer smoothly into drift slip angles!
    const visualWheelYaw = Math.max(
      -0.56,
      Math.min(0.56, -ks.steerAngle * 0.46 + (ks.isDrifting ? ks.slipAngle * 0.48 : 0)),
    );
    this.kart.frontWheelSteerPivots[0].rotation.y = visualWheelYaw;
    this.kart.frontWheelSteerPivots[1].rotation.y = visualWheelYaw;
    for (let i = 0; i < this.kart.wheels.length; i++) {
      this.kart.wheels[i].rotation.x = -ks.wheelAngle;
    }
    const turbineSpin =
      dt * (5.0 + Math.abs(ks.speed) * 1.05 + (ks.boostTimer > 0 ? 22 : 0));
    this.kart.exhaustTurbines[0].rotation.z += turbineSpin;
    this.kart.exhaustTurbines[1].rotation.z -= turbineSpin;
    this.kart.driverScarf.rotation.y =
      Math.sin(elapsed * (9.5 + spdNorm * 11.5)) * (0.14 + spdNorm * 0.28) +
      ks.steerAngle * 0.34 -
      ks.slipAngle * 0.45;
    this.kart.driverScarf.rotation.x =
      0.08 + spdNorm * 0.26 + Math.cos(elapsed * (12 + spdNorm * 7)) * 0.08;
    this.kart.brakeLightsMat.emissiveIntensity =
      kartInput.brake || ks.brakeIntensity > 0.2 ? 2.6 : 0.44;

    // Exhaust Plasma Afterburners + Gearshift Backfire Flash!
    this.kart.exhaustPlasmaMat.uniforms.uTime.value = elapsed;
    const shiftBackfire = ks.shiftTimer > 0.015;
    if (ks.boostTimer > 0) {
      const kartBoostHex =
        this.mode === 'delivery'
          ? this.activeDeliveryUpgradeMods.resolvedNitroColorNum
          : 0x28ffe8;
      this.kart.exhaustPlasmaMat.uniforms.uOuterColor.value.setHex(kartBoostHex);
      this.kart.exhaustPlasmaMat.uniforms.uCoreColor.value.setHex(0xffffff);
      this.kart.exhaustPlasmaMat.uniforms.uIntensity.value = 1.68;
      this.kart.exhaustInnerMat.color.setHex(0xffffff);
      this.kart.exhaustInnerMat.opacity = 0.96;
      const flameScale = 1.62 + Math.sin(elapsed * 28) * 0.22;
      this.kart.exhaustFlames[0].scale.set(1.26, 1.26, flameScale);
      this.kart.exhaustFlames[1].scale.set(1.26, 1.26, flameScale);
      this.kart.exhaustInnerFlames[0].scale.set(1.12, 1.12, flameScale * 0.96);
      this.kart.exhaustInnerFlames[1].scale.set(1.12, 1.12, flameScale * 0.96);
    } else if (shiftBackfire) {
      // Punchy orange-blue sequential upshift exhaust crackle flash!
      this.kart.exhaustPlasmaMat.uniforms.uOuterColor.value.setHex(0xff8c28);
      this.kart.exhaustPlasmaMat.uniforms.uCoreColor.value.setHex(0xfff5d6);
      this.kart.exhaustPlasmaMat.uniforms.uIntensity.value = 1.45;
      this.kart.exhaustInnerMat.color.setHex(0xfff6dc);
      this.kart.exhaustInnerMat.opacity = 0.92;
      this.kart.exhaustFlames[0].scale.set(1.12, 1.12, 1.28);
      this.kart.exhaustFlames[1].scale.set(1.12, 1.12, 1.28);
      this.kart.exhaustInnerFlames[0].scale.set(0.95, 0.95, 1.1);
      this.kart.exhaustInnerFlames[1].scale.set(0.95, 0.95, 1.1);
    } else if (ks.driftTier >= 1 || ks.isDrifting) {
      const outerHex =
        ks.driftTier === 3 ? 0x26ffe6 : ks.driftTier === 2 ? 0xffb830 : 0x52dcff;
      const coreHex = ks.driftTier === 2 ? 0xfff8d4 : 0xf2fdff;
      this.kart.exhaustPlasmaMat.uniforms.uOuterColor.value.setHex(outerHex);
      this.kart.exhaustPlasmaMat.uniforms.uCoreColor.value.setHex(coreHex);
      this.kart.exhaustPlasmaMat.uniforms.uIntensity.value = 0.88 + ks.driftTier * 0.22;
      this.kart.exhaustInnerMat.color.setHex(coreHex);
      this.kart.exhaustInnerMat.opacity = 0.58 + ks.driftTier * 0.14;
      const sparkScale = 0.86 + ks.driftTier * 0.18 + Math.sin(elapsed * 20) * 0.12;
      this.kart.exhaustFlames[0].scale.set(0.96 + ks.driftTier * 0.08, 0.96 + ks.driftTier * 0.08, sparkScale);
      this.kart.exhaustFlames[1].scale.set(0.96 + ks.driftTier * 0.08, 0.96 + ks.driftTier * 0.08, sparkScale);
      this.kart.exhaustInnerFlames[0].scale.set(0.84, 0.84, sparkScale * 0.88);
      this.kart.exhaustInnerFlames[1].scale.set(0.84, 0.84, sparkScale * 0.88);
    } else if (kartInput.throttle && Math.abs(ks.speed) > 4.0) {
      this.kart.exhaustPlasmaMat.uniforms.uOuterColor.value.setHex(0x5ec8ff);
      this.kart.exhaustPlasmaMat.uniforms.uCoreColor.value.setHex(0xe8fbff);
      this.kart.exhaustPlasmaMat.uniforms.uIntensity.value = 0.55 + ks.rpm * 0.55;
      this.kart.exhaustInnerMat.opacity = 0.35 + ks.rpm * 0.28;
      const cruiseScale = 0.58 + ks.rpm * 0.38 + Math.sin(elapsed * 16) * 0.06;
      this.kart.exhaustFlames[0].scale.set(0.74, 0.74, cruiseScale);
      this.kart.exhaustFlames[1].scale.set(0.74, 0.74, cruiseScale);
      this.kart.exhaustInnerFlames[0].scale.set(0.54, 0.54, cruiseScale * 0.88);
      this.kart.exhaustInnerFlames[1].scale.set(0.54, 0.54, cruiseScale * 0.88);
    } else {
      this.kart.exhaustPlasmaMat.uniforms.uIntensity.value = 0;
      this.kart.exhaustInnerMat.opacity = 0;
    }

    const kartSubmerged = ks.y < WATER_LEVEL;
    if (this.sciFiMode) {
      if (kartSubmerged !== this.prevKartSubmerged) {
        this.prevKartSubmerged = kartSubmerged;
        this.kartMorphPulse = 0.001;
        this.audio.playWaterTransform(kartSubmerged);
        this.kartCamShake = Math.max(this.kartCamShake, 0.065);
        this.spawnBurstWake(16, 4.2, 1.35, kartSubmerged ? 0x14ffd8 : 0x5be8ff);
        if (this.moveBannerTimer <= 0.25) {
          this.moveBannerText = kartSubmerged ? 'Hydro-Sub Mode Engaged' : 'Hypercar Surface Mode';
          this.moveBannerTimer = 1.8;
        }
      }
      this.kartSubmergeMorph = damp(this.kartSubmergeMorph, kartSubmerged ? 1 : 0, 4.8, dt);
      if (this.kartMorphPulse > 0) {
        this.kartMorphPulse += dt * 1.75;
        if (this.kartMorphPulse >= 1) this.kartMorphPulse = 0;
      }
      updateSciFiCarWaterTransform(this.kart, this.kartSubmergeMorph, elapsed, this.kartMorphPulse);
    } else {
      this.prevKartSubmerged = kartSubmerged;
      this.kartSubmergeMorph = 0;
      this.kartMorphPulse = 0;
    }

    if (this.kart.underGlowMat) {
      this.kart.underGlowMat.color.setHex(
        kartSubmerged
          ? 0x14ffd8
          : ks.activeModifier === 'golden-chaos'
            ? 0xffd026
            : ks.boostTimer > 0 || ks.driftTier === 3
              ? 0x3ef7dc
              : ks.driftTier === 2
                ? 0xffc845
                : 0x5be8e5,
      );
      this.kart.underGlowMat.opacity =
        kartSubmerged || ks.boostTimer > 0 || ks.driftTier >= 2 || ks.activeModifier === 'golden-chaos'
          ? 0.96
          : 0.72;
    }

    // Dual Rear Tire Skidmark Ribbons laid flush on asphalt during high tire slip / drifting / hard braking
    const hVelSpd = Math.hypot(ks.vx, ks.vz);
    if (ks.grounded && !kartSubmerged && hVelSpd > 3.5 && ks.tireSlipIntensity > 0.26) {
      this.skidSpawnAccum += hVelSpd * dt;
      if (this.skidSpawnAccum >= 0.72) {
        this.skidSpawnAccum = 0;
        const velYaw = Math.atan2(-ks.vx, -ks.vz);
        const skidHex =
          ks.boostTimer > 0 || ks.driftTier === 3
            ? 0x165e68
            : ks.driftTier === 2
              ? 0x4d3412
              : 0x181e28;
        this.stampRearTireSkidmarks(
          ks.x,
          ks.y,
          ks.z,
          ks.yaw,
          ks.pitch,
          velYaw,
          skidHex,
          0.92 + ks.tireSlipIntensity * 0.35,
        );
      }
    } else {
      this.skidSpawnAccum = 0.72;
    }

    // Billowing Dual-Wheel Tire Smoke & Hydro Spray
    if (
      ks.grounded &&
      (ks.tireSlipIntensity > 0.28 || ks.boostTimer > 0 || (kartSubmerged && Math.abs(ks.speed) > 5))
    ) {
      const fx = -Math.sin(ks.yaw);
      const fz = -Math.cos(ks.yaw);
      const rx = Math.cos(ks.yaw);
      const rz = -Math.sin(ks.yaw);
      const puffCount = ks.isDrifting || ks.tireSlipIntensity > 0.55 ? 2 : 1;
      for (let p = 0; p < puffCount; p++) {
        const wp = this.wakeParticles[this.wakeCursor];
        this.wakeCursor = (this.wakeCursor + 1) % this.wakeCount;
        const wheelSide = p === 0 ? -0.78 : 0.78;
        wp.x = ks.x + rx * wheelSide - fx * 1.04 + (Math.random() - 0.5) * 0.22;
        wp.y = ks.y + 0.14;
        wp.z = ks.z + rz * wheelSide - fz * 1.04 + (Math.random() - 0.5) * 0.22;
        wp.vx = -ks.vx * 0.14 + rx * wheelSide * 0.9 + (Math.random() - 0.5) * 1.0;
        wp.vy = (kartSubmerged ? 1.35 : 0.62) + Math.random() * 0.65;
        wp.vz = -ks.vz * 0.14 + rz * wheelSide * 0.9 + (Math.random() - 0.5) * 1.0;
        wp.life = 0;
        wp.maxLife = kartSubmerged ? 0.65 : 0.54;
        wp.scale = ks.boostTimer > 0 ? 0.95 : 0.68 + ks.tireSlipIntensity * 0.42;
        wp.colorHex = kartSubmerged
          ? 0x9cf7ff
          : ks.boostTimer > 0
            ? 0x44f5dc
            : ks.driftTier === 3
              ? 0x7efdf0
              : ks.driftTier === 2
                ? 0xffe29a
                : 0xe9eef4;
      }
    }

    // Dynamic 3-Tier Additive Spark Streaks from rear tires during Drifting, Boosting, or Guardrail Scraping
    const scrapingWall =
      this.guardrailsEnabled &&
      ks.onCurb &&
      Math.abs(ks.speed) > 7;
    if (
      ks.grounded &&
      !kartSubmerged &&
      (ks.isDrifting || ks.boostTimer > 0 || scrapingWall || shiftBackfire)
    ) {
      const sparkCountPerFrame =
        ks.boostTimer > 0 || ks.driftTier >= 2 ? 4 : shiftBackfire ? 3 : 2;
      const fx = -Math.sin(ks.yaw);
      const fz = -Math.cos(ks.yaw);
      const rx = Math.cos(ks.yaw);
      const rz = -Math.sin(ks.yaw);
      for (let s = 0; s < sparkCountPerFrame; s++) {
        const sp = this.sparks[this.sparkCursor];
        this.sparkCursor = (this.sparkCursor + 1) % this.sparkCount;
        const side = s % 2 === 0 ? -0.72 : 0.72;
        sp.x = ks.x + rx * side - fx * 0.88 + (Math.random() - 0.5) * 0.18;
        sp.y = ks.y + 0.18 + Math.random() * 0.14;
        sp.z = ks.z + rz * side - fz * 0.88 + (Math.random() - 0.5) * 0.18;
        const backSpd = 8.0 + Math.random() * 8.5;
        const sideSpray = side * (2.6 + Math.random() * 4.4) + (Math.random() - 0.5) * 2.2;
        sp.vx = -fx * backSpd + rx * sideSpray;
        sp.vy = 2.4 + Math.random() * 3.8;
        sp.vz = -fz * backSpd + rz * sideSpray;
        sp.life = 0;
        sp.maxLife = 0.24 + Math.random() * 0.2;
        sp.scale = ks.boostTimer > 0 || ks.driftTier === 3 ? 1.2 : ks.driftTier === 2 ? 1.08 : 0.86;
        sp.colorHex =
          ks.boostTimer > 0 || ks.driftTier === 3
            ? s % 2 === 0
              ? 0x42fff0
              : 0xffffff
            : ks.driftTier === 2 || scrapingWall || shiftBackfire
              ? s % 2 === 0
                ? 0xffbe2e
                : 0xfff5b8
              : 0x74d8ff;
      }
    }

    this.updateKartChaseCamera(dt, elapsed);

    // Silence flight wind drone & run dedicated synthesized PC car engine + tire screech + curb rumble!
    this.audio.updateFlightSound(0, 0, false);
    this.audio.updateKartSound({
      active: true,
      rpm: ks.rpm,
      speed: ks.speed,
      throttle: kartInput.throttle,
      boost: ks.boostTimer > 0,
      tireSlip: ks.grounded ? ks.tireSlipIntensity : 0,
      curbRumble: ks.grounded ? ks.curbRumble : 0,
      submerged: kartSubmerged,
      sciFiMode: this.sciFiMode,
      downhillBonus: ks.downhillOverdrive,
    });

    const totalDist = Math.max(1, this.inkRaceNodes[this.inkRaceNodes.length - 1].dist);
    const progress = Math.max(0, Math.min(1, ks.progressDist / totalDist));
    const displayKmh = Math.round(Math.abs(ks.speed) * KART_KMH_SCALE);

    if (this.liveRefs.speedBarEl) {
      const sNorm = Math.max(0, Math.min(1, Math.abs(ks.speed) / 36));
      this.liveRefs.speedBarEl.style.transform = `scaleX(${(0.12 + sNorm * 0.88).toFixed(3)})`;
    }
    this.setLeafText(this.liveRefs.speedValueEl, `${displayKmh}`);
    if (this.liveRefs.timeValueEl) {
      const totalSec = Math.floor(ks.elapsedTime);
      this.setLeafText(
        this.liveRefs.timeValueEl,
        `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`,
      );
    }
    if (this.liveRefs.kartProgressBarEl) {
      this.liveRefs.kartProgressBarEl.style.transform = `scaleX(${progress.toFixed(3)})`;
    }
    this.setLeafText(this.liveRefs.kartProgressTextEl, `${Math.round(progress * 100)}%`);

    // 60Hz Direct DOM Telemetry for PC Racing Tachometer, Gear, KM/H & 3-Tier Drift/Nitro Cluster
    if (this.liveRefs.kartKmhEl) {
      this.setLeafText(this.liveRefs.kartKmhEl, `${displayKmh}`);
    }
    if (this.liveRefs.kartGearEl) {
      const gearLabel = ks.gear < 0 ? 'R' : `${ks.gear}`;
      this.setLeafText(this.liveRefs.kartGearEl, gearLabel);
      this.liveRefs.kartGearEl.style.color =
        ks.boostTimer > 0
          ? '#24f5dc'
          : ks.rpm > 0.88
            ? '#ff5a6e'
            : '#f8fbff';
    }
    if (this.liveRefs.kartRpmArcEl) {
      // Arc path total length is 220 (240° sweep)
      const dashOffset = (220 * (1 - Math.max(0.05, Math.min(1, ks.rpm)))).toFixed(1);
      this.liveRefs.kartRpmArcEl.style.strokeDashoffset = dashOffset;
      this.liveRefs.kartRpmArcEl.style.stroke =
        ks.boostTimer > 0
          ? '#28ffe8'
          : ks.rpm > 0.87
            ? '#ff4d6a'
            : ks.rpm > 0.68
              ? '#ffb838'
              : '#42d4ff';
    }
    if (this.liveRefs.kartRpmTextEl) {
      const rpmVal = Math.round(1200 + ks.rpm * 7800);
      this.setLeafText(this.liveRefs.kartRpmTextEl, `${(rpmVal / 1000).toFixed(1)}k`);
    }
    if (this.liveRefs.kartDriftBarEl) {
      const isBoostActive = ks.boostTimer > 0;
      const barFrac = isBoostActive
        ? Math.max(0, Math.min(1, ks.boostTimer / 2.15))
        : Math.max(0, Math.min(1, ks.driftCharge / 2.1));
      this.liveRefs.kartDriftBarEl.style.transform = `scaleX(${barFrac.toFixed(3)})`;
      this.liveRefs.kartDriftBarEl.style.backgroundColor = isBoostActive
        ? '#26ffe6'
        : ks.driftTier === 3
          ? '#26ffe6'
          : ks.driftTier === 2
            ? '#ffba32'
            : ks.driftTier === 1
              ? '#4cc8ff'
              : '#7b99b5';
    }
    if (this.liveRefs.kartDriftLabelEl) {
      const label =
        ks.boostTimer > 0
          ? 'NITRO BOOST'
          : ks.driftTier === 3
            ? 'OVERDRIVE READY'
            : ks.driftTier === 2
              ? 'SUPER DRIFT'
              : ks.driftTier === 1
                ? 'DRIFT READY'
                : ks.isDrifting
                  ? 'DRIFTING'
                  : 'DRIFT / NITRO';
      this.setLeafText(this.liveRefs.kartDriftLabelEl, label);
    }

    const activeChaosMeta = ks.activeChaosEffect ? GOLDEN_CHAOS_EFFECTS[ks.activeChaosEffect] : null;
    if (activeChaosMeta) {
      this.setInkStatusBanner(
        `★ ${activeChaosMeta.label} · ${activeChaosMeta.description}`,
        activeChaosMeta.isPositive ? 'good' : 'warn',
      );
    } else if (!ks.grounded && (ks.activeModifier === 'moon-bounce' || ks.activeChaosEffect === 'zero-g-glide')) {
      this.setInkStatusBanner('Low-G Sky Jump!', 'good');
    } else if (!ks.grounded) {
      this.setInkStatusBanner('Off the Road! Falling...', 'warn');
    } else if (ks.isSubmerged && ks.activeModifier !== 'hydro-jet' && ks.activeChaosEffect !== 'aqua-phase') {
      this.setInkStatusBanner(
        this.sciFiMode
          ? 'Hydro-Sub Mode · Water Drag Active (Shorter Cut!)'
          : 'Underwater Slowdown — Hit Blue Hydro Jet!',
        'warn',
      );
    } else if (ks.downhillOverdrive > 0.35) {
      this.setInkStatusBanner('Downhill Gravity Overdrive — Carrying Bonus Speed!', 'good');
    } else if (ks.onCurb) {
      this.setInkStatusBanner('Edge Curb — Steer Back In!', 'warn');
    } else if (ks.driftTier === 3) {
      this.setInkStatusBanner('OVERDRIVE Charged — Release Space!', 'good');
    } else if (ks.driftTier >= 1) {
      this.setInkStatusBanner('Drift Charged — Release for Turbo!', 'good');
    } else {
      this.setInkStatusBanner('', 'warn');
    }

    if (this.liveRefs.flowBadgeEl) {
      const modBadge = activeChaosMeta
        ? `★ ${activeChaosMeta.label}`
        : ks.activeModifier
          ? ROAD_MODIFIER_META[ks.activeModifier].label
          : '';
      this.setLeafText(
        this.liveRefs.flowBadgeEl,
        this.moveBannerTimer > 0 && this.moveBannerText
          ? this.moveBannerText
          : modBadge
            ? modBadge
            : !ks.grounded
              ? 'Airborne!'
              : ks.downhillOverdrive > 0.35
                ? 'Downhill Overdrive!'
                : ks.isSubmerged
                  ? this.sciFiMode
                    ? 'Hydro-Sub Mode'
                    : 'Underwater Drag'
                  : ks.boostTimer > 0
                    ? 'Nitro Boost!'
                    : ks.isDrifting
                      ? 'Power Drift'
                      : `Gear ${ks.gear < 0 ? 'R' : ks.gear}`,
      );
      this.liveRefs.flowBadgeEl.style.opacity = '0.95';
    }

    if (elapsed - this.lastMinimapRender >= 0.05) {
      this.lastMinimapRender = elapsed;
      this.renderInkMinimap();
    }

    if (raceRes.fellOffEdge) {
      this.audio.updateFlightSound(0, 0, false);
      this.audio.updateKartSound(null);
      this.audio.playWingBeatWhoosh();
      this.journey.elapsedTime = ks.elapsedTime;
      this.emitHudSnapshot();
      this.setPhase('gameover');
      return;
    }

    if (raceRes.crossedFinish) {
      this.audio.updateKartSound(null);
      this.audio.playCompletionChord();
      this.journey.elapsedTime = ks.elapsedTime;
      this.emitHudSnapshot();
      this.setPhase('gameover');
    }
  }

  private updateHoverboardRacing(dt: number, elapsed: number): void {
    setInkDeckSciFiMode(this.inkDeck, this.isHologramStyle(), elapsed);
    if (!this.hoverState || this.inkRaceNodes.length < 2) return;

    // Direct camera-relative movement (Left Stick / WASD / L1-R1 MOVE the board; rotation & alignment happen automatically!)
    const hoverMove = this.computeHoverboardDirectMove(false);

    const flipHold =
      this.keysPressed.has('Space') ||
      this.touchHoverJump ||
      this.gamepadSnap.primaryHeld;
    const dropHold =
      this.keysPressed.has('KeyS') ||
      this.keysPressed.has('ArrowDown') ||
      this.touchHoverDrop ||
      this.gamepadSnap.secondaryHeld ||
      this.gamepadSnap.leftTrigger > 0.25;
    const boostHold =
      this.keysPressed.has('KeyW') ||
      this.keysPressed.has('ArrowUp') ||
      this.touchKartThrottle ||
      this.gamepadSnap.rightTrigger > 0.2;

    const jumpRisingEdge = flipHold && !this.prevHoverFlipHold;
    this.prevHoverFlipHold = flipHold;

    const hoverInput: HoverboardInput = {
      steerX: hoverMove.steerX,
      jumpPressed:
        this.hoverJumpJustPressed || this.gamepadSnap.primaryJustPressed || jumpRisingEdge,
      flipHold,
      dropHold,
      brakeHold: dropHold,
      boostHold,
      airRoll: 0,
      airPitch: 0,
      airYaw: 0,
      airStrafe: 0,
      directMoveX: hoverMove.directMoveX,
      directMoveZ: hoverMove.directMoveZ,
      autoAlign: true,
    };
    this.hoverJumpJustPressed = false;

    const res = stepHoverboardOnRoad(
      this.hoverState,
      this.inkRaceNodes,
      hoverInput,
      dt,
      this.mapData.groundHeightAt,
      this.guardrailsEnabled,
    );
    this.hoverState = res.next;
    const hs = this.hoverState;

    // Keep flight anchor & ambient particle origin synced to hoverboard
    this.flight.x = hs.x;
    this.flight.y = hs.y + 1.1;
    this.flight.z = hs.z;
    this.flight.speed = hs.speed;
    this.flight.vx = hs.vx;
    this.flight.vy = hs.vy;
    this.flight.vz = hs.vz;

    // Underwater Hydro-Fin transformation feedback
    const subNow = hs.isSubmerged;
    if (subNow !== this.prevHoverSubmerged) {
      this.prevHoverSubmerged = subNow;
      this.hoverMorphPulse = 0.001;
      this.audio.playWaterTransform(subNow);
      this.spawnBurstWake(16, 4.2, 1.35, subNow ? 0x14ffd8 : 0x52e8ff);
      this.moveBannerText = subNow ? 'Hydro-Fin Sub Mode!' : 'Aero Hoverboard Mode';
      this.moveBannerTimer = 1.6;
    }
    this.hoverSubmergeMorph = damp(this.hoverSubmergeMorph, subNow ? 1 : 0, 5.2, dt);
    if (this.hoverMorphPulse > 0) {
      this.hoverMorphPulse += dt * 1.85;
      if (this.hoverMorphPulse >= 1) this.hoverMorphPulse = 0;
    }

    // Audio & burst VFX cues
    const roadMeta = ROAD_INK_TYPE_META[hs.currentRoadType];
    if (res.jumped) {
      this.audio.playHoverJump();
      this.spawnBurstWake(10, 3.6, 1.15, roadMeta.colorHex);
      this.moveBannerText = flipHold ? 'Backflip Launch!' : 'Sky Launch!';
      this.moveBannerTimer = 0.9;
      this.emitHudSnapshot();
    } else if (res.crestLaunched) {
      this.audio.playHoverJump();
      this.spawnBurstWake(13, 4.2, 1.3, roadMeta.colorHex);
      this.moveBannerText = flipHold ? 'Crest Backflip!' : 'Crest Launch!';
      this.moveBannerTimer = 1.05;
      this.emitHudSnapshot();
    }
    if (res.landedRating) {
      this.audio.playHoverLanding(res.landedRating, hs.perfectStreak);
      const landHex =
        res.landedRating === 'perfect'
          ? 0x4dff88
          : res.landedRating === 'ok'
            ? 0xffe14d
            : res.landedRating === 'rough'
              ? 0xff9d3b
              : 0xff3b3b;
      this.spawnBurstWake(res.landedRating === 'perfect' ? 18 : 10, 4.2, 1.3, landHex);
      if (res.landedRating === 'crash') {
        this.kartCamShake = Math.max(this.kartCamShake, 0.55);
      } else if (res.landedRating === 'perfect') {
        this.moveBannerText =
          hs.currentRoadType === 'aerial'
            ? `GOLD PERFECT LANDING! ×${hs.combo}`
            : `PERFECT LANDING! ×${hs.combo}`;
        this.moveBannerTimer = 1.5;
      }
      this.emitHudSnapshot();
    }
    if (res.hitChaosEffect) {
      this.audio.playGoldenChaosRoll(res.hitChaosEffect.isPositive);
      this.spawnBurstWake(20, 4.8, 1.5, 0xffd026);
      this.moveBannerText = `★ ${res.hitChaosEffect.label}!`;
      this.moveBannerTimer = 2.4;
      this.emitHudSnapshot();
    } else if (res.hitModifier) {
      const mMeta = ROAD_MODIFIER_META[res.hitModifier];
      this.audio.playModifierPickup(res.hitModifier);
      this.spawnBurstWake(12, 3.8, 1.25, mMeta.colorHex);
      this.moveBannerText = `${mMeta.label}!`;
      this.moveBannerTimer = 1.6;
    }
    if (res.downhillRushTriggered) {
      this.audio.playDownhillRush();
    }
    if (this.moveBannerTimer > 0) {
      this.moveBannerTimer = Math.max(0, this.moveBannerTimer - dt);
    }

    // Reset ribbon trails cleanly when recovering from a crash teleport
    if (this.prevHoverCrashed && !hs.crashed) {
      resetHoverboardTrails(this.hoverboardRig);
    }
    this.prevHoverCrashed = hs.crashed;

    // Update 3D Hoverboard + Articulated Aero-Nomad Pilot Rig
    updateHoverboardRig(
      this.hoverboardRig,
      {
        x: hs.x,
        y: hs.y,
        z: hs.z,
        yaw: hs.yaw,
        pitch: hs.pitch,
        roll: hs.roll,
        speed: hs.speed,
        vy: hs.vy,
        grounded: hs.onSurface,
        isFlipping: !hs.onSurface && flipHold && !hs.crashed,
        isFastDropping: !hs.onSurface && dropHold && !hs.crashed,
        isCrashing: hs.crashed,
        crashTimer: hs.crashTimer,
        landingSquash: hs.squash,
        hoverFloat: hs.hoverFloat,
        boostTimer: hs.boostTimer,
        roadColorHex: this.isMultiColorHoloRoad() ? roadMeta.colorHex : 0x00e5ff,
        submergeMorph: this.hoverSubmergeMorph,
        morphPulse: this.hoverMorphPulse,
        carveLean: hs.lean,
        carveEnergy: hs.carveEnergy,
        steerInput: hs.smoothSteer,
        tuck: hs.tuck,
        dropCrouch: hs.dropCrouch,
        throttleBoost: hs.throttleBoost,
        flipRot: hs.flipRot,
        rollFlipRot: hs.rollFlipRot,
        rollSpinRate: hs.rollSpinRate,
        carveVel: hs.carveVel,
        airTime: hs.airTime,
        perfectPulse: hs.perfectPulse,
        crestPopCharge: hs.crestPopCharge,
      },
      elapsed,
    );

    // Update 3D Projected Landing Alignment Ring in midair
    const preview = predictHoverboardLanding(
      hs,
      this.inkRaceNodes,
      dropHold,
      this.mapData.groundHeightAt,
    );
    this.lastLandingPreview = preview;
    updateLandingRingVisual(
      this.landingRingVisual,
      {
        visible: preview.visible,
        x: preview.x,
        y: preview.y,
        z: preview.z,
        slopePitch: preview.slopePitch,
        slopeRoll: preview.slopeRoll,
        yaw: hs.yaw,
        colorHex: preview.colorHex,
      },
      elapsed,
    );

    const speedNorm = Math.max(0, Math.min(1.2, hs.speed / 30));
    if (this.inkTopDownCamEnabled) {
      this.inkRaceTopDownYaw = expDampAngle(this.inkRaceTopDownYaw, hs.yaw, 1.35, dt);
      this.updateInkTopDownCamera(
        dt,
        hs.x,
        hs.y,
        hs.z,
        hs.vx,
        hs.vz,
        this.inkRaceTopDownYaw,
        24 + speedNorm * 4,
        38 + speedNorm * 4,
        48,
        7.0,
      );
    } else {
      // Silky Frame-Rate-Independent Hoverboard Chase Camera with Carve Swing & Horizon Bank
      this.kartCamYaw = expDampAngle(this.kartCamYaw, hs.yaw, hs.onSurface ? 8.2 : 4.5, dt);
      const airPull = hs.onSurface ? 0 : Math.min(3.3, hs.airTime * 2.4 + (hs.tuck > 0.15 ? 0.65 : 0));
      const targetDist = 6.05 + speedNorm * 1.15 + airPull;
      const targetHeight = hs.onSurface ? 2.38 + speedNorm * 0.28 : 1.98 + airPull * 0.26;
      this.kartCamDist = expDamp(this.kartCamDist, targetDist, 5.5, dt);
      this.kartCamHeight = expDamp(this.kartCamHeight, targetHeight, 5.5, dt);
      this.kartCamShake = expDamp(this.kartCamShake, 0, 8.5, dt);
      this.hoverCamLateral = expDamp(
        this.hoverCamLateral,
        hs.onSurface ? -hs.lean * 0.92 : -hs.lean * 0.35,
        5.8,
        dt,
      );
      this.kartCamLookLat = expDamp(
        this.kartCamLookLat,
        hs.onSurface ? -hs.lean * 1.35 : -hs.lean * 0.45,
        5.5,
        dt,
      );
      this.hoverCamRoll = expDamp(
        this.hoverCamRoll,
        hs.onSurface ? hs.lean * 0.056 : hs.lean * 0.022,
        5.4,
        dt,
      );

      // Rider-anchored polar orbit chase camera: zero Cartesian chord-cutting or lag when rotating >180°!
      const camYaw = this.kartCamYaw + this.freeLookYawOffset;
      const fx = -Math.sin(camYaw);
      const fz = -Math.cos(camYaw);
      const rx = Math.cos(camYaw);
      const rz = -Math.sin(camYaw);
      const shakeX = (Math.random() - 0.5) * this.kartCamShake * 0.32;
      const shakeY = (Math.random() - 0.5) * this.kartCamShake * 0.22;
      const rawCamX = hs.x - fx * this.kartCamDist + rx * this.hoverCamLateral + shakeX;
      const rawCamZ = hs.z - fz * this.kartCamDist + rz * this.hoverCamLateral;
      const minTerrainCamY =
        Math.max(this.mapData.groundHeightAt(rawCamX, rawCamZ), hs.isSubmerged ? WATER_LEVEL - 12 : WATER_LEVEL + 0.65) +
        1.35;
      const targetCamY = Math.max(hs.y + this.kartCamHeight + shakeY, minTerrainCamY);
      const yFollow = 1 - Math.exp(-9.2 * dt);
      this.camPos.x = rawCamX;
      this.camPos.y += (targetCamY - this.camPos.y) * yFollow;
      this.camPos.z = rawCamZ;

      this.camLook.set(
        hs.x + fx * (hs.onSurface ? 10.8 : 7.8) + rx * this.kartCamLookLat,
        hs.y + (hs.onSurface ? 1.02 : 0.42),
        hs.z + fz * (hs.onSurface ? 10.8 : 7.8) + rz * this.kartCamLookLat,
      );
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      if (Math.abs(this.hoverCamRoll) > 0.0005) {
        this.camera.rotateZ(this.hoverCamRoll);
      }

      const targetFov = 59 + speedNorm * 9.5 + (hs.boostTimer > 0 ? 4.8 : 0) + hs.downhillOverdrive * 3.8;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = expDamp(this.camera.fov, targetFov, 6.2, dt);
        this.camera.updateProjectionMatrix();
      }
    }

    // Airy plasma turbine + rushing wind sound
    this.audio.updateKartSound(null);
    this.audio.updateFlightSound(
      Math.max(12, hs.speed * 0.9),
      hs.boostTimer > 0 ? 0.85 : 0.25,
      true,
      0,
      Math.min(1, Math.abs(hs.roll) * 1.4),
      hs.isSubmerged ? 0.85 : 0,
    );

    // Live 60Hz DOM Telemetry (true m/s -> km/h scaling!)
    const totalDist = Math.max(1, this.inkRaceNodes[this.inkRaceNodes.length - 1].dist);
    const progress = Math.max(0, Math.min(1, hs.progressDist / totalDist));
    const displayKmh = Math.round(hs.speed * 3.6);
    if (this.liveRefs.speedBarEl) {
      this.liveRefs.speedBarEl.style.transform = `scaleX(${Math.min(1, 0.14 + speedNorm * 0.86).toFixed(3)})`;
    }
    this.setLeafText(this.liveRefs.speedValueEl, `${displayKmh}`);
    this.setLeafText(this.liveRefs.kartKmhEl, `${displayKmh}`);
    if (this.liveRefs.timeValueEl) {
      const totalSec = Math.floor(hs.elapsedTime);
      this.setLeafText(
        this.liveRefs.timeValueEl,
        `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`,
      );
    }
    if (this.liveRefs.kartProgressBarEl) {
      this.liveRefs.kartProgressBarEl.style.transform = `scaleX(${progress.toFixed(3)})`;
    }
    this.setLeafText(this.liveRefs.kartProgressTextEl, `${Math.round(progress * 100)}%`);

    const activeChaosMeta = hs.activeChaosEffect ? GOLDEN_CHAOS_EFFECTS[hs.activeChaosEffect] : null;
    if (activeChaosMeta) {
      this.setInkStatusBanner(
        `★ ${activeChaosMeta.label} · ${activeChaosMeta.description}`,
        activeChaosMeta.isPositive ? 'good' : 'warn',
      );
    } else if (hs.crashed) {
      this.setInkStatusBanner('Wipeout! Auto-recovering onto Hologram Deck...', 'warn');
    } else if (hs.downhillOverdrive > 0.35) {
      this.setInkStatusBanner('Downhill Gravity Overdrive — Carrying Bonus Speed!', 'good');
    } else if (hs.isSubmerged && hs.activeModifier !== 'hydro-jet' && hs.activeChaosEffect !== 'aqua-phase') {
      this.setInkStatusBanner('Hydro-Fin Sub Mode · Shorter Cut (Water Drag Active)', 'warn');
    } else {
      this.setInkStatusBanner('', 'warn');
    }

    if (this.liveRefs.flowBadgeEl) {
      this.setLeafText(
        this.liveRefs.flowBadgeEl,
        this.moveBannerTimer > 0 && this.moveBannerText
          ? this.moveBannerText
          : !hs.onSurface
            ? flipHold
              ? 'Backflipping!'
              : 'Airborne'
            : `${roadMeta.label} · ${roadMeta.shortLabel}`,
      );
      this.liveRefs.flowBadgeEl.style.opacity = '0.95';
    }

    if (elapsed - this.lastMinimapRender >= 0.05) {
      this.lastMinimapRender = elapsed;
      this.renderInkMinimap();
    }
    if (elapsed - this.lastHoverHudSync >= 0.08) {
      this.lastHoverHudSync = elapsed;
      this.emitHudSnapshot();
    }

    if (res.finishedNow) {
      this.audio.updateFlightSound(0, 0, false);
      this.audio.playCompletionChord();
      this.journey.elapsedTime = hs.elapsedTime;
      this.emitHudSnapshot();
      this.setPhase('gameover');
    }
  }

  private updateOpenWorldGroundVehicle(dt: number, elapsed: number): void {
    const useHover = this.isHoverStyle();
    if (useHover) {
      if (!this.hoverState) {
        this.enterOpenWorldGroundVehicle(this.flight.x, this.flight.z, this.flight.yaw, false);
      }
      if (!this.hoverState) return;

      // Direct camera-relative movement: Left Joystick / WASD / L1-R1 MOVE the Hoverboard directly;
      // board rotation, carving lean & airborne landing alignment happen automatically (no manual rotate buttons)!
      const pModHover =
        this.mode === 'delivery' && this.deliveryState ? this.deliveryPickupMods : null;
      const hoverMove = this.computeHoverboardDirectMove(Boolean(pModHover?.invertControls));

      const flipHold =
        this.keysPressed.has('Space') ||
        this.touchHoverJump ||
        this.gamepadSnap.primaryHeld;
      const dropHold =
        this.keysPressed.has('KeyS') ||
        this.keysPressed.has('ArrowDown') ||
        this.touchHoverDrop ||
        this.gamepadSnap.secondaryHeld ||
        this.gamepadSnap.leftTrigger > 0.25;
      const boostHold =
        this.keysPressed.has('KeyW') ||
        this.keysPressed.has('ArrowUp') ||
        this.touchKartThrottle ||
        this.gamepadSnap.rightTrigger > 0.2;

      const jumpRisingEdge = flipHold && !this.prevHoverFlipHold;
      this.prevHoverFlipHold = flipHold;

      const effectiveHoverBoost = pModHover?.boostDisabled
        ? false
        : boostHold || Boolean(pModHover?.forceMaxSurge);

      const fModHover =
        this.mode === 'delivery' && this.deliveryState ? this.deliveryFlowMods : null;
      const hoverInput: HoverboardInput = {
        steerX:
          hoverMove.steerX *
          (pModHover ? pModHover.turnRateScale : 1) *
          (fModHover ? fModHover.handlingMultiplier : 1),
        jumpPressed:
          this.hoverJumpJustPressed || this.gamepadSnap.primaryJustPressed || jumpRisingEdge,
        flipHold,
        dropHold,
        brakeHold: dropHold,
        boostHold: effectiveHoverBoost,
        autoCruise: this.touchControlsEnabled && !this.gamepadSnap.connected,
        airRoll: 0,
        airPitch: 0,
        airYaw: 0,
        airStrafe: 0,
        directMoveX: hoverMove.directMoveX,
        directMoveZ: hoverMove.directMoveZ,
        autoAlign: true,
      };
      this.hoverJumpJustPressed = false;

      const openWorldRoamRadius = this.activeProceduralMap
        ? PROC_PLAYABLE_RADIUS
        : Math.max(this.mapData.softRadius, GLADE_HALF_SIZE - 55);
      const hoverOpts =
        this.mode === 'delivery' && this.deliveryState
          ? {
              speedScale: Math.max(
                0.68,
                this.activeDeliveryUpgradeMods.speedScale *
                  this.deliverySurfaceSpeedScale *
                  (pModHover?.speedMultiplier ?? 1) *
                  (fModHover?.speedMultiplier ?? 1) *
                  this.deliveryActiveResource.speedMultiplier *
                  getPostMorphSpeedMultiplier(this.deliveryMorphState),
              ),
              accelScale:
                this.activeDeliveryUpgradeMods.accelScale *
                (this.deliveryOnRoad ? 1.04 : 0.98) *
                (pModHover?.boostDisabled || this.deliveryActiveResource.boostDisabled ? 0.75 : 1),
              landingToleranceScale:
                this.activeDeliveryUpgradeMods.landingToleranceScale *
                (pModHover?.lowGActive ? 1.45 : 1),
            }
          : undefined;
      const prevHoverFlips = this.hoverState.flipsLanded;
      const res = stepOpenWorldHoverboard(
        this.hoverState,
        hoverInput,
        this.sampleDrivableGroundHeight,
        openWorldRoamRadius,
        dt,
        hoverOpts,
      );
      this.hoverState = res.next;
      const hs = this.hoverState;
      const didFlipThisLanding = hs.flipsLanded > prevHoverFlips;

      // Sky Launch Ramp vault on procedural morph maps: catapults Hoverboard cleanly into Air Morph window!
      if (this.activeProceduralMap && hs.speed >= 9 && elapsed - this.lastRampLaunchAt > 1.2) {
        const rampHit = this.activeProceduralMap.sampleRampAt(hs.x, hs.z);
        if (rampHit && rampHit.progress >= 0.72) {
          this.lastRampLaunchAt = elapsed;
          hs.onSurface = false;
          hs.vy = Math.max(hs.vy, 13.4);
          hs.y += 1.05;
          hs.boostTimer = Math.max(hs.boostTimer, 1.5);
          this.grantSkillPoints('ramp-launch', {
            label: 'RAMP LAUNCH',
            subtitle: 'Sky Vault',
            pos: { x: hs.x, y: hs.y, z: hs.z },
            shockwave: true,
          });
          this.audio.playHoverJump();
        }
      }

      // Legendary Low-G Thruster: near-zero gravity air float + full boost air-steering across rooftops!
      if (pModHover?.lowGActive) {
        if (res.jumped || res.crestLaunched) {
          hs.vy = Math.max(hs.vy, 14.5);
        } else if (!hs.onSurface) {
          hs.vy += 14.2 * dt;
          if (flipHold) hs.vy = Math.min(16, hs.vy + 7.5 * dt);
          hs.yaw -= hoverMove.steerX * 2.1 * dt;
          const fxAir = -Math.sin(hs.yaw);
          const fzAir = -Math.cos(hs.yaw);
          const airSpeed = Math.max(hs.speed, 26);
          hs.vx = fxAir * airSpeed;
          hs.vz = fzAir * airSpeed;
          hs.speed = airSpeed;
        }
      }

      // Solid world collisions in BOTH Delivery Mode AND Free Roam (trees, boulders, landmarks, cottages!)
      if (!pModHover?.obstacleImmune) {
        const hoverProfile = getVehicleCollisionProfile('hoverboard');
        const obsCol =
          this.activeProceduralMap && this.proceduralWorldScene
            ? resolveCircleObstaclesCollision(
                hs.x,
                hs.z,
                hs.vx,
                hs.vz,
                hoverProfile.radius,
                hs.y,
                this.proceduralWorldScene.obstacleColliders,
                !hs.onSurface,
                hoverProfile.height,
              )
            : resolveWorldObstacleCollisions(
                hs.x,
                hs.z,
                hs.vx,
                hs.vz,
                hoverProfile.radius,
                hs.y,
                !hs.onSurface,
                hoverProfile.height,
              );
        if (obsCol.hit) {
          hs.x = obsCol.x;
          hs.z = obsCol.z;
          hs.vx = obsCol.vx;
          hs.vz = obsCol.vz;
          const outSpd = obsCol.newSpeed;
          hs.speed = outSpd;
          // Realistic glancing yaw slide deflection so board glides cleanly around boulders/walls
          if (outSpd > 1.4 && obsCol.isGlancing) {
            const slideYaw = Math.atan2(-obsCol.vx, -obsCol.vz);
            const diff = ((slideYaw - hs.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            hs.yaw += diff * 0.42;
          }
          const fxH = -Math.sin(hs.yaw);
          const fzH = -Math.cos(hs.yaw);
          const sideSign = fxH * obsCol.normalZ - fzH * obsCol.normalX;
          hs.roll = Math.max(-0.55, Math.min(0.55, hs.roll + sideSign * Math.min(0.32, obsCol.impactSpeed * 0.025)));
          if (obsCol.impactSpeed > 3.2 && elapsed - this.deliveryLastObstacleHitAt > 0.55) {
            this.deliveryLastObstacleHitAt = elapsed;
            this.audio.playCollisionThud(Math.min(1.2, obsCol.impactSpeed / 14));
            this.kartCamShake = Math.max(this.kartCamShake, Math.min(0.38, 0.14 + obsCol.impactSpeed * 0.015));
            this.deliveryVfxScene.spawnEventSparks(
              obsCol.x,
              hs.y + 0.6,
              obsCol.z,
              0xfde047,
              Math.min(18, Math.round(5 + obsCol.impactSpeed * 0.65)),
              6.5,
            );
            if (this.mode === 'delivery' && this.deliveryState) {
              this.deliveryCollisionCount += 1;
              const dmg = Math.min(14, Math.max(4, Math.round(obsCol.impactSpeed * 0.68)));
              this.applyDeliveryDamage(dmg, `${obsCol.obstacleLabel} Hit`, 0.65);
            }
          }
        }
        if (this.mode === 'delivery' && this.deliveryState && hs.onSurface && !this.activeProceduralMap) {
          const trafCol = resolveTrafficInteractions(
            hs.x,
            hs.z,
            hs.vx,
            hs.vz,
            hs.speed,
            'hoverboard',
            hoverProfile.radius,
            this.deliveryTraffic,
            elapsed,
          );
          if (trafCol.hit) {
            hs.x = trafCol.x;
            hs.z = trafCol.z;
            hs.vx = trafCol.vx;
            hs.vz = trafCol.vz;
            hs.speed = Math.hypot(hs.vx, hs.vz);
            if (hs.speed > 1.4 && trafCol.isGlancing) {
              const slideYaw = Math.atan2(-hs.vx, -hs.vz);
              const diff = ((slideYaw - hs.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
              hs.yaw += diff * 0.38;
            }
            this.deliveryCollisionCount += 1;
            this.audio.playCollisionThud(Math.min(1.2, trafCol.impactSpeed / 14));
            this.kartCamShake = Math.max(this.kartCamShake, 0.28);
            const dmg = Math.min(14, Math.max(5, Math.round(trafCol.impactSpeed * 0.7)));
            this.applyDeliveryDamage(dmg, 'Traffic Bump', 0.65);
          }
        }
      }

      this.flight.x = hs.x;
      this.flight.y = hs.y + 1.0;
      this.flight.z = hs.z;
      this.flight.yaw = hs.yaw;
      this.flight.speed = hs.speed;
      this.flight.vx = hs.vx;
      this.flight.vy = hs.vy;
      this.flight.vz = hs.vz;
      this.flight.isSwimming = hs.isSubmerged;

      const subNow = hs.isSubmerged;
      if (subNow !== this.prevHoverSubmerged) {
        this.prevHoverSubmerged = subNow;
        this.hoverMorphPulse = 0.001;
        this.audio.playWaterTransform(subNow);
        this.spawnBurstWake(14, 3.8, 1.3, subNow ? 0x14ffd8 : 0x52e8ff);
      }
      this.hoverSubmergeMorph = damp(this.hoverSubmergeMorph, subNow ? 1 : 0, 5.2, dt);
      if (this.hoverMorphPulse > 0) {
        this.hoverMorphPulse += dt * 1.85;
        if (this.hoverMorphPulse >= 1) this.hoverMorphPulse = 0;
      }

      if (res.jumped) {
        this.audio.playHoverJump();
        this.spawnBurstWake(10, 3.5, 1.1, this.getActiveHoloHex());
        this.moveBannerText = flipHold ? 'Backflip Launch!' : 'Hill Launch!';
        this.moveBannerTimer = 0.9;
        this.emitHudSnapshot();
      } else if (res.crestLaunched) {
        this.audio.playHoverJump();
        this.spawnBurstWake(13, 4.1, 1.28, this.getActiveHoloHex());
        this.moveBannerText = flipHold ? 'Crest Backflip!' : 'Crest Launch!';
        this.moveBannerTimer = 1.05;
        this.emitHudSnapshot();
      }
      if (res.landedRating) {
        this.audio.playHoverLanding(res.landedRating, hs.perfectStreak);
        const landHex =
          res.landedRating === 'perfect'
            ? 0x4dff88
            : res.landedRating === 'ok'
              ? 0xffe14d
              : res.landedRating === 'rough'
                ? 0xff9d3b
                : 0xff3b3b;
        this.spawnBurstWake(res.landedRating === 'perfect' ? 16 : 9, 4.0, 1.25, landHex);
        // Award SP + full visual feedback for BOTH Board Flips (perfect or clean ok landing!) AND Perfect Landings!
        if (didFlipThisLanding && (res.landedRating === 'perfect' || res.landedRating === 'ok')) {
          this.grantSkillPoints('backflip', {
            label: res.landedRating === 'perfect' ? 'PERFECT FLIP' : 'BOARD FLIP',
            subtitle: `Combo ×${Math.max(1, hs.combo)} · Flips ${hs.flipsLanded}`,
            pos: { x: hs.x, y: hs.y, z: hs.z },
            shockwave: true,
          });
        } else if (res.landedRating === 'perfect') {
          this.grantSkillPoints('perfect-landing', {
            label: 'PERFECT LANDING',
            subtitle: `Combo ×${Math.max(1, hs.combo)}`,
            pos: { x: hs.x, y: hs.y, z: hs.z },
            shockwave: true,
          });
        }
        if (res.landedRating === 'perfect' || (didFlipThisLanding && res.landedRating === 'ok')) {
          if (this.mode === 'delivery' && this.deliveryState) {
            addFlowBurst(this.deliveryFlow, didFlipThisLanding ? 18 : 14, didFlipThisLanding ? 'Board Flip' : 'Perfect Landing');
            refillVehicleResource(
              this.deliveryVehicleResources,
              'hoverboard',
              HOVERBOARD_TRICK_CHARGE_REWARD,
            );
            this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
            triggerImpactFlash(this.deliveryVfx, didFlipThisLanding ? '#a855f7' : '#34d399', 0.52);
            triggerFovPunch(this.deliveryVfx, 2.6);
            pushKineticCallout(
              this.deliveryVfx,
              didFlipThisLanding ? `BOARD FLIP! ×${hs.combo}` : `PERFECT LANDING! ×${hs.combo}`,
              didFlipThisLanding ? '+24 SP · Aerial Trick' : '+20 SP · Clean Flow',
              didFlipThisLanding ? '#a855f7' : '#10b981',
              'skill',
              1.65,
            );
          }
          this.moveBannerText = didFlipThisLanding
            ? `BOARD FLIP! ×${hs.combo}`
            : `PERFECT LANDING! ×${hs.combo}`;
          this.moveBannerTimer = 1.4;
        } else if (res.landedRating === 'crash') {
          this.kartCamShake = Math.max(this.kartCamShake, 0.48);
        }
        this.emitHudSnapshot();
      }
      // Spatial Near-Miss SP detection for Hoverboard zipping past trees/rocks at high speed!
      if (hs.onSurface && !hs.crashed && hs.speed >= 15.5) {
        this.checkSpatialNearMiss(hs.x, hs.z, hs.y, hs.speed, 0.85, 1.5, false, elapsed);
      }
      if (res.downhillRushTriggered) {
        this.audio.playDownhillRush();
      }
      if (res.waterSkimming && hs.speed > 9) {
        this.rippleSpawnTimer += dt;
        if (this.rippleSpawnTimer >= 0.16) {
          this.rippleSpawnTimer = 0;
          const r = this.ripples[this.rippleCursor];
          this.rippleCursor = (this.rippleCursor + 1) % this.rippleCount;
          r.x = hs.x;
          r.z = hs.z;
          r.life = 0;
          r.maxLife = 1.15;
        }
      }
      if (this.moveBannerTimer > 0) {
        this.moveBannerTimer = Math.max(0, this.moveBannerTimer - dt);
      }

      if (this.prevHoverCrashed && !hs.crashed) {
        resetHoverboardTrails(this.hoverboardRig);
      }
      this.prevHoverCrashed = hs.crashed;

      updateHoverboardRig(
        this.hoverboardRig,
        {
          x: hs.x,
          y: hs.y,
          z: hs.z,
          yaw: hs.yaw,
          pitch: hs.pitch,
          roll: hs.roll,
          speed: hs.speed,
          vy: hs.vy,
          grounded: hs.onSurface,
          isFlipping: !hs.onSurface && flipHold && !hs.crashed,
          isFastDropping: !hs.onSurface && dropHold && !hs.crashed,
          isCrashing: hs.crashed,
          crashTimer: hs.crashTimer,
          landingSquash: hs.squash,
          hoverFloat: hs.hoverFloat,
          boostTimer: hs.boostTimer,
          roadColorHex: this.getActiveHoloHex(),
          submergeMorph: this.hoverSubmergeMorph,
          morphPulse: this.hoverMorphPulse,
          carveLean: hs.lean,
          carveEnergy: hs.carveEnergy,
          steerInput: hs.smoothSteer,
          tuck: hs.tuck,
          dropCrouch: hs.dropCrouch,
          throttleBoost: hs.throttleBoost,
          flipRot: hs.flipRot,
          rollFlipRot: hs.rollFlipRot,
          rollSpinRate: hs.rollSpinRate,
          carveVel: hs.carveVel,
          airTime: hs.airTime,
          perfectPulse: hs.perfectPulse,
          crestPopCharge: hs.crestPopCharge,
        },
        elapsed,
      );

      const preview = predictOpenWorldHoverboardLanding(
        hs,
        dropHold,
        this.mapData.groundHeightAt,
      );
      this.lastLandingPreview = preview;
      updateLandingRingVisual(
        this.landingRingVisual,
        {
          visible: preview.visible,
          x: preview.x,
          y: preview.y,
          z: preview.z,
          slopePitch: preview.slopePitch,
          slopeRoll: preview.slopeRoll,
          yaw: hs.yaw,
          colorHex: preview.colorHex,
        },
        elapsed,
      );

      // Free-look orbit decay
      if (this.freeLookActive) {
        this.freeLookHoldTimer = 0.85;
      } else if (this.freeLookHoldTimer > 0) {
        this.freeLookHoldTimer = Math.max(0, this.freeLookHoldTimer - dt);
      } else {
        this.freeLookYawOffset = expDamp(this.freeLookYawOffset, 0, 3.4, dt);
        this.freeLookPitchOffset = expDamp(this.freeLookPitchOffset, 0, 3.4, dt);
        if (Math.abs(this.freeLookYawOffset) < 0.002) this.freeLookYawOffset = 0;
        if (Math.abs(this.freeLookPitchOffset) < 0.002) this.freeLookPitchOffset = 0;
      }

      this.kartCamYaw = expDampAngle(this.kartCamYaw, hs.yaw, hs.onSurface ? 7.8 : 4.4, dt);
      const speedNorm = Math.max(0, Math.min(1.2, hs.speed / 28));
      const airPull = hs.onSurface ? 0 : Math.min(3.3, hs.airTime * 2.3 + (hs.tuck > 0.15 ? 0.65 : 0));
      this.kartCamDist = expDamp(this.kartCamDist, 6.05 + speedNorm * 1.15 + airPull, 5.5, dt);
      this.kartCamHeight = expDamp(
        this.kartCamHeight,
        hs.onSurface ? 2.42 + speedNorm * 0.3 : 2.02 + airPull * 0.26,
        5.5,
        dt,
      );
      this.kartCamShake = expDamp(this.kartCamShake, 0, 8.5, dt);
      this.hoverCamLateral = expDamp(
        this.hoverCamLateral,
        hs.onSurface ? -hs.lean * 0.92 : -hs.lean * 0.35,
        5.8,
        dt,
      );
      this.kartCamLookLat = expDamp(
        this.kartCamLookLat,
        hs.onSurface ? -hs.lean * 1.3 : -hs.lean * 0.4,
        5.5,
        dt,
      );
      this.hoverCamRoll = expDamp(
        this.hoverCamRoll,
        hs.onSurface ? hs.lean * 0.054 : hs.lean * 0.02,
        5.4,
        dt,
      );

      // Rider-anchored polar orbit chase camera: zero Cartesian chord-cutting or lag when rotating >180°!
      const camYaw = this.kartCamYaw + this.freeLookYawOffset;
      const fx = -Math.sin(camYaw);
      const fz = -Math.cos(camYaw);
      const rx = Math.cos(camYaw);
      const rz = -Math.sin(camYaw);
      const rawCamX = hs.x - fx * this.kartCamDist + rx * this.hoverCamLateral;
      const rawCamZ = hs.z - fz * this.kartCamDist + rz * this.hoverCamLateral;
      const camFloor = Math.max(
        this.mapData.groundHeightAt(rawCamX, rawCamZ) + 1.35,
        hs.isSubmerged ? WATER_LEVEL - 10 : WATER_LEVEL + 0.85,
      );
      const targetCamY = Math.max(
        hs.y + this.kartCamHeight + this.freeLookPitchOffset * 2.5,
        camFloor,
      );
      const yFollow = 1 - Math.exp(-9.0 * dt);
      this.camPos.x = rawCamX;
      this.camPos.y += (targetCamY - this.camPos.y) * yFollow;
      this.camPos.z = rawCamZ;
      this.camLook.set(
        hs.x + fx * (hs.onSurface ? 10.5 : 7.6) + rx * this.kartCamLookLat,
        hs.y + (hs.onSurface ? 1.0 : 0.44),
        hs.z + fz * (hs.onSurface ? 10.5 : 7.6) + rz * this.kartCamLookLat,
      );
      const hoverMorphCam = this.getActiveMorphVfx().getCameraChoreography();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      const totalHoverRoll = this.hoverCamRoll + hoverMorphCam.rollKickRad;
      if (Math.abs(totalHoverRoll) > 0.0005) {
        this.camera.rotateZ(totalHoverRoll);
      }

      const targetFov =
        59 +
        speedNorm * 9.0 +
        (hs.boostTimer > 0 ? 4.5 : 0) +
        hoverMorphCam.fovOffsetDeg +
        (this.mode === 'delivery' ? this.deliveryFlowMods.fovBonusDeg + this.deliveryVfxFovPunch : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = expDamp(
          this.camera.fov,
          targetFov,
          this.getActiveMorphVfx().isActive() ? 13.5 : 6.2,
          dt,
        );
        this.camera.updateProjectionMatrix();
      }

      this.audio.updateKartSound(null);
      this.audio.updateFlightSound(
        Math.max(10, hs.speed * 0.9),
        hs.boostTimer > 0 ? 0.85 : 0.25,
        true,
        res.waterSkimming ? 0.65 : 0,
        Math.min(1, Math.abs(hs.roll) * 1.4),
        hs.isSubmerged ? 0.85 : 0,
      );

      this.journey.elapsedTime += dt;
      const displayKmh = Math.round(hs.speed * 3.6);
      if (this.liveRefs.speedBarEl) {
        this.liveRefs.speedBarEl.style.transform = `scaleX(${Math.min(1, 0.14 + speedNorm * 0.86).toFixed(3)})`;
      }
      this.setLeafText(this.liveRefs.speedValueEl, `${displayKmh}`);
      if (this.liveRefs.timeValueEl) {
        const totalSec = Math.floor(this.journey.elapsedTime);
        this.setLeafText(
          this.liveRefs.timeValueEl,
          `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`,
        );
      }
      if (this.liveRefs.flowBadgeEl) {
        this.setLeafText(
          this.liveRefs.flowBadgeEl,
          this.moveBannerTimer > 0 && this.moveBannerText
            ? this.moveBannerText
            : !hs.onSurface
              ? flipHold
                ? 'Backflipping!'
                : 'Airborne'
              : res.waterSkimming
                ? 'Water Surfing'
                : 'Open World Surf',
        );
        this.liveRefs.flowBadgeEl.style.opacity = '0.95';
      }
      if (elapsed - this.lastHoverHudSync >= 0.1) {
        this.lastHoverHudSync = elapsed;
        this.emitHudSnapshot();
      }
    } else {
      // --- OPEN WORLD HYPERCAR / CLASSIC STREET KART ---
      if (!this.kartState) {
        this.enterOpenWorldGroundVehicle(this.flight.x, this.flight.z, this.flight.yaw, false);
      }
      if (!this.kartState) return;

      let rawKbCarX = 0;
      if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) rawKbCarX -= 1;
      if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) rawKbCarX += 1;
      if (rawKbCarX !== 0) {
        const kbStep = 3.8 * dt;
        if (this.kbCarSteerX < rawKbCarX) this.kbCarSteerX = Math.min(rawKbCarX, this.kbCarSteerX + kbStep);
        else if (this.kbCarSteerX > rawKbCarX) this.kbCarSteerX = Math.max(rawKbCarX, this.kbCarSteerX - kbStep);
      } else {
        this.kbCarSteerX = damp(this.kbCarSteerX, 0, 11.0, dt);
        if (Math.abs(this.kbCarSteerX) < 0.01) this.kbCarSteerX = 0;
      }
      const rawSteerX = Math.max(
        -1,
        Math.min(1, this.touchSteerX + this.gyroSteerX + this.gamepadSnap.moveX + this.kbCarSteerX),
      );

      const pModCar =
        this.mode === 'delivery' && this.deliveryState ? this.deliveryPickupMods : null;
      const effCarSteerX = pModCar?.invertControls ? -rawSteerX : rawSteerX;

      const kartInput: KartInput = {
        throttle:
          Boolean(pModCar?.forceMaxSurge) ||
          this.keysPressed.has('KeyW') ||
          this.keysPressed.has('ArrowUp') ||
          this.touchKartThrottle ||
          this.touchSurge ||
          this.gamepadSnap.rightTrigger > 0.15 ||
          this.gamepadSnap.primaryHeld,
        brake:
          !pModCar?.forceMaxSurge &&
          (this.keysPressed.has('KeyS') ||
            this.keysPressed.has('ArrowDown') ||
            this.touchKartBrake ||
            this.touchTuck ||
            this.gamepadSnap.leftTrigger > 0.15),
        steerX: effCarSteerX,
        drift:
          !pModCar?.boostDisabled &&
          !(this.mode === 'delivery' && this.deliveryActiveResource.boostDisabled) &&
          (this.keysPressed.has('Space') ||
            this.touchKartDrift ||
            this.gamepadSnap.secondaryHeld ||
            this.gamepadSnap.leftBumperHeld ||
            this.gamepadSnap.rightBumperHeld),
      };

      const openWorldCarRadius = this.activeProceduralMap
        ? PROC_PLAYABLE_RADIUS
        : Math.max(this.mapData.softRadius, GLADE_HALF_SIZE - 55);
      const isDeliveryMoto = this.isActiveDeliveryMotorcycle();
      const wheelieHold =
        isDeliveryMoto &&
        !pModCar?.boostDisabled &&
        !(this.mode === 'delivery' && this.deliveryActiveResource.boostDisabled) &&
        (this.keysPressed.has('ShiftLeft') ||
          this.keysPressed.has('ShiftRight') ||
          this.keysPressed.has('KeyE') ||
          this.keysPressed.has('Space') ||
          this.touchMotoWheelie ||
          this.touchKartDrift ||
          this.gamepadSnap.secondaryHeld ||
          this.gamepadSnap.leftBumperHeld ||
          this.gamepadSnap.rightBumperHeld);

      const surfaceDragScale =
        this.mode === 'delivery' && this.deliveryState
          ? computeSurfaceModifiers(
              this.deliveryState.vehicleId,
              this.deliverySurfaceKind,
              this.deliveryWheelieActive,
            ).dragScale
          : 1.0;

      const fModCar =
        this.mode === 'delivery' && this.deliveryState ? this.deliveryFlowMods : null;
      const carOpts =
        this.mode === 'delivery' && this.deliveryState
          ? {
              speedScale: Math.max(
                0.62,
                this.activeDeliveryUpgradeMods.speedScale *
                  this.deliverySurfaceSpeedScale *
                  (pModCar?.speedMultiplier ?? 1) *
                  (fModCar?.speedMultiplier ?? 1) *
                  this.deliveryActiveResource.speedMultiplier *
                  getPostMorphSpeedMultiplier(this.deliveryMorphState),
              ),
              accelScale:
                this.activeDeliveryUpgradeMods.accelScale *
                (this.deliveryOnRoad ? 1.08 : 0.92) *
                (pModCar?.boostDisabled || this.deliveryActiveResource.boostDisabled ? 0.74 : 1),
              handlingScale:
                this.activeDeliveryUpgradeMods.handlingScale *
                (pModCar?.turnRateScale ?? 1) *
                (fModCar?.handlingMultiplier ?? 1),
              surfaceDragScale: surfaceDragScale * (pModCar?.gripScale ?? 1),
              isMotorcycle: isDeliveryMoto,
              wheelieHold,
            }
          : undefined;
      const res = stepOpenWorldCar(
        this.kartState,
        kartInput,
        this.sampleDrivableGroundHeight,
        openWorldCarRadius,
        this.isSciFiCarRider(),
        dt,
        carOpts,
      );
      this.kartState = res.next;
      const ks = this.kartState;
      this.deliveryWheelieActive = res.wheelieActive;
      this.deliveryWheeliePitch = res.wheeliePitch;

      // AAA Motorcycle Wheelie World VFX: launch torque wisps, danger-zone tail-scrape sparks, front-wheel touchdown burst!
      if (isDeliveryMoto) {
        const mFx = -Math.sin(ks.yaw);
        const mFz = -Math.cos(ks.yaw);
        const curBal = res.wheelieBalance ?? 0;
        const wipeNow = (res.wheelieWipeoutProgress ?? 0) > 0.001;
        if (!this.prevMotoWheelieActive && res.wheelieActive && !wipeNow) {
          // Rear-tire launch traction sparks & brief squat pop
          this.deliveryVfxScene.spawnEventSparks(
            ks.x - mFx * 0.85,
            ks.y + 0.16,
            ks.z - mFz * 0.85,
            0xfde68a,
            10,
            6.2,
          );
          triggerSuspensionImpulse(this.deliveryVehAnim, 0.45);
        }
        if (curBal > 0.75 && !wipeNow && Math.random() < dt * 26) {
          // Real-time titanium tail-scrape shower when riding the vertical danger zone!
          this.deliveryVfxScene.spawnEventSparks(
            ks.x - mFx * 1.18,
            ks.y + 0.14,
            ks.z - mFz * 1.18,
            0xff9824,
            4,
            6.8,
          );
        }
        if (this.prevMotoWheelieBal > 0.26 && curBal <= 0.08 && !wipeNow && ks.grounded) {
          // Crisp front-tire touchdown chirp burst + suspension recoil thud!
          this.deliveryVfxScene.spawnEventSparks(
            ks.x + mFx * 0.92,
            ks.y + 0.14,
            ks.z + mFz * 0.92,
            0xe2e8f0,
            12,
            5.8,
          );
          this.audio.playSuspensionThud(Math.min(0.85, 0.35 + this.prevMotoWheelieBal * 0.55));
          triggerSuspensionImpulse(this.deliveryVehAnim, 0.65);
        }
        this.prevMotoWheelieActive = res.wheelieActive;
        this.prevMotoWheelieBal = curBal;
      }

      // Motorcycle Risky Wheelie Loop-Out Fall (holding wheelie too long without balancing!)
      if (res.wheelieWipeout) {
        this.audio.playWheelieWipeout();
        this.kartCamShake = Math.max(this.kartCamShake, 0.58);
        this.deliveryVfxScene.spawnEventSparks(ks.x, ks.y + 0.55, ks.z, 0xf97316, 28, 9.8);
        this.deliveryVfxScene.spawnShockwave({
          x: ks.x,
          y: ks.y + 0.2,
          z: ks.z,
          colorHex: 0xef4444,
          orientation: 'flat',
          startRadius: 0.6,
          endRadius: 4.6,
          duration: 0.44,
        });
        if (this.mode === 'delivery' && this.deliveryState) {
          this.applyDeliveryDamage(10, 'Wheelie Loop-Out!', 0.5);
          pushKineticCallout(
            this.deliveryVfx,
            'LOOP-OUT!',
            'Feather Wheelie to Balance',
            '#ef4444',
            'hazard',
            1.7,
          );
        } else {
          this.moveBannerText = 'Wheelie Loop-Out! Feather to Balance';
          this.moveBannerTimer = 1.65;
        }
      } else if (
        isDeliveryMoto &&
        (res.wheelieWipeoutProgress ?? 0) > 0.08 &&
        (res.wheelieWipeoutProgress ?? 0) < 0.62 &&
        Math.random() < dt * 16
      ) {
        // Scraping asphalt sparks during sideways loop-out slide
        this.deliveryVfxScene.spawnEventSparks(ks.x, ks.y + 0.16, ks.z, 0xf97316, 3, 5.2);
      }

      // Ground Vehicle Natural Ballistic Hill-Crest Launch & Suspension Touchdown Audio/Juice!
      if (res.jumpedOffCrest && ks.vy > 2.2) {
        this.audio.playGroundJumpLaunch(Math.min(1.15, ks.vy / 8.5));
        if (ks.vy > 3.2) {
          this.grantSkillPoints('ramp-launch', {
            label: 'BIG JUMP',
            subtitle: 'Hill Crest Launch',
            pos: { x: ks.x, y: ks.y, z: ks.z },
            shockwave: true,
          });
        }
      }
      if (res.landedFromJump) {
        const impactNorm = Math.min(1.25, (res.landingImpactSpeed ?? 5) / 10);
        this.audio.playSuspensionThud(impactNorm);
        triggerSuspensionImpulse(this.deliveryVehAnim, 0.75 + impactNorm * 0.7);
        this.deliveryVfxScene.spawnEventSparks(ks.x, ks.y + 0.18, ks.z, 0xfde68a, 10, 5.5);
      }

      // Sky Launch Ramp vault on procedural morph maps: launches Motorcycle/Car/Rally Car airborne to open Air Morph!
      if (this.activeProceduralMap && Math.abs(ks.speed) >= 9 && elapsed - this.lastRampLaunchAt > 1.2) {
        const rampHit = this.activeProceduralMap.sampleRampAt(ks.x, ks.z);
        if (rampHit && rampHit.progress >= 0.72) {
          this.lastRampLaunchAt = elapsed;
          ks.grounded = false;
          ks.vy = Math.max(ks.vy, 12.8);
          ks.y += 1.05;
          ks.boostTimer = Math.max(ks.boostTimer, 1.5);
          this.grantSkillPoints('ramp-launch', {
            label: 'RAMP LAUNCH',
            subtitle: 'Sky Vault',
            pos: { x: ks.x, y: ks.y, z: ks.z },
            shockwave: true,
          });
          this.audio.playHoverJump();
        }
      }

      // Bad Pickup: Ice Tires lateral slide slip
      if (pModCar && pModCar.gripScale < 0.3 && Math.abs(ks.speed) > 4) {
        const rightX = Math.cos(ks.yaw);
        const rightZ = -Math.sin(ks.yaw);
        const slidePush = effCarSteerX * Math.abs(ks.speed) * 0.48 * dt;
        ks.x += rightX * slidePush;
        ks.z += rightZ * slidePush;
      }

      // Legendary Low-G Thruster: launch off curbs/hills and soar smoothly across rooftops with full air-steering!
      if (pModCar?.lowGActive) {
        const gY = this.mapData.groundHeightAt(ks.x, ks.z);
        if (this.keysPressed.has('Space') || this.touchKartDrift) {
          ks.vy = Math.min(15, Math.max(ks.vy + 18 * dt, 9.5));
          ks.y += ks.vy * dt;
        } else if (ks.y > gY + 0.25) {
          ks.vy = Math.max(-4.5, ks.vy + 11.5 * dt);
          ks.y = Math.max(gY, ks.y + ks.vy * dt);
        }
        if (ks.y > gY + 0.4) {
          ks.yaw -= effCarSteerX * 1.9 * dt;
          const fxAir = -Math.sin(ks.yaw);
          const fzAir = -Math.cos(ks.yaw);
          const airSpd = Math.max(Math.abs(ks.speed), 24);
          ks.x += fxAir * airSpd * dt * 0.28;
          ks.z += fzAir * airSpd * dt * 0.28;
        }
      }

      // Solid World Collisions in BOTH Delivery Mode AND Free Roam (Trees, Boulders, Landmarks, Cottages!)
      const activeGroundVid: CourierVehicleId =
        this.mode === 'delivery' && this.deliveryState
          ? this.deliveryState.vehicleId
          : isDeliveryMoto
            ? 'motorcycle'
            : this.loadout.rider === 'classic-kart'
              ? 'rally'
              : 'car';
      const groundColProfile = getVehicleCollisionProfile(activeGroundVid);
      const vehicleRadius = groundColProfile.radius;

      if (!pModCar?.obstacleImmune) {
        const obsCol =
          this.activeProceduralMap && this.proceduralWorldScene
            ? resolveCircleObstaclesCollision(
                ks.x,
                ks.z,
                ks.vx,
                ks.vz,
                vehicleRadius,
                ks.y,
                this.proceduralWorldScene.obstacleColliders,
                !ks.grounded,
                groundColProfile.height,
              )
            : resolveWorldObstacleCollisions(
                ks.x,
                ks.z,
                ks.vx,
                ks.vz,
                vehicleRadius,
                ks.y,
                !ks.grounded,
                groundColProfile.height,
              );
        if (obsCol.hit) {
          ks.x = obsCol.x;
          ks.z = obsCol.z;
          ks.vx = obsCol.vx;
          ks.vz = obsCol.vz;

          // Realistic signed-speed projection + glancing yaw alignment (eliminates wall-sticking & jitter!)
          const fxG = -Math.sin(ks.yaw);
          const fzG = -Math.cos(ks.yaw);
          const projForward = obsCol.vx * fxG + obsCol.vz * fzG;
          if (obsCol.isGlancing && obsCol.newSpeed > 1.8) {
            const slideYaw = Math.atan2(-obsCol.vx, -obsCol.vz);
            const diff = ((slideYaw - ks.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            ks.yaw += diff * 0.36;
            const nfx = -Math.sin(ks.yaw);
            const nfz = -Math.cos(ks.yaw);
            ks.speed = obsCol.vx * nfx + obsCol.vz * nfz;
          } else {
            // Head-on or oblique hit: absorb forward momentum & allow natural short rebound
            ks.speed = Math.max(-7.5, Math.min(obsCol.newSpeed, projForward));
            ks.pitch = Math.max(-0.24, ks.pitch - Math.min(0.14, obsCol.impactSpeed * 0.008));
          }
          const sideSign = fxG * obsCol.normalZ - fzG * obsCol.normalX;
          ks.roll = Math.max(-0.42, Math.min(0.42, ks.roll + sideSign * Math.min(0.24, obsCol.impactSpeed * 0.018)));

          if (obsCol.impactSpeed > 3.2 && elapsed - this.deliveryLastObstacleHitAt > 0.55) {
            this.deliveryLastObstacleHitAt = elapsed;
            this.audio.playCollisionThud(Math.min(1.25, obsCol.impactSpeed / 13));
            this.kartCamShake = Math.max(this.kartCamShake, Math.min(0.42, 0.14 + obsCol.impactSpeed * 0.016));
            this.deliveryVfxScene.spawnEventSparks(
              obsCol.x,
              ks.y + 0.65,
              obsCol.z,
              0xffc857,
              Math.min(20, Math.round(6 + obsCol.impactSpeed * 0.7)),
              7.2,
            );
            if (this.mode === 'delivery' && this.deliveryState) {
              this.deliveryCollisionCount += 1;
              const rawDmg = Math.min(16, Math.max(4, Math.round(obsCol.impactSpeed * 0.72)));
              this.applyDeliveryDamage(rawDmg, `${obsCol.obstacleLabel} Hit`, 0.65);
            }
          }
        }
      }

      if (this.mode === 'delivery' && this.deliveryState && !this.activeProceduralMap) {
        const trafRes = resolveTrafficInteractions(
          ks.x,
          ks.z,
          ks.vx,
          ks.vz,
          Math.abs(ks.speed),
          this.deliveryState.vehicleId,
          vehicleRadius,
          this.deliveryTraffic,
          elapsed,
        );
        if (trafRes.hit && !pModCar?.obstacleImmune) {
          ks.x = trafRes.x;
          ks.z = trafRes.z;
          ks.vx = trafRes.vx;
          ks.vz = trafRes.vz;
          const fxT = -Math.sin(ks.yaw);
          const fzT = -Math.cos(ks.yaw);
          const projT = trafRes.vx * fxT + trafRes.vz * fzT;
          if (trafRes.isGlancing && Math.hypot(trafRes.vx, trafRes.vz) > 1.8) {
            const slideYaw = Math.atan2(-trafRes.vx, -trafRes.vz);
            const diff = ((slideYaw - ks.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            ks.yaw += diff * 0.34;
            ks.speed = trafRes.vx * -Math.sin(ks.yaw) + trafRes.vz * -Math.cos(ks.yaw);
          } else {
            ks.speed = Math.max(-7.5, projT);
          }
          this.deliveryCollisionCount += 1;
          this.audio.playCollisionThud(Math.min(1.25, trafRes.impactSpeed / 13));
          this.kartCamShake = Math.max(this.kartCamShake, Math.min(0.42, 0.16 + trafRes.impactSpeed * 0.016));
          this.deliveryVfxScene.spawnEventSparks(ks.x, ks.y + 0.7, ks.z, 0xffd166, 16, 7.5);
          const rawDmg = Math.min(15, Math.max(5, Math.round(trafRes.impactSpeed * 0.72)));
          this.applyDeliveryDamage(rawDmg, 'Traffic Collision', 0.65);
        } else if (trafRes.nearMissTriggered && !pModCar?.boostDisabled) {
          this.deliveryNearMissCount += 1;
          ks.boostTimer = Math.max(ks.boostTimer, 1.35);
          ks.speed = Math.min(40, ks.speed + trafRes.nearMissBoostAdd);
          addFlowBurst(this.deliveryFlow, 12, 'Near Miss');
          this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
          this.audio.playNearMissWhoosh();
          const nearHex = this.activeDeliveryUpgradeMods.resolvedNitroColorNum;
          this.spawnBurstWake(14, 4.2, 1.3, nearHex);
          this.grantSkillPoints('near-miss', {
            label: 'NEAR MISS',
            subtitle: 'Traffic Close Pass',
            pos: { x: ks.x, y: ks.y, z: ks.z },
            shockwave: true,
          });
          triggerImpactFlash(this.deliveryVfx, '#38bdf8', 0.56);
          triggerFovPunch(this.deliveryVfx, 3.2);
          triggerEdgePulse(this.deliveryVfx, 'flow_tier', '#0ea5e9', 0.56);
          pushKineticCallout(this.deliveryVfx, 'NEAR MISS!', '+25 SP · +12% Flow', '#0284c7', 'skill', 1.7);
          this.moveBannerText = 'Near Miss! +25 SP & Speed Burst';
          this.moveBannerTimer = 1.45;
        }

        const bumpRes = checkDeliverySpeedBump(
          ks.x,
          ks.z,
          Math.abs(ks.speed),
          this.deliveryState.vehicleId,
          res.wheelieActive,
          this.deliveryLastBumpId,
        );
        this.deliveryLastBumpId = bumpRes.bumpId;
        if (bumpRes.hit) {
          if (bumpRes.dodgedByWheelie) {
            ks.speed = Math.min(39, ks.speed + bumpRes.bounceBoost);
            ks.boostTimer = Math.max(ks.boostTimer, 0.7);
            addFlowBurst(this.deliveryFlow, 8, 'Wheelie Clear');
            this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
            this.audio.playWheelieBounce();
            this.spawnBurstWake(10, 3.6, 1.1, 0x34d399);
            this.grantSkillPoints('wheelie-clear', {
              label: 'WHEELIE CLEAR',
              subtitle: 'Hazard Vaulted · 0% Dmg',
              pos: { x: ks.x, y: ks.y, z: ks.z },
              shockwave: true,
            });
            triggerImpactFlash(this.deliveryVfx, '#34d399', 0.46);
            triggerFovPunch(this.deliveryVfx, 2.0);
            pushKineticCallout(this.deliveryVfx, 'WHEELIE CLEAR!', '+22 SP · 0% Damage', '#10b981', 'skill', 1.6);
            this.moveBannerText = bumpRes.message;
            this.moveBannerTimer = 1.35;
          } else if (bumpRes.rawCargoDamage > 0) {
            this.kartCamShake = Math.max(this.kartCamShake, 0.22);
            this.applyDeliveryDamage(bumpRes.rawCargoDamage, bumpRes.message, 0.6);
          }
        }
      }

      // Spatial Obstacle Near-Miss SP for Car / Rally / Motorcycle in BOTH Delivery AND Free Roam!
      if (ks.grounded && Math.abs(ks.speed) >= 15.5 && (res.wheelieWipeoutProgress ?? 0) === 0) {
        this.checkSpatialNearMiss(
          ks.x,
          ks.z,
          ks.y,
          Math.abs(ks.speed),
          vehicleRadius,
          groundColProfile.height,
          false,
          elapsed,
        );
      }

      this.flight.x = ks.x;
      this.flight.y = ks.y + 1.0;
      this.flight.z = ks.z;
      this.flight.yaw = ks.yaw;
      this.flight.speed = Math.abs(ks.speed);
      this.flight.vx = ks.vx;
      this.flight.vy = ks.vy;
      this.flight.vz = ks.vz;
      this.flight.isSwimming = ks.isSubmerged;

      if (res.boostTriggered) {
        const nitroHex =
          this.mode === 'delivery'
            ? this.activeDeliveryUpgradeMods.resolvedNitroColorNum
            : 0x3ef7dc;
        const driftLabel =
          res.driftBoostTier >= 3
            ? 'ULTRA DRIFT TURBO'
            : res.driftBoostTier === 2
              ? 'SUPER DRIFT TURBO'
              : 'DRIFT TURBO';
        this.grantSkillPoints('drift-turbo', {
          label: driftLabel,
          subtitle: `Tier ${Math.max(1, res.driftBoostTier ?? 1)} Power Slide`,
          pos: { x: ks.x, y: ks.y, z: ks.z },
          colorHex: nitroHex,
          shockwave: true,
        });
        if (this.mode === 'delivery' && this.deliveryState) {
          addFlowBurst(this.deliveryFlow, 8 + (res.driftBoostTier ?? 1) * 3, 'Drift Turbo');
          this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
          triggerImpactFlash(this.deliveryVfx, '#38bdf8', 0.54);
          triggerFovPunch(this.deliveryVfx, 2.2 + (res.driftBoostTier ?? 1) * 0.5);
          pushKineticCallout(this.deliveryVfx, `${driftLabel}!`, '+18 SP · Clean Flow', '#0284c7', 'skill', 1.55);
        }
        this.audio.playGearShiftPop(true);
        this.spawnBurstWake(14, 4.2, 1.3, nitroHex);
        this.moveBannerText = `${driftLabel}!`;
        this.moveBannerTimer = 1.3;
      }
      if (res.gearShiftedUp) {
        this.audio.playGearShiftPop();
      }
      if (res.downhillRushTriggered) {
        this.audio.playDownhillRush();
      }
      if (this.moveBannerTimer > 0) {
        this.moveBannerTimer = Math.max(0, this.moveBannerTimer - dt);
      }

      const vehAnim = stepVehicleAnimation(this.deliveryVehAnim, {
        dt,
        elapsed,
        speed: ks.speed,
        steerAngle: ks.steerAngle,
        brakeIntensity: ks.brakeIntensity,
        boostActive: ks.boostTimer > 0 || (this.mode === 'delivery' && this.deliveryPickupMods.apexActive),
        wheelieActive: res.wheelieActive,
        drifting: ks.isDrifting,
        grounded: ks.grounded,
        onRoad: this.mode === 'delivery' ? this.deliveryOnRoad : true,
        landingSpeed: Math.abs(ks.vy),
      });

      if (isDeliveryMoto) {
        this.kart.root.visible = false;
        this.kart.shadowDisc.visible = false;
        this.motorcycleRig.setVisible(true);
        this.motorcycleRig.update({
          x: ks.x,
          y: ks.y,
          z: ks.z,
          yaw: ks.yaw,
          pitch: ks.pitch,
          roll: ks.roll,
          steerAngle: ks.steerAngle,
          wheelAngle: ks.wheelAngle,
          wheeliePitch: res.wheeliePitch,
          wheelieBalance: res.wheelieBalance,
          wheelieRisk: res.wheelieRisk,
          wheelieWobble: res.wheelieWobble,
          wheelieWipeoutProgress: res.wheelieWipeoutProgress,
          speed: ks.speed,
          boostTimer: ks.boostTimer,
          brakeIntensity: ks.brakeIntensity,
          elapsed,
          dt,
          suspOffset: vehAnim.suspOffset,
          squatPitch: vehAnim.squatPitch,
          tuckFactor: vehAnim.tuckFactor,
          flowTier: this.deliveryFlow.tier,
        });
      } else {
        this.motorcycleRig.setVisible(false);
        this.kart.root.visible = true;
        // Sync 3D Car rig with expressive spring suspension + acceleration squat / brake nose-dive!
        this.kart.root.position.set(ks.x, ks.y, ks.z);
        this.kart.root.rotation.order = 'YXZ';
        this.kart.root.rotation.set(ks.pitch, ks.yaw, ks.roll);
        this.kart.shadowDisc.visible = ks.grounded;

        const spdNorm = Math.min(1, Math.abs(ks.speed) / 28.0);
        this.kart.chassisGroup.position.y = damp(
          this.kart.chassisGroup.position.y,
          0.42 + ks.suspensionY + vehAnim.suspOffset * 0.55 - spdNorm * 0.015,
          22.0,
          dt,
        );
        this.kart.chassisGroup.rotation.x = damp(
          this.kart.chassisGroup.rotation.x,
          ks.suspensionPitch + vehAnim.squatPitch * 0.72,
          16.0,
          dt,
        );
        this.kart.chassisGroup.rotation.z = damp(
          this.kart.chassisGroup.rotation.z,
          ks.suspensionRoll,
          8.5,
          dt,
        );
        this.kart.activeWingPivot.rotation.x = damp(
          this.kart.activeWingPivot.rotation.x,
          ks.brakeIntensity > 0.15 ? ks.brakeIntensity * 0.56 : ks.boostTimer > 0 ? -0.22 : spdNorm * 0.06,
          14.0,
          dt,
        );
        this.kart.brakeDiscMat.emissiveIntensity = damp(
          this.kart.brakeDiscMat.emissiveIntensity,
          ks.brakeIntensity * Math.min(1, Math.abs(ks.speed) / 14) * 2.2,
          7.5,
          dt,
        );
        this.kart.driverGroup.rotation.y = damp(
          this.kart.driverGroup.rotation.y,
          -ks.steerAngle * 0.36 + ks.slipAngle * 0.25,
          14.0,
          dt,
        );
        const visualWheelYaw = Math.max(
          -0.56,
          Math.min(0.56, -ks.steerAngle * 0.46 + (ks.isDrifting ? ks.slipAngle * 0.48 : 0)),
        );
        this.kart.frontWheelSteerPivots[0].rotation.y = visualWheelYaw;
        this.kart.frontWheelSteerPivots[1].rotation.y = visualWheelYaw;
        for (let i = 0; i < this.kart.wheels.length; i++) {
          this.kart.wheels[i].rotation.x = -ks.wheelAngle;
        }
        const turbineSpin = dt * (5.0 + Math.abs(ks.speed) * 1.05 + (ks.boostTimer > 0 ? 22 : 0));
        this.kart.exhaustTurbines[0].rotation.z += turbineSpin;
        this.kart.exhaustTurbines[1].rotation.z -= turbineSpin;
        this.kart.brakeLightsMat.emissiveIntensity = kartInput.brake || ks.brakeIntensity > 0.2 ? 2.6 : 0.44;

        // Exhaust flames (honoring custom Garage Nitro Flame Color in Delivery Mode!)
        this.kart.exhaustPlasmaMat.uniforms.uTime.value = elapsed;
        if (ks.boostTimer > 0 || ks.isDrifting || (kartInput.throttle && Math.abs(ks.speed) > 4.0)) {
          const isBoost = ks.boostTimer > 0;
          const customNitroHex =
            this.mode === 'delivery'
              ? this.activeDeliveryUpgradeMods.resolvedNitroColorNum
              : 0x28ffe8;
          this.kart.exhaustPlasmaMat.uniforms.uOuterColor.value.setHex(
            isBoost
              ? customNitroHex
              : ks.driftTier >= 2
                ? 0xffb830
                : this.mode === 'delivery'
                  ? customNitroHex
                  : 0x5ec8ff,
          );
          this.kart.exhaustPlasmaMat.uniforms.uCoreColor.value.setHex(0xffffff);
          this.kart.exhaustPlasmaMat.uniforms.uIntensity.value = isBoost ? 1.55 : 0.65 + ks.rpm * 0.5;
          this.kart.exhaustInnerMat.opacity = isBoost ? 0.94 : 0.45 + ks.rpm * 0.25;
          const sc = isBoost ? 1.52 : 0.72 + ks.rpm * 0.38;
          this.kart.exhaustFlames[0].scale.set(sc * 0.85, sc * 0.85, sc);
          this.kart.exhaustFlames[1].scale.set(sc * 0.85, sc * 0.85, sc);
          this.kart.exhaustInnerFlames[0].scale.set(sc * 0.68, sc * 0.68, sc * 0.88);
          this.kart.exhaustInnerFlames[1].scale.set(sc * 0.68, sc * 0.68, sc * 0.88);
        } else {
          this.kart.exhaustPlasmaMat.uniforms.uIntensity.value = 0;
          this.kart.exhaustInnerMat.opacity = 0;
        }
      }

      // Sci-Fi Hypercar Hydro-Sub transformation in lakes!
      const kartSubmerged = ks.isSubmerged;
      if (this.sciFiMode) {
        if (kartSubmerged !== this.prevKartSubmerged) {
          this.prevKartSubmerged = kartSubmerged;
          this.kartMorphPulse = 0.001;
          this.audio.playWaterTransform(kartSubmerged);
          this.spawnBurstWake(16, 4.2, 1.35, kartSubmerged ? 0x14ffd8 : 0x5be8ff);
          this.moveBannerText = kartSubmerged ? 'Hydro-Sub Mode Engaged' : 'Hypercar Surface Mode';
          this.moveBannerTimer = 1.8;
        }
        this.kartSubmergeMorph = damp(this.kartSubmergeMorph, kartSubmerged ? 1 : 0, 4.8, dt);
        if (this.kartMorphPulse > 0) {
          this.kartMorphPulse += dt * 1.75;
          if (this.kartMorphPulse >= 1) this.kartMorphPulse = 0;
        }
        updateSciFiCarWaterTransform(this.kart, this.kartSubmergeMorph, elapsed, this.kartMorphPulse);
      }

      // Skidmarks & drift sparks on terrain
      const hVelSpd = Math.hypot(ks.vx, ks.vz);
      if (ks.grounded && !kartSubmerged && hVelSpd > 3.5 && ks.tireSlipIntensity > 0.28) {
        this.skidSpawnAccum += hVelSpd * dt;
        if (this.skidSpawnAccum >= 0.78) {
          this.skidSpawnAccum = 0;
          const velYaw = Math.atan2(-ks.vx, -ks.vz);
          this.stampRearTireSkidmarks(ks.x, ks.y, ks.z, ks.yaw, ks.pitch, velYaw, 0x1c222c, 0.95);
        }
      }
      if (ks.grounded && !kartSubmerged && (ks.isDrifting || ks.boostTimer > 0)) {
        const fx = -Math.sin(ks.yaw);
        const fz = -Math.cos(ks.yaw);
        const rx = Math.cos(ks.yaw);
        const rz = -Math.sin(ks.yaw);
        for (let s = 0; s < 2; s++) {
          const sp = this.sparks[this.sparkCursor];
          this.sparkCursor = (this.sparkCursor + 1) % this.sparkCount;
          const side = s % 2 === 0 ? -0.72 : 0.72;
          sp.x = ks.x + rx * side - fx * 0.88;
          sp.y = ks.y + 0.18;
          sp.z = ks.z + rz * side - fz * 0.88;
          sp.vx = -fx * 9.0 + rx * side * 3.2;
          sp.vy = 2.6 + Math.random() * 2.5;
          sp.vz = -fz * 9.0 + rz * side * 3.2;
          sp.life = 0;
          sp.maxLife = 0.28;
          sp.scale = ks.boostTimer > 0 || ks.driftTier === 3 ? 1.15 : 0.95;
          sp.colorHex = ks.boostTimer > 0 || ks.driftTier === 3 ? 0x42fff0 : 0xffbe2e;
        }
      }

      this.updateKartChaseCamera(dt, elapsed);

      this.audio.updateFlightSound(0, 0, false);
      this.audio.updateKartSound({
        active: true,
        rpm: ks.rpm,
        speed: ks.speed,
        throttle: kartInput.throttle,
        boost: ks.boostTimer > 0,
        tireSlip: ks.grounded ? ks.tireSlipIntensity : 0,
        curbRumble: ks.grounded ? ks.curbRumble : 0,
        submerged: kartSubmerged,
        sciFiMode: this.sciFiMode,
        downhillBonus: ks.downhillOverdrive,
      });

      this.journey.elapsedTime += dt;
      const displayKmh = Math.round(Math.abs(ks.speed) * KART_KMH_SCALE);
      const spdNorm = Math.min(1, Math.abs(ks.speed) / 48);
      if (this.liveRefs.speedBarEl) {
        this.liveRefs.speedBarEl.style.transform = `scaleX(${Math.min(1, 0.12 + spdNorm * 0.88).toFixed(3)})`;
      }
      this.setLeafText(this.liveRefs.speedValueEl, `${displayKmh}`);
      this.setLeafText(this.liveRefs.kartKmhEl, `${displayKmh}`);
      if (this.liveRefs.kartGearEl) {
        this.setLeafText(this.liveRefs.kartGearEl, ks.gear < 0 ? 'R' : `${ks.gear}`);
      }
      if (this.liveRefs.kartRpmArcEl) {
        this.liveRefs.kartRpmArcEl.style.strokeDashoffset = (
          220 * (1 - Math.max(0.05, Math.min(1, ks.rpm)))
        ).toFixed(1);
      }
      if (this.liveRefs.kartRpmTextEl) {
        this.setLeafText(this.liveRefs.kartRpmTextEl, `${((1200 + ks.rpm * 7800) / 1000).toFixed(1)}k`);
      }
      if (this.liveRefs.kartDriftBarEl) {
        const frac = ks.boostTimer > 0 ? Math.min(1, ks.boostTimer / 2.0) : Math.min(1, ks.driftCharge / 2.1);
        this.liveRefs.kartDriftBarEl.style.transform = `scaleX(${frac.toFixed(3)})`;
      }
      if (this.liveRefs.kartDriftLabelEl) {
        this.setLeafText(
          this.liveRefs.kartDriftLabelEl,
          ks.boostTimer > 0 ? 'NITRO BOOST' : ks.isDrifting ? 'DRIFTING' : 'DRIFT / NITRO',
        );
      }
      if (this.liveRefs.timeValueEl) {
        const totalSec = Math.floor(this.journey.elapsedTime);
        this.setLeafText(
          this.liveRefs.timeValueEl,
          `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`,
        );
      }
      if (this.liveRefs.flowBadgeEl) {
        this.setLeafText(
          this.liveRefs.flowBadgeEl,
          this.moveBannerTimer > 0 && this.moveBannerText
            ? this.moveBannerText
            : kartSubmerged
              ? this.sciFiMode
                ? 'Hydro-Sub Mode'
                : 'Lake Crossing'
              : ks.boostTimer > 0
                ? 'Nitro Boost!'
                : this.sciFiMode
                  ? 'Hypercar Free Roam'
                  : 'Kart Free Roam',
        );
        this.liveRefs.flowBadgeEl.style.opacity = '0.95';
      }
    }

    // Allow passing Journey Gates even while riding your ground vehicle in Open World!
    if (this.mode === 'journey' && !this.journey.completed) {
      const res = evaluateGatePassage(
        this.journey,
        this.flight.x,
        this.flight.y,
        this.flight.z,
        this.mapData.gates,
      );
      this.journey = res.journey;
      if (res.newlyPassedGate) {
        this.audio.playGateChime(this.journey.passedGateIds.length);
        this.gateVisuals.forEach((v, id) => {
          v.passed = this.journey.passedGateIds.includes(id);
          v.recommended = !this.journey.completed && id === this.journey.nextRecommendedGateId;
          this.refreshGateVisualColors(v);
        });
        this.emitHudSnapshot();
        if (this.journey.completed) {
          this.audio.playCompletionChord();
          this.setPhase('gameover');
        }
      }
    }
  }

  private updateSkyClimbPlaying(dt: number, elapsed: number): void {
    if (!this.skyClimbState || !this.hoverState) {
      this.setupSkyClimb();
    }
    if (!this.skyClimbState || !this.hoverState) return;

    const hoverMove = this.computeHoverboardDirectMove(false);

    const flipHold =
      this.keysPressed.has('Space') ||
      this.touchHoverJump ||
      this.gamepadSnap.primaryHeld;
    const dropHold =
      this.keysPressed.has('KeyS') ||
      this.keysPressed.has('ArrowDown') ||
      this.touchHoverDrop ||
      this.gamepadSnap.secondaryHeld ||
      this.gamepadSnap.leftTrigger > 0.25;
    const boostHold =
      this.keysPressed.has('KeyW') ||
      this.keysPressed.has('ArrowUp') ||
      this.touchKartThrottle ||
      this.gamepadSnap.rightTrigger > 0.2;

    const jumpRisingEdge = flipHold && !this.prevHoverFlipHold;
    this.prevHoverFlipHold = flipHold;
    const jumpPressedNow =
      this.hoverJumpJustPressed || this.gamepadSnap.primaryJustPressed || jumpRisingEdge;
    this.hoverJumpJustPressed = false;

    const hoverInput: HoverboardInput = {
      steerX: hoverMove.steerX,
      jumpPressed: jumpPressedNow,
      flipHold,
      dropHold,
      brakeHold: dropHold,
      boostHold,
      autoCruise: this.touchControlsEnabled && !this.gamepadSnap.connected,
      airRoll: 0,
      airPitch: 0,
      airYaw: 0,
      airStrafe: 0,
      directMoveX: hoverMove.directMoveX,
      directMoveZ: hoverMove.directMoveZ,
      autoAlign: true,
    };

    const birdPitchY = Math.max(
      -1,
      Math.min(1, this.touchSteerY + this.gyroSteerY - this.gamepadSnap.moveY),
    );
    const openWorldRoamRadius = Math.max(this.mapData.softRadius, GLADE_HALF_SIZE - 55);
    const res = stepSkyClimb(
      this.hoverState,
      this.skyClimbState,
      {
        hoverInput,
        birdAscend: flipHold || boostHold || this.touchSurge,
        birdDescend: dropHold || this.touchTuck,
        birdFlapPressed: jumpPressedNow || this.surgeJustPressed,
        birdSteerX: hoverMove.steerX,
        birdPitchY,
      },
      this.mapData.groundHeightAt,
      openWorldRoamRadius,
      dt,
    );
    this.surgeJustPressed = false;

    this.hoverState = res.hoverState;
    this.skyClimbState = res.skyState;
    const hs = this.hoverState;
    const sky = this.skyClimbState;

    // Stream any newly generated infinite vertical cliff tiers & Sky Draft Rings into the 3D scene!
    if (
      res.newTiersGenerated.length > 0 ||
      res.newPowerUpsGenerated.length > 0 ||
      res.newRingsGenerated.length > 0
    ) {
      this.skyClimbScene?.addGeneratedBatch(
        res.newTiersGenerated,
        res.newPowerUpsGenerated,
        res.newRingsGenerated,
      );
    }
    if (res.pathBuilt) {
      this.skyClimbScene?.addBridge(res.pathBuilt);
    }

    // Persist new personal best altitude
    if (sky.bestEverAltitude > this.skyClimbBestEver + 0.5) {
      this.skyClimbBestEver = Math.round(sky.bestEverAltitude);
      try {
        window.localStorage.setItem('fuyukaze_skyclimb_best_alt_v1', String(this.skyClimbBestEver));
      } catch {
        // Ignore storage restrictions
      }
    }

    // Power-up / curse pickup audio & particle feedback
    if (res.pickedUp) {
      const meta = SKY_CLIMB_POWERUP_META[res.pickedUp];
      this.spawnBurstWake(16, 4.2, 1.35, meta.colorHex);
      if (meta.isBad) {
        this.audio.playHoverLanding('rough', 0);
        this.kartCamShake = Math.max(this.kartCamShake, 0.28);
      } else {
        this.audio.playHarmonicChime(2);
        this.skyCamFovPunch = Math.max(this.skyCamFovPunch, 3.2);
      }
      this.moveBannerText = meta.isBad ? `Curse: ${meta.label}!` : `${meta.label}!`;
      this.moveBannerTimer = 2.0;
      this.emitHudSnapshot();
    }

    if (res.birdTransformed === 'enter') {
      this.enterSkyClimbBirdVisual();
      this.audio.playWaterTransform(false);
      this.spawnBurstWake(18, 4.8, 1.45, 0xffd857);
      this.skyCamFovPunch = Math.max(this.skyCamFovPunch, 4.5);
      this.emitHudSnapshot();
    } else if (res.birdTransformed === 'exit') {
      this.exitSkyClimbBirdVisual();
      this.audio.playWaterTransform(true);
      this.spawnBurstWake(14, 3.8, 1.2, 0x52e8ff);
      this.emitHudSnapshot();
    }

    if (res.ringTriggered) {
      this.audio.playHarmonicChime(Math.min(6, Math.max(1, hs.combo)));
      this.spawnBurstWake(18, 5.2, 1.5, 0x7df6ff);
      this.skyCamFovPunch = Math.max(this.skyCamFovPunch, 4.4);
      this.emitHudSnapshot();
    }

    if (res.jumped || res.crestLaunched || res.cliffLipLaunched) {
      this.audio.playHoverJump();
      this.spawnBurstWake(
        res.cliffLipLaunched ? 16 : 12,
        res.cliffLipLaunched ? 4.4 : 3.8,
        res.cliffLipLaunched ? 1.35 : 1.2,
        res.cliffLipLaunched ? 0xffd857 : this.getActiveHoloHex(),
      );
      if (res.cliffLipLaunched) {
        this.skyCamFovPunch = Math.max(this.skyCamFovPunch, 2.8);
        this.emitHudSnapshot();
      }
    }
    if (res.landedRating) {
      this.audio.playHoverLanding(res.landedRating, hs.perfectStreak);
      this.skyCamDip =
        res.landedRating === 'perfect' ? -0.24 : res.landedRating === 'ok' ? -0.34 : -0.48;
      if (res.landedRating === 'perfect') {
        this.spawnBurstWake(16, 4.2, 1.3, 0x4dff88);
        this.skyCamFovPunch = Math.max(this.skyCamFovPunch, 2.4);
      } else if (res.landedRating === 'crash') {
        this.kartCamShake = Math.max(this.kartCamShake, 0.32);
      }
      this.emitHudSnapshot();
    }
    if (this.moveBannerTimer > 0) {
      this.moveBannerTimer = Math.max(0, this.moveBannerTimer - dt);
    }

    // Animate 3D Sky Climb cliffs, overhead vortex, power-up orbs, frost sheen & bridges
    this.skyClimbScene?.syncFromState(sky, hs.y, elapsed, dt);

    // Sync active avatar visual: Spirit Bird Form OR Nomad Hoverboard!
    if (sky.bird.active) {
      const b = sky.bird;
      this.flight.x = b.x;
      this.flight.y = b.y;
      this.flight.z = b.z;
      this.flight.vx = b.vx;
      this.flight.vy = b.vy;
      this.flight.vz = b.vz;
      this.flight.yaw = b.yaw;
      this.flight.pitch = b.pitch;
      this.flight.roll = b.roll;
      this.flight.speed = b.speed;
      this.flight.flapIntensity = b.flapImpulseTimer > 0 || flipHold ? 0.95 : 0.45;
      this.flight.surgeFactor = flipHold || boostHold ? 0.75 : 0.25;
      this.flight.isSwimming = false;
      this.flight.swimFactor = 0;
      this.syncSpiritVisual(elapsed, dt);
      this.landingRingVisual.group.visible = false;
    } else {
      this.flight.x = hs.x;
      this.flight.y = hs.y + 1.0;
      this.flight.z = hs.z;
      this.flight.yaw = hs.yaw;
      this.flight.speed = hs.speed;
      this.flight.vx = hs.vx;
      this.flight.vy = hs.vy;
      this.flight.vz = hs.vz;

      const trailHex =
        sky.activeEffect?.type === 'speed'
          ? 0xffb338
          : sky.activeEffect?.type === 'slow'
            ? 0x9b5cff
            : sky.activeEffect?.type === 'slippery'
              ? 0x7beeff
              : this.getActiveHoloHex();

      updateHoverboardRig(
        this.hoverboardRig,
        {
          x: hs.x,
          y: hs.y,
          z: hs.z,
          yaw: hs.yaw,
          pitch: hs.pitch,
          roll: hs.roll,
          speed: hs.speed,
          vy: hs.vy,
          grounded: hs.onSurface,
          isFlipping: !hs.onSurface && flipHold && !hs.crashed,
          isFastDropping: !hs.onSurface && dropHold && !hs.crashed,
          isCrashing: hs.crashed,
          crashTimer: hs.crashTimer,
          landingSquash: hs.squash,
          hoverFloat: hs.hoverFloat,
          boostTimer: hs.boostTimer,
          roadColorHex: trailHex,
          submergeMorph: 0,
          morphPulse: 0,
          carveLean: hs.lean,
          carveEnergy: hs.carveEnergy,
          steerInput: hs.smoothSteer,
          tuck: hs.tuck,
          dropCrouch: hs.dropCrouch,
          throttleBoost: hs.throttleBoost,
          flipRot: hs.flipRot,
          rollFlipRot: hs.rollFlipRot,
          rollSpinRate: hs.rollSpinRate,
          carveVel: hs.carveVel,
          airTime: hs.airTime,
          perfectPulse: hs.perfectPulse,
          crestPopCharge: hs.crestPopCharge,
        },
        elapsed,
      );

      // Exact analytic cliff-aware landing ring predictor with live refY so the ring sits laser-flush on rotated cliffs!
      const cliffSurfaceSampler = (qx: number, qz: number, refY: number = hs.y) =>
        sampleSkyClimbSurface(qx, refY, qz, sky.cliffs, sky.builtBridges, this.mapData.groundHeightAt).surface;
      const cliffHeightAt = (qx: number, qz: number) => cliffSurfaceSampler(qx, qz, hs.y).surfaceY;
      const preview = predictOpenWorldHoverboardLanding(hs, dropHold, cliffHeightAt, {
        surfaceSampler: cliffSurfaceSampler,
        gravityOverride: 13.2,
        landingToleranceScale: 1.60,
      });
      this.lastLandingPreview = preview;
      updateLandingRingVisual(
        this.landingRingVisual,
        {
          visible: preview.visible,
          x: preview.x,
          y: preview.y,
          z: preview.z,
          slopePitch: preview.slopePitch,
          slopeRoll: preview.slopeRoll,
          yaw: hs.yaw,
          colorHex: preview.colorHex,
        },
        elapsed,
      );
    }

    // Silky 3-axis damped Sky Climb chase camera with velocity-lead anticipation & landing cushion!
    if (this.freeLookActive) {
      this.freeLookHoldTimer = 0.85;
    } else if (this.freeLookHoldTimer > 0) {
      this.freeLookHoldTimer = Math.max(0, this.freeLookHoldTimer - dt);
    } else {
      this.freeLookYawOffset = expDamp(this.freeLookYawOffset, 0, 3.6, dt);
      this.freeLookPitchOffset = expDamp(this.freeLookPitchOffset, 0, 3.6, dt);
    }

    const focusYaw = sky.bird.active ? sky.bird.yaw : hs.yaw;
    const focusX = sky.bird.active ? sky.bird.x : hs.x;
    const focusY = sky.bird.active ? sky.bird.y : hs.y;
    const focusZ = sky.bird.active ? sky.bird.z : hs.z;
    const focusVx = sky.bird.active ? sky.bird.vx : hs.vx;
    const focusVy = sky.bird.active ? sky.bird.vy : hs.vy;
    const focusVz = sky.bird.active ? sky.bird.vz : hs.vz;
    const focusSpeed = sky.bird.active ? sky.bird.speed : hs.speed;

    this.kartCamYaw = expDampAngle(
      this.kartCamYaw,
      focusYaw,
      sky.bird.active ? 5.6 : hs.onSurface ? 6.8 : 4.4,
      dt,
    );
    const speedNorm = Math.max(0, Math.min(1.25, focusSpeed / 28));
    const airPull = sky.bird.active ? 2.4 : hs.onSurface ? 0 : Math.min(3.2, hs.airTime * 1.9);
    this.kartCamDist = expDamp(this.kartCamDist, 6.4 + speedNorm * 1.25 + airPull, 5.2, dt);
    this.kartCamHeight = expDamp(
      this.kartCamHeight,
      sky.bird.active ? 2.15 : hs.onSurface ? 2.35 + speedNorm * 0.25 : 2.15 + airPull * 0.22,
      5.2,
      dt,
    );
    this.kartCamShake = expDamp(this.kartCamShake, 0, 8.5, dt);
    this.skyCamDip = expDamp(this.skyCamDip, 0, 9.5, dt);
    this.skyCamFovPunch = expDamp(this.skyCamFovPunch, 0, 4.8, dt);
    this.hoverCamLateral = expDamp(this.hoverCamLateral, sky.bird.active ? 0 : -hs.lean * 0.82, 5.8, dt);
    this.hoverCamRoll = expDamp(
      this.hoverCamRoll,
      sky.bird.active ? sky.bird.roll * 0.14 : hs.lean * 0.055,
      5.4,
      dt,
    );

    const camYaw = this.kartCamYaw + this.freeLookYawOffset;
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    const shakeX = this.kartCamShake > 0.005 ? Math.sin(elapsed * 52) * this.kartCamShake * 0.22 : 0;
    const shakeY = this.kartCamShake > 0.005 ? Math.cos(elapsed * 61) * this.kartCamShake * 0.16 : 0;
    const rawCamX = focusX - fx * this.kartCamDist + rx * this.hoverCamLateral + shakeX;
    const rawCamZ = focusZ - fz * this.kartCamDist + rz * this.hoverCamLateral;
    const camFloor = Math.max(this.mapData.groundHeightAt(rawCamX, rawCamZ) + 1.25, WATER_LEVEL + 0.85);
    const targetCamY = Math.max(
      focusY + this.kartCamHeight + this.skyCamDip + this.freeLookPitchOffset * 2.5 + shakeY,
      camFloor,
    );

    // Smooth ALL 3 axes cleanly so carves, cliff launches, and touchdowns glide like butter!
    this.camPos.x = expDamp(this.camPos.x, rawCamX, 13.5, dt);
    this.camPos.y = expDamp(this.camPos.y, targetCamY, 9.2, dt);
    this.camPos.z = expDamp(this.camPos.z, rawCamZ, 13.5, dt);

    // Anticipatory gaze: leans into velocity, looks majestically up on climbs, and pitches down slightly when falling
    const fallLookDip = !hs.onSurface && !sky.bird.active && focusVy < -5.5
      ? Math.max(-4.5, (focusVy + 5.5) * 0.34)
      : 0;
    const climbLookLift = !hs.onSurface && focusVy > 4.0 ? Math.min(2.4, (focusVy - 4.0) * 0.16) : 0;
    const upwardBias = (sky.bird.active ? 2.5 : hs.onSurface ? 3.1 : 1.5) + climbLookLift + fallLookDip;
    const targetLookX = focusX + fx * 12.2 + focusVx * 0.14;
    const targetLookY = focusY + upwardBias + this.skyCamDip * 0.5;
    const targetLookZ = focusZ + fz * 12.2 + focusVz * 0.14;
    this.camLook.x = expDamp(this.camLook.x, targetLookX, 11.5, dt);
    this.camLook.y = expDamp(this.camLook.y, targetLookY, 10.5, dt);
    this.camLook.z = expDamp(this.camLook.z, targetLookZ, 11.5, dt);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.hoverCamRoll) > 0.0005) {
      this.camera.rotateZ(this.hoverCamRoll);
    }

    const targetFov =
      61 +
      speedNorm * 8.2 +
      this.skyCamFovPunch +
      (sky.bird.active ? 5.5 : hs.boostTimer > 0 ? 4.2 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = expDamp(this.camera.fov, targetFov, 5.6, dt);
      this.camera.updateProjectionMatrix();
    }

    // Audio & live DOM telemetry updates
    this.audio.updateKartSound(null);
    this.audio.updateFlightSound(
      Math.max(10, focusSpeed * 0.92),
      sky.bird.active ? 0.72 : hs.boostTimer > 0 ? 0.85 : 0.28,
      true,
      0,
    );

    if (this.liveRefs.speedValueEl) {
      this.setLeafText(this.liveRefs.speedValueEl, String(Math.round(focusSpeed * 3.6)));
    }
    if (this.liveRefs.speedBarEl) {
      const ratio = Math.max(0.06, Math.min(1, focusSpeed / 34));
      this.liveRefs.speedBarEl.style.transform = `scaleX(${ratio.toFixed(3)})`;
      this.liveRefs.speedBarEl.style.backgroundColor = sky.activeEffect
        ? sky.activeEffect.cssHex
        : '#38d9ff';
    }
    if (this.liveRefs.timeValueEl) {
      const totalSec = Math.floor(sky.elapsed);
      this.setLeafText(
        this.liveRefs.timeValueEl,
        `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`,
      );
    }
    if (this.liveRefs.flowBadgeEl) {
      this.setLeafText(
        this.liveRefs.flowBadgeEl,
        this.moveBannerTimer > 0 && this.moveBannerText
          ? this.moveBannerText
          : sky.bird.active
            ? 'Spirit Bird · Soaring!'
            : `Altitude ${Math.round(sky.currentAltitude)}m · Tier ${sky.currentTier}`,
      );
      this.liveRefs.flowBadgeEl.style.opacity = '0.92';
    }

    if (elapsed - this.lastHoverHudSync >= 0.09) {
      this.lastHoverHudSync = elapsed;
      this.emitHudSnapshot();
    }
  }

  private updatePlaying(dt: number, elapsed: number): void {
    if (this.mode === 'inkroad') {
      this.updateInkRoadPlaying(dt, elapsed);
      return;
    }
    if (this.mode === 'skyclimb') {
      this.updateSkyClimbPlaying(dt, elapsed);
      return;
    }
    if (this.openWorldMode === 'ride') {
      this.updateOpenWorldGroundVehicle(dt, elapsed);
      if (this.mode === 'delivery') {
        this.updateDeliveryTracking(dt, elapsed);
        if (
          elapsed - this.lastSpHudSync >= 0.065 &&
          (this.deliveryMorphState.recentSkillEvents.length > 0 ||
            this.deliveryMorphState.spGainPulse > 0 ||
            (this.isActiveDeliveryMotorcycle() && (this.kartState?.wheelieBalance ?? 0) > 0.05))
        ) {
          this.lastSpHudSync = elapsed;
          this.emitHudSnapshot();
        }
      } else {
        const pNow = this.getActivePlayerPose();
        // Free Roam / Journey Motorcycle sustained Wheelie SP earning!
        const isMotoHere = this.isActiveDeliveryMotorcycle();
        const motoBal = isMotoHere ? (this.kartState?.wheelieBalance ?? 0) : 0;
        const motoWiping = isMotoHere && (this.kartState?.wheelieWipeoutTimer ?? 0) > 0;
        if (isMotoHere && motoBal >= 0.28 && !motoWiping) {
          this.freeRoamWheelieAccum += dt;
          if (this.freeRoamWheelieAccum >= 1.55) {
            this.freeRoamWheelieAccum = 0;
            this.grantSkillPoints('wheelie', {
              subtitle: motoBal >= 0.4 && motoBal <= 0.76 ? 'Sweet Spot Balance!' : 'Rear-Wheel Stunt',
              pos: pNow,
              shockwave: motoBal >= 0.4,
            });
          }
        } else {
          this.freeRoamWheelieAccum = Math.max(0, this.freeRoamWheelieAccum - dt * 0.55);
        }

        // Free Roam / Journey high-speed SP earning while riding
        const rideSpd = this.isHoverStyle()
          ? (this.hoverState?.speed ?? 0)
          : Math.abs(this.kartState?.speed ?? 0);
        if (rideSpd >= 19.5 && !motoWiping) {
          this.highSpeedSpTickAccum += dt;
          if (this.highSpeedSpTickAccum >= 1.45) {
            this.highSpeedSpTickAccum = 0;
            this.grantSkillPoints('high-speed', {
              subtitle: `${Math.round(rideSpd * 4.2)} km/h Surge`,
              pos: pNow,
            });
          }
        } else {
          this.highSpeedSpTickAccum = Math.max(0, this.highSpeedSpTickAccum - dt * 0.6);
        }

        this.tickFreeRoamVfxAndSpHud(dt, elapsed, pNow, false);
        if (this.getActiveMorphVfx().isActive()) {
          this.getActiveMorphVfx().update(dt, pNow.x, pNow.y, pNow.z, pNow.yaw, this.camera);
        }
      }
      return;
    }
    this.audio.updateKartSound(null);

    const input = this.getCompositeInput(dt);
    const activeFlightSoftRadius = this.activeProceduralMap
      ? this.activeProceduralMap.playableRadius
      : this.mapData.softRadius;
    this.flight = stepFlightPhysics(
      this.flight,
      input,
      this.mapData.groundHeightAt,
      this.mapData.windStreams,
      dt,
      this.getEffectiveFlightConfig(),
      this.mapData.clouds,
      this.mapData.thermals,
      this.mapData.lagoonDrafts,
      activeFlightSoftRadius,
    );

    // Fixed-Wing Plane Terrain / Water-Dive Crash response!
    const crashSeqNow = this.flight.groundCrashSeq ?? 0;
    if (crashSeqNow > this.lastPlaneCrashSeq) {
      this.lastPlaneCrashSeq = crashSeqNow;
      const crashIntensity = this.flight.groundCrashIntensity ?? 0.75;
      this.freeRoamLowFlightAccum = 0;
      this.deliverySkillTickAccum = 0;
      this.audio.playCollisionThud(Math.min(1.25, 0.78 + crashIntensity * 0.45));
      this.audio.playAerialObstacleBump();
      this.deliveryVfxScene.setVisible(true);
      this.deliveryVfxScene.spawnEventSparks(
        this.flight.x,
        this.flight.y - 1.2,
        this.flight.z,
        0xf97316,
        24,
        10.2,
      );
      this.deliveryVfxScene.spawnShockwave({
        x: this.flight.x,
        y: this.flight.y - 1.6,
        z: this.flight.z,
        colorHex: 0xef4444,
        orientation: 'flat',
        startRadius: 1.0,
        endRadius: 7.2,
        duration: 0.46,
        opacity: 0.52,
      });
      this.kartCamShake = Math.max(this.kartCamShake, 0.85);
      addCameraTrauma(this.deliveryVfx, 0.68);
      if (this.mode === 'delivery' && this.deliveryState) {
        this.deliveryCollisionCount += 1;
        this.applyDeliveryDamage(
          Math.round(22 + crashIntensity * 14),
          'Plane Terrain Crash!',
          1.15,
        );
        pushKineticCallout(
          this.deliveryVfx,
          'TERRAIN CRASH!',
          'Pull Up · Heavy Ground Impact',
          '#dc2626',
          'hazard',
          2.0,
        );
      } else {
        this.moveBannerText = 'TERRAIN CRASH! · Pull Up From Ground!';
        this.moveBannerTimer = 2.4;
        this.emitHudSnapshot();
      }
    } else if (
      (this.flight.terrainDanger ?? 0) > 0.58 &&
      elapsed - this.planeTerrainWarnAt > 2.4
    ) {
      this.planeTerrainWarnAt = elapsed;
      if (this.mode === 'delivery' && this.deliveryState) {
        pushKineticCallout(
          this.deliveryVfx,
          'PULL UP!',
          'Terrain Risk · Low Skim +SP',
          '#f59e0b',
          'hazard',
          1.1,
        );
      } else {
        this.moveBannerText = 'LOW ALTITUDE · Pull Up To Avoid Crash!';
        this.moveBannerTimer = 1.4;
      }
    }

    // Free Roam / Journey SP earning while flying: High Speed + Low-Altitude Plane Skim + Spatial Near Miss!
    if (this.mode !== 'delivery') {
      const flyPose = { x: this.flight.x, y: this.flight.y, z: this.flight.z, yaw: this.flight.yaw, speed: this.flight.speed };
      const groundHere = Math.max(this.mapData.groundHeightAt(this.flight.x, this.flight.z), WATER_LEVEL);
      const aglHere = this.flight.y - groundHere;

      if (
        aglHere <= 12.5 &&
        aglHere > 0.6 &&
        !this.flight.isSwimming &&
        (this.flight.crashRecoveryTimer ?? 0) <= 0 &&
        this.flight.speed >= 16.5
      ) {
        this.freeRoamLowFlightAccum += dt;
        if (this.freeRoamLowFlightAccum >= 1.65) {
          this.freeRoamLowFlightAccum = 0;
          this.grantSkillPoints('low-skim', {
            label: 'LOW FLIGHT',
            subtitle: `${Math.max(1, Math.round(aglHere))}m Terrain Skim`,
            pos: flyPose,
          });
        }
      } else {
        this.freeRoamLowFlightAccum = Math.max(0, this.freeRoamLowFlightAccum - dt * 0.55);
      }

      if (this.flight.speed >= 24.5) {
        this.highSpeedSpTickAccum += dt;
        if (this.highSpeedSpTickAccum >= 1.45) {
          this.highSpeedSpTickAccum = 0;
          this.grantSkillPoints('high-speed', {
            subtitle: `${Math.round(this.flight.speed * 3.6)} km/h Air Surge`,
            pos: flyPose,
          });
        }
      } else {
        this.highSpeedSpTickAccum = Math.max(0, this.highSpeedSpTickAccum - dt * 0.6);
      }

      this.tickFreeRoamVfxAndSpHud(dt, elapsed, flyPose, true);
      if (this.getActiveMorphVfx().isActive()) {
        this.getActiveMorphVfx().update(
          dt,
          this.flight.x,
          this.flight.y,
          this.flight.z,
          this.flight.yaw,
          this.camera,
        );
      }

      // Free Roam / Journey solid obstacle collisions + aerial Near-Miss SP!
      const roamAirVid: CourierVehicleId =
        this.loadout.flyer === 'drone'
          ? 'drone'
          : this.loadout.flyer === 'classic-plane'
            ? 'classic-plane'
            : this.loadout.flyer === 'jet'
              ? 'plane'
              : this.loadout.flyer === 'watercraft'
                ? 'watercraft'
                : 'bird';
      const roamAirProfile = getVehicleCollisionProfile(roamAirVid);
      const roamAirCol = resolveWorldObstacleCollisions(
        this.flight.x,
        this.flight.z,
        this.flight.vx,
        this.flight.vz,
        roamAirProfile.radius,
        this.flight.y,
        true,
        roamAirProfile.height,
      );
      if (roamAirCol.hit) {
        this.flight.x = roamAirCol.x;
        this.flight.z = roamAirCol.z;
        this.flight.vx = roamAirCol.vx;
        this.flight.vz = roamAirCol.vz;
        const outH = Math.hypot(roamAirCol.vx, roamAirCol.vz);
        if (outH > 1.2) {
          const targetYaw = Math.atan2(-roamAirCol.vx, -roamAirCol.vz);
          const diff = ((targetYaw - this.flight.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          this.flight.yaw += diff * (roamAirCol.isGlancing ? 0.52 : 0.7);
        }
        this.flight.speed = Math.max(
          roamAirCol.isGlancing ? 8.0 : 4.5,
          Math.min(this.flight.speed, Math.max(outH, this.flight.speed * (roamAirCol.isGlancing ? 0.84 : 0.55))),
        );
        if (roamAirCol.impactSpeed > 3.8 && elapsed - this.deliveryLastObstacleHitAt > 0.65) {
          this.deliveryLastObstacleHitAt = elapsed;
          this.audio.playCollisionThud(Math.min(1.15, roamAirCol.impactSpeed / 14));
        }
      } else if (this.flight.speed >= 18.5 && aglHere <= 18) {
        this.checkSpatialNearMiss(
          this.flight.x,
          this.flight.z,
          this.flight.y,
          this.flight.speed,
          roamAirProfile.radius,
          roamAirProfile.height,
          true,
          elapsed,
        );
      }
    }

    // Task 5: Skyline Courier Aerial Mechanics (Plane & Spirit Bird Ground-Effect/Ceiling/Obstacles + Drone Induction)
    if (this.mode === 'delivery' && this.deliveryState) {
      const vid = this.deliveryState.vehicleId;
      const surfaceY = Math.max(0, this.mapData.groundHeightAt(this.flight.x, this.flight.z));

      if (isWaterSpecialistVehicle(vid)) {
        // Watercraft & Spirit Bird shine IN/ON water, but fly slowly when airborne!
        const rawGroundY = this.mapData.groundHeightAt(this.flight.x, this.flight.z);
        const inOrOnWater =
          this.flight.isSwimming || (rawGroundY < WATER_LEVEL && this.flight.y <= WATER_LEVEL + 2.2);
        const energyMult = this.deliveryActiveResource.speedMultiplier;
        const alt = evaluatePlaneAndBirdAltitude(
          this.flight.y,
          surfaceY,
          !this.deliveryActiveResource.isDepleted,
        );
        this.deliveryAerialAgl = Math.max(0, this.flight.y - surfaceY);
        this.deliveryAerialBand = inOrOnWater ? 'low' : alt.band;
        this.deliveryAerialBandLabel = inOrOnWater
          ? 'Water Glide · Fast'
          : 'Airborne · Water Craft Slow';
        this.deliveryAerialSpeedMult =
          (inOrOnWater ? WATER_VEHICLE_WATER_SPEED_SCALE : WATER_VEHICLE_AIR_SPEED_SCALE) *
          energyMult;
        this.deliveryAerialAtCeiling = alt.atCeiling;
        if (alt.ceilingPushDown > 0) {
          this.flight.y = Math.min(
            this.flight.y - alt.ceilingPushDown * dt * 0.45,
            alt.clampedWorldY,
          );
          this.flight.pitch = Math.min(this.flight.pitch, -0.04);
        }
        this.deliveryAerialScene.updateDroneArc(false, null, 0, 0, 0, elapsed);
      } else if (isPlaneOrBirdVehicle(vid)) {
        const hasEnergy = !this.deliveryPlaneFuel.isReserveGlide;
        const alt = evaluatePlaneAndBirdAltitude(this.flight.y, surfaceY, hasEnergy);
        const fuelState = stepPlaneFuel(
          this.deliveryPlaneFuel,
          dt,
          alt.groundEffectFactor,
          input.surge,
          this.activeDeliveryUpgradeMods.speedScale,
        );
        const energyDepleted = fuelState.isReserveGlide;
        const energyMult = fuelState.isReserveGlide ? 1.0 : fuelState.fuelSpeedMultiplier;
        const altAfterFuel = evaluatePlaneAndBirdAltitude(
          this.flight.y,
          surfaceY,
          !energyDepleted,
        );
        this.deliveryAerialAgl = altAfterFuel.agl;
        this.deliveryAerialBand = altAfterFuel.band;
        this.deliveryAerialBandLabel = altAfterFuel.bandLabel;
        this.deliveryAerialSpeedMult = altAfterFuel.speedMultiplier * energyMult;
        this.deliveryAerialAtCeiling = altAfterFuel.atCeiling;

        if (altAfterFuel.ceilingPushDown > 0) {
          this.flight.y = Math.min(
            this.flight.y - altAfterFuel.ceilingPushDown * dt * 0.45,
            altAfterFuel.clampedWorldY,
          );
          this.flight.pitch = Math.min(this.flight.pitch, -0.04);
        }

        this.deliveryAerialScene.updateObstacles(elapsed);
        if (!this.deliveryPickupMods.obstacleImmune && elapsed - this.deliveryAerialLastHitAt > 0.85) {
          const hit = resolveAerialObstacleCollisions(
            this.flight.x,
            this.flight.y,
            this.flight.z,
            1.45,
            elapsed,
          );
          if (hit.hit) {
            this.deliveryAerialLastHitAt = elapsed;
            this.deliveryCollisionCount += 1;
            this.flight.x += hit.pushX;
            this.flight.y = Math.min(surfaceY + 44, this.flight.y + hit.pushY);
            this.flight.z += hit.pushZ;
            this.flight.speed *= 0.82;
            this.applyDeliveryDamage(hit.damage, `Clipped ${hit.label}`, 0.7);
            this.audio.playAerialObstacleBump();
            this.spawnBurstWake(10, 3.2, 1.1, 0xffb347);
          }
        }
        this.deliveryAerialScene.updateDroneArc(false, null, 0, 0, 0, elapsed);
      } else if (vid === 'drone') {
        this.deliveryAerialAgl = Math.max(0, this.flight.y - surfaceY);
        const maxDroneY = surfaceY + 50;
        if (this.flight.y > maxDroneY) {
          this.flight.y = maxDroneY;
          this.flight.pitch = Math.min(this.flight.pitch, 0);
        }

        const bat = stepDroneBatteryAndInduction(
          this.deliveryDroneBattery,
          this.flight.x,
          this.flight.y,
          this.flight.z,
          dt,
          input.surge,
          this.activeDeliveryUpgradeMods.speedScale,
        );
        this.deliveryAerialSpeedMult = bat.speedMultiplier;
        this.deliveryAerialBand = this.deliveryAerialAgl <= 14 ? 'low' : 'mid';
        this.deliveryAerialBandLabel = bat.isCharging
          ? `⚡ Charging · ${bat.chargeSourceLabel}`
          : bat.isLimpMode
            ? 'Battery Empty · Limp Mode'
            : `Battery ${Math.round(bat.battery)}%`;
        this.deliveryAerialAtCeiling = false;

        this.deliveryAerialScene.updateDroneArc(
          bat.isCharging,
          bat.chargeAnchor,
          this.flight.x,
          this.flight.y,
          this.flight.z,
          elapsed,
        );

        if (bat.isCharging && elapsed - this.deliveryLastArcSoundAt > 0.55) {
          this.deliveryLastArcSoundAt = elapsed;
          this.audio.playInductiveChargePulse();
          this.spawnBurstWake(6, 2.2, 0.85, 0x3bf0ff);
        }
      }
    }

    // Tick Breeze Ring cooldowns & check serene ring passage boosts
    for (let i = 0; i < this.breezeRingCooldowns.length; i++) {
      if (this.breezeRingCooldowns[i] > 0) {
        this.breezeRingCooldowns[i] = Math.max(0, this.breezeRingCooldowns[i] - dt);
      }
    }
    const passedRing = evaluateBreezeRingPassage(
      this.flight.x,
      this.flight.y,
      this.flight.z,
      this.mapData.breezeRings,
      this.breezeRingCooldowns,
    );
    if (passedRing) {
      this.flight = applyBreezeRingBoost(this.flight, passedRing, this.flightConfig);
      const ringIdx = this.mapData.breezeRings.indexOf(passedRing);
      if (ringIdx >= 0 && this.breezeRingVisuals[ringIdx]) {
        this.breezeRingVisuals[ringIdx].pulseScale = 1.28;
      }
      for (let b = 0; b < 10; b++) {
        const wp = this.wakeParticles[this.wakeCursor];
        this.wakeCursor = (this.wakeCursor + 1) % this.wakeCount;
        const a = (b / 10) * Math.PI * 2;
        wp.x = passedRing.x + Math.cos(a) * passedRing.radius * 0.65;
        wp.y = passedRing.y + Math.sin(a) * passedRing.radius * 0.65;
        wp.z = passedRing.z + Math.sin(a * 2) * 1.2;
        wp.vx = Math.cos(a) * 3.8;
        wp.vy = Math.sin(a) * 3.8 + 0.6;
        wp.vz = (Math.random() - 0.5) * 3.2;
        wp.life = 0;
        wp.maxLife = 0.72;
        wp.scale = 1.35;
        wp.colorHex =
          this.loadout.flyer === 'spirit'
            ? this.mapData.theme.streamColorA
            : this.getActiveHoloHex();
      }
    }

    // Handle discrete move audio, VFX bursts & calm HUD whisper cue
    if (this.flight.lastMoveSeq !== this.lastProcessedMoveSeq) {
      this.lastProcessedMoveSeq = this.flight.lastMoveSeq;
      const chainTag = this.flight.flowChain > 1 ? ` · ×${this.flight.flowChain}` : '';
      if (this.flight.lastMoveTag === 'harmonic') {
        this.audio.playWingBeatWhoosh();
        this.audio.playHarmonicChime(this.flight.flowChain);
        this.moveBannerText = `Harmonic Beat${chainTag}`;
        this.moveBannerTimer = 2.4;
        this.spawnBurstWake(10, 3.0, 1.3, 0xffdc78);
      } else if (this.flight.lastMoveTag === 'hydro-vault') {
        this.audio.playHydroVaultSplash();
        this.moveBannerText = `Hydro-Vault${chainTag}`;
        this.moveBannerTimer = 2.4;
        this.spawnBurstWake(12, 3.6, 1.35, 0x8ff3ff);
      } else if (this.flight.lastMoveTag === 'swim-enter') {
        this.audio.playWaterPlunge();
        this.moveBannerText = 'Water Dive';
        this.moveBannerTimer = 2.0;
        this.spawnBurstWake(12, 3.8, 0.58, 0x9ef6ff);
        const r = this.ripples[this.rippleCursor];
        this.rippleCursor = (this.rippleCursor + 1) % this.rippleCount;
        r.x = this.flight.x;
        r.z = this.flight.z;
        r.life = 0;
        r.maxLife = 1.65;
      } else if (this.flight.lastMoveTag === 'swim-dash') {
        this.audio.playSwimDash();
        this.moveBannerText = `Aqua Dash${chainTag}`;
        this.moveBannerTimer = 1.8;
        this.spawnBurstWake(10, 3.4, 0.48, 0xb8fbff);
      } else if (this.flight.lastMoveTag === 'breach') {
        this.audio.playHydroVaultSplash();
        this.moveBannerText = `Dolphin Breach${chainTag}`;
        this.moveBannerTimer = 2.5;
        this.spawnBurstWake(14, 4.4, 0.64, 0xd8fcff);
        const r = this.ripples[this.rippleCursor];
        this.rippleCursor = (this.rippleCursor + 1) % this.rippleCount;
        r.x = this.flight.x;
        r.z = this.flight.z;
        r.life = 0;
        r.maxLife = 1.75;
      } else if (this.flight.lastMoveTag === 'spiral') {
        this.audio.playSpiralWhoosh();
        this.moveBannerText = `Silk Spiral${chainTag}`;
        this.moveBannerTimer = 2.2;
        this.spawnBurstWake(
          10,
          3.2,
          1.2,
          this.loadout.flyer === 'spirit' ? this.mapData.theme.petalColor : this.getActiveHoloHex(),
        );
      } else if (this.flight.lastMoveTag === 'ring') {
        this.audio.playBreezeRingChime(this.flight.flowChain);
        this.moveBannerText = `Breeze Ring${chainTag}`;
        this.moveBannerTimer = 2.2;
      } else if (this.flight.lastMoveTag === 'beat') {
        if (this.flight.isSwimming) {
          this.audio.playSwimDash();
        } else {
          this.audio.playWingBeatWhoosh();
        }
      }
    }
    if (this.moveBannerTimer > 0) {
      this.moveBannerTimer = Math.max(0, this.moveBannerTimer - dt);
    }

    // Record ~10Hz flight telemetry sample for Settings Graph
    if (this.flight.elapsed - this.lastTelemetrySample >= 0.1) {
      this.lastTelemetrySample = this.flight.elapsed;
      this.telemetryHistory.push({
        t: this.flight.elapsed,
        speed: this.flight.speed,
        accel: this.flight.accel,
        altitude: this.flight.y,
      });
      if (this.telemetryHistory.length > 100) {
        this.telemetryHistory.shift();
      }
    }

    // Track wind stream entry count
    const inStream = this.flight.windStreamFactor > 0.35;
    if (inStream && !this.wasInWindStream) {
      this.journey.windStreamsCaught += 1;
      this.audio.playGateChime(this.journey.windStreamsCaught + 2);
    }
    this.wasInWindStream = inStream;

    // Gentle ascending chime when entering a thermal updraft column
    const inThermal = this.flight.thermalFactor > 0.35;
    if (inThermal && !this.wasInThermal) {
      this.audio.playGateChime(this.journey.windStreamsCaught + 4);
    }
    this.wasInThermal = inThermal;

    // Journey gate progression
    const isGateJourney = this.mode === 'journey';
    if (isGateJourney && !this.journey.completed) {
      this.journey.elapsedTime += dt;
      const res = evaluateGatePassage(
        this.journey,
        this.flight.x,
        this.flight.y,
        this.flight.z,
        this.mapData.gates,
      );
      this.journey = res.journey;

      if (res.newlyPassedGate) {
        this.audio.playGateChime(this.journey.passedGateIds.length);
        const passedGate = res.newlyPassedGate;
        const passedVisual = this.gateVisuals.get(passedGate.id);
        if (passedVisual) {
          passedVisual.pulseScale = 1.18;
        }
        for (let b = 0; b < 14; b++) {
          const wp = this.wakeParticles[this.wakeCursor];
          this.wakeCursor = (this.wakeCursor + 1) % this.wakeCount;
          const angle = (b / 14) * Math.PI * 2;
          const r = passedGate.radius * 0.72;
          wp.x = passedGate.x + Math.cos(angle) * Math.cos(passedGate.yaw) * r;
          wp.y = passedGate.y + Math.sin(angle) * r;
          wp.z = passedGate.z - Math.cos(angle) * Math.sin(passedGate.yaw) * r;
          wp.vx = Math.cos(angle) * 4.5;
          wp.vy = Math.sin(angle) * 4.5 + 0.8;
          wp.vz = (Math.random() - 0.5) * 4.0;
          wp.life = 0;
          wp.maxLife = 0.85;
          wp.scale = 1.65;
          wp.colorHex = 0xf7d078;
        }

        this.gateVisuals.forEach((v, id) => {
          v.passed = this.journey.passedGateIds.includes(id);
          v.recommended = !this.journey.completed && id === this.journey.nextRecommendedGateId;
          this.refreshGateVisualColors(v);
        });
        this.emitHudSnapshot();

        if (this.journey.completed) {
          this.audio.playCompletionChord();
          this.emitHudSnapshot();
          this.setPhase('gameover');
        }
      }
    } else {
      this.journey.elapsedTime += dt;
    }

    this.syncSpiritVisual(elapsed, dt);
    this.updateChaseCamera(dt);
    const carveIntensity = Math.min(
      1,
      Math.abs(this.flight.roll) / Math.max(0.15, this.flightConfig.maxBankAngle),
    );
    this.audio.updateFlightSound(
      this.flight.speed,
      Math.max(
        this.flight.windStreamFactor,
        this.flight.thermalFactor * 0.65,
        this.flight.lagoonDraftFactor * 0.7,
      ),
      true,
      this.flight.skimIntensity,
      carveIntensity,
      this.flight.thermalFactor,
      this.flight.swimFactor,
    );

    // Direct DOM updates for high-frequency HUD meters (zero React re-renders!)
    const speedRange = Math.max(1, this.flightConfig.maxSpeed - this.flightConfig.minSpeed);
    const speedNorm = Math.max(
      0,
      Math.min(1, (this.flight.speed - this.flightConfig.minSpeed * 0.62) / speedRange),
    );
    if (this.liveRefs.speedBarEl) {
      this.liveRefs.speedBarEl.style.transform = `scaleX(${(0.18 + speedNorm * 0.82).toFixed(3)})`;
    }
    this.setLeafText(this.liveRefs.speedValueEl, `${Math.round(this.flight.speed * 3.2)}`);
    if (this.liveRefs.timeValueEl) {
      const totalSec = Math.floor(this.journey.elapsedTime);
      const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
      const secs = String(totalSec % 60).padStart(2, '0');
      this.setLeafText(this.liveRefs.timeValueEl, `${mins}:${secs}`);
    }
    if (this.liveRefs.flowBadgeEl) {
      if (this.moveBannerTimer > 0 && this.moveBannerText) {
        this.setLeafText(this.liveRefs.flowBadgeEl, this.moveBannerText);
        this.liveRefs.flowBadgeEl.style.opacity = '1';
      } else {
        const defaultLabel =
          this.flight.isSwimming
            ? this.flight.submersionDepth > 0.85
              ? 'Deep Dive'
              : 'Surface Swim'
            : this.flight.flowChain > 1
              ? `Flow ×${this.flight.flowChain}`
              : this.mode === 'journey'
                ? (this.mapData.gates.find((g) => g.id === this.journey.nextRecommendedGateId)?.name ??
                  'Breeze Flow')
                : 'Breeze Flow';
        this.setLeafText(this.liveRefs.flowBadgeEl, defaultLabel);
        const flowActive =
          this.flight.isSwimming ||
          this.flight.windStreamFactor > 0.25 ||
          this.flight.surgeFactor > 0.3 ||
          this.flight.thermalFactor > 0.25 ||
          this.flight.lagoonDraftFactor > 0.25 ||
          this.flight.flowChain > 1;
        this.liveRefs.flowBadgeEl.style.opacity = flowActive ? '1' : '0.45';
      }
    }

    if (this.mode === 'delivery') {
      this.updateDeliveryTracking(dt, elapsed);
    }
    if (this.liveRefs.surgeCueEl) {
      const nextCue =
        this.flight.harmonicReady > 0.25
          ? 'harmonic'
          : this.flight.isSwimming || this.flight.skimIntensity > 0.24
            ? 'vault'
            : 'idle';
      if (this.liveRefs.surgeCueEl.dataset.cue !== nextCue) {
        this.liveRefs.surgeCueEl.dataset.cue = nextCue;
        if (nextCue === 'harmonic') {
          this.liveRefs.surgeCueEl.style.borderColor = '#e6b85c';
          this.liveRefs.surgeCueEl.style.boxShadow = '0 0 0 3px rgba(240, 200, 108, 0.35)';
        } else if (nextCue === 'vault') {
          this.liveRefs.surgeCueEl.style.borderColor = '#66b8cc';
          this.liveRefs.surgeCueEl.style.boxShadow = '0 0 0 3px rgba(124, 210, 232, 0.35)';
        } else {
          this.liveRefs.surgeCueEl.style.borderColor = 'rgba(42, 64, 84, 0.28)';
          this.liveRefs.surgeCueEl.style.boxShadow = '';
        }
      }
    }
  }

  private spawnBurstWake(count: number, speed: number, scale: number, colorHex = 0xeef7fc): void {
    // Guarantee zero pink wake spheres ever appear behind flying vehicles
    const resolvedHex =
      colorHex === this.mapData.theme.petalColor ||
      colorHex === this.mapData.theme.ribbonTailColor ||
      colorHex === this.mapData.theme.streamColorA
        ? 0xeef8ff
        : colorHex;
    for (let i = 0; i < count; i++) {
      const wp = this.wakeParticles[this.wakeCursor];
      this.wakeCursor = (this.wakeCursor + 1) % this.wakeCount;
      const a = (i / count) * Math.PI * 2;
      wp.x = this.flight.x + Math.cos(a) * 1.35;
      wp.y = this.flight.y + (Math.random() - 0.3) * 0.5;
      wp.z = this.flight.z + Math.sin(a) * 1.35;
      wp.vx = Math.cos(a) * speed;
      wp.vy = 0.75 + Math.random() * 1.05;
      wp.vz = Math.sin(a) * speed;
      wp.life = 0;
      wp.maxLife = 0.68;
      wp.scale = scale;
      wp.colorHex = resolvedHex;
    }
  }

  private syncSpiritVisual(elapsed: number, dt: number): void {
    const isInkDrawing =
      this.phase === 'playing' && this.mode === 'inkroad' && this.inkStage === 'drawing';

    this.spirit.root.position.set(this.flight.x, this.flight.y, this.flight.z);
    this.spirit.root.rotation.order = 'YXZ';
    this.spirit.root.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);

    // Smooth corkscrew Silk Spiral Roll around body axis without upsetting chase camera
    this.spirit.spinGroup.rotation.z = this.flight.spiralAngle;

    // Continuous fluid asymmetric wingbeat & aquatic fin-sweep kinematics
    const wingKin = computeContinuousWingKinematics(
      this.wingBeatPhase,
      {
        pitch: this.flight.pitch,
        tuckFactor: this.flight.tuckFactor,
        surgeFactor: this.flight.surgeFactor,
        flapIntensity: this.flight.flapIntensity,
        gLoad: this.flight.gLoad,
        thermalFactor: this.flight.thermalFactor,
        lagoonDraftFactor: this.flight.lagoonDraftFactor,
        ridgeLiftFactor: this.flight.ridgeLiftFactor,
        skimIntensity: this.flight.skimIntensity,
        isInkDrawing,
        speed: this.flight.speed,
        swimFactor: this.flight.swimFactor,
      },
      dt,
    );
    this.wingBeatPhase = wingKin.nextPhase;

    // Subtle opposing aerodynamic body bob & spine pitch flex
    this.spirit.bodyGroup.position.y = wingKin.bodyBobY;
    const bodyFlex = Math.max(
      -0.24,
      Math.min(
        0.24,
        this.flight.angleOfAttack * 0.18 +
          this.flight.swoopFlare * 0.1 -
          this.flight.flapIntensity * 0.08 +
          wingKin.bodyPitchFlex,
      ),
    );
    this.spirit.bodyGroup.rotation.x = damp(this.spirit.bodyGroup.rotation.x, bodyFlex, 10.0, dt);

    // Anticipatory head-look & trailing antler crest flex
    this.spirit.headGroup.rotation.order = 'YXZ';
    this.spirit.headGroup.rotation.y = this.flight.headLookYaw;
    this.spirit.headGroup.rotation.x = this.flight.headLookPitch;
    this.spirit.headGroup.rotation.z = -this.flight.roll * 0.14;
    const targetAntlerFlex = Math.max(
      -0.28,
      Math.min(
        0.28,
        -this.flight.pitchRate * 0.14 - this.flight.flapIntensity * 0.14 - wingKin.bodyPitchFlex * 1.4,
      ),
    );
    this.spirit.antlerPivot.rotation.x = damp(
      this.spirit.antlerPivot.rotation.x,
      targetAntlerFlex,
      11.0,
      dt,
    );

    // Two-stage fluid wing kinematics: continuous shoulder beat + trailing outer elbow flex + symmetric pitch twist
    this.visualWingStroke = damp(this.visualWingStroke, wingKin.shoulderFlap, 13.5, dt);
    this.visualElbowLag = damp(this.visualElbowLag, this.visualWingStroke, 5.8, dt);

    const foldAngle = (1 - this.flight.wingSpread) * 0.48;
    const outerSweep =
      foldAngle * 0.42 +
      this.flight.tuckFactor * (0.34 - this.flight.swimFactor * 0.2) -
      this.flight.swoopFlare * 0.14 +
      this.flight.swimFactor * 0.08;

    const symPitchTwist = Math.max(
      -0.32,
      Math.min(
        0.32,
        -this.flight.angleOfAttack * 0.14 +
          Math.cos(this.wingBeatPhase - 0.35) * 0.12 * (1 - this.flight.tuckFactor * 0.6),
      ),
    );
    const aileronTwist = Math.max(-0.22, Math.min(0.22, this.flight.rollRate * 0.11));

    // Negative sign ensures outer wing bends UPWARD against air/water pressure on downstroke, and sweeps down on recovery
    const elbowWave = Math.max(
      -0.48,
      Math.min(0.48, -(this.visualWingStroke - this.visualElbowLag) * 1.35 + wingKin.elbowWaveOffset),
    );
    const featherFan = wingKin.featherFan;

    this.spirit.leftWing.rotation.order = 'YXZ';
    this.spirit.leftWing.rotation.y = foldAngle + wingKin.shoulderSweepY;
    this.spirit.leftWing.rotation.z = this.visualWingStroke;
    this.spirit.leftWing.rotation.x = symPitchTwist + aileronTwist;
    this.spirit.leftOuterWing.rotation.y = outerSweep;
    this.spirit.leftOuterWing.rotation.z = elbowWave;
    this.spirit.leftFeatherPivot.rotation.y = foldAngle * 0.25;
    this.spirit.leftFeatherPivot.rotation.z = -featherFan * 0.65;
    this.spirit.leftFeatherPivot.rotation.x = isInkDrawing ? 0.1 + featherFan * 0.22 : featherFan * 0.14;

    this.spirit.rightWing.rotation.order = 'YXZ';
    this.spirit.rightWing.rotation.y = -(foldAngle + wingKin.shoulderSweepY);
    this.spirit.rightWing.rotation.z = -this.visualWingStroke;
    this.spirit.rightWing.rotation.x = symPitchTwist - aileronTwist;
    this.spirit.rightOuterWing.rotation.y = -outerSweep;
    this.spirit.rightOuterWing.rotation.z = -elbowWave;
    this.spirit.rightFeatherPivot.rotation.y = -foldAngle * 0.25;
    this.spirit.rightFeatherPivot.rotation.z = featherFan * 0.65;
    this.spirit.rightFeatherPivot.rotation.x = isInkDrawing ? 0.1 + featherFan * 0.22 : featherFan * 0.14;

    // Reactive heart-core, antler, ink-quill feather glow, aura & diegetic Harmonic Halo
    this.spirit.coreLightMat.emissiveIntensity =
      0.72 +
      this.flight.windStreamFactor * 0.65 +
      this.flight.thermalFactor * 0.72 +
      this.flight.flapIntensity * 0.85 +
      this.flight.harmonicReady * 0.5 +
      this.flight.surgeFactor * 0.35;
    this.spirit.antlerMat.emissiveIntensity =
      0.28 +
      this.flight.windStreamFactor * 0.4 +
      this.flight.thermalFactor * 0.45 +
      Math.min(0.4, this.flight.flowChain * 0.06);
    this.spirit.inkQuillMat.emissiveIntensity = isInkDrawing
      ? 1.15 + Math.max(0, Math.sin(this.wingBeatPhase)) * 0.45 + this.inkBoostGlow * 0.45
      : 0.48 + this.flight.flapIntensity * 0.35;
    this.spirit.accentMat.emissiveIntensity =
      0.32 +
      this.flight.surgeFactor * 0.28 +
      this.flight.windStreamFactor * 0.25 +
      Math.min(0.42, this.flight.flowChain * 0.06);
    this.spirit.auraMat.opacity = Math.min(
      0.58,
      0.22 +
        this.flight.windStreamFactor * 0.18 +
        this.flight.flapIntensity * 0.16 +
        this.flight.thermalFactor * 0.14,
    );

    const auraScale =
      1.0 +
      this.flight.windStreamFactor * 0.25 +
      this.flight.surgeFactor * 0.18 +
      this.flight.flapIntensity * 0.22 +
      this.flight.thermalFactor * 0.2;
    this.spirit.auraRing.scale.setScalar(auraScale);
    this.spirit.auraRing.rotation.z += dt * (0.75 + this.flight.surgeFactor * 0.85);

    // Diegetic golden-pearl Harmonic Beat cue ring
    this.spirit.harmonicMat.opacity = this.flight.harmonicReady * 0.68;
    const harmPulse = 0.96 + this.flight.harmonicReady * 0.28 + Math.sin(elapsed * 7.5) * 0.04 * this.flight.harmonicReady;
    this.spirit.harmonicRing.scale.setScalar(harmPulse);
    this.spirit.harmonicRing.rotation.z -= dt * 1.55;

    // Update ribbon time shader uniform
    this.leftRibbon.material.uniforms.uTime.value = elapsed;
    this.rightRibbon.material.uniforms.uTime.value = elapsed;

    const speedNorm = Math.max(0, Math.min(1, (this.flight.speed - 12.5) / 26.5));

    if (this.loadout.flyer === 'drone' && this.droneRig) {
      const droneSubmerged = this.flight.isSwimming || this.flight.y < WATER_LEVEL - 0.15;
      if (droneSubmerged !== this.prevPlaneSubmerged) {
        this.prevPlaneSubmerged = droneSubmerged;
        this.planeMorphPulse = 0.001;
        this.audio.playWaterTransform(droneSubmerged);
        this.spawnBurstWake(16, 4.0, 1.25, droneSubmerged ? 0x14ffd8 : 0x52e8ff);
        this.moveBannerText = droneSubmerged ? 'Hydro-Torpedo Drone Mode' : 'Holo-Ink Drone Mode';
        this.moveBannerTimer = 1.9;
      }
      this.planeSubmergeMorph = damp(this.planeSubmergeMorph, droneSubmerged ? 1 : 0, 4.8, dt);
      if (this.planeMorphPulse > 0) {
        this.planeMorphPulse += dt * 1.75;
        if (this.planeMorphPulse >= 1) this.planeMorphPulse = 0;
      }
      this.droneRig.group.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.droneRig.group.rotation.order = 'YXZ';
      this.droneRig.group.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
      // Pass 0 for extra body roll because droneRig.group.rotation.z already carries flight.roll cleanly!
      const droneCourierMods = this.getActiveCourierMods();
      updateDroneRig(
        this.droneRig,
        elapsed,
        speedNorm,
        0,
        this.flight.pitch,
        droneCourierMods ? droneCourierMods.resolvedNitroColorNum : this.getActiveHoloHex(),
        Boolean(this.inkDraw?.isPainting),
        this.planeSubmergeMorph,
        this.planeMorphPulse,
      );
      this.droneRig.group.updateMatrixWorld(true);
      this.droneRig.group.matrixWorld.extractBasis(_vec3Right, _vec3Up, _vec3Back);
      _vec3TipL.set(this.flight.x, this.flight.y, this.flight.z);
      _vec3TipR.set(this.flight.x, this.flight.y, this.flight.z);
    } else if (this.loadout.flyer === 'jet' && this.sciFiPlane) {
      const planeSubmerged = this.flight.isSwimming || this.flight.y < WATER_LEVEL - 0.15;
      if (planeSubmerged !== this.prevPlaneSubmerged) {
        this.prevPlaneSubmerged = planeSubmerged;
        this.planeMorphPulse = 0.001;
        this.audio.playWaterTransform(planeSubmerged);
        this.spawnBurstWake(16, 4.0, 1.25, planeSubmerged ? 0x14ffd8 : 0x52e8ff);
        this.moveBannerText = planeSubmerged ? 'Manta Hydro-Sub Mode' : 'Aero Starfighter Mode';
        this.moveBannerTimer = 1.9;
      }
      this.planeSubmergeMorph = damp(this.planeSubmergeMorph, planeSubmerged ? 1 : 0, 4.6, dt);
      if (this.planeMorphPulse > 0) {
        this.planeMorphPulse += dt * 1.75;
        if (this.planeMorphPulse >= 1) this.planeMorphPulse = 0;
      }

      // Sync futuristic Sci-Fi Starfighter Plane <-> Manta Hydro-Submarine transform & twin ion/aqua thrusters
      const planeCourierMods = this.getActiveCourierMods();
      this.sciFiPlane.root.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.sciFiPlane.root.rotation.order = 'YXZ';
      this.sciFiPlane.root.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
      updateSciFiPlaneRig(
        this.sciFiPlane,
        elapsed,
        speedNorm,
        this.flight.surgeFactor,
        this.flight.flapIntensity,
        this.flight.angleOfAttack,
        this.flight.roll,
        this.flight.spiralAngle,
        this.planeSubmergeMorph,
        this.planeMorphPulse,
        planeCourierMods ? planeCourierMods.resolvedNitroColorNum : undefined,
      );
      this.sciFiPlane.root.updateMatrixWorld(true);
      this.sciFiPlane.root.matrixWorld.extractBasis(_vec3Right, _vec3Up, _vec3Back);
      this.sciFiPlane.leftWingTip.getWorldPosition(_vec3TipL);
      this.sciFiPlane.rightWingTip.getWorldPosition(_vec3TipR);
    } else if (this.loadout.flyer === 'classic-plane' && this.classicPlane) {
      this.classicPlane.root.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.classicPlane.root.rotation.order = 'YXZ';
      this.classicPlane.root.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
      this.classicPlane.update(dt, elapsed, {
        speed: this.flight.speed,
        surgeFactor: this.flight.surgeFactor,
        rollRate: this.flight.rollRate,
        yawRate: this.flight.yawRate,
        pitchRate: this.flight.pitchRate,
        spiralAngle: this.flight.spiralAngle,
      });
      this.classicPlane.root.updateMatrixWorld(true);
      this.classicPlane.root.matrixWorld.extractBasis(_vec3Right, _vec3Up, _vec3Back);
      this.classicPlane.leftWingTip.getWorldPosition(_vec3TipL);
      this.classicPlane.rightWingTip.getWorldPosition(_vec3TipR);
    } else if (this.loadout.flyer === 'watercraft' && this.watercraft) {
      const subNow = this.flight.isSwimming || this.flight.y < WATER_LEVEL - 0.15;
      if (subNow !== this.prevPlaneSubmerged) {
        this.prevPlaneSubmerged = subNow;
        this.audio.playWaterTransform(subNow);
        this.spawnBurstWake(16, 3.8, 1.2, subNow ? 0x22f3e8 : 0x38bdf8);
        this.moveBannerText = subNow ? 'Hydro-Sub Dive' : 'Hydrofoil Skim';
        this.moveBannerTimer = 1.5;
      }
      this.watercraft.root.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.watercraft.root.rotation.order = 'YXZ';
      this.watercraft.root.rotation.set(this.flight.pitch, this.flight.yaw, this.flight.roll);
      this.watercraft.update(dt, elapsed, {
        speed: this.flight.speed,
        surgeFactor: this.flight.surgeFactor,
        swimFactor: this.flight.swimFactor,
        rollRate: this.flight.rollRate,
        spiralAngle: this.flight.spiralAngle,
      });
      this.watercraft.root.updateMatrixWorld(true);
      this.watercraft.root.matrixWorld.extractBasis(_vec3Right, _vec3Up, _vec3Back);
      this.watercraft.leftWingTip.getWorldPosition(_vec3TipL);
      this.watercraft.rightWingTip.getWorldPosition(_vec3TipR);
    } else {
      // Update world matrices once so sockets (tail anchor & wingtips) are exact for this frame
      this.spirit.root.updateMatrixWorld(true);
      this.spirit.root.matrixWorld.extractBasis(_vec3Right, _vec3Up, _vec3Back);

      // World-space 7-segment trailing spine chain with damped silk inertia & spiral swirl
      this.spirit.tailRootAnchor.getWorldPosition(_vec3Anchor);
      stepSpineChain(
        this.spineChain,
        _vec3Anchor.x,
        _vec3Anchor.y,
        _vec3Anchor.z,
        _vec3Right.x,
        _vec3Right.y,
        _vec3Right.z,
        _vec3Up.x,
        _vec3Up.y,
        _vec3Up.z,
        this.flight.tailPhase,
        dt,
        this.flight.flapIntensity + this.flight.swoopFlare * 0.6 + this.flight.swimFactor * 0.85,
        this.flight.spiralTimer > 0 ? this.flight.spiralDir * 1.4 : 0,
      );

      const segs = this.spirit.tailSegments;
      for (let i = 0; i < segs.length; i++) {
        const n0 = this.spineChain.nodes[i];
        const n1 = this.spineChain.nodes[i + 1];
        const seg = segs[i];
        seg.position.set(n0.x, n0.y, n0.z);
        seg.up.copy(_vec3Up);
        seg.lookAt(n1.x, n1.y, n1.z);
      }

      this.spirit.leftWingTip.getWorldPosition(_vec3TipL);
      this.spirit.rightWingTip.getWorldPosition(_vec3TipR);
    }

    // Keep flying wingtip ribbons & vertical ink curtains permanently hidden
    this.leftRibbon.mesh.visible = false;
    this.rightRibbon.mesh.visible = false;
    this.leftInkBrush.mesh.visible = false;
    this.rightInkBrush.mesh.visible = false;
  }

  private updateWingRibbon(
    trail: WingRibbonTrail,
    tip: THREE.Vector3,
    backDir: THREE.Vector3,
    upDir: THREE.Vector3,
    opacity: number,
  ): void {
    if (!trail.initialized) {
      this.resetWingRibbon(trail, tip, backDir);
    }

    const h = trail.history;
    const dx = tip.x - h[3];
    const dy = tip.y - h[4];
    const dz = tip.z - h[5];
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 0.22) {
      const steps = Math.min(4, Math.max(1, Math.floor(dist / 0.34)));
      const prevX = h[0];
      const prevY = h[1];
      const prevZ = h[2];
      for (let st = 1; st <= steps; st++) {
        for (let i = trail.sampleCount - 1; i >= 1; i--) {
          const dst = i * 3;
          const src = (i - 1) * 3;
          h[dst] = h[src];
          h[dst + 1] = h[src + 1];
          h[dst + 2] = h[src + 2];
        }
        const t = st / steps;
        h[0] = prevX + (tip.x - prevX) * t;
        h[1] = prevY + (tip.y - prevY) * t;
        h[2] = prevZ + (tip.z - prevZ) * t;
      }
      // Subtle silk relaxation pass on near-head samples to eliminate sharp helix bends
      const smoothLimit = Math.min(trail.sampleCount - 2, 10);
      for (let i = 1; i <= smoothLimit; i++) {
        const idx = i * 3;
        h[idx] = h[idx] * 0.72 + (h[idx - 3] + h[idx + 3]) * 0.14;
        h[idx + 1] = h[idx + 1] * 0.72 + (h[idx - 2] + h[idx + 4]) * 0.14;
        h[idx + 2] = h[idx + 2] * 0.72 + (h[idx - 1] + h[idx + 5]) * 0.14;
      }
    } else {
      h[0] = tip.x;
      h[1] = tip.y;
      h[2] = tip.z;
    }

    const pos = trail.positions;
    for (let i = 0; i < trail.sampleCount; i++) {
      const idx = i * 3;
      const cx = h[idx];
      const cy = h[idx + 1];
      const cz = h[idx + 2];

      if (i < trail.sampleCount - 1) {
        _vec3Tangent.set(cx - h[idx + 3], cy - h[idx + 4], cz - h[idx + 5]);
      } else {
        _vec3Tangent.set(h[idx - 3] - cx, h[idx - 2] - cy, h[idx - 1] - cz);
      }
      if (_vec3Tangent.lengthSq() < 0.00001) {
        _vec3Tangent.copy(backDir).negate();
      } else {
        _vec3Tangent.normalize();
      }

      _vec3ToCam.set(
        this.camera.position.x - cx,
        this.camera.position.y - cy,
        this.camera.position.z - cz,
      );
      if (_vec3ToCam.lengthSq() < 0.0001) {
        _vec3Side.copy(upDir);
      } else {
        _vec3ToCam.normalize();
        _vec3Side.crossVectors(_vec3Tangent, _vec3ToCam);
        if (_vec3Side.lengthSq() < 0.0001) {
          _vec3Side.copy(upDir);
        } else {
          _vec3Side.normalize();
        }
      }

      const u = i / (trail.sampleCount - 1);
      const halfWidth = (0.14 + 0.06 * (1 - u)) * (1 - u * 0.78);
      const vIdx = i * 6;
      pos[vIdx] = cx - _vec3Side.x * halfWidth;
      pos[vIdx + 1] = cy - _vec3Side.y * halfWidth;
      pos[vIdx + 2] = cz - _vec3Side.z * halfWidth;
      pos[vIdx + 3] = cx + _vec3Side.x * halfWidth;
      pos[vIdx + 4] = cy + _vec3Side.y * halfWidth;
      pos[vIdx + 5] = cz + _vec3Side.z * halfWidth;
    }

    (trail.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    trail.material.uniforms.uOpacity.value = opacity;
  }

  private updateChaseCamera(dt: number): void {
    const cosPitch = Math.cos(this.flight.pitch);
    const nx = -Math.sin(this.flight.yaw) * cosPitch;
    const ny = Math.sin(this.flight.pitch);
    const nz = -Math.cos(this.flight.yaw) * cosPitch;

    // Follow player's true yaw with a gentle slip blend (never swings weirdly in map wind zones!)
    const spd = Math.max(0.001, this.flight.speed);
    const vxNorm = this.flight.vx / spd;
    const vyNorm = this.flight.vy / spd;
    const vzNorm = this.flight.vz / spd;

    // Follow aircraft forward heading cleanly with a subtle velocity cushion
    const velWeight = this.loadout.flyer === 'drone' ? 0.16 : 0.08;
    const noseWeight = 1 - velWeight;
    const fx = nx * noseWeight + vxNorm * velWeight;
    const fy = ny * 0.72 + vyNorm * 0.28;
    const fz = nz * noseWeight + vzNorm * velWeight;
    const fLen = Math.max(0.001, Math.hypot(fx, fy, fz));
    const dirX = fx / fLen;
    const dirY = fy / fLen;
    const dirZ = fLen > 0.001 ? fz / fLen : -1;

    const targetCamYaw = Math.atan2(-dirX, -dirZ);
    const targetCamPitch = Math.asin(Math.max(-0.82, Math.min(0.82, dirY)));
    const snapCamNow = !this.flyCamInit;
    if (snapCamNow) {
      this.flyCamYaw = targetCamYaw;
      this.flyCamPitch = targetCamPitch;
      this.flyCamInit = true;
    } else {
      // Shortest-arc polar yaw damping: silky smooth across ±180° / 360° with ZERO lag or chord-cutting!
      this.flyCamYaw = expDampAngle(this.flyCamYaw, targetCamYaw, 10.5, dt);
      this.flyCamPitch = expDamp(this.flyCamPitch, targetCamPitch, 8.5, dt);
    }

    const speedNorm = Math.max(0, Math.min(1, (this.flight.speed - 12.5) / 26.5));
    const targetBackDist =
      7.4 +
      speedNorm * 1.9 +
      this.flight.gLoad * 0.65 +
      this.flight.surgeFactor * 0.55 +
      this.flight.flapIntensity * 0.45;
    this.camSpringDist = damp(this.camSpringDist, targetBackDist, 5.2, dt);

    const carveOutside = Math.sin(this.flight.roll) * 1.25;
    const swimCamDrop =
      this.flight.swimFactor *
      (1.25 + Math.min(1, this.flight.submersionDepth * 0.85) * 0.7);
    const upOffset =
      2.35 - swimCamDrop - dirY * 1.15 - this.flight.angleOfAttack * 0.45;

    // Touch/mouse/right-stick free-look orbit around the flyer (shortest-arc return to 0!)
    if (this.freeLookActive) {
      this.freeLookHoldTimer = 0.85;
    } else if (this.freeLookHoldTimer > 0) {
      this.freeLookHoldTimer = Math.max(0, this.freeLookHoldTimer - dt);
    } else {
      this.freeLookYawOffset = expDampAngle(this.freeLookYawOffset, 0, 3.6, dt);
      this.freeLookPitchOffset = damp(this.freeLookPitchOffset, 0, 3.6, dt);
      if (Math.abs(wrapAngleRad(this.freeLookYawOffset)) < 0.002) this.freeLookYawOffset = 0;
      if (Math.abs(this.freeLookPitchOffset) < 0.002) this.freeLookPitchOffset = 0;
    }

    const rearLookHeld =
      this.mode === 'inkroad' &&
      this.inkStage === 'drawing' &&
      (this.keysPressed.has('ShiftLeft') || this.keysPressed.has('ShiftRight'));

    const effYawOffset = rearLookHeld ? Math.PI : wrapAngleRad(this.freeLookYawOffset);
    const orbitYaw = this.flyCamYaw + effYawOffset;
    const isRearView = Math.abs(effYawOffset) > 1.25;
    const orbitPitch = isRearView
      ? Math.max(-0.35, Math.min(0.38, this.freeLookPitchOffset - 0.04))
      : Math.max(-0.68, Math.min(0.72, this.flyCamPitch + this.freeLookPitchOffset));
    const cosOP = Math.cos(orbitPitch);
    const camDirX = -Math.sin(orbitYaw) * cosOP;
    const camDirY = Math.sin(orbitPitch);
    const camDirZ = -Math.cos(orbitYaw) * cosOP;
    const rightX = Math.cos(orbitYaw);
    const rightZ = -Math.sin(orbitYaw);
    const absYawOff = Math.abs(effYawOffset);
    const orbitZoomExtra = isRearView ? 8.2 : absYawOff > 0.15 ? 3.2 : 0;
    const rearHeightLift = isRearView ? 1.15 : 0;
    const effCamDist = this.camSpringDist + orbitZoomExtra;

    const isDrawingInkRoad = this.mode === 'inkroad' && this.inkStage === 'drawing';
    const inkDrawLift = isDrawingInkRoad && this.isHologramStyle() && !isRearView ? 0.95 : 0;

    // Flyer-anchored polar orbit (constant radius during full 360° spins — zero 180° lag or jump!)
    const rawCamX =
      this.flight.x -
      camDirX * effCamDist +
      rightX * carveOutside * (1 - Math.min(1, absYawOff));
    const rawCamZ =
      this.flight.z -
      camDirZ * effCamDist +
      rightZ * carveOutside * (1 - Math.min(1, absYawOff));
    let targetCamY =
      this.flight.y -
      camDirY * effCamDist * (isRearView ? 0.35 : 0.55) +
      upOffset +
      rearHeightLift +
      inkDrawLift;

    const minWaterCam = this.flight.isSwimming ? WATER_LEVEL - 12.0 : WATER_LEVEL + 1.5;
    const midCamX = 0.5 * (rawCamX + this.flight.x);
    const midCamZ = 0.5 * (rawCamZ + this.flight.z);
    const groundUnderCam = Math.max(
      this.mapData.groundHeightAt(rawCamX, rawCamZ),
      this.mapData.groundHeightAt(midCamX, midCamZ) - 0.6,
    );
    let camFloor = Math.max(minWaterCam, groundUnderCam + 1.85);
    if (isDrawingInkRoad && this.isHologramStyle() && this.inkDraw && this.inkDraw.nodes.length > 0) {
      const nodes = this.inkDraw.nodes;
      const startIdx = Math.max(0, nodes.length - 14);
      for (let i = startIdx; i < nodes.length; i++) {
        const n = nodes[i];
        const dx = rawCamX - n.x;
        const dz = rawCamZ - n.z;
        if (dx * dx + dz * dz < 144) {
          camFloor = Math.max(camFloor, n.y + 2.55);
        }
      }
    }
    if (targetCamY < camFloor) {
      targetCamY = camFloor;
    }
    if (this.flight.isSwimming && Math.abs(targetCamY - WATER_LEVEL) < 0.32) {
      targetCamY = this.flight.y < WATER_LEVEL - 0.35 ? WATER_LEVEL - 0.42 : WATER_LEVEL + 0.55;
    }

    this.camPos.x = rawCamX;
    this.camPos.y = snapCamNow
      ? targetCamY
      : Math.max(camFloor, damp(this.camPos.y, targetCamY, 10.5, dt));
    this.camPos.z = rawCamZ;

    const lookBlend = Math.min(1, absYawOff / 0.45);
    const lookAheadDist = isRearView ? 28.0 : 12.0 * (1 - lookBlend * 0.55);
    this.camLook.set(
      this.flight.x + camDirX * lookAheadDist - rightX * carveOutside * 0.75 * (1 - lookBlend),
      this.flight.y +
        (isRearView ? camDirY * 6.0 - 0.75 : camDirY * (8.2 * (1 - lookBlend * 0.45)) + 0.4),
      this.flight.z + camDirZ * lookAheadDist - rightZ * carveOutside * 0.75 * (1 - lookBlend),
    );

    const flyMorphCam = this.getActiveMorphVfx().getCameraChoreography();
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    // Continuous sine roll bank + AAA morph roll whip
    this.camera.rotateZ(
      Math.sin(this.flight.roll) * 0.12 * (1 - lookBlend) + flyMorphCam.rollKickRad,
    );

    const targetFov =
      58 +
      speedNorm * 8.5 +
      this.flight.windStreamFactor * 2.5 +
      this.flight.surgeFactor * 1.8 +
      this.flight.flapIntensity * 1.4 +
      flyMorphCam.fovOffsetDeg +
      (this.mode === 'delivery' ? this.deliveryFlowMods.fovBonusDeg + this.deliveryVfxFovPunch : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = damp(
        this.camera.fov,
        targetFov,
        this.getActiveMorphVfx().isActive() ? 13.0 : 4.0,
        dt,
      );
      this.camera.updateProjectionMatrix();
    }
  }

  private updateParticles(dt: number, elapsed: number): void {
    const px = this.flight.x;
    const py = this.flight.y;
    const pz = this.flight.z;

    // 1. Recycle ambient wind motes around spirit
    const box = 84;
    const half = box * 0.5;
    _quat.identity();
    for (let i = 0; i < this.moteCount; i++) {
      const ix = i * 3;
      this.motePositions[ix] += Math.sin(elapsed * 0.8 + i) * 0.6 * dt;
      this.motePositions[ix + 1] -= (0.45 + (i % 5) * 0.12) * dt;
      this.motePositions[ix + 2] += Math.cos(elapsed * 0.7 + i) * 0.6 * dt;

      let mx = this.motePositions[ix];
      let my = this.motePositions[ix + 1];
      let mz = this.motePositions[ix + 2];

      if (mx - px > half) mx -= box;
      else if (mx - px < -half) mx += box;
      if (mz - pz > half) mz -= box;
      else if (mz - pz < -half) mz += box;
      if (my - py > 28) my -= 52;
      else if (my < WATER_LEVEL + 0.5 || my - py < -24) my = py + 12 + Math.random() * 16;

      this.motePositions[ix] = mx;
      this.motePositions[ix + 1] = my;
      this.motePositions[ix + 2] = mz;

      _vec3A.set(mx, my, mz);
      const camDx = mx - this.camera.position.x;
      const camDy = my - this.camera.position.y;
      const camDz = mz - this.camera.position.z;
      const camDistSq = camDx * camDx + camDy * camDy + camDz * camDz;
      const nearFade = camDistSq < 12.25 ? 0.001 : camDistSq < 25 ? (Math.sqrt(camDistSq) - 3.5) / 1.5 : 1;
      const s = (0.65 + (i % 4) * 0.25) * nearFade;
      _scaleVec.set(s, s, s);
      _mat4.compose(_vec3A, _quat, _scaleVec);
      this.moteMesh.setMatrixAt(i, _mat4);
    }
    this.moteMesh.instanceMatrix.needsUpdate = true;

    // 2. Legacy map petals skipped — MyMap's gladeLevel animates drifting maple & sakura petals

    // 3. Water bubbles & water-skim spray only (ZERO ugly pink ribbon/trail particles behind flying!)
    if (this.phase === 'playing' && !(this.mode === 'inkroad' && this.inkStage === 'racing')) {
      const isSpirit = this.loadout.flyer === 'spirit';
      const inCloud = false;
      const inThermal = false;
      const isSwimming = this.flight.swimFactor > 0.25;
      const isSkimming = !isSwimming && this.flight.skimIntensity > 0.25;
      const spawnRate = isSwimming ? 2 : isSkimming ? 2 : 0;
      this.spirit.root.matrixWorld.extractBasis(_vec3Right, _vec3Up, _vec3Back);
      for (let s = 0; s < spawnRate; s++) {
        const wp = this.wakeParticles[this.wakeCursor];
        this.wakeCursor = (this.wakeCursor + 1) % this.wakeCount;
        const spread = isSwimming ? 1.15 : inCloud ? 1.65 : isSkimming ? 0.85 : 0.35;
        wp.x = px + (Math.random() - 0.5) * spread;
        wp.y = isSwimming
          ? Math.min(WATER_LEVEL - 0.08, py + (Math.random() - 0.5) * 0.55)
          : isSkimming
            ? WATER_LEVEL + 0.35
            : py - 0.1 + (inCloud ? (Math.random() - 0.5) * 1.1 : 0);
        wp.z = pz + (Math.random() - 0.5) * spread;
        if (isSwimming) {
          wp.vx = (Math.random() - 0.5) * 1.1;
          wp.vy = 1.45 + Math.random() * 1.25;
          wp.vz = (Math.random() - 0.5) * 1.1;
        } else if (isSkimming) {
          const sideSign = s % 2 === 0 ? 1 : -1;
          const sprayLat = sideSign * (2.6 + Math.random() * 1.4);
          wp.vx = _vec3Right.x * sprayLat + (Math.random() - 0.5) * 0.7;
          wp.vy = 1.05 + Math.random() * 0.85;
          wp.vz = _vec3Right.z * sprayLat + (Math.random() - 0.5) * 0.7;
        } else {
          wp.vx = (Math.random() - 0.5) * (inCloud ? 2.2 : 1.6);
          wp.vy = inThermal ? 1.7 + Math.random() * 0.9 : 0.25;
          wp.vz = (Math.random() - 0.5) * (inCloud ? 2.2 : 1.6);
        }
        wp.life = 0;
        wp.maxLife = isSwimming ? 1.05 : inCloud ? 1.05 : isSkimming ? 0.9 : 0.65;
        wp.scale = isSwimming
          ? 0.52 + Math.random() * 0.38
          : inCloud
            ? 1.55 + this.flight.cloudFactor * 0.85
            : isSkimming
              ? 1.25
              : 0.65;
        wp.colorHex = isSwimming
          ? s % 2 === 0
            ? 0xcafbff
            : 0xffffff
          : inCloud
            ? 0xf7fbff
            : isSkimming
              ? 0x9bf5ff
              : !isSpirit
                ? this.getActiveHoloHex()
                : inThermal
                  ? this.mapData.theme.thermalColor
                  : this.flight.windStreamFactor > 0.25
                    ? this.mapData.theme.streamColorA
                    : this.mapData.theme.ribbonTailColor;
      }
    }

    this.wakeMat.uniforms.uTime.value = elapsed;
    _quat.identity();
    for (let i = 0; i < this.wakeCount; i++) {
      const wp = this.wakeParticles[i];
      if (wp.life < wp.maxLife && wp.scale > 0) {
        wp.life += dt;
        wp.x += wp.vx * dt;
        wp.y += wp.vy * dt;
        wp.z += wp.vz * dt;
        const fade = Math.max(0, 1 - wp.life / wp.maxLife);
        const curScale = wp.scale * (0.6 + (1 - fade) * 1.4) * fade;
        _vec3A.set(wp.x, wp.y, wp.z);
        _scaleVec.set(curScale, curScale, curScale);
        _wakeColor.setHex(wp.colorHex);
        this.wakeMesh.setColorAt(i, _wakeColor);
      } else {
        _vec3A.set(0, -100, 0);
        _scaleVec.set(0.001, 0.001, 0.001);
      }
      _mat4.compose(_vec3A, _quat, _scaleVec);
      this.wakeMesh.setMatrixAt(i, _mat4);
    }
    this.wakeMesh.instanceMatrix.needsUpdate = true;
    if (this.wakeMesh.instanceColor) this.wakeMesh.instanceColor.needsUpdate = true;

    // 4. Concentric Hydro-Skim & Surface-Swim Water Ripple Rings
    this.rippleMat.uniforms.uTime.value = elapsed;
    if (this.phase === 'playing') {
      this.rippleSpawnTimer += dt;
      const overWater = WATER_LEVEL >= this.mapData.groundHeightAt(px, pz);
      const surfaceSwimActive = this.flight.isSwimming && Math.abs(py - WATER_LEVEL) < 1.35;
      if (
        (this.flight.skimIntensity > 0.26 || surfaceSwimActive) &&
        overWater &&
        this.rippleSpawnTimer >= 0.11
      ) {
        this.rippleSpawnTimer = 0;
        const r = this.ripples[this.rippleCursor];
        this.rippleCursor = (this.rippleCursor + 1) % this.rippleCount;
        r.x = px;
        r.z = pz;
        r.life = 0;
        r.maxLife = surfaceSwimActive ? 1.6 : 1.35;
      }
    }

    _quat.identity();
    for (let i = 0; i < this.rippleCount; i++) {
      const r = this.ripples[i];
      if (r.life < r.maxLife) {
        r.life += dt;
        const t = Math.min(1, r.life / r.maxLife);
        const ringScale = 1.35 + t * 7.2;
        const fadeIn = Math.min(1, t / 0.14);
        const alpha = Math.max(0, fadeIn * (1 - t) * (1 - t) * 0.45);
        this.rippleAlphas[i] = alpha;
        _vec3A.set(r.x, WATER_LEVEL + 0.24, r.z);
        _scaleVec.set(ringScale, 1, ringScale);
      } else {
        this.rippleAlphas[i] = 0;
        _vec3A.set(0, -100, 0);
        _scaleVec.set(0.001, 0.001, 0.001);
      }
      _mat4.compose(_vec3A, _quat, _scaleVec);
      this.rippleMesh.setMatrixAt(i, _mat4);
    }
    this.rippleMesh.instanceMatrix.needsUpdate = true;
    this.rippleAlphaAttr.needsUpdate = true;

    // 5. Directional Speed-Streak Wisps + Cinematic Nitro Lens Post-Processing Driver
    const activeKartRace = this.mode === 'inkroad' && this.inkStage === 'racing' && this.kartState;
    const spd = Math.max(0.001, this.flight.speed);
    _vec3VelDir.set(this.flight.vx / spd, this.flight.vy / spd, this.flight.vz / spd);
    const suppressInkStreaks = this.mode === 'inkroad' && this.inkTopDownCamEnabled;
    const isAnyNitroActive =
      this.phase === 'playing' &&
      !suppressInkStreaks &&
      Boolean(
        (this.kartState && this.kartState.boostTimer > 0) ||
          (this.hoverState && this.hoverState.boostTimer > 0) ||
          (this.openWorldMode !== 'ride' && this.flight.surgeFactor > 0.22) ||
          (this.mode === 'delivery' && this.deliveryPickupMods.apexActive),
      );
    const nitroLensTarget =
      this.phase !== 'playing' || suppressInkStreaks
        ? 0
        : isAnyNitroActive
          ? this.mode === 'delivery' && this.deliveryPickupMods.apexActive
            ? 0.95
            : 0.78
          : Math.max(0, Math.min(0.28, (this.flight.speed - 25) / 28));
    this.nitroLensSmooth = damp(this.nitroLensSmooth, nitroLensTarget, isAnyNitroActive ? 9.5 : 5.5, dt);
    const nitroLensHex =
      this.mode === 'delivery' && this.deliveryPickupMods.apexActive
        ? 0xffd23f
        : this.mode === 'delivery'
          ? this.activeDeliveryUpgradeMods.resolvedNitroColorNum
          : 0x28f0ff;
    this.myMap?.postProcessing?.setNitroLens(this.nitroLensSmooth, nitroLensHex);

    const streakIntensity =
      this.phase === 'playing' && !suppressInkStreaks
        ? activeKartRace && this.kartState
          ? Math.max(
              0,
              Math.min(
                1,
                (Math.abs(this.kartState.speed) - 15.0) / 10.5 +
                  (this.kartState.boostTimer > 0 ? 0.68 : 0) +
                  (this.kartState.isDrifting ? 0.28 : 0),
              ),
            )
          : Math.max(
              0,
              Math.min(
                1,
                (this.flight.speed - 20.5) / 14 +
                  this.flight.windStreamFactor * 0.65 +
                  this.flight.surgeFactor * 0.62 +
                  this.flight.flapIntensity * 0.45 +
                  (isAnyNitroActive ? 0.55 : 0),
              ),
            )
        : 0;
    const nextStreakOpacity = damp(
      this.streakMat.uniforms.uOpacity.value as number,
      streakIntensity * 0.48,
      7.0,
      dt,
    );
    this.streakMat.uniforms.uOpacity.value = nextStreakOpacity;
    this.streakMat.uniforms.uTime.value = elapsed;
    this.streakMat.uniforms.uColor.value.setHex(isAnyNitroActive ? nitroLensHex : 0xe6f8ff);

    if (streakIntensity > 0.08 && this.phase === 'playing') {
      const spawns = streakIntensity > 0.5 ? 2 : 1;
      const basisMatrix = activeKartRace ? this.kart.root.matrixWorld : this.spirit.root.matrixWorld;
      basisMatrix.extractBasis(_vec3Right, _vec3Up, _vec3Back);
      for (let s = 0; s < spawns; s++) {
        const st = this.streaks[this.streakCursor];
        this.streakCursor = (this.streakCursor + 1) % this.streakCount;
        const ahead = (activeKartRace ? 11 : 16) + Math.random() * 14;
        const radialAngle = Math.random() * Math.PI * 2;
        const radialDist = (activeKartRace ? 2.6 : 4.2) + Math.random() * (activeKartRace ? 7.5 : 11.5);
        const ox = Math.cos(radialAngle) * radialDist;
        const oy = Math.sin(radialAngle) * radialDist * 0.65;
        st.x = px + _vec3VelDir.x * ahead + _vec3Right.x * ox + _vec3Up.x * oy;
        st.y = py + _vec3VelDir.y * ahead + _vec3Right.y * ox + _vec3Up.y * oy;
        st.z = pz + _vec3VelDir.z * ahead + _vec3Right.z * ox + _vec3Up.z * oy;
        st.vx = -_vec3VelDir.x * (18 + streakIntensity * 16);
        st.vy = -_vec3VelDir.y * (18 + streakIntensity * 16);
        st.vz = -_vec3VelDir.z * (18 + streakIntensity * 16);
        st.life = 0;
        st.maxLife = 0.42 + Math.random() * 0.25;
        st.scale = 0.65 + streakIntensity * 0.85;
      }
    }

    _quat.setFromUnitVectors(_vec3ZAxis, _vec3VelDir);
    for (let i = 0; i < this.streakCount; i++) {
      const st = this.streaks[i];
      if (st.life < st.maxLife && nextStreakOpacity > 0.01) {
        st.life += dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.z += st.vz * dt;
        const fade = Math.sin((st.life / st.maxLife) * Math.PI);
        _vec3A.set(st.x, st.y, st.z);
        _scaleVec.set(1, 1, st.scale * Math.max(0.15, fade));
      } else {
        _vec3A.set(0, -120, 0);
        _scaleVec.set(0.001, 0.001, 0.001);
      }
      _mat4.compose(_vec3A, _quat, _scaleVec);
      this.streakMesh.setMatrixAt(i, _mat4);
    }
    this.streakMesh.instanceMatrix.needsUpdate = true;

    // 6. Keep falling ink-drop shapes disabled (the 3D highway & Golden-Jade Creation Frontier unroll directly behind the Spirit)
    if (this.inkDropMesh.visible || this.inkSplashRippleMesh.visible) {
      this.inkDropMesh.visible = false;
      this.inkSplashRippleMesh.visible = false;
    }

    // 7. Additive Drift, Boost & Barrier-Scrape Spark Streaks (ballistic velocity-aligned needles)
    for (let i = 0; i < this.sparkCount; i++) {
      const sp = this.sparks[i];
      if (sp.life < sp.maxLife && sp.scale > 0) {
        sp.life += dt;
        sp.vy -= 14.5 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        const fade = Math.max(0, 1 - sp.life / sp.maxLife);
        _vec3VelDir.set(sp.vx, sp.vy, sp.vz);
        const vLen = _vec3VelDir.length();
        if (vLen > 0.01) {
          _vec3VelDir.multiplyScalar(1 / vLen);
          _quat.setFromUnitVectors(_vec3ZAxis, _vec3VelDir);
        } else {
          _quat.identity();
        }
        _vec3A.set(sp.x, sp.y, sp.z);
        const s = sp.scale * fade;
        _scaleVec.set(s, s, s * (0.75 + Math.min(1.6, vLen * 0.08)));
        _sparkColor.setHex(sp.colorHex);
        this.sparkMesh.setColorAt(i, _sparkColor);
      } else {
        _vec3A.set(0, -120, 0);
        _quat.identity();
        _scaleVec.set(0.001, 0.001, 0.001);
      }
      _mat4.compose(_vec3A, _quat, _scaleVec);
      this.sparkMesh.setMatrixAt(i, _mat4);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  private emitHudSnapshot(): void {
    const gates = this.mapData.gates;
    const nextGate =
      gates.find((g) => g.id === this.journey.nextRecommendedGateId) ?? gates[0];

    let inkRoad: InkRoadHudSnapshot | undefined;
    if (this.mode === 'inkroad' && this.inkLevel && this.inkDraw) {
      const roadNodes =
        this.inkStage === 'racing' && this.inkRaceNodes.length >= 2
          ? this.inkRaceNodes
          : this.inkDraw.nodes;
      const totalDist =
        roadNodes.length >= 2 ? Math.max(1, roadNodes[roadNodes.length - 1].dist) : 1;
      const inkSpec = getInkLevelSpec(this.inkLevelNumber);
      const playerDist = this.kartState?.progressDist ?? 0;
      let aheadCount = 0;
      if (this.aiRacersEnabled && this.inkStage === 'racing') {
        for (let i = 0; i < this.aiKartStates.length; i++) {
          if (this.aiKartStates[i].progressDist > playerDist) {
            aheadCount++;
          }
        }
      }
      const roadRule = evaluateInkRoadRule(this.inkLevel, this.inkDraw);
      const finishUnlocked =
        this.inkStage === 'racing' || isInkFinishUnlocked(this.inkLevel, this.inkDraw);
      const isHover = this.isHoverStyle();
      const limitedInk = this.isMultiColorHoloRoad();
      const hs = isHover ? this.hoverState : null;
      const ks = !isHover ? this.kartState : null;
      const activeRaceProgress = hs
        ? Math.min(1, hs.progressDist / totalDist)
        : ks
          ? Math.min(1, ks.progressDist / totalDist)
          : 0;
      const activeRaceTime = hs ? hs.elapsedTime : ks ? ks.elapsedTime : 0;

      inkRoad = {
        stage: this.inkStage,
        raceOutcome: hs?.raceOutcome ?? ks?.raceOutcome ?? 'racing',
        inkRemaining: this.inkDraw.inkRemaining,
        inkMax: this.inkDraw.inkMax,
        totalLength: this.inkDraw.totalLength,
        keystonesCollected: this.inkLevel.keystones.filter((k) => k.collected).length,
        totalKeystones: this.inkLevel.keystones.length,
        finishUnlocked,
        blockedWarning: this.inkDraw.blockedWarningTimer > 0,
        needsKeystones: this.inkDraw.finishNeedsKeystonesTimer > 0,
        needsRule: this.inkDraw.finishNeedsRuleTimer > 0,
        roadRule,
        collectedModifiers: getDrawnModifierTypes(this.inkDraw.nodes),
        outOfInk: limitedInk ? this.inkDraw.outOfInk : false,
        limitedInk,
        isPaintingInk: this.inkPaintActive && !(limitedInk && this.inkDraw.outOfInk),
        roadVisualType: this.loadout.road,
        activeRoadInkType: this.activeRoadInkType,
        isDrifting: ks?.isDrifting ?? false,
        driftCharged: (ks?.driftCharge ?? 0) >= 0.65,
        onRoad: hs ? hs.onSurface : ks?.onRoad ?? true,
        boostActive: (hs?.boostTimer ?? ks?.boostTimer ?? 0) > 0,
        activeModifier: hs?.activeModifier ?? ks?.activeModifier ?? null,
        activeModifierTimer: hs?.activeModifierTimer ?? ks?.activeModifierTimer ?? 0,
        activeChaosEffect: hs?.activeChaosEffect ?? ks?.activeChaosEffect ?? null,
        downhillOverdrive: hs?.downhillOverdrive ?? ks?.downhillOverdrive ?? 0,
        isKartSubmerged: hs?.isSubmerged ?? ks?.isSubmerged ?? false,
        kartProgress: activeRaceProgress,
        kartSpeed: hs ? hs.speed : ks ? Math.abs(ks.speed) : 0,
        raceTime: activeRaceTime,
        boostsHit: hs ? hs.perfectStreak : ks ? ks.boostsHit : 0,
        seed: this.inkLevel.seed,
        levelNumber: this.inkLevelNumber,
        levelTitle: this.inkIsCustomRandom ? 'Random Sketch' : inkSpec.title,
        difficulty: this.inkIsCustomRandom ? 'Skilled' : inkSpec.difficulty,
        lengthLabel: this.inkIsCustomRandom ? 'Custom Puzzle' : inkSpec.estimatedLengthLabel,
        isCustomRandom: this.inkIsCustomRandom,
        guardrailsEnabled: this.guardrailsEnabled,
        aiRacersEnabled: this.aiRacersEnabled,
        graffitiSprayMode: this.graffitiSprayMode,
        topDownCamera: this.inkTopDownCamEnabled,
        brushAltitude: Math.round(this.flight.y),
        racePosition: 1 + aheadCount,
        totalRacers: !isHover && this.aiRacersEnabled ? 1 + Math.max(2, this.aiKartStates.length) : 1,
        hoverboard: hs
          ? {
              score: hs.score,
              combo: hs.combo,
              perfectStreak: hs.perfectStreak,
              flipsLanded: hs.flipsLanded,
              currentRoadType: hs.currentRoadType,
              grounded: hs.onSurface,
              isFlipping: !hs.onSurface && hs.flipRot > 0.25,
              isCrashing: hs.crashed,
              landingPreviewText: this.lastLandingPreview?.hudText ?? '',
              landingPreviewColor: this.lastLandingPreview?.cssColor ?? '#4dff88',
              lastLandingText: hs.lastLandingText,
              lastLandingRating: hs.lastLandingRating,
              lastLandingTimer: hs.lastLandingTimer,
            }
          : undefined,
      };
    }

    const spec = getLevelSpec(this.levelNumber);

    const openWorldHoverboard: HoverboardHudSnapshot | undefined =
      this.mode !== 'inkroad' && this.mode !== 'skyclimb' && this.openWorldMode === 'ride' && this.isHoverStyle() && this.hoverState
        ? {
            score: this.hoverState.score,
            combo: this.hoverState.combo,
            perfectStreak: this.hoverState.perfectStreak,
            flipsLanded: this.hoverState.flipsLanded,
            currentRoadType: this.hoverState.currentRoadType,
            grounded: this.hoverState.onSurface,
            isFlipping: !this.hoverState.onSurface && this.hoverState.flipRot > 0.25,
            isCrashing: this.hoverState.crashed,
            landingPreviewText: this.lastLandingPreview?.hudText ?? '',
            landingPreviewColor: this.lastLandingPreview?.cssColor ?? '#4dff88',
            lastLandingText: this.hoverState.lastLandingText,
            lastLandingRating: this.hoverState.lastLandingRating,
            lastLandingTimer: this.hoverState.lastLandingTimer,
          }
        : undefined;

    const skyClimb: SkyClimbHudSnapshot | undefined =
      this.mode === 'skyclimb' && this.skyClimbState
        ? {
            altitude: this.skyClimbState.currentAltitude,
            peakAltitude: this.skyClimbState.peakAltitude,
            bestEverAltitude: this.skyClimbState.bestEverAltitude,
            currentTier: this.skyClimbState.currentTier,
            cliffsLanded: this.skyClimbState.cliffsLanded,
            ringsPassed: this.skyClimbState.ringsPassed,
            combo: this.hoverState?.combo ?? 1,
            fallsCount: this.skyClimbState.fallsCount,
            isBirdForm: this.skyClimbState.bird.active,
            activeEffect: this.skyClimbState.activeEffect
              ? { ...this.skyClimbState.activeEffect }
              : null,
            fallNoticeText: this.skyClimbState.fallNoticeText,
            fallNoticeTimer: this.skyClimbState.fallNoticeTimer,
            landingBannerText: this.skyClimbState.landingBannerText,
            landingBannerRating: this.skyClimbState.landingBannerRating,
            landingBannerTimer: this.skyClimbState.landingBannerTimer,
            nextCliffBearingDeg: this.skyClimbState.nextCliffBearingDeg,
            score: this.hoverState?.score ?? 0,
          }
        : undefined;

    let delivery: DeliveryHudSnapshot | undefined;
    if (this.mode === 'delivery' && this.deliveryState) {
      const pos = this.getActivePlayerPose();
      const dx = this.deliveryDestX - pos.x;
      const dz = this.deliveryDestZ - pos.z;
      const distanceRemaining = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(-dx, -dz);
      const relativeBearingRad = wrapAngleRad(targetYaw - pos.yaw);
      const activeStop = getActiveDeliveryStop(this.deliveryState);
      this.deliveryState.totalMorphCount = this.deliveryMorphState.totalMorphCount;
      this.deliveryState.timedMorphCount = this.deliveryMorphState.timedMorphCount;
      const requirementStatus = evaluateLiveRequirementStatus(this.deliveryState);
      delivery = {
        contract: this.deliveryState.contract,
        vehicleId: this.deliveryState.vehicleId,
        currentStopIndex: this.deliveryState.currentStopIndex,
        totalStops: this.deliveryState.contract.stops.length,
        activeStopName: activeStop.name,
        elapsedTime: this.deliveryState.elapsedTime,
        packageCondition: this.deliveryState.packageCondition,
        conditionGhost: this.deliveryState.conditionGhost,
        impactCount: this.deliveryState.impactCount,
        lastImpactReason: this.deliveryState.lastImpactReason,
        lastImpactTimer: this.deliveryState.lastImpactTimer,
        expressGuarantee: this.deliveryState.expressGuarantee,
        expressStillValid: isExpressGuaranteeStillValid(this.deliveryState),
        distanceRemaining,
        relativeBearingRad,
        playerX: pos.x,
        playerZ: pos.z,
        playerYaw: pos.yaw,
        completed: this.deliveryState.completed,
        receipt: this.deliveryState.receipt,
        onRoad: this.deliveryOnRoad,
        surfaceKind: this.deliverySurfaceKind,
        surfaceLabel: this.deliverySurfaceLabel,
        surfaceSpeedScale: this.deliverySurfaceSpeedScale,
        surfaceDamageMult: this.deliverySurfaceDamageMult,
        parkProgress: this.deliveryParkProgress,
        parkPrompt: this.deliveryParkPrompt,
        wheelieActive: this.deliveryWheelieActive,
        driftTier: this.kartState?.driftTier ?? 0,
        nearMissCount: this.deliveryNearMissCount,
        aerialAgl: this.deliveryAerialAgl,
        aerialBand: this.deliveryAerialBand,
        aerialBandLabel: this.deliveryAerialBandLabel,
        aerialSpeedBonusPct: Math.round((this.deliveryAerialSpeedMult - 1) * 100),
        aerialAtCeiling: this.deliveryAerialAtCeiling,
        droneBattery: this.deliveryDroneBattery.battery,
        droneCharging: this.deliveryDroneBattery.isCharging,
        droneChargeSourceLabel: this.deliveryDroneBattery.chargeSourceLabel,
        droneLimpMode: this.deliveryDroneBattery.isLimpMode,
        planeFuel: this.deliveryPlaneFuel.fuel,
        planeFuelReserve: this.deliveryPlaneFuel.isReserveGlide,
        planeFuelLabel: this.deliveryPlaneFuel.fuelStatusLabel,
        bubbleWrapActive: this.deliveryPickupMods.bubbleWrapActive,
        smokeAlpha: this.deliveryPickupMods.smokeAlpha,
        glitchInverted: this.deliveryPickupMods.invertControls,
        apexActive: this.deliveryPickupMods.apexActive,
        lowGActive: this.deliveryPickupMods.lowGActive,
        lowGWarning: this.deliveryPickupMods.lowGWarning,
        activePickups: this.deliveryPickups ? getActivePickupBadges(this.deliveryPickups) : [],
        bonusCashTips: this.deliveryState.bonusCashTips,
        vaultSealsFound: this.deliveryState.vaultSealsFound,
        speedKmh: Math.round(
          pos.speed * (this.openWorldMode === 'ride' && !this.isHoverStyle() ? 4.4 : 3.6),
        ),
        flowMeter: this.deliveryFlow.meter,
        flowTier: this.deliveryFlow.tier,
        flowTierLabel: this.deliveryFlowMods.spec.shortLabel,
        flowColorHex: this.deliveryFlowMods.spec.colorHex,
        flowSpeedBonusPct: this.deliveryFlowMods.speedBonusPct,
        flowSpeedlineIntensity: this.deliveryFlowMods.speedlineIntensity,
        flowCleanStreakSec: this.deliveryFlow.cleanStreakSec,
        flowResetNotice: this.deliveryFlow.resetNoticeTimer > 0,
        flowLastBurstLabel:
          this.deliveryFlow.lastBurstTimer > 0 ? this.deliveryFlow.lastBurstLabel : '',
        hoverLandingRating:
          this.isHoverStyle() && this.hoverState && this.hoverState.lastLandingTimer > 0
            ? this.hoverState.lastLandingRating
            : null,
        hoverPerfectStreak:
          this.isHoverStyle() && this.hoverState ? this.hoverState.perfectStreak : 0,
        gamepadConnected: this.gamepadSnap.connected,
        empActive: this.deliveryPickupMods.boostDisabled,
        iceTiresActive: this.deliveryPickupMods.gripScale < 0.5,
        hyperTorqueActive: this.deliveryPickupMods.forceMaxSurge,
        vfxEdgeKind: this.deliveryVfx.edgePulseKind,
        vfxEdgeColor: this.deliveryVfx.edgePulseColor,
        vfxEdgeAlpha: this.deliveryVfx.edgePulseAlpha,
        vfxImpactFlashAlpha: this.deliveryVfx.impactFlashAlpha,
        vfxImpactFlashColor: this.deliveryVfx.impactFlashColor,
        vfxCallouts: this.deliveryVfx.callouts.map((c) => ({
          id: c.id,
          title: c.title,
          subtitle: c.subtitle,
          accentHex: c.accentHex,
          category: c.category,
          progress: c.maxTimer > 0 ? Math.max(0, Math.min(1, c.timer / c.maxTimer)) : 0,
        })),
        dropMode: this.courierSettings.dropMode,
        throwInRange: this.deliveryThrowAim?.inRange ?? false,
        throwLocked: this.deliveryThrowAim?.locked ?? false,
        throwInFlight: this.deliveryThrowState.active,
        skillPoints: this.deliveryMorphState.skillPoints,
        morphCost: MORPH_SKILL_COST,
        morphCanAfford: canAffordMorph(this.deliveryMorphState),
        morphEnabled: this.courierSettings.morphEnabled,
        morphAutoEnabled: false,
        morphCurrentTerrain: this.deliveryMorphState.currentContext,
        morphPerfectStreak: this.deliveryMorphState.perfectStreak,
        morphRoadVehicle: this.courierSettings.roadMorphVehicle,
        morphOffroadVehicle: this.courierSettings.offroadMorphVehicle,
        morphAirVehicle: this.courierSettings.airMorphVehicle,
        morphWaterVehicle: this.courierSettings.waterMorphVehicle,
        morphWindowActive: this.deliveryMorphState.windowActive,
        morphWindowTerrain: this.deliveryMorphState.windowTerrain,
        morphTargetVehicleId: this.deliveryMorphState.windowTargetVehicle,
        ...(() => {
          const avail = getAvailableMorphTarget(
            this.deliveryMorphState,
            this.deliveryState.vehicleId,
            this.courierSettings,
          );
          return {
            morphAvailableTargetId: avail?.targetVehicle ?? null,
            morphAvailableTerrain: avail?.terrain ?? null,
          };
        })(),
        morphWindowRemainingSec: this.deliveryMorphState.windowActive
          ? Math.max(0, this.deliveryMorphState.windowDurationSec - this.deliveryMorphState.windowElapsedSec)
          : 0,
        morphWindowDurationSec: this.deliveryMorphState.windowDurationSec,
        morphPerfectCutoffSec: MORPH_PERFECT_CUTOFF_SEC,
        morphGreatCutoffSec: MORPH_GREAT_CUTOFF_SEC,
        morphLastRating: this.deliveryMorphState.lastRating,
        morphLastSkillLabel:
          this.deliveryMorphState.lastSkillTimer > 0 ? this.deliveryMorphState.lastSkillLabel : '',
        morphFeedbackHint:
          this.deliveryMorphState.feedbackHintTimer > 0 ? this.deliveryMorphState.feedbackHint : '',
        morphInProgressTargetId: this.pendingDeliveryMorph?.targetVehicleId ?? null,
        vehicleResourceKind: this.deliveryActiveResource.kind,
        vehicleResourceLevel: this.deliveryActiveResource.level,
        vehicleResourceLow: this.deliveryActiveResource.isLow,
        vehicleResourceDepleted: this.deliveryActiveResource.isDepleted,
        vehicleResourceRecovering: this.deliveryActiveResource.isRecovering,
        activeStopTerrain: activeStop.terrainDomain ?? 'road',
        proceduralRealmName:
          this.activeProceduralMap?.biome.name ?? this.deliveryState.contract.realmName,
        proceduralAnomalyLabel:
          this.activeProceduralMap?.biome.anomalyLabel ?? this.deliveryState.contract.anomalyLabel,
        proceduralBiomeId:
          this.activeProceduralMap?.biome.id ?? this.deliveryState.contract.biomeId,
        requirementStatus,
        postMorphPenaltyActive: this.deliveryMorphState.postMorphPenaltyTimer > 0,
      };
    }

    const showSpHud =
      this.mode === 'delivery' || this.mode === 'freedrift' || this.mode === 'journey';
    const isMotoNow = this.isActiveDeliveryMotorcycle();
    const skillPointsHud: SkillPointsHudSnapshot | undefined = showSpHud
      ? {
          skillPoints: this.deliveryMorphState.skillPoints,
          maxSp: MORPH_MAX_SP,
          morphCost: MORPH_SKILL_COST,
          canMorph: canAffordMorph(this.deliveryMorphState),
          spGainPulse: this.deliveryMorphState.spGainPulse,
          lastSpDelta: this.deliveryMorphState.lastSpDelta,
          recentEvents: this.deliveryMorphState.recentSkillEvents.map((ev) => ({
            id: ev.id,
            source: ev.source,
            amount: ev.amount,
            title: ev.title,
            subtitle: ev.subtitle,
            accentHex: ev.accentHex,
            progress: ev.maxTimer > 0 ? Math.max(0, Math.min(1, ev.timer / ev.maxTimer)) : 0,
          })),
          wheelieActive: this.deliveryWheelieActive,
          wheelieBalance: isMotoNow ? (this.kartState?.wheelieBalance ?? 0) : 0,
          wheelieRisk: isMotoNow ? (this.kartState?.wheelieRisk ?? 0) : 0,
          wheelieWipeoutActive: isMotoNow && (this.kartState?.wheelieWipeoutTimer ?? 0) > 0,
          isMotorcycle: isMotoNow,
        }
      : undefined;

    this.onHudChange({
      gatesPassed: this.journey.passedGateIds.length,
      totalGates: gates.length,
      elapsedTime:
        this.mode === 'delivery' && this.deliveryState
          ? this.deliveryState.elapsedTime
          : this.mode === 'inkroad' && this.inkStage === 'racing'
            ? (this.isHoverStyle() ? this.hoverState?.elapsedTime : this.kartState?.elapsedTime) ??
              this.journey.elapsedTime
            : this.mode === 'skyclimb' && this.skyClimbState
              ? this.skyClimbState.elapsed
              : this.journey.elapsedTime,
      windStreamsCaught: this.journey.windStreamsCaught,
      nextGateName: nextGate.name,
      mode: this.mode,
      shadingStyle: this.shadingStyle,
      levelNumber: this.levelNumber,
      levelTitle: this.mapData.levelTitle,
      difficulty: this.mapData.difficulty,
      scaleLabel: spec.scaleLabel,
      sciFiMode: this.sciFiMode,
      vehicleStyle: this.vehicleStyle,
      loadout: { ...this.loadout },
      gamepadConnected: this.gamepadSnap.connected,
      gamepadName: this.gamepadSnap.padName,
      openWorldMode: this.openWorldMode,
      openWorldHoverboard,
      skyClimb,
      inkRoad,
      delivery,
      skillPointsHud,
    });
  }

  /**
   * Centralized Skill Points award helper with synchronized 3D energy burst, audio chime & immediate HUD update.
   */
  private grantSkillPoints(
    source: SkillPointSource,
    opts?: {
      label?: string;
      subtitle?: string;
      pos?: { x: number; y: number; z: number; yaw?: number };
      colorHex?: number;
      shockwave?: boolean;
      silentChime?: boolean;
    },
  ): number {
    const gained = awardSkillPoints(
      this.deliveryMorphState,
      source,
      opts?.label,
      opts?.subtitle,
    );
    const meta = SKILL_POINT_DISPLAY_META[source];
    const fxColor = opts?.colorHex ?? meta.accentNum;
    const pose = opts?.pos ?? this.getActivePlayerPose();

    this.deliveryVfxScene.setVisible(true);
    this.deliveryVfxScene.spawnEventSparks(
      pose.x,
      pose.y + 0.78,
      pose.z,
      fxColor,
      opts?.shockwave ? 9 : 6,
      opts?.shockwave ? 5.6 : 4.4,
    );
    if (opts?.shockwave) {
      this.deliveryVfxScene.spawnShockwave({
        x: pose.x,
        y: pose.y + 0.45,
        z: pose.z,
        yaw: pose.yaw ?? this.flight.yaw,
        colorHex: fxColor,
        orientation: 'flat',
        startRadius: 0.7,
        endRadius: 3.1,
        duration: 0.32,
        opacity: 0.22,
      });
    }
    if (!opts?.silentChime) {
      this.audio.playSkillPointChime();
    }
    this.emitHudSnapshot();
    return gained;
  }

  /**
   * Fast spatial near-miss detector for zipping closely past world trees, boulders, or arches at high speed!
   */
  private checkSpatialNearMiss(
    x: number,
    z: number,
    y: number,
    speed: number,
    radius: number,
    height: number,
    isAerial: boolean,
    elapsed: number,
  ): void {
    if (elapsed - this.lastObstacleNearMissAt < 1.85) return;
    const customColliders =
      this.activeProceduralMap && this.proceduralWorldScene
        ? this.proceduralWorldScene.obstacleColliders
        : undefined;
    const hit = detectObstacleNearMiss(x, z, y, speed, radius, height, isAerial, customColliders);
    if (!hit.triggered) return;
    if (hit.obstacleId === this.lastObstacleNearMissId && elapsed - this.lastObstacleNearMissAt < 3.2) {
      return;
    }
    this.lastObstacleNearMissId = hit.obstacleId;
    this.lastObstacleNearMissAt = elapsed;
    this.audio.playNearMissWhoosh();
    this.grantSkillPoints('near-miss', {
      label: 'NEAR MISS',
      subtitle: `${hit.label} Close Pass`,
      pos: { x, y, z, yaw: this.flight.yaw },
      shockwave: true,
    });
    if (this.mode === 'delivery' && this.deliveryState) {
      this.deliveryNearMissCount += 1;
      addFlowBurst(this.deliveryFlow, 10, 'Near Miss');
      this.deliveryFlowMods = computeFlowModifiers(this.deliveryFlow);
      triggerFovPunch(this.deliveryVfx, 2.4);
    }
  }

  /**
   * Ticks 3D spark/shockwave VFX and Skill Point HUD popup decay in Free Roam & Journey modes.
   */
  private tickFreeRoamVfxAndSpHud(
    dt: number,
    elapsed: number,
    pose: { x: number; y: number; z: number; yaw: number; speed: number },
    isAerial: boolean,
  ): void {
    const spChanged = tickSkillPointFeedback(this.deliveryMorphState, dt);
    this.deliveryVfxScene.update(dt, elapsed, {
      x: pose.x,
      y: pose.y,
      z: pose.z,
      yaw: pose.yaw,
      speed: pose.speed,
      flowTier: 0,
      flowColorHex: 0x38bdf8,
      apexActive: false,
      lowGActive: false,
      empActive: false,
      driftingOrWheelie: this.deliveryWheelieActive || (this.kartState?.isDrifting ?? false),
      lowSkimActive: false,
      nitroColorHex: 0x38bdf8,
      isAerial,
      onRoad: true,
      inWater: false,
      boostActive: Boolean(
        (this.kartState && this.kartState.boostTimer > 0) ||
          (this.hoverState && this.hoverState.boostTimer > 0) ||
          (isAerial && this.flight.surgeFactor > 0.25),
      ),
    });
    const motoWheelieLive =
      this.isActiveDeliveryMotorcycle() && (this.kartState?.wheelieBalance ?? 0) > 0.05;
    if ((spChanged || motoWheelieLive) && elapsed - this.lastSpHudSync >= 0.065) {
      this.lastSpHudSync = elapsed;
      this.emitHudSnapshot();
    }
  }

  private handleResize(): void {
    if (this.isWebGlContextLost()) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.myMap?.resize(width, height);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (document.querySelector('[role="dialog"]')) {
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      if (this.phase === 'playing' || this.phase === 'title') {
        e.preventDefault();
      }
    }

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startNewFlight();
      }
      return;
    }

    if (this.phase === 'playing') {
      this.audio.unlock();
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.resumeFlight();
      }
      return;
    }

    if (e.code === 'KeyM') {
      const next = !this.audio.isMuted();
      this.audio.setMuted(next);
      this.onMuteChange?.(next);
      return;
    }

    if (e.code === 'KeyR' && this.phase === 'playing') {
      this.startNewFlight();
      return;
    }

    // Delivery Mode quick actions: E throws parcel (in Throw mode); Tab / C triggers Origami Context Morph!
    if (this.phase === 'playing' && this.mode === 'delivery') {
      const isTabKey = e.code === 'Tab' || e.key === 'Tab';
      if (isTabKey) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (!e.repeat) {
        if (e.code === 'KeyE' && this.courierSettings.dropMode === 'throw') {
          if (this.triggerDeliveryThrow()) {
            e.preventDefault();
            return;
          }
        }
        if (isTabKey || e.code === 'KeyC') {
          e.preventDefault();
          this.triggerDeliveryContextMorph();
          return;
        }
      }
    }

    // V or Tab triggers the 4-Domain Origami Morph in Delivery mode, or SP-gated Fly/Ride Morph in Free Roam!
    const isFreeRoamTab = (e.code === 'Tab' || e.key === 'Tab') && this.mode !== 'delivery';
    if (
      (e.code === 'KeyV' || isFreeRoamTab) &&
      !e.repeat &&
      this.phase === 'playing' &&
      this.mode !== 'inkroad' &&
      this.mode !== 'skyclimb'
    ) {
      if (isFreeRoamTab) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (this.mode === 'delivery') {
        this.triggerDeliveryContextMorph();
      } else {
        this.toggleOpenWorldMode();
      }
      return;
    }

    if (e.code === 'KeyZ' && !e.repeat && this.phase === 'playing' && this.mode === 'inkroad') {
      this.rewindInkRoadAction();
      return;
    }

    if (e.code === 'KeyV' && !e.repeat && this.phase === 'playing' && this.mode === 'inkroad') {
      this.toggleInkRoadCamera();
      return;
    }

    // Press-to-toggle road painting in Ink Road Drawing stage (Space or F — NOT hold!)
    if (
      this.phase === 'playing' &&
      this.mode === 'inkroad' &&
      this.inkStage === 'drawing' &&
      !e.repeat &&
      (e.code === 'Space' || e.key === ' ' || e.code === 'KeyF')
    ) {
      this.toggleInkPainting();
    } else if ((e.code === 'Space' || e.key === ' ') && !e.repeat && this.phase === 'playing') {
      this.surgeJustPressed = true;
      this.hoverJumpJustPressed = true;
    }

    // 1 / 2 / 3 or C switch active 3-color Holo Ink lane when using 3-Color Holo Road!
    // (Q / E are now dedicated Roll/Tilt controls on ALL flying vehicles!)
    if (
      this.phase === 'playing' &&
      this.mode === 'inkroad' &&
      this.inkStage === 'drawing' &&
      this.isMultiColorHoloRoad()
    ) {
      if (e.code === 'Digit1' && !e.repeat) {
        this.setActiveRoadInkType('speed');
        return;
      }
      if (e.code === 'Digit2' && !e.repeat) {
        this.setActiveRoadInkType('aerial');
        return;
      }
      if (e.code === 'Digit3' && !e.repeat) {
        this.setActiveRoadInkType('control');
        return;
      }
      if (e.code === 'KeyC' && !e.repeat) {
        this.cycleActiveRoadInkType(1);
        return;
      }
    }

    // Effortless double-tap A / D or ArrowLeft / ArrowRight triggers a Silk Spiral Roll in free/journey flight
    if ((e.code === 'KeyA' || e.code === 'ArrowLeft') && !e.repeat && this.phase === 'playing') {
      const now = performance.now() / 1000;
      if (now - this.lastLeftTapAt < 0.26) {
        this.spiralLeftJustPressed = true;
        this.lastLeftTapAt = -10;
      } else {
        this.lastLeftTapAt = now;
      }
    }
    if ((e.code === 'KeyD' || e.code === 'ArrowRight') && !e.repeat && this.phase === 'playing') {
      const now = performance.now() / 1000;
      if (now - this.lastRightTapAt < 0.26) {
        this.spiralRightJustPressed = true;
        this.lastRightTapAt = -10;
      } else {
        this.lastRightTapAt = now;
      }
    }

    this.keysPressed.add(e.key === ' ' ? 'Space' : e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key === ' ' ? 'Space' : e.code);
  };

  private handleBlur = (): void => {
    this.keysPressed.clear();
    this.kbSteerX = 0;
    this.kbSteerY = 0;
    this.pointerDragActive = false;
    this.pointerSteerX = 0;
    this.pointerSteerY = 0;
    this.freeLookActive = false;
    this.freeLookPointerId = null;
    this.touchSteerX = 0;
    this.touchSteerY = 0;
    this.touchSurge = false;
    this.touchTuck = false;
    this.touchKartThrottle = false;
    this.touchKartBrake = false;
    this.touchKartDrift = false;
    this.touchFlyRoll = 0;
    this.touchInkPaint = false;
    this.touchHoverJump = false;
    this.touchHoverDrop = false;
    this.touchHoverRoll = 0;
    this.inkTouchVerticalDir = 0;
  };

  /**
   * Touching or dragging anywhere on the canvas (outside HUD buttons/joystick) smoothly turns
   * where the camera looks WITHOUT steering the flying creature or kart!
   */
  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.unlock();
    this.freeLookActive = true;
    this.freeLookPointerId = e.pointerId;
    this.freeLookLastX = e.clientX;
    this.freeLookLastY = e.clientY;
    this.freeLookHoldTimer = 0.85;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.freeLookActive || this.phase !== 'playing') return;
    if (this.freeLookPointerId !== null && e.pointerId !== this.freeLookPointerId) return;
    const dx = e.clientX - this.freeLookLastX;
    const dy = e.clientY - this.freeLookLastY;
    this.freeLookLastX = e.clientX;
    this.freeLookLastY = e.clientY;
    const yawDelta = -dx * 0.0068;
    const pitchDelta = dy * 0.0046;
    this.freeLookYawOffset = wrapAngleRad(this.freeLookYawOffset + yawDelta);
    this.freeLookPitchOffset = Math.max(-0.52, Math.min(0.62, this.freeLookPitchOffset + pitchDelta));
    this.freeLookHoldTimer = 0.85;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.freeLookPointerId !== null && e.pointerId !== this.freeLookPointerId) return;
    this.freeLookActive = false;
    this.freeLookPointerId = null;
    this.pointerDragActive = false;
    this.pointerSteerX = 0;
    this.pointerSteerY = 0;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    if (this.disposed) return;
    this.contextLost = false;
    this.outdoorEnvMapKey = '';
    this.syncRenderPipelineForMode();
    this.handleResize();
    this.scheduleNextFrame();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, true);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  public dispose(): void {
    this.disposed = true;
    if (typeof window !== 'undefined') {
      delete (window as unknown as Record<string, unknown>).__fuyukazeInspect;
    }
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    window.removeEventListener('keydown', this.handleKeyDown, true);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.myMap?.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });

    this.frostBumpTex?.dispose();
    this.terrainNormalTex?.dispose();
    this.barkNormalTex?.dispose();
    this.stoneNormalTex?.dispose();
    this.tireTreadTex?.dispose();
    this.worldHeightMap?.texture?.dispose();
    this.contactShadowTex?.dispose();
    disposeOutdoorEnvTexture(this.outdoorEnvMap);
    this.outdoorEnvMap = null;
    this.outdoorEnvMapKey = '';
    this.celToonGradient?.dispose();
    this.celPropOutlineMat?.dispose();
    this.celCloudOutlineMat?.dispose();
    this.spirit.celToonGradient?.dispose();
    this.spirit.celOutlineMat?.dispose();
    this.inkDeck?.roadTexture?.dispose();
    this.inkDeck?.roadNormalTexture?.dispose();
    this.inkDeck?.standardHighwayMat?.dispose();
    this.inkDeck?.sciFiHighwayMat?.dispose();
    this.inkDeck?.standardGuardrailMat?.dispose();
    this.inkDeck?.sciFiGuardrailMat?.dispose();
    if (this.sciFiPlane) {
      disposeSciFiPlaneRig(this.sciFiPlane);
    }
    if (this.classicPlane) {
      this.classicPlane.dispose();
    }
    if (this.watercraft) {
      this.watercraft.dispose();
    }
    if (this.streetSpraySmoke) {
      disposeStreetSpraySmokeSystem(this.streetSpraySmoke);
    }
    if (this.roadConstructionVfx) {
      disposeRoadConstructionVfxRig(this.roadConstructionVfx);
    }
    if (this.skyClimbScene) {
      this.skyClimbScene.dispose();
      this.skyClimbScene = null;
    }
    this.deliveryBeacon?.dispose();
    this.vehicleEvolutionRig?.dispose();
    this.motorcycleRig?.dispose();
    this.deliveryParcels?.dispose();
    this.deliveryTrafficScene?.dispose();
    this.deliveryAerialScene?.dispose();
    this.deliveryPickupsScene?.dispose();
    this.deliveryVfxScene?.dispose();
    this.origamiMorphVfx?.dispose();
    this.kazeMorphVfx?.dispose();
    if (this.motorcycleRig) this.origamiVehicleStyle.disposeOnRoot(this.motorcycleRig.root);
    if (this.kart) this.origamiVehicleStyle.disposeOnRoot(this.kart.root);
    if (this.hoverboardRig) this.origamiVehicleStyle.disposeOnRoot(this.hoverboardRig.group);
    if (this.sciFiPlane) this.origamiVehicleStyle.disposeOnRoot(this.sciFiPlane.root);
    if (this.classicPlane) this.origamiVehicleStyle.disposeOnRoot(this.classicPlane.root);
    if (this.watercraft) this.origamiVehicleStyle.disposeOnRoot(this.watercraft.root);
    if (this.droneRig) this.origamiVehicleStyle.disposeOnRoot(this.droneRig.group);
    if (this.spirit) {
      this.origamiVehicleStyle.disposeOnRoot(this.spirit.root);
      this.origamiVehicleStyle.disposeOnRoot(this.spirit.tailWorldRoot);
    }
    if (this.vehicleEvolutionRig) {
      this.origamiVehicleStyle.disposeOnRoot(this.vehicleEvolutionRig.root);
    }
    this.origamiVehicleStyle.dispose();
    if (this.proceduralWorldScene) {
      this.scene.remove(this.proceduralWorldScene.root);
      this.proceduralWorldScene.dispose();
      this.proceduralWorldScene = null;
    }
    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      // Ignore if context is already lost
    }
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
