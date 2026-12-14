import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlightWorld,
  GameMode,
  GamePhase,
  HudSnapshot,
  OpenWorldTravelMode,
  ShadingStyle,
} from './game/FlightWorld';
import { RoadInkType } from './game/hoverboardPhysics';
import {
  DEFAULT_FLIGHT_CONFIG,
  FlightConfig,
  TelemetryPoint,
} from './game/flightPhysics';
import { SerenityAudio } from './game/audio';
import {
  WorldMapId,
  getDefaultLevelForMap,
  getLevelSpec,
  getLevelWorldData,
} from './game/worldLayout';
import {
  LevelProgressState,
  loadLevelProgress,
  recordInkLevelCompletion,
  recordLevelCompletion,
  saveLevelProgress,
} from './game/levelProgress';
import { parseGameModeAndStyle } from './game/celShading';
import { GyroCalibration, computeGyroSteer } from './game/gyroControls';
import {
  GraphicsQualityId,
  persistGraphicsQuality,
  resolveInitialGraphicsQuality,
} from './game/graphicsQuality';
import {
  CourierSettings,
  loadCourierSettings,
  persistCourierSettings,
} from './game/deliverySettings';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { InkRoadOverlay } from './components/InkRoadOverlay';
import { OpenWorldRiderOverlay } from './components/OpenWorldRiderOverlay';
import { SkyClimbOverlay } from './components/SkyClimbOverlay';
import { DeliveryHudOverlay } from './components/DeliveryHudOverlay';
import { SkillPointsFeedbackHud } from './components/SkillPointsFeedbackHud';
import { DeliveryReceiptModal } from './components/DeliveryReceiptModal';
import { MobileControls } from './components/MobileControls';
import { StatusModal } from './components/StatusModal';
import { SettingsModal } from './components/SettingsModal';
import { LoadoutMenu } from './components/LoadoutMenu';
import { CourierGarageModal } from './components/CourierGarageModal';
import {
  CourierProfileState,
  CourierVehicleId,
  DeliveryContract,
  DeliveryReceipt,
  applyReceiptToProfile,
  generateDispatchBoard,
  getCourierVehicleSpec,
  loadCourierProfile,
  saveCourierProfile,
} from './game/deliveryMode';
import {
  UpgradeStatKey,
  VehicleCustomization,
  VehicleUpgradeRecord,
  VisualKitId,
  createDefaultVehicleUpgradeRecord,
  purchaseOrEquipVisualKit,
  purchaseVehicleStatUpgrade,
  updateVehicleCustomization,
} from './game/courierGarage';
import {
  DEFAULT_LOADOUT,
  VehicleLoadout,
  isFlyerType,
  isRiderType,
  isRoadVisualType,
  legacyStyleFromLoadout,
  loadoutFromLegacyStyle,
  normalizeLoadout,
} from './game/loadout';

const STORAGE_CONFIG_KEY = 'fuyukaze_flight_config_v1';
const STORAGE_MAP_KEY = 'fuyukaze_world_map_v1';
const STORAGE_LEVEL_KEY = 'fuyukaze_level_v1';
const STORAGE_INK_LEVEL_KEY = 'fuyukaze_ink_level_v1';
const STORAGE_STYLE_KEY = 'fuyukaze_shading_style_v1';
const STORAGE_GYRO_KEY = 'fuyukaze_gyro_beta_v1';
const STORAGE_GUARDRAILS_KEY = 'fuyukaze_ink_guardrails_v1';
const STORAGE_AI_RACERS_KEY = 'fuyukaze_ink_ai_racers_v1';
const STORAGE_GRAFFITI_SPRAY_KEY = 'fuyukaze_ink_graffiti_spray_v1';
const STORAGE_SCIFI_KEY = 'fuyukaze_scifi_mode_v1';
const STORAGE_VEHICLE_STYLE_KEY = 'fuyukaze_vehicle_style_v1';
const STORAGE_LOADOUT_KEY = 'fuyukaze_loadout_v1';

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied' | 'prompt'>;
}

function loadSavedGyroEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_GYRO_KEY) === '1';
  } catch {
    return false;
  }
}

function resolveInitialBoolOption(
  paramName: string,
  storageKey: string,
  defaultValue = false,
): boolean {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get(paramName);
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
  }
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === '1') return true;
    if (saved === '0') return false;
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

function resolveInitialLoadout(): VehicleLoadout {
  let resolved: VehicleLoadout = { ...DEFAULT_LOADOUT };
  try {
    const rawLoadout = window.localStorage.getItem(STORAGE_LOADOUT_KEY);
    if (rawLoadout) {
      resolved = normalizeLoadout(JSON.parse(rawLoadout) as Partial<VehicleLoadout>);
    } else {
      const savedLegacy = window.localStorage.getItem(STORAGE_VEHICLE_STYLE_KEY);
      if (savedLegacy === 'hover' || savedLegacy === 'scifi' || savedLegacy === 'classic') {
        resolved = loadoutFromLegacyStyle(savedLegacy);
      }
    }
  } catch {
    // ignore storage access issues
  }

  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const vParam = params.get('vehicle') ?? params.get('style');
    if (vParam === 'hover' || vParam === 'scifi' || vParam === 'classic') {
      resolved = loadoutFromLegacyStyle(vParam);
    } else {
      const scifiParam = params.get('scifi');
      if (scifiParam === '1' || scifiParam === 'true') {
        resolved = loadoutFromLegacyStyle('scifi');
      } else if (scifiParam === '0' || scifiParam === 'false') {
        resolved = loadoutFromLegacyStyle('classic');
      }
    }
    const flyerParam = params.get('flyer');
    const riderParam = params.get('rider');
    const roadParam = params.get('road');
    if (isFlyerType(flyerParam)) resolved = { ...resolved, flyer: flyerParam };
    if (isRiderType(riderParam)) resolved = { ...resolved, rider: riderParam };
    if (isRoadVisualType(roadParam)) resolved = { ...resolved, road: roadParam };
  }
  return resolved;
}

function resolveInitialOpenWorldMode(): OpenWorldTravelMode {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const rideParam = params.get('ride');
    const owParam = params.get('openworld');
    if (rideParam === '1' || rideParam === 'true' || owParam === 'ride' || owParam === 'ground') {
      return 'ride';
    }
    if (rideParam === '0' || rideParam === 'false' || owParam === 'fly') {
      return 'fly';
    }
  }
  return 'fly';
}

function parseWorldMapParam(raw: string | null): WorldMapId | null {
  if (raw === 'glacial-sakura' || raw === 'emerald-meadow' || raw === 'azure-horizon') {
    return raw;
  }
  return null;
}

function resolveInitialLevelNumber(): number {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const lvlParam = params.get('level');
    if (lvlParam !== null && params.get('mode') !== 'inkroad') {
      const parsed = Number(lvlParam);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10) {
        return parsed;
      }
    }
    const mapParam = parseWorldMapParam(params.get('map'));
    if (mapParam) {
      return getDefaultLevelForMap(mapParam);
    }
  }
  try {
    const rawLevel = window.localStorage.getItem(STORAGE_LEVEL_KEY);
    if (rawLevel !== null) {
      const parsed = Number(rawLevel);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10) {
        return parsed;
      }
    }
    const rawMap = window.localStorage.getItem(STORAGE_MAP_KEY);
    const savedMap = parseWorldMapParam(rawMap);
    if (savedMap) {
      return getDefaultLevelForMap(savedMap);
    }
  } catch {
    // ignore storage access issues
  }
  return 1;
}

function resolveInitialInkLevelNumber(): number {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const lvlParam = params.get('level');
    if (lvlParam !== null && params.get('mode') === 'inkroad') {
      const parsed = Number(lvlParam);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10) {
        return parsed;
      }
    }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_INK_LEVEL_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10) {
        return parsed;
      }
    }
  } catch {
    // ignore storage access issues
  }
  return 1;
}

function resolveInitialShadingStyle(): ShadingStyle {
  return 'standard';
}

function loadSavedFlightConfig(): FlightConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FlightConfig>;
      const merged = { ...DEFAULT_FLIGHT_CONFIG };
      (Object.keys(DEFAULT_FLIGHT_CONFIG) as Array<keyof FlightConfig>).forEach((k) => {
        const val = parsed[k];
        if (typeof val === 'number' && Number.isFinite(val)) {
          merged[k] = val;
        }
      });
      return merged;
    }
  } catch {
    // ignore invalid storage payload
  }
  return { ...DEFAULT_FLIGHT_CONFIG };
}

function createInitialHud(
  levelNumber: number,
  shadingStyle: ShadingStyle,
  loadout: VehicleLoadout,
  openWorldMode: OpenWorldTravelMode,
): HudSnapshot {
  const data = getLevelWorldData(levelNumber);
  const spec = getLevelSpec(levelNumber);
  const legacyStyle = legacyStyleFromLoadout(loadout);
  return {
    gatesPassed: 0,
    totalGates: data.gates.length,
    elapsedTime: 0,
    windStreamsCaught: 0,
    nextGateName: data.gates[0].name,
    mode: 'delivery',
    shadingStyle,
    levelNumber: data.levelNumber,
    levelTitle: data.levelTitle,
    difficulty: data.difficulty,
    scaleLabel: spec.scaleLabel,
    sciFiMode: legacyStyle === 'scifi',
    vehicleStyle: legacyStyle,
    loadout,
    gamepadConnected: false,
    gamepadName: '',
    openWorldMode,
  };
}

function isTouchOrNarrowViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth < 768 ||
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window
  );
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<FlightWorld | null>(null);
  const audioRef = useRef<SerenityAudio | null>(null);
  const wasPlayingBeforeSettingsRef = useRef(false);
  const wasPlayingBeforeLoadoutRef = useRef(false);
  const wasPlayingBeforeGarageRef = useRef(false);

  const speedBarRef = useRef<HTMLDivElement | null>(null);
  const speedValueRef = useRef<HTMLSpanElement | null>(null);
  const timeValueRef = useRef<HTMLSpanElement | null>(null);
  const flowBadgeRef = useRef<HTMLSpanElement | null>(null);
  const surgeButtonRef = useRef<HTMLButtonElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const deliveryMinimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkBarRef = useRef<HTMLDivElement | null>(null);
  const inkTextRef = useRef<HTMLSpanElement | null>(null);
  const kartProgressBarRef = useRef<HTMLDivElement | null>(null);
  const kartProgressTextRef = useRef<HTMLSpanElement | null>(null);
  const inkStatusRef = useRef<HTMLDivElement | null>(null);
  const kartRpmArcRef = useRef<SVGPathElement | null>(null);
  const kartRpmTextRef = useRef<HTMLSpanElement | null>(null);
  const kartKmhRef = useRef<HTMLSpanElement | null>(null);
  const kartGearRef = useRef<HTMLSpanElement | null>(null);
  const kartDriftBarRef = useRef<HTMLDivElement | null>(null);
  const kartDriftLabelRef = useRef<HTMLSpanElement | null>(null);

  const gyroCalibrationRef = useRef<GyroCalibration | null>(null);
  const lastRawGyroRef = useRef<{ beta: number; gamma: number } | null>(null);

  const [courierProfile, setCourierProfile] = useState<CourierProfileState>(() =>
    loadCourierProfile(),
  );
  const [dispatchContracts, setDispatchContracts] = useState<DeliveryContract[]>(() => {
    const initialProf = loadCourierProfile();
    return generateDispatchBoard(initialProf.boardSeed, initialProf.deliveriesCompleted);
  });
  const [selectedContractId, setSelectedContractId] = useState<string>(() => {
    const initialProf = loadCourierProfile();
    const initialBoard = generateDispatchBoard(initialProf.boardSeed, initialProf.deliveriesCompleted);
    return initialBoard[0]?.id ?? '';
  });
  const [expressGuarantee, setExpressGuarantee] = useState<boolean>(() =>
    loadCourierProfile().expressDefault,
  );
  const [courierSettings, setCourierSettings] = useState<CourierSettings>(() =>
    loadCourierSettings(),
  );
  const [previewVehicleId, setPreviewVehicleId] = useState<CourierVehicleId>(
    () => loadCourierSettings().roadMorphVehicle,
  );
  const [lastDeliveryReceipt, setLastDeliveryReceipt] = useState<DeliveryReceipt | null>(null);

  // Refs keeping latest delivery selection accessible to FlightWorld callbacks without re-creating WebGL context
  const activeDeliverySelectionRef = useRef<{
    contract: DeliveryContract;
    express: boolean;
    vehicleId: CourierVehicleId;
    upgradeRecord: VehicleUpgradeRecord;
  }>({
    contract: dispatchContracts[0],
    express: expressGuarantee,
    vehicleId: courierProfile.selectedVehicleId,
    upgradeRecord:
      courierProfile.vehicleUpgrades[courierProfile.selectedVehicleId] ??
      createDefaultVehicleUpgradeRecord(),
  });

  const [levelNumber, setLevelNumber] = useState<number>(() => resolveInitialLevelNumber());
  const [inkLevelNumber, setInkLevelNumber] = useState<number>(() => resolveInitialInkLevelNumber());
  const [mapId, setMapId] = useState<WorldMapId>(() => getLevelSpec(resolveInitialLevelNumber()).mapId);
  const [shadingStyle, setShadingStyle] = useState<ShadingStyle>(() => resolveInitialShadingStyle());
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQualityId>(() =>
    resolveInitialGraphicsQuality(),
  );
  const [levelProgress, setLevelProgress] = useState<LevelProgressState>(() => loadLevelProgress());
  const [flightConfig, setFlightConfig] = useState<FlightConfig>(() => loadSavedFlightConfig());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadoutOpen, setLoadoutOpen] = useState(false);
  const [courierGarageOpen, setCourierGarageOpen] = useState(false);
  const [liveTelemetry, setLiveTelemetry] = useState<TelemetryPoint[]>([]);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [mode, setMode] = useState<GameMode>('delivery');
  const [openWorldMode, setOpenWorldMode] = useState<OpenWorldTravelMode>(() =>
    resolveInitialOpenWorldMode(),
  );
  const [loadout, setLoadout] = useState<VehicleLoadout>(() => resolveInitialLoadout());
  const [hud, setHud] = useState<HudSnapshot>(() =>
    createInitialHud(
      resolveInitialLevelNumber(),
      resolveInitialShadingStyle(),
      resolveInitialLoadout(),
      resolveInitialOpenWorldMode(),
    ),
  );
  const [muted, setMuted] = useState(false);
  const [invertPitch, setInvertPitch] = useState(false);
  const [guardrailsEnabled, setGuardrailsEnabled] = useState<boolean>(() =>
    resolveInitialBoolOption('guardrails', STORAGE_GUARDRAILS_KEY),
  );
  const [aiRacersEnabled, setAiRacersEnabled] = useState<boolean>(() =>
    resolveInitialBoolOption('ai', STORAGE_AI_RACERS_KEY),
  );
  const [graffitiSprayMode, setGraffitiSprayMode] = useState<boolean>(() =>
    resolveInitialBoolOption('spray', STORAGE_GRAFFITI_SPRAY_KEY, true),
  );
  const [gyroEnabled, setGyroEnabled] = useState<boolean>(() => loadSavedGyroEnabled());
  const [gyroStatus, setGyroStatus] = useState<string | null>(null);
  const [gyroTilt, setGyroTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [touchVisible, setTouchVisible] = useState<boolean>(() => isTouchOrNarrowViewport());
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new SerenityAudio();
    audioRef.current = audio;

    const initialLevel = resolveInitialLevelNumber();
    const initialInkLevel = resolveInitialInkLevelNumber();
    const initialStyle = resolveInitialShadingStyle();
    const initialConfig = loadSavedFlightConfig();
    const initialGuardrails = resolveInitialBoolOption('guardrails', STORAGE_GUARDRAILS_KEY);
    const initialAiRacers = resolveInitialBoolOption('ai', STORAGE_AI_RACERS_KEY);
    const initialSpray = resolveInitialBoolOption('spray', STORAGE_GRAFFITI_SPRAY_KEY, true);
    const initialLoadout = resolveInitialLoadout();
    const initialOpenWorldMode = resolveInitialOpenWorldMode();
    const initialVehicleStyle = legacyStyleFromLoadout(initialLoadout);
    const initialSciFi = initialVehicleStyle === 'scifi';

    let world: FlightWorld;
    try {
      world = new FlightWorld(
        mount,
        (snapshot) => {
          setHud(snapshot);
          setOpenWorldMode(snapshot.openWorldMode);
          setLoadout((prev) =>
            prev.flyer === snapshot.loadout.flyer &&
            prev.rider === snapshot.loadout.rider &&
            prev.road === snapshot.loadout.road
              ? prev
              : snapshot.loadout,
          );
        },
        (nextPhase) => {
          setPhase(nextPhase);
        },
        {
          get speedBarEl() {
            return speedBarRef.current;
          },
          get speedValueEl() {
            return speedValueRef.current;
          },
          get timeValueEl() {
            return timeValueRef.current;
          },
          get flowBadgeEl() {
            return flowBadgeRef.current;
          },
          get surgeCueEl() {
            return surgeButtonRef.current;
          },
          get minimapCanvasEl() {
            return minimapCanvasRef.current;
          },
          get deliveryMinimapCanvasEl() {
            return deliveryMinimapCanvasRef.current;
          },
          get inkBarEl() {
            return inkBarRef.current;
          },
          get inkTextEl() {
            return inkTextRef.current;
          },
          get kartProgressBarEl() {
            return kartProgressBarRef.current;
          },
          get kartProgressTextEl() {
            return kartProgressTextRef.current;
          },
          get inkStatusEl() {
            return inkStatusRef.current;
          },
          get kartRpmArcEl() {
            return kartRpmArcRef.current;
          },
          get kartRpmTextEl() {
            return kartRpmTextRef.current;
          },
          get kartKmhEl() {
            return kartKmhRef.current;
          },
          get kartGearEl() {
            return kartGearRef.current;
          },
          get kartDriftBarEl() {
            return kartDriftBarRef.current;
          },
          get kartDriftLabelEl() {
            return kartDriftLabelRef.current;
          },
        },
        audio,
        (nextMuted) => {
          setMuted(nextMuted);
        },
        {
          levelNumber: initialLevel,
          inkLevelNumber: initialInkLevel,
          shadingStyle: initialStyle,
          flightConfig: initialConfig,
          guardrailsEnabled: initialGuardrails,
          aiRacersEnabled: initialAiRacers,
          graffitiSprayMode: initialSpray,
          sciFiMode: initialSciFi,
          vehicleStyle: initialVehicleStyle,
          loadout: initialLoadout,
          openWorldMode: initialOpenWorldMode,
          graphicsQuality: resolveInitialGraphicsQuality(),
        },
      );
    } catch (err) {
      console.error('FlightWorld initialization error:', err);
      audio.dispose();
      audioRef.current = null;
      setWebglError('WebGL2 graphics context is unavailable in this browser.');
      return;
    }

    worldRef.current = world;
    world.setTouchControlsEnabled(isTouchOrNarrowViewport());

    world.setDeliveryCallbacks({
      onDeliveryComplete: (receipt) => {
        setLastDeliveryReceipt(receipt);
        setCourierProfile((prev) => {
          const next = applyReceiptToProfile(prev, receipt);
          saveCourierProfile(next);
          return next;
        });
      },
      onRequestDefaultDelivery: () => {
        const sel = activeDeliverySelectionRef.current;
        if (sel.contract) {
          world.startDeliveryRun(
            sel.contract,
            sel.express,
            sel.vehicleId,
            true,
            sel.upgradeRecord,
          );
        }
      },
    });

    const params = new URLSearchParams(window.location.search);
    const { mode: initialMode } = parseGameModeAndStyle(params.get('mode'), params.get('style'));
    setMode(initialMode);

    const wantsRace = params.get('stage') === 'race' || params.get('race') === '1';
    if (params.get('autostart') === '1' || wantsRace) {
      if (initialMode === 'delivery') {
        const sel = activeDeliverySelectionRef.current;
        world.startDeliveryRun(
          sel.contract,
          sel.express,
          sel.vehicleId,
          false,
          sel.upgradeRecord,
        );
      } else if (initialMode === 'inkroad' && wantsRace) {
        world.startInkRoadRacingPreview(initialInkLevel);
      } else {
        world.startNewFlight(initialMode, false, undefined, initialInkLevel);
      }
      if (params.get('submerged') === '1') {
        world.debugSubmergeForPreview();
      }
    } else {
      world.setGameMode(initialMode);
      if (initialMode === 'delivery' && activeDeliverySelectionRef.current.contract) {
        world.previewProceduralContract(activeDeliverySelectionRef.current.contract);
      }
      world.setPhase('title');
    }

    const handleResize = () => {
      if (window.innerWidth < 768) {
        setTouchVisible(true);
      } else if (!window.matchMedia('(pointer: coarse)').matches) {
        setTouchVisible(false);
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      world.dispose();
      audio.dispose();
      worldRef.current = null;
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    worldRef.current?.setTouchControlsEnabled(touchVisible);
  }, [touchVisible]);

  // Record level completion & best clear time upon clearing Wind Journey gates OR winning Ink Road levels 1..10
  useEffect(() => {
    if (phase !== 'gameover') return;
    if (hud.mode === 'journey' && hud.gatesPassed >= hud.totalGates) {
      setLevelProgress((prev) => {
        const next = recordLevelCompletion(prev, hud.levelNumber, hud.elapsedTime);
        saveLevelProgress(next);
        return next;
      });
    } else if (
      hud.mode === 'inkroad' &&
      hud.inkRoad?.raceOutcome === 'won' &&
      !hud.inkRoad.isCustomRandom
    ) {
      const completedInkLvl = hud.inkRoad.levelNumber;
      const raceTime = hud.inkRoad.raceTime;
      setLevelProgress((prev) => {
        const next = recordInkLevelCompletion(prev, completedInkLvl, raceTime);
        saveLevelProgress(next);
        return next;
      });
    }
  }, [
    phase,
    hud.mode,
    hud.gatesPassed,
    hud.totalGates,
    hud.levelNumber,
    hud.elapsedTime,
    hud.inkRoad,
  ]);

  // Poll live telemetry only while Settings modal is open (0Hz during normal flight)
  useEffect(() => {
    if (!settingsOpen) return;
    setLiveTelemetry(worldRef.current?.getTelemetryHistory() ?? []);
    const id = window.setInterval(() => {
      setLiveTelemetry(worldRef.current?.getTelemetryHistory() ?? []);
    }, 300);
    return () => window.clearInterval(id);
  }, [settingsOpen]);

  // Gyroscope orientation listener (Beta): replaces joystick steering smoothly when enabled
  useEffect(() => {
    if (!gyroEnabled) {
      gyroCalibrationRef.current = null;
      lastRawGyroRef.current = null;
      worldRef.current?.setGyroInput(0, 0);
      setGyroTilt({ x: 0, y: 0 });
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setGyroStatus('Orientation sensor not supported in this browser.');
      return;
    }

    let lastDotUpdate = 0;
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      lastRawGyroRef.current = { beta: e.beta, gamma: e.gamma };
      if (!gyroCalibrationRef.current) {
        gyroCalibrationRef.current = { zeroBeta: e.beta, zeroGamma: e.gamma };
      }
      const screenAngle =
        (window.screen?.orientation?.angle ??
          (typeof window.orientation === 'number' ? window.orientation : 0)) ||
        0;
      const { steerX, steerY } = computeGyroSteer(
        e.beta,
        e.gamma,
        screenAngle,
        gyroCalibrationRef.current,
      );
      worldRef.current?.setGyroInput(steerX, steerY);
      const now = performance.now();
      if (now - lastDotUpdate > 80) {
        lastDotUpdate = now;
        setGyroTilt({ x: steerX, y: steerY });
      }
    };

    window.addEventListener('deviceorientation', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      worldRef.current?.setGyroInput(0, 0);
    };
  }, [gyroEnabled]);

  // Keep delivery selection ref synchronized for keyboard Enter/Space quick-launch
  useEffect(() => {
    const selected =
      dispatchContracts.find((c) => c.id === selectedContractId) ?? dispatchContracts[0];
    if (selected) {
      activeDeliverySelectionRef.current = {
        contract: selected,
        express: expressGuarantee,
        vehicleId: courierProfile.selectedVehicleId,
        upgradeRecord:
          courierProfile.vehicleUpgrades[courierProfile.selectedVehicleId] ??
          createDefaultVehicleUpgradeRecord(),
      };
    }
  }, [
    dispatchContracts,
    selectedContractId,
    expressGuarantee,
    courierProfile.selectedVehicleId,
    courierProfile.vehicleUpgrades,
  ]);

  // Keep the 3D background synced to the selected bizarre procedural world whenever viewing the Courier Dispatch Board
  useEffect(() => {
    if (mode !== 'delivery' || phase !== 'title') return;
    const selected =
      dispatchContracts.find((c) => c.id === selectedContractId) ?? dispatchContracts[0];
    if (selected) {
      worldRef.current?.previewProceduralContract(selected);
    }
  }, [mode, phase, dispatchContracts, selectedContractId]);

  const handleSelectContract = useCallback((contract: DeliveryContract) => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setSelectedContractId(contract.id);
    worldRef.current?.previewProceduralContract(contract);
  }, []);

  const handleRefreshBoard = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setCourierProfile((prev) => {
      const nextSeed = ((prev.boardSeed + 313) % 99991) + 1;
      const nextProf = { ...prev, boardSeed: nextSeed };
      saveCourierProfile(nextProf);
      const nextBoard = generateDispatchBoard(nextSeed, nextProf.deliveriesCompleted);
      setDispatchContracts(nextBoard);
      if (nextBoard[0]) {
        setSelectedContractId(nextBoard[0].id);
        worldRef.current?.previewProceduralContract(nextBoard[0]);
      }
      return nextProf;
    });
  }, []);

  const handleToggleExpress = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setExpressGuarantee((prev) => {
      const next = !prev;
      setCourierProfile((p) => {
        const updated = { ...p, expressDefault: next };
        saveCourierProfile(updated);
        return updated;
      });
      return next;
    });
  }, []);

  const handleSelectCourierVehicle = useCallback((vehicleId: CourierVehicleId) => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    const spec = getCourierVehicleSpec(vehicleId);
    setCourierProfile((prev) => {
      const next = { ...prev, selectedVehicleId: vehicleId };
      saveCourierProfile(next);
      return next;
    });
    setOpenWorldMode(spec.openWorldMode);
    setLoadout((prev) => {
      const merged = normalizeLoadout({ ...prev, ...spec.loadoutPatch });
      worldRef.current?.setLoadout(merged);
      return merged;
    });
  }, []);

  const handleLaunchDelivery = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    const contract =
      dispatchContracts.find((c) => c.id === selectedContractId) ?? dispatchContracts[0];
    if (!contract) return;
    setLastDeliveryReceipt(null);
    setCourierGarageOpen(false);
    worldRef.current?.setGarageShowcase(false);
    setMode('delivery');
    const startVehicleId = courierSettings.morphEnabled
      ? courierSettings.roadMorphVehicle
      : courierProfile.selectedVehicleId;
    const spec = getCourierVehicleSpec(startVehicleId);
    const upgradeRecord =
      courierProfile.vehicleUpgrades[startVehicleId] ??
      createDefaultVehicleUpgradeRecord();
    setLoadout((prev) => normalizeLoadout({ ...prev, ...spec.loadoutPatch }));
    setOpenWorldMode(spec.openWorldMode);
    worldRef.current?.startDeliveryRun(
      contract,
      expressGuarantee,
      startVehicleId,
      true,
      upgradeRecord,
    );
  }, [
    dispatchContracts,
    selectedContractId,
    expressGuarantee,
    courierSettings.morphEnabled,
    courierSettings.roadMorphVehicle,
    courierProfile.selectedVehicleId,
    courierProfile.vehicleUpgrades,
  ]);

  const handleNextDeliveryContract = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setLastDeliveryReceipt(null);
    const nextBoard = generateDispatchBoard(
      courierProfile.boardSeed,
      courierProfile.deliveriesCompleted,
    );
    setDispatchContracts(nextBoard);
    if (nextBoard[0]) {
      setSelectedContractId(nextBoard[0].id);
      worldRef.current?.previewProceduralContract(nextBoard[0]);
    }
    setMode('delivery');
    worldRef.current?.setPhase('title');
  }, [courierProfile.boardSeed, courierProfile.deliveriesCompleted]);

  const handleSelectMode = useCallback((nextMode: GameMode) => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setMode(nextMode);
    worldRef.current?.setGameMode(nextMode);
  }, []);

  const handleSelectOpenWorldMode = useCallback((nextTravelMode: OpenWorldTravelMode) => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setOpenWorldMode(nextTravelMode);
    worldRef.current?.setOpenWorldMode(nextTravelMode);
  }, []);

  const handleToggleOpenWorldMode = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    worldRef.current?.toggleOpenWorldMode();
  }, []);

  const handleSelectShadingStyle = useCallback((nextStyle: ShadingStyle) => {
    setShadingStyle(nextStyle);
    try {
      window.localStorage.setItem(STORAGE_STYLE_KEY, nextStyle);
    } catch {
      // ignore storage errors
    }
    worldRef.current?.setShadingStyle(nextStyle);
  }, []);

  const handleSelectLevel = useCallback((nextLevel: number) => {
    const spec = getLevelSpec(nextLevel);
    setLevelNumber(spec.levelNumber);
    setMapId(spec.mapId);
    try {
      window.localStorage.setItem(STORAGE_LEVEL_KEY, String(spec.levelNumber));
      window.localStorage.setItem(STORAGE_MAP_KEY, spec.mapId);
    } catch {
      // ignore storage errors
    }
    worldRef.current?.setLevel(spec.levelNumber, true);
  }, []);

  const handleSelectInkLevel = useCallback((nextInkLevel: number) => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    const clamped = Math.max(1, Math.min(10, Math.round(nextInkLevel)));
    setInkLevelNumber(clamped);
    try {
      window.localStorage.setItem(STORAGE_INK_LEVEL_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    worldRef.current?.setInkLevel(clamped, false);
  }, []);

  const handleSelectMap = useCallback(
    (nextMap: WorldMapId) => {
      setMapId(nextMap);
      if (mode === 'inkroad' || mode === 'skyclimb') {
        try {
          window.localStorage.setItem(STORAGE_MAP_KEY, nextMap);
        } catch {
          // ignore storage errors
        }
        worldRef.current?.setMap(nextMap);
        return;
      }
      const defaultLevel = getDefaultLevelForMap(nextMap);
      setLevelNumber(defaultLevel);
      try {
        window.localStorage.setItem(STORAGE_MAP_KEY, nextMap);
        window.localStorage.setItem(STORAGE_LEVEL_KEY, String(defaultLevel));
      } catch {
        // ignore storage errors
      }
      worldRef.current?.setLevel(defaultLevel, true);
    },
    [mode],
  );

  const handleChangeConfig = useCallback((nextConfig: FlightConfig) => {
    setFlightConfig(nextConfig);
    worldRef.current?.setFlightConfig(nextConfig);
    try {
      window.localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(nextConfig));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleChangeCourierSettings = useCallback((nextSettings: CourierSettings) => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setCourierSettings(nextSettings);
    persistCourierSettings(nextSettings);
    worldRef.current?.setCourierSettings(nextSettings);
  }, []);

  const handleOpenSettings = useCallback(() => {
    if (phase === 'playing') {
      wasPlayingBeforeSettingsRef.current = true;
      worldRef.current?.setPhase('paused');
    } else {
      wasPlayingBeforeSettingsRef.current = false;
    }
    setLiveTelemetry(worldRef.current?.getTelemetryHistory() ?? []);
    setSettingsOpen(true);
  }, [phase]);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    if (wasPlayingBeforeSettingsRef.current) {
      wasPlayingBeforeSettingsRef.current = false;
      worldRef.current?.resumeFlight();
    }
  }, []);

  const handleOpenLoadout = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    if (phase === 'playing') {
      wasPlayingBeforeLoadoutRef.current = true;
      worldRef.current?.setPhase('paused');
    } else {
      wasPlayingBeforeLoadoutRef.current = false;
    }
    setLoadoutOpen(true);
  }, [phase]);

  const handleCloseLoadout = useCallback(() => {
    audioRef.current?.playUiClick();
    setLoadoutOpen(false);
    if (wasPlayingBeforeLoadoutRef.current) {
      wasPlayingBeforeLoadoutRef.current = false;
      worldRef.current?.resumeFlight();
    }
  }, []);

  const handleOpenCourierGarage = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    if (phase === 'playing') {
      wasPlayingBeforeGarageRef.current = true;
      worldRef.current?.setPhase('paused');
    } else {
      wasPlayingBeforeGarageRef.current = false;
    }
    setCourierGarageOpen(true);
  }, [phase]);

  const handleCloseCourierGarage = useCallback(() => {
    audioRef.current?.playUiClick();
    setCourierGarageOpen(false);
    if (wasPlayingBeforeGarageRef.current) {
      wasPlayingBeforeGarageRef.current = false;
      worldRef.current?.resumeFlight();
    }
  }, []);

  const handleSelectGarageVehicle = useCallback((vehicleId: CourierVehicleId) => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    const spec = getCourierVehicleSpec(vehicleId);
    setCourierProfile((prev) => {
      const next = { ...prev, selectedVehicleId: vehicleId };
      saveCourierProfile(next);
      return next;
    });
    setOpenWorldMode(spec.openWorldMode);
    setLoadout((prev) => normalizeLoadout({ ...prev, ...spec.loadoutPatch }));
  }, []);

  const handlePurchaseGarageUpgrade = useCallback(
    (vehicleId: CourierVehicleId, stat: UpgradeStatKey) => {
      audioRef.current?.unlock();
      let didPurchase = false;
      setCourierProfile((prev) => {
        const result = purchaseVehicleStatUpgrade(prev, vehicleId, stat);
        if (!result.ok) return prev;
        didPurchase = true;
        saveCourierProfile(result.profile);
        return result.profile;
      });
      if (didPurchase) {
        worldRef.current?.triggerGaragePurchaseFeedback();
      }
    },
    [],
  );

  const handleSelectGarageVisualKit = useCallback(
    (vehicleId: CourierVehicleId, kitId: VisualKitId) => {
      audioRef.current?.unlock();
      let unlockedNew = false;
      let changed = false;
      setCourierProfile((prev) => {
        const result = purchaseOrEquipVisualKit(prev, vehicleId, kitId);
        if (!result.ok || result.profile === prev) return prev;
        changed = true;
        unlockedNew = result.profile.sunburstSeals < prev.sunburstSeals;
        saveCourierProfile(result.profile);
        return result.profile;
      });
      if (unlockedNew) {
        worldRef.current?.triggerGaragePurchaseFeedback();
      } else if (changed) {
        audioRef.current?.playUiClick();
      }
    },
    [],
  );

  const handleUpdateGarageCustomization = useCallback(
    (vehicleId: CourierVehicleId, patch: Partial<VehicleCustomization>) => {
      audioRef.current?.unlock();
      audioRef.current?.playUiClick();
      setCourierProfile((prev) => {
        const next = updateVehicleCustomization(prev, vehicleId, patch);
        saveCourierProfile(next);
        return next;
      });
    },
    [],
  );

  // Keep the live 3D Vehicle Showcase synchronized for BOTH the Start-of-Ride Picker and the Garage
  useEffect(() => {
    const world = worldRef.current;
    if (!world) return;
    if (courierGarageOpen) {
      const vid = courierProfile.selectedVehicleId;
      const rec =
        courierProfile.vehicleUpgrades[vid] ?? createDefaultVehicleUpgradeRecord();
      world.setGarageShowcase(true, vid, rec);
      return;
    }
    if (phase === 'title' && mode === 'delivery' && !settingsOpen && !loadoutOpen) {
      const rec =
        courierProfile.vehicleUpgrades[previewVehicleId] ?? createDefaultVehicleUpgradeRecord();
      world.setGarageShowcase(true, previewVehicleId, rec);
      return;
    }
    world.setGarageShowcase(false);
  }, [
    courierGarageOpen,
    phase,
    mode,
    settingsOpen,
    loadoutOpen,
    previewVehicleId,
    courierProfile.selectedVehicleId,
    courierProfile.vehicleUpgrades,
  ]);

  const handleOpenClassicLoadoutFromGarage = useCallback(() => {
    audioRef.current?.playUiClick();
    setCourierGarageOpen(false);
    worldRef.current?.setGarageShowcase(false);
    wasPlayingBeforeLoadoutRef.current = wasPlayingBeforeGarageRef.current;
    wasPlayingBeforeGarageRef.current = false;
    setLoadoutOpen(true);
  }, []);

  const handleStart = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    if (mode === 'delivery') {
      handleLaunchDelivery();
    } else if (mode === 'inkroad') {
      worldRef.current?.startNewFlight('inkroad', true, undefined, inkLevelNumber);
    } else {
      worldRef.current?.startNewFlight(mode, true, levelNumber);
    }
  }, [mode, levelNumber, inkLevelNumber, handleLaunchDelivery]);

  const handleNextLevel = useCallback(() => {
    const nextLvl = Math.min(10, levelNumber + 1);
    const spec = getLevelSpec(nextLvl);
    setLevelNumber(spec.levelNumber);
    setMapId(spec.mapId);
    try {
      window.localStorage.setItem(STORAGE_LEVEL_KEY, String(spec.levelNumber));
      window.localStorage.setItem(STORAGE_MAP_KEY, spec.mapId);
    } catch {
      // ignore storage errors
    }
    worldRef.current?.startNewFlight(mode, true, spec.levelNumber);
  }, [levelNumber, mode]);

  const handleNextInkLevel = useCallback(() => {
    const nextInk = Math.min(10, inkLevelNumber + 1);
    setInkLevelNumber(nextInk);
    try {
      window.localStorage.setItem(STORAGE_INK_LEVEL_KEY, String(nextInk));
    } catch {
      // ignore storage errors
    }
    worldRef.current?.startNewFlight('inkroad', true, undefined, nextInk);
  }, [inkLevelNumber]);

  const handlePause = useCallback(() => {
    worldRef.current?.setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    worldRef.current?.resumeFlight();
  }, []);

  const handleContinueFreeDrift = useCallback(() => {
    setMode('freedrift');
    worldRef.current?.setGameMode('freedrift');
    worldRef.current?.resumeFlight();
  }, []);

  const handleReturnTitle = useCallback(() => {
    worldRef.current?.setPhase('title');
  }, []);

  const handleToggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.unlock();
    const next = !audio.isMuted();
    audio.setMuted(next);
    setMuted(next);
  }, []);

  const handleToggleInvertPitch = useCallback(() => {
    setInvertPitch((prev) => {
      const next = !prev;
      worldRef.current?.setInvertPitch(next);
      return next;
    });
  }, []);

  const handleToggleGuardrails = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setGuardrailsEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_GUARDRAILS_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      worldRef.current?.setGuardrailsEnabled(next);
      return next;
    });
  }, []);

  const handleToggleAiRacers = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setAiRacersEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_AI_RACERS_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      worldRef.current?.setAiRacersEnabled(next);
      return next;
    });
  }, []);

  const handleToggleGraffitiSpray = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    setGraffitiSprayMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_GRAFFITI_SPRAY_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      worldRef.current?.setGraffitiSprayMode(next);
      return next;
    });
  }, []);

  const handleChangeLoadout = useCallback((nextLoadout: VehicleLoadout) => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    const normalized = normalizeLoadout(nextLoadout);
    const legacy = legacyStyleFromLoadout(normalized);
    setLoadout(normalized);
    try {
      window.localStorage.setItem(STORAGE_LOADOUT_KEY, JSON.stringify(normalized));
      window.localStorage.setItem(STORAGE_VEHICLE_STYLE_KEY, legacy);
      window.localStorage.setItem(STORAGE_SCIFI_KEY, legacy === 'scifi' ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    worldRef.current?.setLoadout(normalized);
  }, []);

  const handleSelectRoadInkType = useCallback((roadType: RoadInkType) => {
    audioRef.current?.unlock();
    worldRef.current?.setActiveRoadInkType(roadType);
  }, []);

  const handleCycleRoadInkType = useCallback(() => {
    audioRef.current?.unlock();
    worldRef.current?.cycleActiveRoadInkType(1);
  }, []);

  const handleToggleInkPaint = useCallback(() => {
    audioRef.current?.unlock();
    worldRef.current?.toggleInkPainting();
  }, []);

  const handleFlyRollChange = useCallback((dir: -1 | 0 | 1) => {
    worldRef.current?.setTouchFlyRoll(dir);
  }, []);

  const handleStickChange = useCallback((sx: number, sy: number) => {
    worldRef.current?.setTouchInput(sx, sy);
  }, []);

  const handleSurgeChange = useCallback((active: boolean) => {
    worldRef.current?.setTouchSurge(active);
  }, []);

  const handleTuckChange = useCallback((active: boolean) => {
    worldRef.current?.setTouchTuck(active);
  }, []);

  const requestGyroPermissionIfNeeded = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setGyroStatus('Gyroscope sensor unavailable on this device.');
      return false;
    }
    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof ctor.requestPermission === 'function') {
      try {
        const res = await ctor.requestPermission();
        if (res === 'denied') {
          setGyroStatus('Motion permission declined — using joystick instead.');
          return false;
        }
      } catch {
        setGyroStatus('Could not access motion sensor — check browser permissions.');
        return false;
      }
    }
    return true;
  }, []);

  const handleRecenterGyro = useCallback(async () => {
    await requestGyroPermissionIfNeeded();
    if (lastRawGyroRef.current) {
      gyroCalibrationRef.current = {
        zeroBeta: lastRawGyroRef.current.beta,
        zeroGamma: lastRawGyroRef.current.gamma,
      };
      setGyroTilt({ x: 0, y: 0 });
      worldRef.current?.setGyroInput(0, 0);
      setGyroStatus('Tilt zeroed to current angle.');
    } else {
      gyroCalibrationRef.current = null;
      setGyroStatus('Waiting for motion reading — tilt phone gently.');
    }
  }, [requestGyroPermissionIfNeeded]);

  const handleToggleGyro = useCallback(async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      setGyroStatus(null);
      try {
        window.localStorage.setItem(STORAGE_GYRO_KEY, '0');
      } catch {
        // ignore storage errors
      }
      return;
    }

    const ok = await requestGyroPermissionIfNeeded();
    if (!ok) return;

    gyroCalibrationRef.current = null;
    setGyroEnabled(true);
    setTouchVisible(true);
    setGyroStatus('Beta active · Tilt device to steer, tap Recenter anytime.');
    try {
      window.localStorage.setItem(STORAGE_GYRO_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, [gyroEnabled, requestGyroPermissionIfNeeded]);

  const handleSelectGraphicsQuality = useCallback((nextQuality: GraphicsQualityId) => {
    setGraphicsQuality(nextQuality);
    persistGraphicsQuality(nextQuality);
    worldRef.current?.setGraphicsQuality(nextQuality);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#dce7f2]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="flight-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {webglError && (
        <div className="fixed bottom-6 right-6 z-40 rounded-xl bg-white/90 px-4 py-3 text-xs font-medium text-[#243647] shadow-lg">
          {webglError}
        </div>
      )}

      {phase === 'title' && !settingsOpen && !loadoutOpen && !courierGarageOpen && (
        <TitleOverlay
          mode={mode}
          openWorldMode={openWorldMode}
          loadout={loadout}
          shadingStyle={shadingStyle}
          graphicsQuality={graphicsQuality}
          mapId={mapId}
          levelNumber={levelNumber}
          inkLevelNumber={inkLevelNumber}
          completedLevels={levelProgress.completedLevels}
          bestTimes={levelProgress.bestTimes}
          inkCompletedLevels={levelProgress.inkCompletedLevels}
          inkBestTimes={levelProgress.inkBestTimes}
          courierProfile={courierProfile}
          courierSettings={courierSettings}
          dispatchContracts={dispatchContracts}
          selectedContractId={selectedContractId}
          previewVehicleId={previewVehicleId}
          expressGuarantee={expressGuarantee}
          onSelectContract={handleSelectContract}
          onRefreshBoard={handleRefreshBoard}
          onToggleExpress={handleToggleExpress}
          onSelectCourierVehicle={handleSelectCourierVehicle}
          onPreviewCourierVehicle={setPreviewVehicleId}
          onChangeCourierSettings={handleChangeCourierSettings}
          onLaunchDelivery={handleLaunchDelivery}
          onSelectMode={handleSelectMode}
          onSelectOpenWorldMode={handleSelectOpenWorldMode}
          onOpenLoadout={mode === 'delivery' ? handleOpenCourierGarage : handleOpenLoadout}
          onSelectShadingStyle={handleSelectShadingStyle}
          onSelectGraphicsQuality={handleSelectGraphicsQuality}
          onSelectMap={handleSelectMap}
          onSelectLevel={handleSelectLevel}
          onSelectInkLevel={handleSelectInkLevel}
          onOpenSettings={handleOpenSettings}
          onStart={handleStart}
        />
      )}

      {phase === 'playing' && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            touchEnabled={touchVisible}
            invertPitch={invertPitch}
            loadout={loadout}
            speedBarRef={speedBarRef}
            speedValueRef={speedValueRef}
            timeValueRef={timeValueRef}
            flowBadgeRef={flowBadgeRef}
            onToggleMute={handleToggleMute}
            onToggleTouch={() => setTouchVisible((v) => !v)}
            onToggleInvertPitch={handleToggleInvertPitch}
            onOpenLoadout={hud.mode === 'delivery' ? handleOpenCourierGarage : handleOpenLoadout}
            onToggleOpenWorldMode={handleToggleOpenWorldMode}
            onToggleMode={handleSelectMode}
            onToggleShadingStyle={handleSelectShadingStyle}
            onOpenSettings={handleOpenSettings}
            onPause={handlePause}
          />
          {hud.mode === 'inkroad' && hud.inkRoad && (
            <InkRoadOverlay
              inkRoad={hud.inkRoad}
              loadout={loadout}
              gamepadConnected={hud.gamepadConnected}
              minimapCanvasRef={minimapCanvasRef}
              inkBarRef={inkBarRef}
              inkTextRef={inkTextRef}
              kartProgressBarRef={kartProgressBarRef}
              kartProgressTextRef={kartProgressTextRef}
              inkStatusRef={inkStatusRef}
              kartRpmArcRef={kartRpmArcRef}
              kartRpmTextRef={kartRpmTextRef}
              kartKmhRef={kartKmhRef}
              kartGearRef={kartGearRef}
              kartDriftBarRef={kartDriftBarRef}
              kartDriftLabelRef={kartDriftLabelRef}
              onRewind={() => worldRef.current?.rewindInkRoadAction()}
              onRaceAgain={() => worldRef.current?.raceAgainInkRoad()}
              onRedrawSame={() => worldRef.current?.redrawSameInkRoad()}
              onNewPuzzle={() => worldRef.current?.startNewRandomInkRoad()}
              onToggleGuardrails={handleToggleGuardrails}
              onToggleAiRacers={handleToggleAiRacers}
              onToggleGraffitiSpray={handleToggleGraffitiSpray}
              onSelectRoadInkType={handleSelectRoadInkType}
              onCycleRoadInkType={handleCycleRoadInkType}
              onToggleInkPaint={handleToggleInkPaint}
              onToggleCamera={() => worldRef.current?.toggleInkRoadCamera()}
            />
          )}
          {hud.mode === 'skyclimb' && hud.skyClimb && (
            <SkyClimbOverlay
              skyClimb={hud.skyClimb}
              gamepadConnected={hud.gamepadConnected}
            />
          )}
          {hud.mode === 'delivery' && hud.delivery && (
            <DeliveryHudOverlay
              delivery={hud.delivery}
              minimapCanvasRef={deliveryMinimapCanvasRef}
              touchEnabled={touchVisible}
              onTriggerMorph={() => {
                worldRef.current?.triggerDeliveryContextMorph();
              }}
            />
          )}
          {hud.skillPointsHud && (
            <SkillPointsFeedbackHud
              mode={hud.mode}
              data={hud.skillPointsHud}
              touchEnabled={touchVisible}
            />
          )}
          {hud.mode !== 'inkroad' &&
            hud.mode !== 'skyclimb' &&
            hud.mode !== 'delivery' &&
            hud.openWorldMode === 'ride' && (
            <OpenWorldRiderOverlay
              loadout={loadout}
              gamepadConnected={hud.gamepadConnected}
              hoverboard={hud.openWorldHoverboard}
              kartRpmArcRef={kartRpmArcRef}
              kartRpmTextRef={kartRpmTextRef}
              kartKmhRef={kartKmhRef}
              kartGearRef={kartGearRef}
              kartDriftBarRef={kartDriftBarRef}
              kartDriftLabelRef={kartDriftLabelRef}
            />
          )}
          <MobileControls
            visible={touchVisible}
            mode={hud.mode}
            openWorldMode={hud.openWorldMode}
            deliveryVehicleId={hud.delivery?.vehicleId}
            isSkyClimbBird={hud.mode === 'skyclimb' && Boolean(hud.skyClimb?.isBirdForm)}
            inkStage={hud.inkRoad?.stage}
            loadout={loadout}
            limitedInk={hud.inkRoad?.limitedInk ?? false}
            isPaintingInk={hud.inkRoad?.isPaintingInk ?? false}
            activeRoadInkType={hud.inkRoad?.activeRoadInkType ?? 'speed'}
            gyroEnabled={gyroEnabled}
            gyroTilt={gyroTilt}
            surgeButtonRef={surgeButtonRef}
            onStickChange={handleStickChange}
            onSurgeChange={handleSurgeChange}
            onTuckChange={handleTuckChange}
            onFlyRollChange={handleFlyRollChange}
            onRecenterGyro={handleRecenterGyro}
            onRewindInk={() => worldRef.current?.rewindInkRoadAction()}
            onToggleInkPaint={handleToggleInkPaint}
            onCycleRoadInkType={handleCycleRoadInkType}
            onInkVerticalChange={(dir) => worldRef.current?.setInkTouchVertical(dir)}
            onHoverJumpChange={(active) => worldRef.current?.setTouchHoverJump(active)}
            onHoverDropChange={(active) => worldRef.current?.setTouchHoverDrop(active)}
            onHoverRollChange={(dir) => worldRef.current?.setTouchHoverRoll(dir)}
            onKartThrottleChange={(active) => worldRef.current?.setTouchKartThrottle(active)}
            onKartBrakeChange={(active) => worldRef.current?.setTouchKartBrake(active)}
            onKartDriftChange={(active) => worldRef.current?.setTouchKartDrift(active)}
            canThrowParcel={Boolean(
              hud.delivery &&
                hud.delivery.dropMode === 'throw' &&
                hud.delivery.throwInRange &&
                !hud.delivery.throwInFlight,
            )}
            canMorph={Boolean(hud.delivery?.morphWindowActive && hud.delivery?.morphCanAfford)}
            morphTargetLabel={
              hud.delivery?.morphTargetVehicleId
                ? getCourierVehicleSpec(hud.delivery.morphTargetVehicleId).shortName
                : undefined
            }
            onTriggerThrow={() => {
              worldRef.current?.triggerDeliveryThrow();
            }}
            onTriggerMorph={() => {
              worldRef.current?.triggerDeliveryContextMorph();
            }}
          />
        </>
      )}

      {phase === 'gameover' &&
        hud.mode === 'delivery' &&
        !settingsOpen &&
        !loadoutOpen &&
        !courierGarageOpen &&
        (hud.delivery?.receipt ?? lastDeliveryReceipt) && (
          <DeliveryReceiptModal
            receipt={(hud.delivery?.receipt ?? lastDeliveryReceipt)!}
            profile={courierProfile}
            onNextContract={handleNextDeliveryContract}
            onRunAgain={handleLaunchDelivery}
            onOpenGarage={handleOpenCourierGarage}
          />
        )}

      {!settingsOpen && !loadoutOpen && !courierGarageOpen && (
        <StatusModal
          phase={phase}
          hud={hud}
          shadingStyle={shadingStyle}
          mapId={mapId}
          levelNumber={levelNumber}
          inkLevelNumber={inkLevelNumber}
          bestTime={levelProgress.bestTimes[levelNumber]}
          inkBestTime={levelProgress.inkBestTimes[inkLevelNumber]}
          onSelectMap={handleSelectMap}
          onSelectShadingStyle={handleSelectShadingStyle}
          onOpenSettings={handleOpenSettings}
          onResume={handleResume}
          onContinueFreeDrift={handleContinueFreeDrift}
          onNextLevel={handleNextLevel}
          onNextInkLevel={handleNextInkLevel}
          onRestart={handleStart}
          onNewInkPuzzle={() => worldRef.current?.startNewRandomInkRoad()}
          onRedrawSameInk={() => worldRef.current?.redrawSameInkRoad()}
          onRaceAgainInk={() => worldRef.current?.raceAgainInkRoad()}
          onReturnTitle={handleReturnTitle}
        />
      )}

      <CourierGarageModal
        open={courierGarageOpen}
        profile={courierProfile}
        onSelectVehicle={handleSelectGarageVehicle}
        onPurchaseUpgrade={handlePurchaseGarageUpgrade}
        onSelectVisualKit={handleSelectGarageVisualKit}
        onUpdateCustomization={handleUpdateGarageCustomization}
        onOpenClassicLoadout={handleOpenClassicLoadoutFromGarage}
        onClose={handleCloseCourierGarage}
      />

      <LoadoutMenu
        open={loadoutOpen}
        loadout={loadout}
        onChangeLoadout={handleChangeLoadout}
        onClose={handleCloseLoadout}
      />

      <SettingsModal
        open={settingsOpen}
        config={flightConfig}
        mapId={mapId}
        shadingStyle={shadingStyle}
        graphicsQuality={graphicsQuality}
        courierSettings={courierSettings}
        invertPitch={invertPitch}
        gyroEnabled={gyroEnabled}
        gyroStatus={gyroStatus}
        guardrailsEnabled={guardrailsEnabled}
        aiRacersEnabled={aiRacersEnabled}
        graffitiSprayMode={graffitiSprayMode}
        liveTelemetry={liveTelemetry}
        onChangeConfig={handleChangeConfig}
        onSelectMap={handleSelectMap}
        onSelectShadingStyle={handleSelectShadingStyle}
        onSelectGraphicsQuality={handleSelectGraphicsQuality}
        onChangeCourierSettings={handleChangeCourierSettings}
        onToggleInvertPitch={handleToggleInvertPitch}
        onToggleGyro={handleToggleGyro}
        onRecenterGyro={handleRecenterGyro}
        onToggleGuardrails={handleToggleGuardrails}
        onToggleAiRacers={handleToggleAiRacers}
        onToggleGraffitiSpray={handleToggleGraffitiSpray}
        onClose={handleCloseSettings}
      />
    </main>
  );
}

