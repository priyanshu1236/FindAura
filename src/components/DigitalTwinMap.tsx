import React, { useState, useMemo, useEffect, useRef } from 'react';
import { RoadSegment, JunctionNode, Jurisdiction, Point, WeatherMode, SignalOptimizationMode } from '../types/traffic';
import { JURISDICTIONS } from '../data/networkData';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  HelpCircle,
  X,
  Zap,
  ShieldCheck,
  AlertTriangle,
  Compass,
  Search,
  Crosshair,
  Layers,
  Ban,
  CheckCircle2
} from 'lucide-react';

interface DigitalTwinMapProps {
  roads: RoadSegment[];
  junctions: JunctionNode[];
  vehicles?: any[];
  selectedLocationId: string | null;
  onSelectLocation: (id: string | null) => void;
  isOptimized: boolean;
  weather: WeatherMode;
  signalMode: SignalOptimizationMode;
  demandMultiplier?: number;
  ambulanceActive?: boolean;
  ambulancePathRoadIds?: string[];
  ambulanceWaypoints?: string[];
  ambulanceTargetJunctionId?: string | null;
  ambulanceEtaMinutes?: number;
  preemptedSignalsCount?: number;
  closedRoadIds?: string[];
  onToggleRoadClosure?: (roadId: string) => void;
  isPlaying?: boolean;
  playSpeed?: number;
  resetKey?: number;
}

interface WaypointCorridor {
  id: string;
  name: string;
  waypoints: string[];
  baseVehicles: number;
  vehicleTypes: Array<'commuter' | 'freight' | 'transit'>;
  corridorType: 'arterial' | 'bypass' | 'transit' | 'campus' | 'medical' | 'industrial';
}

// 6 Core Physical Road Waypoint Corridors Across Nagpur
const WAYPOINT_CORRIDORS: WaypointCorridor[] = [
  {
    id: 'CORR_EAST_WEST',
    name: 'East Railway Terminal to West Dharampeth via Shankar Nagar',
    waypoints: ['J18', 'J16', 'J1', 'J9', 'J8', 'J7', 'J6'],
    baseVehicles: 8,
    vehicleTypes: ['commuter', 'commuter', 'freight', 'commuter', 'transit', 'commuter'],
    corridorType: 'arterial'
  },
  {
    id: 'CORR_WEST_EAST',
    name: 'West Dharampeth Gate to East Gandhibagh Central',
    waypoints: ['J6', 'J7', 'J8', 'J9', 'J1', 'J16', 'J17'],
    baseVehicles: 8,
    vehicleTypes: ['commuter', 'transit', 'commuter', 'commuter', 'freight', 'commuter'],
    corridorType: 'arterial'
  },
  {
    id: 'CORR_NORTH_SOUTH',
    name: 'North Sadar Gate to South Hingna MIDC Terminal',
    waypoints: ['J2', 'J3', 'J1', 'J14', 'J15', 'J12', 'J13'],
    baseVehicles: 8,
    vehicleTypes: ['commuter', 'freight', 'commuter', 'transit', 'commuter'],
    corridorType: 'arterial'
  },
  {
    id: 'CORR_SOUTH_NORTH',
    name: 'South Hingna Terminal to North Sadar Gate',
    waypoints: ['J13', 'J12', 'J11', 'J14', 'J1', 'J5', 'J4', 'J3', 'J2'],
    baseVehicles: 7,
    vehicleTypes: ['commuter', 'commuter', 'transit', 'freight', 'commuter'],
    corridorType: 'arterial'
  },
  {
    id: 'CORR_WEST_SOUTH_BYPASS',
    name: 'West Dharampeth to South IT Park Ring Road Bypass',
    waypoints: ['J6', 'J7', 'J8', 'J11', 'J14', 'J15', 'J12', 'J13'],
    baseVehicles: 6,
    vehicleTypes: ['commuter', 'commuter', 'transit', 'freight', 'commuter'],
    corridorType: 'bypass'
  },
  {
    id: 'CORR_EAST_SOUTH',
    name: 'East Wholesale Market to South-East Great Nag Highway',
    waypoints: ['J17', 'J16', 'J19', 'J20', 'J15', 'J12'],
    baseVehicles: 7,
    vehicleTypes: ['freight', 'commuter', 'transit', 'commuter', 'freight'],
    corridorType: 'bypass'
  }
];

interface SimVehicleEntity {
  id: string;
  corridorId: string;
  originalWaypoints: string[];
  waypoints: string[];
  waypointIndex: number;
  progress: number;
  speedKmh: number;
  type: 'commuter' | 'freight' | 'transit' | 'ambulance';
  isStoppedAtRed: boolean;
  laneOffset: number;
  state?: 'QUEUED' | 'DECELERATING' | 'ACCELERATING' | 'CRUISING';
  queuePosition?: number;
  currentApproachName?: string;
  currentSignalColor?: string;
  currentSignalState?: string;
  distanceToStopLineMeters?: number;
}

interface ApproachSignalDefinition {
  id: string;
  fromJunctionId: string;
  toJunctionId: string;
  stopX: number;
  stopY: number;
  barX1: number;
  barY1: number;
  barX2: number;
  barY2: number;
  headX: number;
  headY: number;
}

// Nagpur Metro Stations
interface MetroStation {
  id: string;
  name: string;
  line: 'aqua' | 'orange';
  x: number;
  y: number;
  isInterchange?: boolean;
}

const NAGPUR_METRO_STATIONS: MetroStation[] = [
  // Aqua Line (East-West)
  { id: 'M_AQ_1', name: 'Lokmanya Nagar', line: 'aqua', x: 120, y: 440 },
  { id: 'M_AQ_2', name: 'Subhash Nagar', line: 'aqua', x: 210, y: 390 },
  { id: 'M_AQ_3', name: 'Dharampeth College', line: 'aqua', x: 270, y: 350 },
  { id: 'M_AQ_4', name: 'Shankar Nagar Square', line: 'aqua', x: 330, y: 350 },
  { id: 'M_AQ_5', name: 'Jhansi Rani Square', line: 'aqua', x: 410, y: 310 },
  { id: 'M_AQ_INT', name: 'Sitabuldi Interchange', line: 'aqua', x: 470, y: 270, isInterchange: true },
  { id: 'M_AQ_6', name: 'Cotton Market', line: 'aqua', x: 710, y: 330 },
  { id: 'M_AQ_7', name: 'Nagpur Railway Station', line: 'aqua', x: 760, y: 290 },
  { id: 'M_AQ_8', name: 'Agrasen Chowk', line: 'aqua', x: 830, y: 280 },
  { id: 'M_AQ_9', name: 'Prajapati Nagar', line: 'aqua', x: 910, y: 270 },

  // Orange Line (North-South)
  { id: 'M_OR_1', name: 'Automotive Square', line: 'orange', x: 460, y: 60 },
  { id: 'M_OR_2', name: 'GaddiGodam Square', line: 'orange', x: 460, y: 130 },
  { id: 'M_OR_3', name: 'Kasturchand Park', line: 'orange', x: 465, y: 180 },
  { id: 'M_OR_4', name: 'Zero Mile Station', line: 'orange', x: 470, y: 220 },
  { id: 'M_OR_5', name: 'Congress Nagar', line: 'orange', x: 480, y: 350 },
  { id: 'M_OR_6', name: 'Rahate Colony', line: 'orange', x: 490, y: 430 },
  { id: 'M_OR_7', name: 'Ajni Square', line: 'orange', x: 500, y: 510 },
  { id: 'M_OR_8', name: 'Dr. Ambedkar Airport', line: 'orange', x: 515, y: 640 },
  { id: 'M_OR_9', name: 'Khapri Terminal', line: 'orange', x: 525, y: 740 }
];

// Nagpur Important Institutes & Colleges
interface EducationalInstitute {
  id: string;
  name: string;
  shortName: string;
  type: 'national_institute' | 'medical_college' | 'university' | 'engineering' | 'management';
  x: number;
  y: number;
  zone: string;
  description: string;
}

const NAGPUR_COLLEGES: EducationalInstitute[] = [
  { id: 'COL_VNIT', name: 'Visvesvaraya National Institute of Technology (VNIT)', shortName: 'VNIT Nagpur', type: 'national_institute', x: 330, y: 570, zone: 'Zone C (South)', description: 'Institute of National Importance with 215-acre green engineering & tech research campus.' },
  { id: 'COL_IIIT', name: 'Indian Institute of Information Technology (IIITN)', shortName: 'IIIT Nagpur', type: 'national_institute', x: 420, y: 730, zone: 'Zone C (South MIHAN)', description: 'Premier National Institute for Computer Science & AI located in MIHAN Tech corridor.' },
  { id: 'COL_AIIMS', name: 'All India Institute of Medical Sciences (AIIMS)', shortName: 'AIIMS Nagpur', type: 'medical_college', x: 600, y: 720, zone: 'Zone C / SE MIHAN', description: 'Apex super-specialty medical institute & tertiary research healthcare hospital.' },
  { id: 'COL_IIM', name: 'Indian Institute of Management (IIM Nagpur)', shortName: 'IIM Nagpur', type: 'management', x: 470, y: 745, zone: 'Zone C (MIHAN)', description: 'Premier National Management Institute of India located in the South MIHAN SEZ.' },
  { id: 'COL_GMC', name: 'Government Medical College & Hospital (GMC)', shortName: 'GMC Nagpur', type: 'medical_college', x: 560, y: 420, zone: 'Zone A (Medical Sq)', description: 'Historic 1,400+ bed medical university & premier government trauma centre.' },
  { id: 'COL_MAYO', name: 'Indira Gandhi Govt Medical College (Mayo)', shortName: 'IGGMC (Mayo)', type: 'medical_college', x: 690, y: 240, zone: 'Zone D (East)', description: 'Renowned government tertiary medical college & emergency hospital.' },
  { id: 'COL_RTMNU', name: 'RTM Nagpur University (Amravati Road Campus)', shortName: 'Nagpur University', type: 'university', x: 190, y: 240, zone: 'Zone B (West)', description: 'Century-old state university campus housing science & technology faculties.' },
  { id: 'COL_LAD', name: 'L.A.D. & Smt. R.P. College for Women', shortName: 'LAD College', type: 'university', x: 260, y: 435, zone: 'Zone B (Shankar Nagar)', description: 'Premier multi-faculty women\'s college at Shankar Nagar Square.' },
  { id: 'COL_RCOEM', name: 'Ramdeobaba University (Formerly RCOEM)', shortName: 'Ramdeobaba Univ', type: 'engineering', x: 280, y: 110, zone: 'Zone A (Gittikhadan)', description: 'Top-tier engineering & technology university in North-West Nagpur.' },
  { id: 'COL_YCCE', name: 'Yeshwantrao Chavan College of Engineering (YCCE)', shortName: 'YCCE Hingna', type: 'engineering', x: 150, y: 710, zone: 'Zone C (Hingna)', description: 'Major autonomous engineering institution on Hingna Road.' },
  { id: 'COL_RAISONI', name: 'G.H. Raisoni College of Engineering (GHREC)', shortName: 'GH Raisoni', type: 'engineering', x: 120, y: 740, zone: 'Zone C (Digdoh)', description: 'Leading autonomous engineering and research institute in Hingna MIDC.' }
];

// Nagpur City Landmarks & POIs
interface LandmarkPOI {
  id: string;
  name: string;
  category: 'landmark' | 'transit' | 'government' | 'culture';
  icon: string;
  x: number;
  y: number;
  zone: string;
  description: string;
}

const NAGPUR_LANDMARKS: LandmarkPOI[] = [
  { id: 'POI_ZERO_MILE', name: 'Zero Mile Stone (Centre of India)', category: 'landmark', icon: '⭐', x: 470, y: 240, zone: 'Zone A', description: 'Geographical center monument of colonial & modern India.' },
  { id: 'POI_DEEKSHABHOOMI', name: 'Deekshabhoomi Sacred Stupa Dome', category: 'culture', icon: '🏛️', x: 380, y: 470, zone: 'Zone B/C Border', description: 'World\'s largest hollow Buddhist stupa and major heritage monument.' },
  { id: 'POI_RAILWAY_STN', name: 'Nagpur Central Railway Junction', category: 'transit', icon: '🚆', x: 760, y: 270, zone: 'Zone D', description: 'Major Indian Railways junction with 8 arterial platforms.' },
  { id: 'POI_SITABULDI_FORT', name: 'Sitabuldi Historic Fort', category: 'landmark', icon: '🏰', x: 505, y: 245, zone: 'Zone A', description: 'Heritage hilltop fort overlooking Central Nagpur.' },
  { id: 'POI_AIRPORT', name: 'Dr. Babasaheb Ambedkar Int\'l Airport', category: 'transit', icon: '✈️', x: 520, y: 670, zone: 'Zone C', description: 'Nagpur International & MIHAN cargo hub.' },
  { id: 'POI_HIGH_COURT', name: 'Bombay High Court (Nagpur Bench)', category: 'government', icon: '⚖️', x: 440, y: 145, zone: 'Zone A', description: 'Judicial landmark in Civil Lines.' }
];

export const DigitalTwinMap: React.FC<DigitalTwinMapProps> = ({
  roads,
  junctions,
  selectedLocationId,
  onSelectLocation,
  isOptimized,
  weather,
  signalMode,
  demandMultiplier = 1.0,
  ambulanceActive = false,
  ambulancePathRoadIds = [],
  ambulanceWaypoints,
  ambulanceTargetJunctionId,
  ambulanceEtaMinutes = 1.4,
  preemptedSignalsCount = 4,
  closedRoadIds = [],
  onToggleRoadClosure,
  isPlaying = true,
  playSpeed = 1,
  resetKey = 0
}) => {
  // Map Viewport & Navigation State
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<Point>({ x: 0, y: 0 });
  
  // Map Cartography & Layer Modes
  const [mapLayerMode, setMapLayerMode] = useState<'streets' | 'satellite' | 'traffic' | 'transit'>('streets');
  
  // Granular Interactive Layer Toggles
  const [showColleges, setShowColleges] = useState(true);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [showMetro, setShowMetro] = useState(true);
  const [showRailway, setShowRailway] = useState(true);
  const [showWater, setShowWater] = useState(true);
  const [showParks, setShowParks] = useState(true);
  const [showHulls, setShowHulls] = useState(true);
  const [showSignals, setShowSignals] = useState(true);
  const [showVehicles, setShowVehicles] = useState(true);
  const [showRoadLabels, setShowRoadLabels] = useState(true);
  
  // Modals & Panels
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [showFullLegend, setShowFullLegend] = useState(false);
  
  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<'all' | 'college' | 'hospital' | 'chokepoint' | 'metro' | 'smart'>('all');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedEntityInfo, setSelectedEntityInfo] = useState<{ title: string; subtitle: string; category: string; description: string; icon: string } | null>(null);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);

  // Junction lookup map
  const junctionMap = useMemo(() => {
    const map = new Map<string, JunctionNode>();
    junctions.forEach(j => map.set(j.id, j));
    return map;
  }, [junctions]);

  // Closed road segments set for fast lookup
  const closedRoadSet = useMemo(() => {
    const set = new Set<string>();
    roads.forEach(r => {
      if (r.isClosed || closedRoadIds.includes(r.id)) {
        set.add(r.id);
        set.add(`${r.sourceJunctionId}->${r.targetJunctionId}`);
        set.add(`${r.targetJunctionId}->${r.sourceJunctionId}`);
      }
    });
    return set;
  }, [roads, closedRoadIds]);

  // Stable road length lookup helper
  const getRoadSegmentLength = (fromId: string, toId: string): number => {
    const road = roads.find(r =>
      (r.sourceJunctionId === fromId && r.targetJunctionId === toId) ||
      (r.sourceJunctionId === toId && r.targetJunctionId === fromId)
    );
    if (road && road.lengthMeters) return road.lengthMeters;
    const src = junctionMap.get(fromId);
    const tgt = junctionMap.get(toId);
    if (src && tgt) {
      const dx = tgt.position.x - src.position.x;
      const dy = tgt.position.y - src.position.y;
      return Math.sqrt(dx * dx + dy * dy) * 8.5;
    }
    return 1000;
  };

  // Precompute approach stop lines and signals
  const approachSignalsList = useMemo<ApproachSignalDefinition[]>(() => {
    const list: ApproachSignalDefinition[] = [];
    const addedKeys = new Set<string>();

    roads.forEach(road => {
      const tgt = junctionMap.get(road.targetJunctionId);
      const src = junctionMap.get(road.sourceJunctionId);
      if (tgt && src && tgt.signalized) {
        const key = `${src.id}->${tgt.id}`;
        if (!addedKeys.has(key)) {
          addedKeys.add(key);
          const dx = tgt.position.x - src.position.x;
          const dy = tgt.position.y - src.position.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const px = -uy;
          const py = ux;

          const stopProgress = 0.84;
          const stopX = src.position.x + dx * stopProgress;
          const stopY = src.position.y + dy * stopProgress;

          const barWidth = 6.5;
          const barX1 = stopX - px * barWidth;
          const barY1 = stopY - py * barWidth;
          const barX2 = stopX + px * barWidth;
          const barY2 = stopY + py * barWidth;

          const headOffset = 9.0;
          const headX = stopX + px * headOffset;
          const headY = stopY + py * headOffset;

          list.push({
            id: `sig_${src.id}_${tgt.id}`,
            fromJunctionId: src.id,
            toJunctionId: tgt.id,
            stopX,
            stopY,
            barX1,
            barY1,
            barX2,
            barY2,
            headX,
            headY
          });
        }
      }
    });

    return list;
  }, [roads, junctionMap]);

  // Persistent Vehicle Fleet & Live Refs for 60fps animation loop
  const simVehiclesRef = useRef<SimVehicleEntity[]>([]);
  const ambulanceVehicleRef = useRef<SimVehicleEntity | null>(null);
  const clockSecondsRef = useRef(0);
  const [renderCount, setRenderCount] = useState(0);

  // Live refs to prevent animation loop tear-down on 150ms parent re-renders
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const playSpeedRef = useRef(playSpeed);
  playSpeedRef.current = playSpeed;
  const isOptimizedRef = useRef(isOptimized);
  isOptimizedRef.current = isOptimized;
  const weatherRef = useRef(weather);
  weatherRef.current = weather;
  const ambulanceActiveRef = useRef(ambulanceActive);
  ambulanceActiveRef.current = ambulanceActive;
  const signalModeRef = useRef(signalMode);
  signalModeRef.current = signalMode;
  const ambulancePathRoadIdsRef = useRef(ambulancePathRoadIds);
  ambulancePathRoadIdsRef.current = ambulancePathRoadIds;
  const ambulanceWaypointsRef = useRef(ambulanceWaypoints);
  ambulanceWaypointsRef.current = ambulanceWaypoints;
  const ambulanceTargetJunctionIdRef = useRef(ambulanceTargetJunctionId);
  ambulanceTargetJunctionIdRef.current = ambulanceTargetJunctionId;
  const closedRoadSetRef = useRef(closedRoadSet);
  closedRoadSetRef.current = closedRoadSet;
  const roadsRef = useRef(roads);
  roadsRef.current = roads;
  const junctionMapRef = useRef(junctionMap);
  junctionMapRef.current = junctionMap;

  // Initialize or Reset Fleet across 6 core corridors
  const spawnFleet = () => {
    const updatedVehicles: SimVehicleEntity[] = [];
    const curWeather = weatherRef.current;
    const targetMultiplier = curWeather === 'heavy_rain' ? 0.85 : 1.0;
    const mult = demandMultiplier || 1.0;
    const jMap = junctionMapRef.current;

    WAYPOINT_CORRIDORS.forEach((corridor) => {
      if (!corridor.waypoints || corridor.waypoints.length < 2) return;

      const targetCount = Math.max(4, Math.round(corridor.baseVehicles * targetMultiplier * mult));
      const totalLegs = corridor.waypoints.length - 1;

      for (let i = 0; i < targetCount; i++) {
        const staggerFraction = (i / Math.max(1, targetCount)) * totalLegs;
        const initialLeg = Math.min(totalLegs - 1, Math.max(0, Math.floor(staggerFraction)));
        const initialProgress = Math.max(0.05, Math.min(0.95, staggerFraction - initialLeg));

        const srcNode = jMap.get(corridor.waypoints[initialLeg]);
        const tgtNode = jMap.get(corridor.waypoints[initialLeg + 1]);
        if (!srcNode || !tgtNode) continue;

        updatedVehicles.push({
          id: `${corridor.id}_v${i}`,
          corridorId: corridor.id,
          originalWaypoints: corridor.waypoints,
          waypoints: [...corridor.waypoints],
          waypointIndex: initialLeg,
          progress: initialProgress,
          speedKmh: 48,
          type: corridor.vehicleTypes[i % corridor.vehicleTypes.length],
          isStoppedAtRed: false,
          laneOffset: 0,
          state: 'CRUISING',
          queuePosition: 0
        });
      }
    });

    simVehiclesRef.current = updatedVehicles;
    ambulanceVehicleRef.current = null;
    clockSecondsRef.current = 0;
  };

  // Trigger fleet spawn on initial mount, reset button, or demand multiplier change
  useEffect(() => {
    spawnFleet();
    setRenderCount(c => c + 1);
  }, [resetKey, demandMultiplier]);

  // Moving green corridor lookahead calculation
  const getAmbulancePreemptionTargets = () => {
    const isAmbActive = ambulanceActiveRef.current;
    const sigMode = signalModeRef.current;
    if ((!isAmbActive && sigMode !== 'ambulance_priority') || !ambulanceVehicleRef.current) {
      return { activeJunctions: [] as string[], activeApproaches: new Set<string>(), currentTarget: null as string | null };
    }

    const amb = ambulanceVehicleRef.current;
    const waypoints = amb.waypoints;
    const currentIndex = Math.min(Math.max(0, amb.waypointIndex), waypoints.length - 2);

    const target1 = waypoints[currentIndex + 1];
    const target2 = waypoints[currentIndex + 2];
    const activeJunctions = [target1, target2].filter(Boolean) as string[];

    const activeApproaches = new Set<string>();
    if (target1) {
      const from1 = waypoints[currentIndex];
      activeApproaches.add(`${from1}->${target1}`);
    }
    if (target2 && target1) {
      activeApproaches.add(`${target1}->${target2}`);
    }

    return { activeJunctions, activeApproaches, currentTarget: target1 || 'Destination' };
  };

  // Directional Signal State
  const getApproachSignalState = (
    fromNode: JunctionNode,
    toNode: JunctionNode,
    currentClockSec: number
  ): {
    state: 'green' | 'yellow' | 'red' | 'ambulance_override' | 'rain_extended' | 'closed_roadblock';
    color: string;
    isGreenForApproach: boolean;
  } => {
    // Check if connecting road or corridor is CLOSED
    const pairKey = `${fromNode.id}->${toNode.id}`;
    if (closedRoadSetRef.current.has(pairKey)) {
      return { state: 'closed_roadblock', color: '#dc2626', isGreenForApproach: false };
    }

    if (!toNode.signalized) {
      return { state: 'green', color: '#059669', isGreenForApproach: true };
    }

    // Moving Green Corridor Preemption (when Ambulance is Active)
    const opt = isOptimizedRef.current;
    const isAmbActive = ambulanceActiveRef.current;
    const sigMode = signalModeRef.current;

    if (opt && (isAmbActive || sigMode === 'ambulance_priority') && ambulanceVehicleRef.current) {
      const { activeJunctions, activeApproaches } = getAmbulancePreemptionTargets();

      if (activeJunctions.includes(toNode.id)) {
        const isAmbulanceApproach = activeApproaches.has(`${fromNode.id}->${toNode.id}`);
        if (isAmbulanceApproach) {
          return { state: 'ambulance_override', color: '#0284c7', isGreenForApproach: true };
        } else {
          return { state: 'red', color: '#dc2626', isGreenForApproach: false };
        }
      }
    }

    // Standard / Adaptive Signal Cycles
    const dx = toNode.position.x - fromNode.position.x;
    const dy = toNode.position.y - fromNode.position.y;
    const isApproachNorthSouth = Math.abs(dy) > Math.abs(dx);

    const cycleLength = 32;
    const junctionNum = parseInt(toNode.id.replace(/\D/g, ''), 10) || 1;
    const phaseOffset = opt ? (junctionNum * 3) % cycleLength : (junctionNum * 7) % cycleLength;
    const phase = (currentClockSec + phaseOffset) % cycleLength;

    const isHeavyBottleneckJunction = toNode.id === 'J8' || toNode.id === 'J9' || toNode.id === 'J1';

    let nsGreenEnd = 13;
    let nsYellowEnd = 16;
    let ewGreenEnd = 29;
    let ewYellowEnd = 32;

    if (opt && isHeavyBottleneckJunction) {
      nsGreenEnd = 7;
      nsYellowEnd = 10;
      ewGreenEnd = 29;
      ewYellowEnd = 32;
    }

    const curWeather = weatherRef.current;

    if (isApproachNorthSouth) {
      if (phase < nsGreenEnd) {
        return { state: 'green', color: '#059669', isGreenForApproach: true };
      } else if (phase < nsYellowEnd) {
        const isRain = curWeather === 'heavy_rain';
        return { state: isRain ? 'rain_extended' : 'yellow', color: '#d97706', isGreenForApproach: true };
      } else {
        return { state: 'red', color: '#dc2626', isGreenForApproach: false };
      }
    } else {
      if (phase >= nsYellowEnd && phase < ewGreenEnd) {
        return { state: 'green', color: '#059669', isGreenForApproach: true };
      } else if (phase >= ewGreenEnd && phase < ewYellowEnd) {
        const isRain = curWeather === 'heavy_rain';
        return { state: isRain ? 'rain_extended' : 'yellow', color: '#d97706', isGreenForApproach: true };
      } else {
        return { state: 'red', color: '#dc2626', isGreenForApproach: false };
      }
    }
  };

  const getNodeDisplayStatus = (junction: JunctionNode, currentClockSec: number) => {
    if (!junction.signalized) {
      return { state: 'green' as const, color: '#059669', badgeBg: '#d1fae5', borderColor: '#059669', label: 'FREE-FLOW (NO SIGNAL)' };
    }

    if (isOptimized && (ambulanceActive || signalMode === 'ambulance_priority') && ambulanceVehicleRef.current) {
      const { activeJunctions } = getAmbulancePreemptionTargets();
      if (activeJunctions.includes(junction.id)) {
        return { state: 'ambulance_override' as const, color: '#0284c7', badgeBg: '#e0f2fe', borderColor: '#0284c7', label: '⚡ MOVING GREEN CORRIDOR' };
      }
    }

    const cycleLength = 32;
    const junctionNum = parseInt(junction.id.replace(/\D/g, ''), 10) || 1;
    const phaseOffset = isOptimized ? (junctionNum * 3) % cycleLength : (junctionNum * 7) % cycleLength;
    const phase = (currentClockSec + phaseOffset) % cycleLength;
    const isHeavyBottleneckJunction = junction.id === 'J8' || junction.id === 'J9' || junction.id === 'J1';

    if (isOptimized) {
      if (isHeavyBottleneckJunction && phase >= 10 && phase < 29) {
        return { state: 'green' as const, color: '#059669', badgeBg: '#d1fae5', borderColor: '#059669', label: '⚡ ADAPTIVE (70% GREEN)' };
      } else if (phase < 13 || (phase >= 16 && phase < 29)) {
        return { state: 'green' as const, color: '#059669', badgeBg: '#d1fae5', borderColor: '#059669', label: '⚡ GREEN WAVE ACTIVE' };
      } else if (phase < 16 || phase >= 29) {
        return { state: 'yellow' as const, color: '#d97706', badgeBg: '#fef3c7', borderColor: '#d97706', label: '🟡 CLEARANCE PHASE' };
      } else {
        return { state: 'red' as const, color: '#dc2626', badgeBg: '#fee2e2', borderColor: '#dc2626', label: '🔴 CROSS-TRAFFIC HELD' };
      }
    } else {
      if (phase < 13 || (phase >= 16 && phase < 29)) {
        return { state: 'green' as const, color: '#059669', badgeBg: '#d1fae5', borderColor: '#059669', label: '🟢 FIXED 50/50 SPLIT' };
      } else if (phase < 16 || phase >= 29) {
        return { state: 'yellow' as const, color: '#d97706', badgeBg: '#fef3c7', borderColor: '#d97706', label: '🟡 CLEARANCE' };
      } else {
        return { state: 'red' as const, color: '#dc2626', badgeBg: '#fee2e2', borderColor: '#dc2626', label: '🔴 UNCOORDINATED HOLD' };
      }
    }
  };

  // Helper for dynamic alternative detour path when a road is closed
  const getDetourWaypoints = (original: string[], closedRoads: Set<string>): string[] => {
    let hasClosed = false;
    for (let k = 0; k < original.length - 1; k++) {
      if (closedRoads.has(`${original[k]}->${original[k + 1]}`)) {
        hasClosed = true;
        break;
      }
    }
    if (!hasClosed) return [...original];

    if (closedRoads.has('J9->J8') || closedRoads.has('J8->J9') || closedRoads.has('R17')) {
      return ['J18', 'J16', 'J1', 'J9', 'J14', 'J11', 'J8', 'J7', 'J6'];
    }
    if (closedRoads.has('J1->J9') || closedRoads.has('J9->J1') || closedRoads.has('RB_A_B_1')) {
      return ['J18', 'J16', 'J1', 'J14', 'J11', 'J8', 'J7', 'J6'];
    }
    if (closedRoads.has('J14->J15') || closedRoads.has('J15->J14') || closedRoads.has('R_Bypass_C')) {
      return ['J6', 'J7', 'J8', 'J9', 'J1', 'J16', 'J19', 'J20', 'J15', 'J12', 'J13'];
    }

    return [...original];
  };

  // 60 FPS Continuous Vehicle Physics Animation Loop
  useEffect(() => {
    let lastTime = performance.now();
    let animationFrameId: number;

    const tick = (now: number) => {
      const rawDt = Math.max(0.001, Math.min(0.08, (now - lastTime) / 1000));
      lastTime = now;

      // Scale dt with speed multiplier and freeze completely when paused
      const playing = isPlayingRef.current;
      const speedMultiplier = playSpeedRef.current || 1;
      const dt = playing ? rawDt * speedMultiplier : 0;
      
      if (dt > 0) {
        clockSecondsRef.current += dt;
      }

      const currentClock = clockSecondsRef.current;
      const closedSet = closedRoadSetRef.current;
      const opt = isOptimizedRef.current;
      const curWeather = weatherRef.current;
      const isAmbActive = ambulanceActiveRef.current;
      const sigMode = signalModeRef.current;
      const ambPaths = ambulancePathRoadIdsRef.current;
      const ambWaypointsList = ambulanceWaypointsRef.current;
      const ambTarget = ambulanceTargetJunctionIdRef.current;
      const jMap = junctionMapRef.current;
      const rList = roadsRef.current;

      simVehiclesRef.current.forEach((veh) => {
        const activeDetour = getDetourWaypoints(veh.originalWaypoints, closedSet);
        if (activeDetour.join(',') !== veh.waypoints.join(',')) {
          veh.waypoints = activeDetour;
          if (veh.waypointIndex >= veh.waypoints.length - 1) {
            veh.waypointIndex = 0;
            veh.progress = 0.05;
          }
        }
      });

      const segmentVehicleMap = new Map<string, SimVehicleEntity[]>();
      simVehiclesRef.current.forEach((veh) => {
        const fromNodeId = veh.waypoints[veh.waypointIndex];
        const toNodeId = veh.waypoints[veh.waypointIndex + 1];
        if (!fromNodeId || !toNodeId) return;
        const key = `${fromNodeId}->${toNodeId}`;
        if (!segmentVehicleMap.has(key)) segmentVehicleMap.set(key, []);
        segmentVehicleMap.get(key)!.push(veh);
      });

      segmentVehicleMap.forEach((vehList, segKey) => {
        vehList.sort((a, b) => b.progress - a.progress);

        const [fromNodeId, toNodeId] = segKey.split('->');
        const src = jMap.get(fromNodeId);
        const tgt = jMap.get(toNodeId);
        if (!src || !tgt) return;

        const isCurrentRoadClosed = closedSet.has(segKey) || closedSet.has(`${toNodeId}->${fromNodeId}`);
        const roadLengthMeters = getRoadSegmentLength(fromNodeId, toNodeId);
        const dx = tgt.position.x - src.position.x;
        const dy = tgt.position.y - src.position.y;

        let baseSpeedKmh = 52;
        if (opt) {
          if (fromNodeId === 'J8' || toNodeId === 'J8' || fromNodeId === 'J9' || toNodeId === 'J9') {
            baseSpeedKmh = 44;
          } else if (fromNodeId === 'J14' || toNodeId === 'J15') {
            baseSpeedKmh = 72;
          }
        } else {
          if ((fromNodeId === 'J8' && toNodeId === 'J9') || (fromNodeId === 'J9' && toNodeId === 'J8')) {
            baseSpeedKmh = curWeather === 'heavy_rain' ? 11 : 16;
          }
        }

        if (curWeather === 'heavy_rain') {
          baseSpeedKmh = Math.max(11, Math.round(baseSpeedKmh * 0.72));
        }

        const approachSignal = getApproachSignalState(src, tgt, currentClock);
        const isGreen = approachSignal.isGreenForApproach && !isCurrentRoadClosed;
        const isYellow = (approachSignal.state === 'yellow' || approachSignal.state === 'rain_extended') && !isCurrentRoadClosed;
        const isRed = !isGreen && !isYellow;

        const stopLineProgress = 0.84;
        const aAccel = 4.0;
        const aDecel = 4.8;
        const VEHICLE_VISUAL_SPEED_MULTIPLIER = 4.0;
        const vehicleDt = dt * VEHICLE_VISUAL_SPEED_MULTIPLIER;

        const isApproachNorthSouth = Math.abs(dy) > Math.abs(dx);
        const approachDirName = isApproachNorthSouth
          ? (dy > 0 ? 'North approach (traveling South)' : 'South approach (traveling North)')
          : (dx > 0 ? 'West approach (traveling East)' : 'East approach (traveling West)');

        const isAmbulanceCorridorLeg = (isAmbActive || sigMode === 'ambulance_priority') && ambPaths.some(rId => {
          const r = rList.find(x => x.id === rId);
          return r && (
            (r.sourceJunctionId === fromNodeId && r.targetJunctionId === toNodeId) ||
            (r.sourceJunctionId === toNodeId && r.targetJunctionId === fromNodeId)
          );
        });

        for (let i = 0; i < vehList.length; i++) {
          const veh = vehList[i];
          const isExitTerminal = veh.waypointIndex + 1 >= veh.waypoints.length - 1 && !tgt.signalized;
          const leadVehicle = i > 0 ? vehList[i - 1] : null;

          veh.queuePosition = i;
          veh.currentApproachName = `${tgt.id} (${approachDirName})`;
          veh.currentSignalColor = isCurrentRoadClosed ? '#dc2626' : approachSignal.color;
          veh.currentSignalState = isCurrentRoadClosed ? '⛔ ROAD CLOSED (RED)' : approachSignal.state.toUpperCase();

          const distToStopLineMeters = Math.max(0, (stopLineProgress - veh.progress) * roadLengthMeters);
          veh.distanceToStopLineMeters = Math.round(distToStopLineMeters);

          let targetSpeedKmh = baseSpeedKmh;

          if (isCurrentRoadClosed) {
            targetSpeedKmh = 0;
            if (veh.progress > 0.84) {
              veh.progress = 0.84;
            }
          } else if (tgt.signalized && !isExitTerminal) {
            if (isRed) {
              if (veh.progress < stopLineProgress) {
                const maxBrakingSpeedMps = Math.sqrt(2 * aDecel * Math.max(0, distToStopLineMeters));
                targetSpeedKmh = Math.min(targetSpeedKmh, maxBrakingSpeedMps * 3.6);
              } else {
                targetSpeedKmh = 0;
              }
            } else if (isYellow) {
              if (veh.progress < 0.72 && distToStopLineMeters > 16) {
                const maxBrakingSpeedMps = Math.sqrt(2 * aDecel * Math.max(0, distToStopLineMeters));
                targetSpeedKmh = Math.min(targetSpeedKmh, maxBrakingSpeedMps * 3.6);
              }
            }
          }

          if (leadVehicle) {
            const gapMeters = Math.max(0, (leadVehicle.progress - veh.progress) * roadLengthMeters);
            const minSpacingMeters = 7.5;
            const headwayDistance = Math.max(0, gapMeters - minSpacingMeters);

            if (gapMeters <= minSpacingMeters + 0.3) {
              targetSpeedKmh = Math.min(targetSpeedKmh, leadVehicle.speedKmh * 0.4);
            } else {
              const safeFollowSpeedMps = Math.sqrt(2 * aDecel * headwayDistance) + (leadVehicle.speedKmh / 3.6 * 0.85);
              targetSpeedKmh = Math.min(targetSpeedKmh, safeFollowSpeedMps * 3.6);
            }
          }

          if (vehicleDt > 0) {
            if (targetSpeedKmh > veh.speedKmh) {
              veh.speedKmh = Math.min(targetSpeedKmh, veh.speedKmh + (aAccel * 3.6 * vehicleDt));
              veh.state = 'ACCELERATING';
              veh.isStoppedAtRed = false;
            } else if (targetSpeedKmh < veh.speedKmh) {
              veh.speedKmh = Math.max(targetSpeedKmh, veh.speedKmh - (aDecel * 3.6 * vehicleDt));
              veh.state = veh.speedKmh < 1.0 ? 'QUEUED' : 'DECELERATING';
              veh.isStoppedAtRed = veh.speedKmh < 1.0 && (isRed || isCurrentRoadClosed);
            } else {
              veh.state = veh.speedKmh < 1.0 ? 'QUEUED' : 'CRUISING';
              veh.isStoppedAtRed = veh.speedKmh < 1.0 && (isRed || isCurrentRoadClosed);
            }

            if (targetSpeedKmh === 0 && veh.speedKmh < 0.5) {
              veh.speedKmh = 0;
              veh.isStoppedAtRed = true;
              veh.state = 'QUEUED';
              if (distToStopLineMeters < 1.2 && veh.progress > stopLineProgress) {
                veh.progress = stopLineProgress;
              }
            }

            const distTraveledMeters = (veh.speedKmh / 3.6) * vehicleDt;
            const progressDelta = distTraveledMeters / roadLengthMeters;

            if (veh.progress + progressDelta >= 1.0) {
              const overflowMeters = (veh.progress + progressDelta - 1.0) * roadLengthMeters;
              const nextIdx = veh.waypointIndex + 1;
              const nextLegNodeA = veh.waypoints[nextIdx];
              const nextLegNodeB = veh.waypoints[nextIdx + 1];

              if (nextLegNodeA && nextLegNodeB && closedSet.has(`${nextLegNodeA}->${nextLegNodeB}`)) {
                veh.progress = 0.98;
                veh.speedKmh = 0;
                veh.isStoppedAtRed = true;
                veh.state = 'QUEUED';
              } else {
                veh.waypointIndex += 1;
                if (veh.waypointIndex >= veh.waypoints.length - 1) {
                  veh.waypointIndex = 0;
                }
                const nextFrom = veh.waypoints[veh.waypointIndex];
                const nextTo = veh.waypoints[veh.waypointIndex + 1];
                const nextRoadLen = getRoadSegmentLength(nextFrom, nextTo);
                veh.progress = Math.min(0.95, overflowMeters / nextRoadLen);
              }
            } else {
              veh.progress += progressDelta;
            }
          }

          veh.laneOffset = isAmbulanceCorridorLeg ? 2.5 : 0;
        }
      });

      // Update Ambulance
      if (isAmbActive || sigMode === 'ambulance_priority') {
        const AMBULANCE_VISUAL_SPEED_MULTIPLIER = 6.0;
        const ambDt = dt * AMBULANCE_VISUAL_SPEED_MULTIPLIER;

        const dynamicWaypoints = (ambWaypointsList && ambWaypointsList.length >= 2)
          ? ambWaypointsList
          : ['J19', 'J16', 'J1', 'J9', ambTarget || 'J8'];

        if (!ambulanceVehicleRef.current) {
          ambulanceVehicleRef.current = {
            id: 'AMBULANCE_UNIT_108',
            corridorId: 'AMBULANCE_PRIORITY',
            originalWaypoints: dynamicWaypoints,
            waypoints: dynamicWaypoints,
            waypointIndex: 0,
            progress: 0.05,
            speedKmh: opt ? 78 : 34,
            type: 'ambulance',
            isStoppedAtRed: false,
            laneOffset: 0,
            state: 'CRUISING'
          };
        }

        const amb = ambulanceVehicleRef.current;
        amb.waypoints = dynamicWaypoints;

        const maxAmbIndex = Math.max(0, amb.waypoints.length - 2);
        if (amb.waypointIndex > maxAmbIndex) {
          amb.waypointIndex = 0;
          amb.progress = 0.05;
        }

        const curFrom = amb.waypoints[amb.waypointIndex];
        const curTo = amb.waypoints[amb.waypointIndex + 1];
        const ambRoadLen = getRoadSegmentLength(curFrom, curTo);
        const tgtJunction = jMap.get(curTo);
        const srcJunction = jMap.get(curFrom);

        let ambTargetSpeed = opt ? 82 : (curWeather === 'heavy_rain' ? 24 : 38);

        if (!opt && tgtJunction && srcJunction && tgtJunction.signalized) {
          const ambSignal = getApproachSignalState(srcJunction, tgtJunction, currentClock);
          if (ambSignal.state === 'red' && amb.progress > 0.78 && amb.progress < 0.88) {
            ambTargetSpeed = 0;
          }
        }

        if (ambDt > 0) {
          if (ambTargetSpeed > amb.speedKmh) {
            amb.speedKmh = Math.min(ambTargetSpeed, amb.speedKmh + 4.5 * 3.6 * ambDt);
            amb.state = 'ACCELERATING';
            amb.isStoppedAtRed = false;
          } else if (ambTargetSpeed < amb.speedKmh) {
            amb.speedKmh = Math.max(ambTargetSpeed, amb.speedKmh - 5.5 * 3.6 * ambDt);
            amb.state = amb.speedKmh < 1 ? 'QUEUED' : 'DECELERATING';
            amb.isStoppedAtRed = amb.speedKmh < 1;
          }

          const ambDistDelta = (amb.speedKmh / 3.6) * ambDt;
          amb.progress += ambDistDelta / ambRoadLen;

          if (amb.progress >= 1.0) {
            amb.waypointIndex += 1;
            amb.progress = 0.02;
            if (amb.waypointIndex >= amb.waypoints.length - 1) {
              amb.waypointIndex = 0;
            }
          }
        }
      } else {
        ambulanceVehicleRef.current = null;
      }

      setRenderCount(c => (c + 1) % 1000000);
      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  // Handle Zoom & Pan
  const handleZoomIn = () => setZoom(z => Math.min(3.2, z + 0.25));
  const handleZoomOut = () => setZoom(z => Math.max(0.6, z - 0.25));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  const handleCenterZeroMile = () => {
    setZoom(1.6);
    setPan({ x: (500 - 470) * 1.6, y: (400 - 240) * 1.6 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Fly-to a specific junction/road/college
  const flyToNode = (x: number, y: number, id: string) => {
    setZoom(1.8);
    setPan({ x: (500 - x) * 1.8, y: (400 - y) * 1.8 });
    onSelectLocation(id);
    setIsSearchOpen(false);
  };

  // Filtered Locations for Search (Including Colleges, Hospitals, Metro)
  const filteredSearchList = useMemo(() => {
    let list: Array<{ id: string; name: string; type: string; x: number; y: number; detail: string; icon: string }> = [];

    NAGPUR_COLLEGES.forEach(c => {
      list.push({
        id: c.id,
        name: c.name,
        type: 'COLLEGE',
        x: c.x,
        y: c.y,
        detail: `${c.shortName} • ${c.zone}`,
        icon: '🎓'
      });
    });

    junctions.forEach(j => {
      list.push({
        id: j.id,
        name: j.name,
        type: j.isBottleneck ? 'Chokepoint' : j.signalized ? 'Signal Junction' : 'Junction',
        x: j.position.x,
        y: j.position.y,
        detail: `${j.shortCode} • Zone ${j.jurisdictionId.replace('jur_', '')}`,
        icon: '🚦'
      });
    });

    NAGPUR_LANDMARKS.forEach(l => {
      list.push({
        id: l.id,
        name: l.name,
        type: l.category.toUpperCase(),
        x: l.x,
        y: l.y,
        detail: `${l.zone} • ${l.description}`,
        icon: l.icon
      });
    });

    NAGPUR_METRO_STATIONS.forEach(m => {
      list.push({
        id: m.id,
        name: `${m.name} (${m.line === 'aqua' ? 'Aqua' : 'Orange'} Line)`,
        type: 'METRO',
        x: m.x,
        y: m.y,
        detail: 'Nagpur Metro Rail',
        icon: '🚇'
      });
    });

    if (searchFilter === 'college') {
      list = list.filter(item => item.type === 'COLLEGE');
    } else if (searchFilter === 'hospital') {
      list = list.filter(item => item.name.toLowerCase().includes('medical') || item.name.toLowerCase().includes('hospital') || item.name.toLowerCase().includes('aiims') || item.name.toLowerCase().includes('gmc'));
    } else if (searchFilter === 'chokepoint') {
      list = list.filter(item => item.type === 'Chokepoint' || item.id === 'J8' || item.id === 'J9');
    } else if (searchFilter === 'metro') {
      list = list.filter(item => item.type === 'METRO');
    } else if (searchFilter === 'smart') {
      list = list.filter(item => item.id === 'J8' || item.id === 'J1' || item.id === 'J14' || item.id === 'J15');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(item => item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q) || item.detail.toLowerCase().includes(q));
    }

    return list.slice(0, 10);
  }, [junctions, searchQuery, searchFilter]);

  // Road styling helper
  const getRoadColor = (road: RoadSegment) => {
    const isClosed = road.isClosed || closedRoadIds.includes(road.id);
    if (isClosed) return '#dc2626';
    if (mapLayerMode === 'satellite') {
      if (road.utilizationRatio >= 1.25) return '#f43f5e';
      if (road.utilizationRatio >= 1.0) return '#fb923c';
      if (road.utilizationRatio >= 0.75) return '#facc15';
      return '#38bdf8';
    }
    if (mapLayerMode === 'traffic') {
      if (road.utilizationRatio >= 1.25) return '#dc2626';
      if (road.utilizationRatio >= 1.0) return '#ea580c';
      if (road.utilizationRatio >= 0.75) return '#d97706';
      return '#059669';
    }
    if (road.utilizationRatio >= 1.25) return '#dc2626';
    if (road.utilizationRatio >= 1.00) return '#ea580c';
    if (road.utilizationRatio >= 0.75) return '#d97706';
    return '#059669';
  };

  const getRoadWidth = (road: RoadSegment) => {
    const isExpressway = road.id === 'R_Bypass_C' || road.id === 'R13' || road.id === 'RB_B_C_1';
    const base = isExpressway ? 14 : road.lanes >= 6 ? 12 : road.lanes >= 4 ? 9 : 7;
    return base;
  };

  const selectedRoad = useMemo(() => {
    return roads.find(r => r.id === selectedLocationId) || null;
  }, [roads, selectedLocationId]);

  const selectedJunction = useMemo(() => {
    return junctions.find(j => j.id === selectedLocationId) || null;
  }, [junctions, selectedLocationId]);

  const activeVehiclesToRender = useMemo(() => {
    const list = [...simVehiclesRef.current];
    if (ambulanceVehicleRef.current) {
      list.push(ambulanceVehicleRef.current);
    }
    return list;
  }, [renderCount]);

  const scaleBarMeters = useMemo(() => {
    return Math.round(500 / zoom);
  }, [zoom]);

  return (
    <div className={`map-canvas-container ${mapLayerMode === 'satellite' ? 'satellite-mode' : ''}`} style={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
      
      {/* Top Map Action & Search Header */}
      <div style={{
        background: mapLayerMode === 'satellite' ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(8px)',
        borderBottom: `1px solid ${mapLayerMode === 'satellite' ? 'rgba(255, 255, 255, 0.12)' : 'var(--border-strong)'}`,
        padding: '8px 16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        zIndex: 30,
        gap: 10,
        flexWrap: 'wrap'
      }}>
        
        {/* Left: Search & Quick Filter Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative', flex: 1, minWidth: 320, maxWidth: 660 }}>
          <div style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            background: mapLayerMode === 'satellite' ? '#17233f' : '#f8fafc',
            border: `1px solid ${mapLayerMode === 'satellite' ? 'rgba(255, 255, 255, 0.18)' : 'var(--border-strong)'}`,
            borderRadius: 6,
            padding: '4px 10px',
            width: '100%',
            maxWidth: 320
          }}>
            <Search size={14} color={mapLayerMode === 'satellite' ? '#94a3b8' : '#64748b'} style={{ marginRight: 6 }} />
            <input
              type="text"
              placeholder="Search VNIT, AIIMS, IIIT, Metro, Roads..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onFocus={() => setIsSearchOpen(true)}
              style={{
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontSize: 12,
                fontFamily: 'inherit',
                color: mapLayerMode === 'satellite' ? '#f1f5f9' : '#0f172a',
                width: '100%'
              }}
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setIsSearchOpen(false); }}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Quick Filter Chips */}
          <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 2 }}>
            <button
              className={`map-filter-chip ${searchFilter === 'all' ? 'active' : ''}`}
              onClick={() => setSearchFilter('all')}
            >
              🌐 All
            </button>
            <button
              className={`map-filter-chip ${searchFilter === 'college' ? 'active' : ''}`}
              onClick={() => setSearchFilter('college')}
            >
              🎓 Colleges
            </button>
            <button
              className={`map-filter-chip ${searchFilter === 'hospital' ? 'active' : ''}`}
              onClick={() => setSearchFilter('hospital')}
            >
              🏥 Hospitals
            </button>
            <button
              className={`map-filter-chip ${searchFilter === 'metro' ? 'active' : ''}`}
              onClick={() => setSearchFilter('metro')}
            >
              🚇 Metro
            </button>
            <button
              className={`map-filter-chip ${searchFilter === 'smart' ? 'active' : ''}`}
              onClick={() => setSearchFilter('smart')}
            >
              ⚡ Smart
            </button>
          </div>

          {/* Search Dropdown Results */}
          {isSearchOpen && filteredSearchList.length > 0 && (
            <div style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              width: 380,
              background: mapLayerMode === 'satellite' ? '#0f172a' : '#ffffff',
              border: `1px solid ${mapLayerMode === 'satellite' ? 'rgba(255, 255, 255, 0.15)' : 'var(--border-strong)'}`,
              borderRadius: 6,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
              marginTop: 4,
              zIndex: 100,
              maxHeight: 320,
              overflowY: 'auto'
            }}>
              <div style={{ padding: '6px 12px', fontSize: 10, fontWeight: 800, color: '#0284c7', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
                NAGPUR DIRECTORY ({filteredSearchList.length} LOCATIONS)
              </div>
              {filteredSearchList.map(item => (
                <div
                  key={item.id}
                  onClick={() => {
                    flyToNode(item.x, item.y, item.id);
                    setSelectedEntityInfo({
                      title: item.name,
                      subtitle: item.detail,
                      category: item.type,
                      description: `Located at coordinates (${item.x}, ${item.y}) in Nagpur.`,
                      icon: item.icon
                    });
                  }}
                  style={{
                    padding: '8px 12px',
                    borderBottom: '1px solid rgba(0,0,0,0.04)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    transition: 'background 0.15s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = mapLayerMode === 'satellite' ? '#1e293b' : '#f1f5f9'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: 12, color: mapLayerMode === 'satellite' ? '#f1f5f9' : '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>{item.icon}</span>
                      <span>{item.name}</span>
                    </span>
                    <span style={{ fontSize: 9, fontWeight: 800, padding: '1px 5px', borderRadius: 3, background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7' }}>
                      {item.type}
                    </span>
                  </div>
                  <div style={{ fontSize: 10, color: mapLayerMode === 'satellite' ? '#94a3b8' : '#64748b' }}>
                    {item.detail}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Map Style / Layer Switcher + Interactive Layers Menu */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className={`map-layer-pill ${mapLayerMode === 'streets' ? 'active' : ''}`}
            onClick={() => setMapLayerMode('streets')}
            title="Clean Street Map Style"
          >
            🗺️ Streets
          </button>
          <button
            className={`map-layer-pill ${mapLayerMode === 'satellite' ? 'active' : ''}`}
            onClick={() => setMapLayerMode('satellite')}
            title="Dark Aerospace GIS Satellite View"
          >
            🛰️ Satellite
          </button>
          <button
            className={`map-layer-pill ${mapLayerMode === 'traffic' ? 'active' : ''}`}
            onClick={() => setMapLayerMode('traffic')}
            title="Live Congestion Thermal Flow"
          >
            🚦 Traffic
          </button>
          <button
            className={`map-layer-pill ${mapLayerMode === 'transit' ? 'active' : ''}`}
            onClick={() => setMapLayerMode('transit')}
            title="Nagpur Metro & Rail Lines"
          >
            🚇 Metro
          </button>

          {/* Interactive Granular Layer Customizer Dropdown */}
          <div style={{ position: 'relative' }}>
            <button
              className={`map-control-btn ${showLayerMenu ? 'active' : ''}`}
              onClick={() => setShowLayerMenu(!showLayerMenu)}
              title="Filter / Toggle Map Layers (Metro, Rail, Colleges, Places, etc.)"
              style={{ background: showLayerMenu ? '#0284c7' : undefined, color: showLayerMenu ? '#ffffff' : undefined }}
            >
              <Layers size={16} />
            </button>

            {showLayerMenu && (
              <div style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: 6,
                background: mapLayerMode === 'satellite' ? '#0f172a' : '#ffffff',
                border: `1px solid ${mapLayerMode === 'satellite' ? 'rgba(255, 255, 255, 0.15)' : 'var(--border-strong)'}`,
                borderRadius: 8,
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                width: 220,
                zIndex: 100,
                fontSize: 11
              }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#0284c7', borderBottom: '1px solid rgba(0,0,0,0.08)', paddingBottom: 4 }}>
                  MAP LAYERS & VISIBILITY
                </div>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🎓 Colleges (VNIT, AIIMS...)</span>
                  <input type="checkbox" checked={showColleges} onChange={e => setShowColleges(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🏥 Hospitals & Trauma</span>
                  <input type="checkbox" checked={showHospitals} onChange={e => setShowHospitals(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>📍 Places & Landmarks</span>
                  <input type="checkbox" checked={showLandmarks} onChange={e => setShowLandmarks(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🚇 Metro Tracks & Hubs</span>
                  <input type="checkbox" checked={showMetro} onChange={e => setShowMetro(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🚆 Railway Central Lines</span>
                  <input type="checkbox" checked={showRailway} onChange={e => setShowRailway(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🌊 Lakes & Nag River</span>
                  <input type="checkbox" checked={showWater} onChange={e => setShowWater(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🌳 Parks & Green Belts</span>
                  <input type="checkbox" checked={showParks} onChange={e => setShowParks(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🏛️ Planning Zones (A-D)</span>
                  <input type="checkbox" checked={showHulls} onChange={e => setShowHulls(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🚦 Traffic Light Signals</span>
                  <input type="checkbox" checked={showSignals} onChange={e => setShowSignals(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🚗 Live Vehicle Fleet</span>
                  <input type="checkbox" checked={showVehicles} onChange={e => setShowVehicles(e.target.checked)} />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>🏷️ Road Corridor Shields</span>
                  <input type="checkbox" checked={showRoadLabels} onChange={e => setShowRoadLabels(e.target.checked)} />
                </label>
              </div>
            )}
          </div>

          <div style={{ width: 1, height: 20, background: mapLayerMode === 'satellite' ? 'rgba(255,255,255,0.15)' : 'var(--border-strong)', margin: '0 2px' }} />

          <button
            className="map-control-btn"
            onClick={() => setShowFullLegend(true)}
            title="Map Symbols & Signal Phase Legend"
          >
            <HelpCircle size={15} />
          </button>
        </div>
      </div>

      {/* Emergency Moving Green Corridor HUD Banner */}
      {(ambulanceActive || signalMode === 'ambulance_priority') && (() => {
        const { currentTarget, activeJunctions } = getAmbulancePreemptionTargets();
        const ambWaypoints = ambulanceVehicleRef.current?.waypoints || ambulanceWaypoints || ['J19', 'J16', 'J1', 'J9', ambulanceTargetJunctionId || 'J8'];
        const routeStr = ambWaypoints.join(' → ');

        return (
          <div style={{
            background: isOptimized
              ? 'linear-gradient(90deg, #eff6ff 0%, #ffffff 50%, #eff6ff 100%)'
              : 'linear-gradient(90deg, #fffbeb 0%, #ffffff 50%, #fffbeb 100%)',
            borderBottom: `2px solid ${isOptimized ? '#0284c7' : '#d97706'}`,
            padding: '7px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 12,
            color: isOptimized ? '#0369a1' : '#92400e',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.05)',
            zIndex: 25
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{
                background: isOptimized ? '#0284c7' : '#d97706',
                color: '#ffffff',
                padding: '2px 8px',
                borderRadius: 4,
                fontWeight: 800,
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                gap: 4
              }}>
                {isOptimized ? <Zap size={12} /> : <AlertTriangle size={12} />}
                {isOptimized ? '⚡ SMART MOVING GREEN CORRIDOR' : '● UNCOORDINATED FIXED REDS'}
              </span>
              <span>
                <strong>Ambulance 108 Corridor:</strong> <code style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>{routeStr}</code>
              </span>
              <span style={{
                background: isOptimized ? '#dbeafe' : '#fef3c7',
                border: `1px solid ${isOptimized ? '#93c5fd' : '#fde68a'}`,
                color: isOptimized ? '#1e40af' : '#b45309',
                padding: '2px 8px',
                borderRadius: 4,
                fontWeight: 700
              }}>
                {isOptimized
                  ? `🎯 Approaching: ${currentTarget || 'Destination Hospital'}`
                  : '⚠️ Ambulance Stops at Red Lights'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontWeight: 700 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: isOptimized ? '#059669' : '#d97706' }}>
                <ShieldCheck size={14} /> {isOptimized ? `Moving Window: ${activeJunctions.length || 1} of ${preemptedSignalsCount} Nodes Cleared` : 'Standard Signal Mode'}
              </span>
              <span style={{
                color: isOptimized ? '#0284c7' : '#d97706',
                background: '#ffffff',
                border: `1px solid ${isOptimized ? '#93c5fd' : '#fde68a'}`,
                padding: '2px 8px',
                borderRadius: 4,
                fontFamily: 'monospace'
              }}>
                ETA: ~{ambulanceEtaMinutes} min {isOptimized ? '(⚡ 67% Faster)' : '(🔴 Heavy Delays)'}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Main SVG Interactive Map Canvas */}
      <div
        className="twin-canvas-wrapper"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          cursor: isDragging ? 'grabbing' : 'default',
          background: mapLayerMode === 'satellite' ? '#0a0f1d' : '#f8fafc'
        }}
      >
        <svg
          viewBox="0 0 1000 800"
          style={{
            width: '100%',
            height: '100%',
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '500px 400px',
            transition: isDragging ? 'none' : 'transform 0.1s ease-out'
          }}
        >
          <defs>
            <filter id="map-shadow-soft" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#0f172a" floodOpacity="0.18" />
            </filter>
            <filter id="shadow-ambulance-glow" x="-60%" y="-60%" width="220%" height="220%">
              <feDropShadow dx="0" dy="2" stdDeviation="6" floodColor="#0284c7" floodOpacity="0.6" />
            </filter>
            <filter id="poi-pin-shadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.25" />
            </filter>

            {/* Roadblock diagonal stripe pattern for closed corridors */}
            <pattern id="roadblock-stripes" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="16" fill="#dc2626" />
              <path d="M-4,4 l8,-8 M0,16 l16,-16 M12,20 l8,-8" stroke="#ffffff" strokeWidth="4" />
            </pattern>

            {/* Subtle Grid pattern for Satellite GIS Mode */}
            <pattern id="gis-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#38bdf8" strokeWidth="0.5" strokeOpacity="0.08" />
            </pattern>

            {/* Campus Outline Patterns */}
            <pattern id="campus-tech-grid" width="8" height="8" patternUnits="userSpaceOnUse">
              <rect width="8" height="8" fill="#10b981" fillOpacity="0.08" />
              <circle cx="4" cy="4" r="1" fill="#10b981" fillOpacity="0.3" />
            </pattern>
          </defs>

          {/* 1. SATELLITE GIS BACKGROUND GRID */}
          {mapLayerMode === 'satellite' && (
            <>
              <rect x="0" y="0" width="1000" height="800" fill="#090e1a" />
              <rect x="0" y="0" width="1000" height="800" fill="url(#gis-grid)" />
              <text x="30" y="30" fill="#38bdf8" fontSize="9" fontFamily="monospace" opacity="0.4">21°08'45"N 79°05'20"E</text>
              <text x="900" y="780" fill="#38bdf8" fontSize="9" fontFamily="monospace" opacity="0.4">GRID NAG-2026-WGS84</text>
            </>
          )}

          {/* 2. NATURAL WATER BODIES (Futala, Ambazari, Gandhisagar & Nag River) */}
          {showWater && (
            <g id="water-features" style={{ pointerEvents: 'none' }}>
              {/* Futala Lake (North-West) */}
              <path
                d="M 160,180 C 190,140 240,150 260,190 C 275,225 230,245 190,240 C 155,235 140,210 160,180 Z"
                fill={mapLayerMode === 'satellite' ? '#0e3b5e' : '#bae6fd'}
                stroke={mapLayerMode === 'satellite' ? '#38bdf8' : '#0284c7'}
                strokeWidth="1.5"
                strokeOpacity="0.7"
              />
              <text x="205" y="200" fill={mapLayerMode === 'satellite' ? '#7dd3fc' : '#0369a1'} fontSize="9" fontWeight="800" fontFamily="Plus Jakarta Sans" textAnchor="middle">
                🌊 Futala Lake
              </text>

              {/* Ambazari Lake (South-West) */}
              <path
                d="M 120,530 C 140,480 210,480 240,540 C 265,590 230,640 180,630 C 130,620 105,575 120,530 Z"
                fill={mapLayerMode === 'satellite' ? '#0e3b5e' : '#bae6fd'}
                stroke={mapLayerMode === 'satellite' ? '#38bdf8' : '#0284c7'}
                strokeWidth="1.5"
                strokeOpacity="0.7"
              />
              <text x="175" y="565" fill={mapLayerMode === 'satellite' ? '#7dd3fc' : '#0369a1'} fontSize="9" fontWeight="800" fontFamily="Plus Jakarta Sans" textAnchor="middle">
                🌊 Ambazari Reservoir
              </text>

              {/* Gandhisagar / Shukrawari Lake (East) */}
              <ellipse
                cx="770"
                cy="340"
                rx="42"
                ry="30"
                fill={mapLayerMode === 'satellite' ? '#0e3b5e' : '#bae6fd'}
                stroke={mapLayerMode === 'satellite' ? '#38bdf8' : '#0284c7'}
                strokeWidth="1.5"
                strokeOpacity="0.7"
              />
              <text x="770" y="343" fill={mapLayerMode === 'satellite' ? '#7dd3fc' : '#0369a1'} fontSize="8" fontWeight="800" fontFamily="Plus Jakarta Sans" textAnchor="middle">
                🌊 Gandhisagar
              </text>

              {/* Nag River Meandering Channel */}
              <path
                d="M 220,540 C 270,510 320,440 370,410 C 420,380 470,390 530,370 C 600,350 670,410 740,430 C 820,450 880,440 940,470"
                fill="none"
                stroke={mapLayerMode === 'satellite' ? '#0284c7' : '#38bdf8'}
                strokeWidth="4"
                strokeOpacity={mapLayerMode === 'satellite' ? 0.6 : 0.75}
                strokeLinecap="round"
              />
              <text x="590" y="375" fill={mapLayerMode === 'satellite' ? '#7dd3fc' : '#0284c7'} fontSize="8" fontWeight="700" fontStyle="italic">
                ~ Nag River Channel ~
              </text>
            </g>
          )}

          {/* 3. PARKS & GREEN URBAN FORESTS */}
          {showParks && (
            <g id="greenery-features" style={{ pointerEvents: 'none' }}>
              <polygon
                points="420,310 475,290 480,360 425,370"
                fill={mapLayerMode === 'satellite' ? '#064e3b' : '#dcfce7'}
                stroke={mapLayerMode === 'satellite' ? '#10b981' : '#059669'}
                strokeWidth="1"
                strokeOpacity="0.5"
              />
              <text x="450" y="335" fill={mapLayerMode === 'satellite' ? '#6ee7b7' : '#047857'} fontSize="8" fontWeight="700" textAnchor="middle">
                🌳 Maharajbagh Zoo
              </text>

              <polygon
                points="230,85 340,75 365,140 250,150"
                fill={mapLayerMode === 'satellite' ? '#064e3b' : '#dcfce7'}
                stroke={mapLayerMode === 'satellite' ? '#10b981' : '#059669'}
                strokeWidth="1"
                strokeOpacity="0.5"
              />
              <text x="295" y="115" fill={mapLayerMode === 'satellite' ? '#6ee7b7' : '#047857'} fontSize="8" fontWeight="700" textAnchor="middle">
                🌲 Seminary Hills Reserve
              </text>

              <polygon
                points="140,630 240,620 260,690 150,710"
                fill={mapLayerMode === 'satellite' ? '#064e3b' : '#dcfce7'}
                stroke={mapLayerMode === 'satellite' ? '#10b981' : '#059669'}
                strokeWidth="1"
                strokeOpacity="0.5"
              />
              <text x="195" y="665" fill={mapLayerMode === 'satellite' ? '#6ee7b7' : '#047857'} fontSize="8" fontWeight="700" textAnchor="middle">
                🌿 Ambazari Biodiversity Park
              </text>
            </g>
          )}

          {/* 4. AIRPORT RUNWAY & MIHAN INDUSTRIAL COMPLEX (South) */}
          <g id="airport-runway" style={{ pointerEvents: 'none' }}>
            <rect x="490" y="650" width="80" height="14" rx="3" fill="#334155" stroke="#64748b" strokeWidth="1" />
            <line x1="495" y1="657" x2="565" y2="657" stroke="#ffffff" strokeWidth="2" strokeDasharray="6 4" />
            <text x="530" y="644" fill={mapLayerMode === 'satellite' ? '#94a3b8' : '#64748b'} fontSize="7.5" fontWeight="800" textAnchor="middle">
              ✈️ NAGPUR INTL AIRPORT (RWY 14/32)
            </text>
          </g>

          {/* 5. JURISDICTION PLANNING HULLS */}
          {showHulls && JURISDICTIONS.map((jur: Jurisdiction) => {
            const pointsString = jur.boundary.map(p => `${p.x},${p.y}`).join(' ');
            return (
              <g key={jur.id} style={{ pointerEvents: 'none' }}>
                <polygon
                  points={pointsString}
                  fill={jur.color}
                  fillOpacity={mapLayerMode === 'satellite' ? 0.04 : 0.05}
                  stroke={jur.color}
                  strokeWidth="1.5"
                  strokeDasharray="5 5"
                  strokeOpacity={0.35}
                />
                <text
                  x={jur.centerPoint.x}
                  y={jur.centerPoint.y - 45}
                  fill={jur.color}
                  fontSize="11"
                  fontWeight="800"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  letterSpacing="0.8px"
                  textAnchor="middle"
                  opacity={0.8}
                >
                  {jur.code} — {jur.name.split('(')[0].toUpperCase()}
                </text>
              </g>
            );
          })}

          {/* 6. NAGPUR METRO RAIL NETWORK (Aqua & Orange Lines) */}
          {showMetro && (
            <g id="metro-network" style={{ pointerEvents: 'none' }}>
              <path
                d="M 120,440 L 210,390 L 270,350 L 330,350 L 410,310 L 470,270 L 710,330 L 760,290 L 830,280 L 910,270"
                fill="none"
                stroke="#06b6d4"
                strokeWidth="5"
                strokeOpacity="0.85"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 120,440 L 210,390 L 270,350 L 330,350 L 410,310 L 470,270 L 710,330 L 760,290 L 830,280 L 910,270"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                strokeOpacity="0.9"
              />

              <path
                d="M 460,60 L 460,130 L 465,180 L 470,220 L 470,270 L 480,350 L 490,430 L 500,510 L 515,640 L 525,740"
                fill="none"
                stroke="#f97316"
                strokeWidth="5"
                strokeOpacity="0.85"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 460,60 L 460,130 L 465,180 L 470,220 L 470,270 L 480,350 L 490,430 L 500,510 L 515,640 L 525,740"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                strokeOpacity="0.9"
              />

              {NAGPUR_METRO_STATIONS.map(st => (
                <g key={st.id} transform={`translate(${st.x}, ${st.y})`}>
                  {st.isInterchange ? (
                    <g>
                      <circle r="9" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
                      <circle r="5" fill="#06b6d4" />
                      <circle r="2.5" fill="#f97316" />
                    </g>
                  ) : (
                    <circle
                      r="4.5"
                      fill="#ffffff"
                      stroke={st.line === 'aqua' ? '#06b6d4' : '#f97316'}
                      strokeWidth="2"
                    />
                  )}
                  {mapLayerMode === 'transit' && (
                    <text
                      x="0"
                      y={st.y > 600 ? -8 : 12}
                      fontSize="8"
                      fontWeight="800"
                      fill="#0f172a"
                      textAnchor="middle"
                    >
                      🚇 {st.name.split(' ')[0]}
                    </text>
                  )}
                </g>
              ))}
            </g>
          )}

          {/* 7. NAGPUR CENTRAL RAILWAY MAIN LINE SLEEPERS */}
          {showRailway && (
            <g id="railway-tracks" style={{ pointerEvents: 'none' }}>
              <line
                x1="755"
                y1="50"
                x2="765"
                y2="760"
                stroke="#64748b"
                strokeWidth="5"
                strokeOpacity="0.75"
              />
              <line
                x1="755"
                y1="50"
                x2="765"
                y2="760"
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeDasharray="2 4"
                strokeOpacity="0.85"
              />
            </g>
          )}

          {/* 8. MULTI-LANE ROAD NETWORK CASING & PAVEMENT */}
          {roads.map(road => {
            const src = junctionMap.get(road.sourceJunctionId);
            const tgt = junctionMap.get(road.targetJunctionId);
            if (!src || !tgt) return null;

            const isSelected = selectedLocationId === road.id;
            const isClosed = road.isClosed || closedRoadIds.includes(road.id);
            const isAmbulanceCorridor = ambulancePathRoadIds.includes(road.id);
            const isBypassRoad = road.id === 'R_Bypass_C' || road.id === 'R13' || road.id === 'RB_B_C_1';
            const strokeColor = getRoadColor(road);
            const strokeWidth = getRoadWidth(road);
            const isExpressway = strokeWidth >= 12;

            const midX = (src.position.x + tgt.position.x) / 2;
            const midY = (src.position.y + tgt.position.y) / 2;

            return (
              <g
                key={road.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectLocation(isSelected ? null : road.id);
                }}
                style={{ cursor: 'pointer' }}
              >
                {/* Hit Box */}
                <line
                  x1={src.position.x}
                  y1={src.position.y}
                  x2={tgt.position.x}
                  y2={tgt.position.y}
                  stroke="transparent"
                  strokeWidth={strokeWidth + 16}
                />

                {/* Road Casing / Border */}
                <line
                  x1={src.position.x}
                  y1={src.position.y}
                  x2={tgt.position.x}
                  y2={tgt.position.y}
                  stroke={isClosed ? '#991b1b' : mapLayerMode === 'satellite' ? '#1e293b' : '#cbd5e1'}
                  strokeWidth={strokeWidth + 3.5}
                  strokeLinecap="round"
                />

                {/* Glowing Ambulance Path Underlay */}
                {isAmbulanceCorridor && (
                  <line
                    x1={src.position.x}
                    y1={src.position.y}
                    x2={tgt.position.x}
                    y2={tgt.position.y}
                    stroke="#0284c7"
                    strokeWidth={strokeWidth + 6}
                    strokeOpacity={0.5}
                    filter="url(#shadow-ambulance-glow)"
                  />
                )}

                {/* Main Road Surface */}
                <line
                  x1={src.position.x}
                  y1={src.position.y}
                  x2={tgt.position.x}
                  y2={tgt.position.y}
                  stroke={isClosed ? 'url(#roadblock-stripes)' : strokeColor}
                  strokeWidth={strokeWidth}
                  strokeOpacity={isSelected ? 1.0 : (isClosed ? 0.9 : 0.95)}
                  strokeLinecap="round"
                />

                {/* Road Center Median / Yellow Divider Line on Expressways */}
                {isExpressway && !isClosed && (
                  <line
                    x1={src.position.x}
                    y1={src.position.y}
                    x2={tgt.position.x}
                    y2={tgt.position.y}
                    stroke="#fbbf24"
                    strokeWidth="1.2"
                    strokeDasharray="5 3"
                    strokeOpacity="0.8"
                  />
                )}

                {/* Roadblock Warning Barriers at Junction Entrances when closed */}
                {isClosed && (
                  <g>
                    <g transform={`translate(${src.position.x + (tgt.position.x - src.position.x) * 0.15}, ${src.position.y + (tgt.position.y - src.position.y) * 0.15})`}>
                      <circle r="7" fill="#dc2626" stroke="#ffffff" strokeWidth="1.5" />
                      <text x="0" y="3" fontSize="8" fill="#ffffff" fontWeight="900" textAnchor="middle">⛔</text>
                    </g>
                    <g transform={`translate(${src.position.x + (tgt.position.x - src.position.x) * 0.85}, ${src.position.y + (tgt.position.y - src.position.y) * 0.85})`}>
                      <circle r="7" fill="#dc2626" stroke="#ffffff" strokeWidth="1.5" />
                      <text x="0" y="3" fontSize="8" fill="#ffffff" fontWeight="900" textAnchor="middle">⛔</text>
                    </g>
                  </g>
                )}

                {/* Visual Pulsing Flow Wave along South Bypass when Optimization is active */}
                {isOptimized && isBypassRoad && !isClosed && (
                  <line
                    x1={src.position.x}
                    y1={src.position.y}
                    x2={tgt.position.x}
                    y2={tgt.position.y}
                    stroke="#38bdf8"
                    strokeWidth={strokeWidth + 1}
                    strokeDasharray="6 6"
                    strokeOpacity="0.8"
                  />
                )}

                {/* Highway Shield / Corridor Badge */}
                {showRoadLabels && (isClosed || road.id === 'R17' || road.id === 'R_Bypass_C' || isSelected || isAmbulanceCorridor) && (
                  <g transform={`translate(${midX}, ${midY - 8})`}>
                    <rect
                      x={isClosed ? "-52" : "-38"}
                      y="-10"
                      width={isClosed ? "104" : "76"}
                      height="18"
                      rx="3"
                      fill={isClosed ? "#dc2626" : mapLayerMode === 'satellite' ? '#1e293b' : '#ffffff'}
                      stroke={isClosed ? "#ffffff" : strokeColor}
                      strokeWidth="1.5"
                      filter="url(#map-shadow-soft)"
                    />
                    <text
                      x="0"
                      y="2.5"
                      fill="#ffffff"
                      fontSize="9"
                      fontWeight="800"
                      fontFamily="Fira Code, monospace"
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      {isClosed ? `⛔ ${road.id} CLOSED` : `${road.id} (${Math.round(road.utilizationRatio * 100)}%)`}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 9. PEDESTRIAN ZEBRA CROSSINGS & DIRECTIONAL TRAFFIC SIGNALS */}
          {showSignals && approachSignalsList.map(sigDef => {
            const src = junctionMap.get(sigDef.fromJunctionId);
            const tgt = junctionMap.get(sigDef.toJunctionId);
            if (!src || !tgt) return null;

            const isApproachClosed = closedRoadSet.has(`${sigDef.fromJunctionId}->${sigDef.toJunctionId}`) || closedRoadSet.has(`${sigDef.toJunctionId}->${sigDef.fromJunctionId}`);
            const sigState = getApproachSignalState(src, tgt, clockSecondsRef.current);

            return (
              <g key={sigDef.id} style={{ pointerEvents: 'none' }}>
                <line
                  x1={sigDef.barX1}
                  y1={sigDef.barY1}
                  x2={sigDef.barX2}
                  y2={sigDef.barY2}
                  stroke={isApproachClosed ? "#dc2626" : "#ffffff"}
                  strokeWidth={isApproachClosed ? "3.5" : "2.5"}
                  strokeOpacity="0.95"
                />

                <g transform={`translate(${sigDef.headX - 6}, ${sigDef.headY - 6})`}>
                  <rect
                    x="0"
                    y="0"
                    width="12"
                    height="12"
                    rx="3"
                    fill="#0f172a"
                    stroke={sigState.color}
                    strokeWidth="1.5"
                    filter="url(#map-shadow-soft)"
                  />
                  <circle
                    cx="6"
                    cy="6"
                    r="4"
                    fill={sigState.color}
                  />
                  {sigState.state === 'ambulance_override' ? (
                    <text x="6" y="8.5" fontSize="7" fill="#ffffff" fontWeight="900" textAnchor="middle">⚡</text>
                  ) : isApproachClosed ? (
                    <text x="6" y="8.5" fontSize="6.5" fill="#ffffff" fontWeight="900" textAnchor="middle">✕</text>
                  ) : null}
                </g>
              </g>
            );
          })}

          {/* 10. LIVE SMOOTH MOVING VEHICLES */}
          {showVehicles && activeVehiclesToRender.map((veh) => {
            const maxLeg = Math.max(0, veh.waypoints.length - 2);
            const safeLegIndex = Math.min(maxLeg, Math.max(0, veh.waypointIndex));
            const fromNodeId = veh.waypoints[safeLegIndex];
            const toNodeId = veh.waypoints[safeLegIndex + 1];

            const src = junctionMap.get(fromNodeId);
            const tgt = junctionMap.get(toNodeId);
            if (!src || !tgt) return null;

            const dx = tgt.position.x - src.position.x;
            const dy = tgt.position.y - src.position.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const normX = dx / len;
            const normY = dy / len;
            const perpX = -normY;
            const perpY = normX;

            const isAmbulance = veh.type === 'ambulance';
            const isStoppedAtRed = veh.isStoppedAtRed;

            const clampedProgress = Math.max(0.0, Math.min(1.0, veh.progress));
            let curX = src.position.x + dx * clampedProgress;
            let curY = src.position.y + dy * clampedProgress;

            if (veh.laneOffset) {
              curX += perpX * veh.laneOffset;
              curY += perpY * veh.laneOffset;
            }

            const isVehicleSelected = selectedVehicleId === veh.id;

            return (
              <g
                key={veh.id}
                transform={`translate(${curX}, ${curY})`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedVehicleId(isVehicleSelected ? null : veh.id);
                }}
                style={{ cursor: 'pointer', pointerEvents: 'auto' }}
              >
                {isVehicleSelected && (
                  <circle r="16" fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="4 2" />
                )}

                {isStoppedAtRed && (
                  <circle cx="-5" cy="-6" r="3.5" fill="#dc2626" />
                )}

                {isAmbulance ? (
                  <g filter="url(#shadow-ambulance-glow)">
                    <circle r="14" fill="#ef4444" fillOpacity={0.35} />
                    <circle r="9" fill="#ffffff" stroke="#dc2626" strokeWidth="2" />
                    <text x="0" y="4" fontSize="14" textAnchor="middle" dominantBaseline="middle">
                      🚑
                    </text>
                  </g>
                ) : veh.type === 'freight' ? (
                  <g filter="url(#map-shadow-soft)">
                    <text x="0" y="3" fontSize="12" textAnchor="middle" dominantBaseline="middle">
                      🚚
                    </text>
                  </g>
                ) : veh.type === 'transit' ? (
                  <g filter="url(#map-shadow-soft)">
                    <text x="0" y="3" fontSize="12" textAnchor="middle" dominantBaseline="middle">
                      🚎
                    </text>
                  </g>
                ) : (
                  <g filter="url(#map-shadow-soft)">
                    <text x="0" y="3" fontSize="11" textAnchor="middle" dominantBaseline="middle">
                      🚗
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 11. JUNCTION NODES & TRAFFIC LIGHT HUBS */}
          {junctions.map(junction => {
            const isSelected = selectedLocationId === junction.id;
            const isAmbulanceTarget = (ambulanceTargetJunctionId || 'J8') === junction.id;
            const sig = getNodeDisplayStatus(junction, clockSecondsRef.current);

            return (
              <g
                key={junction.id}
                transform={`translate(${junction.position.x}, ${junction.position.y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectLocation(isSelected ? null : junction.id);
                }}
                style={{ cursor: 'pointer' }}
              >
                <circle
                  r={isSelected ? 16 : junction.isBottleneck ? 13 : 10}
                  fill={sig.color}
                  fillOpacity={isSelected ? 0.35 : sig.state === 'ambulance_override' ? 0.35 : 0.15}
                  stroke={sig.color}
                  strokeWidth={sig.state === 'ambulance_override' ? 2.5 : isSelected ? 2 : 1.5}
                />

                <circle
                  r={junction.isBottleneck ? 6 : 4.5}
                  fill={junction.signalized ? sig.color : '#64748b'}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  filter="url(#map-shadow-soft)"
                />

                <text
                  y={junction.position.y > 650 ? -14 : 18}
                  fill={mapLayerMode === 'satellite' ? '#f1f5f9' : '#1e293b'}
                  fontSize="10"
                  fontWeight="800"
                  fontFamily="Fira Code, monospace"
                  textAnchor="middle"
                  style={{ pointerEvents: 'none' }}
                >
                  {junction.id}
                </text>

                {junction.isBottleneck && (
                  <g transform="translate(8, -14)">
                    <rect x="-3" y="-3" width="14" height="13" rx="3" fill="#fee2e2" stroke="#dc2626" strokeWidth="1" />
                    <text x="4" y="7.5" fill="#dc2626" fontSize="8.5" fontWeight="900" textAnchor="middle">!</text>
                  </g>
                )}

                {isAmbulanceTarget && (
                  <g transform="translate(0, -22)">
                    <text x="0" y="4" fontSize="16" textAnchor="middle">🏥</text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 12. NAGPUR COLLEGES & INSTITUTES LAYER (VNIT, IIIT, AIIMS, RTMNU, etc.) */}
          {showColleges && NAGPUR_COLLEGES.map(col => (
            <g
              key={col.id}
              transform={`translate(${col.x}, ${col.y})`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedEntityInfo({
                  title: col.name,
                  subtitle: `${col.shortName} • ${col.zone}`,
                  category: col.type.toUpperCase(),
                  description: col.description,
                  icon: '🎓'
                });
              }}
              style={{ cursor: 'pointer' }}
            >
              {/* Campus Indicator Ring */}
              <circle r="14" fill={col.type === 'medical_college' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.18)'} stroke={col.type === 'medical_college' ? '#dc2626' : '#059669'} strokeWidth="1.5" strokeDasharray="3 2" />
              <circle r="10" fill="#ffffff" filter="url(#poi-pin-shadow)" />
              <text x="0" y="3.5" fontSize="11" textAnchor="middle" dominantBaseline="middle">
                {col.type === 'medical_college' ? '🏥' : '🎓'}
              </text>
              <text
                x="0"
                y="-18"
                fill={mapLayerMode === 'satellite' ? '#6ee7b7' : '#047857'}
                fontSize="8"
                fontWeight="800"
                textAnchor="middle"
                style={{ pointerEvents: 'none' }}
              >
                {col.shortName}
              </text>
            </g>
          ))}

          {/* 13. NAGPUR ICONIC LANDMARKS (Zero Mile, Deekshabhoomi, Station, Fort) */}
          {showLandmarks && NAGPUR_LANDMARKS.map(poi => (
            <g
              key={poi.id}
              transform={`translate(${poi.x}, ${poi.y})`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedEntityInfo({
                  title: poi.name,
                  subtitle: poi.zone,
                  category: poi.category.toUpperCase(),
                  description: poi.description,
                  icon: poi.icon
                });
              }}
              style={{ cursor: 'pointer' }}
            >
              <g filter="url(#poi-pin-shadow)">
                <circle r="12" fill={mapLayerMode === 'satellite' ? '#17233f' : '#ffffff'} stroke="#0284c7" strokeWidth="1.5" />
                <text x="0" y="4" fontSize="12" textAnchor="middle" dominantBaseline="middle">
                  {poi.icon}
                </text>
              </g>
              {mapLayerMode === 'streets' && (
                <text
                  x="0"
                  y="20"
                  fill="#0369a1"
                  fontSize="8.5"
                  fontWeight="800"
                  textAnchor="middle"
                  style={{ pointerEvents: 'none' }}
                >
                  {poi.name.split('(')[0]}
                </text>
              )}
            </g>
          ))}
        </svg>

        {/* Floating Compass Rose (Top Right) */}
        <div style={{
          position: 'absolute',
          top: 14,
          right: 14,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          zIndex: 20
        }}>
          <button
            onClick={handleResetView}
            className="map-control-btn"
            title="Reset North Orientation"
            style={{ width: 38, height: 38, borderRadius: '50%' }}
          >
            <Compass size={20} color="#0284c7" />
          </button>
        </div>

        {/* Floating Map View Controls Widget (Bottom Left) */}
        <div style={{
          position: 'absolute',
          bottom: 16,
          left: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          zIndex: 20
        }}>
          <div style={{
            background: mapLayerMode === 'satellite' ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.95)',
            backdropFilter: 'blur(6px)',
            border: `1px solid ${mapLayerMode === 'satellite' ? 'rgba(255, 255, 255, 0.15)' : 'var(--border-strong)'}`,
            borderRadius: 8,
            padding: 4,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
          }}>
            <button className="map-control-btn" onClick={handleZoomIn} title="Zoom In (+)">
              <ZoomIn size={16} />
            </button>
            <button className="map-control-btn" onClick={handleZoomOut} title="Zoom Out (-)">
              <ZoomOut size={16} />
            </button>
            <button className="map-control-btn" onClick={handleCenterZeroMile} title="Center on Zero Mile Nagpur">
              <Crosshair size={16} />
            </button>
            <button className="map-control-btn" onClick={handleResetView} title="Fit Entire City Network">
              <RotateCcw size={16} />
            </button>
          </div>

          {/* Dynamic Map Metric Scale Bar & GPS Readout */}
          <div style={{
            background: mapLayerMode === 'satellite' ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)',
            border: `1px solid ${mapLayerMode === 'satellite' ? 'rgba(255, 255, 255, 0.15)' : 'var(--border-strong)'}`,
            borderRadius: 6,
            padding: '4px 8px',
            fontSize: 10,
            fontFamily: 'monospace',
            color: mapLayerMode === 'satellite' ? '#94a3b8' : '#475569',
            display: 'flex',
            flexDirection: 'column',
            gap: 3
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span>21.1458° N, 79.0882° E</span>
              <span style={{ fontWeight: 800, color: '#0284c7' }}>{(zoom * 14).toFixed(1)}z</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 50, height: 3, background: '#0284c7', borderLeft: '1px solid #000', borderRight: '1px solid #000' }} />
              <span>{scaleBarMeters} m</span>
            </div>
          </div>
        </div>

        {/* Mini Radar / Overview Map Widget (Bottom Right) */}
        <div style={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          width: 140,
          height: 100,
          background: mapLayerMode === 'satellite' ? '#0f172a' : '#ffffff',
          border: `1px solid ${mapLayerMode === 'satellite' ? 'rgba(255, 255, 255, 0.2)' : 'var(--border-strong)'}`,
          borderRadius: 8,
          boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
          overflow: 'hidden',
          zIndex: 20
        }}>
          <div style={{
            background: mapLayerMode === 'satellite' ? '#1e293b' : '#f1f5f9',
            padding: '2px 6px',
            fontSize: 8.5,
            fontWeight: 800,
            color: '#0284c7',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>RADAR VIEW</span>
            <span className="radar-glow" style={{ width: 6, height: 6, borderRadius: '50%', background: '#059669' }} />
          </div>
          <svg viewBox="0 0 1000 800" style={{ width: '100%', height: 'calc(100% - 16px)', background: mapLayerMode === 'satellite' ? '#090e1a' : '#f8fafc' }}>
            {roads.map(r => {
              const src = junctionMap.get(r.sourceJunctionId);
              const tgt = junctionMap.get(r.targetJunctionId);
              if (!src || !tgt) return null;
              return (
                <line
                  key={r.id}
                  x1={src.position.x}
                  y1={src.position.y}
                  x2={tgt.position.x}
                  y2={tgt.position.y}
                  stroke={getRoadColor(r)}
                  strokeWidth="6"
                />
              );
            })}
            <rect
              x={500 - (500 / zoom) - (pan.x / zoom)}
              y={400 - (400 / zoom) - (pan.y / zoom)}
              width={1000 / zoom}
              height={800 / zoom}
              fill="rgba(2, 132, 199, 0.15)"
              stroke="#0284c7"
              strokeWidth="4"
              strokeDasharray="8 4"
            />
          </svg>
        </div>

        {/* Google Maps Style Inspector Card (When road, junction, or college is selected) */}
        {(selectedRoad || selectedJunction || selectedEntityInfo) && (
          <div style={{
            position: 'absolute',
            top: 14,
            right: 60,
            width: 320,
            background: mapLayerMode === 'satellite' ? 'rgba(15, 23, 42, 0.96)' : '#ffffff',
            backdropFilter: 'blur(10px)',
            border: `1px solid ${mapLayerMode === 'satellite' ? 'rgba(255, 255, 255, 0.15)' : 'var(--border-strong)'}`,
            borderRadius: 8,
            padding: 16,
            boxShadow: '0 8px 30px rgba(0,0,0,0.18)',
            zIndex: 35,
            color: mapLayerMode === 'satellite' ? '#f1f5f9' : '#0f172a'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {selectedRoad ? 'ROAD CORRIDOR TELEMETRY' : selectedJunction ? 'SMART SIGNAL HUB' : 'DIRECTORY DETAILS'}
              </span>
              <button
                onClick={() => {
                  onSelectLocation(null);
                  setSelectedEntityInfo(null);
                }}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
              >
                <X size={15} />
              </button>
            </div>

            {/* Selected Road Details */}
            {selectedRoad && (() => {
              const isRoadClosed = selectedRoad.isClosed || closedRoadIds.includes(selectedRoad.id);
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 14, fontWeight: 800 }}>{selectedRoad.name}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    ID: <code className="font-mono">{selectedRoad.id}</code> | {selectedRoad.lanes} Lanes | Cap {selectedRoad.capacityVph} vph
                  </div>
                  
                  <div style={{ height: 1, background: 'var(--border-subtle)', margin: '4px 0' }} />

                  <div className="telemetry-row">
                    <span>Corridor Status:</span>
                    <span style={{ color: isRoadClosed ? '#dc2626' : '#059669', fontWeight: 800 }}>
                      {isRoadClosed ? '⛔ CLOSED / BARRICADED' : '🟢 OPEN (FLOWING)'}
                    </span>
                  </div>

                  <div className="telemetry-row">
                    <span>Capacity Utilization:</span>
                    <span style={{ color: getRoadColor(selectedRoad), fontWeight: 800 }}>
                      {isRoadClosed ? '0% (Blocked)' : `${Math.round(selectedRoad.utilizationRatio * 100)}%`}
                    </span>
                  </div>
                  <div className="telemetry-row">
                    <span>Current Inflow:</span>
                    <span>{isRoadClosed ? '0 vph (Detoured)' : `${selectedRoad.currentVolumeVph} vph`}</span>
                  </div>
                  <div className="telemetry-row">
                    <span>Average Speed:</span>
                    <span style={{ fontWeight: 700 }}>
                      {isRoadClosed ? '0 km/h (Halted)' : `${selectedRoad.currentSpeedKmh} km/h (Limit: ${selectedRoad.freeFlowSpeedKmh} km/h)`}
                    </span>
                  </div>

                  {/* 1-Click Road Closure / Reopen Button */}
                  {onToggleRoadClosure && (
                    <button
                      onClick={() => onToggleRoadClosure(selectedRoad.id)}
                      style={{
                        marginTop: 10,
                        padding: '7px 12px',
                        borderRadius: 5,
                        border: 'none',
                        background: isRoadClosed ? '#059669' : '#dc2626',
                        color: '#ffffff',
                        fontWeight: 800,
                        fontSize: 11,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
                      }}
                    >
                      {isRoadClosed ? <CheckCircle2 size={14} /> : <Ban size={14} />}
                      <span>{isRoadClosed ? 'REOPEN ROAD CORRIDOR' : 'CLOSE ROAD CORRIDOR'}</span>
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Selected Junction Details */}
            {selectedJunction && (() => {
              const sig = getNodeDisplayStatus(selectedJunction, clockSecondsRef.current);
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 14, fontWeight: 800 }}>{selectedJunction.name}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    ID: <code className="font-mono">{selectedJunction.id}</code> | Code: {selectedJunction.shortCode} | Zone: {selectedJunction.jurisdictionId.replace('jur_', '')}
                  </div>

                  <div style={{ height: 1, background: 'var(--border-subtle)', margin: '4px 0' }} />

                  <div className="telemetry-row">
                    <span>Live Signal Phase:</span>
                    <span style={{ color: sig.color, fontWeight: 800, background: sig.badgeBg, padding: '1px 6px', borderRadius: 3 }}>
                      {sig.label}
                    </span>
                  </div>
                  <div className="telemetry-row">
                    <span>Webster Signal Delay:</span>
                    <span style={{ color: selectedJunction.currentDelaySeconds > 40 ? '#dc2626' : '#059669', fontWeight: 700 }}>
                      {selectedJunction.currentDelaySeconds} sec
                    </span>
                  </div>
                  <div className="telemetry-row">
                    <span>Queued Approach Vehicles:</span>
                    <span>{selectedJunction.queueCount} vehicles</span>
                  </div>
                  <div className="telemetry-row">
                    <span>Cycle Duration:</span>
                    <span>{selectedJunction.signalCycleSeconds} sec</span>
                  </div>
                </div>
              );
            })()}

            {/* Selected Landmark / College / POI Details */}
            {selectedEntityInfo && !selectedRoad && !selectedJunction && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{selectedEntityInfo.icon}</span>
                  <span>{selectedEntityInfo.title}</span>
                </div>
                <div style={{ fontSize: 11, color: '#0284c7', fontWeight: 700 }}>
                  {selectedEntityInfo.subtitle}
                </div>
                <p style={{ fontSize: 12, color: mapLayerMode === 'satellite' ? '#cbd5e1' : '#475569', lineHeight: 1.4, marginTop: 4 }}>
                  {selectedEntityInfo.description}
                </p>
              </div>
            )}
          </div>
        )}

      </div>

      {/* FULL MAP SYMBOLS & SIGNAL LEGEND MODAL */}
      {showFullLegend && (
        <div className="modal-overlay" onClick={() => setShowFullLegend(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 660 }}>
            <div className="section-header" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-strong)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#0284c7' }}>
                <HelpCircle size={18} />
                <span>NAGPUR DIGITAL TWIN MAP CARTOGRAPHY & SIGNAL LEGEND</span>
              </div>
              <button
                onClick={() => setShowFullLegend(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8, textTransform: 'uppercase' }}>
                  1. Real-Time Dynamic Traffic Signal Light States
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 10px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#059669' }} />
                    <span><strong>Green Light (🟢):</strong> Active flow phase</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 10px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#d97706' }} />
                    <span><strong>Yellow Light (🟡):</strong> Clearance & rain safety</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 10px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#dc2626' }} />
                    <span><strong>Red Light (🔴):</strong> Metered hold / Closed road</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 10px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#0284c7' }} />
                    <span><strong>Ambulance Preempt (⚡):</strong> 100% Green Priority</span>
                  </div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8, textTransform: 'uppercase' }}>
                  2. Transit & Geography Map Layers
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 10px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <span style={{ width: 14, height: 4, background: '#06b6d4', borderRadius: 2 }} />
                    <span><strong>Nagpur Metro Aqua Line:</strong> East-West Line</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 10px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <span style={{ width: 14, height: 4, background: '#f97316', borderRadius: 2 }} />
                    <span><strong>Nagpur Metro Orange Line:</strong> North-South Line</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 10px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <span style={{ width: 14, height: 4, background: '#bae6fd', borderRadius: 2 }} />
                    <span><strong>Water Bodies:</strong> Futala, Ambazari, Gandhisagar</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 10px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <span style={{ width: 14, height: 4, background: '#dcfce7', borderRadius: 2 }} />
                    <span><strong>Urban Parks:</strong> Maharajbagh Zoo & Forests</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowFullLegend(false)}
                className="playback-btn primary"
                style={{ width: '100%', justifyContent: 'center', padding: '10px 0', marginTop: 8 }}
              >
                CLOSE MAP LEGEND
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DigitalTwinMap;
