/* ==========================================================================
   Hydro Turbine Thread-Winding — Phase 1 to Phase 17
   ==========================================================================
   Pure vanilla HTML5 Canvas 2D implementation.
   Sections:
     1. Configuration & Color Palette
     2. Viewport, Game State, Turbine, Bobbin, Spool, Thread & Tension Data
     3. Initialization & Event Listeners
     4. Canvas Resize & Logical Coordinate System
     5. Player Interaction, Mouse Tracking, Bobbin Collision & Winding (Phases 3, 6, 8, 10)
     6. Main Game Loop & Delta Time
     7. Update Logic, Turbine Torque/Rotation, Tension, Fog & Surges (Phases 9, 11, 12, 14, 15)
     8. Render Pipeline, Environment, Turbine, Bobbin, Thread, Fog & Cursor Drawing (Phase 14)
     9. HUD Display Synchronization
    10. Bootstrapping
   ========================================================================== */

"use strict";

/* ==========================================================================
   1. Configuration & Color Palette
   ========================================================================== */

const GAME_CONFIG = {
  logicalWidth: 1280,
  logicalHeight: 720,
  maxDeltaTime: 0.05, // Clamp dt (seconds) to avoid jumps after tab switch
  maxDevicePixelRatio: 2,
  waterLevelY: 568,
  turbineCenterX: 640,
  turbineCenterY: 318,
  // Phase 11 & Phase 12 turbine rotation and torque settings
  turbine: {
    centerX: 640,
    centerY: 318,
    baseRotationSpeed: 0.45, // Steady clockwise baseline rotation (radians/sec)
    direction: 1, // 1 = clockwise, -1 = counterclockwise
    maxReverseTorque: 1.0,
    maxBackspinSpeed: 0.55,
    torqueResponseRate: 4.5,
    torqueRecoveryRate: 0.35
  },
  // Phase 15 deterministic reverse-torque surge schedule; strength is torque units/sec.
  torqueSurges: {
    enabled: true,
    strength: 0.85,
    duration: 2.4,
    recoveryPeriod: 4,
    timeBetweenPossibleSurges: 22,
    initialDelay: 8
  },
  moteCount: 34,
  bubbleCount: 18,
  clickPulseDuration: 0.45, // Short-lived click pulse duration (seconds)
  clickPulseMaxRadius: 34,
  visualEffects: {
    maxParticles: 48,
    windingParticleCount: 4,
    completionParticleCount: 14,
    windingParticleLifetime: 0.42,
    completionParticleLifetime: 0.82
  },
  statusHoldDuration: 1.25, // Hold transient status messages briefly before returning
  audio: {
    masterVolume: 0.22,
    invalidMovementCooldownMs: 180
  },
  bobbinPointCount: 8,
  bobbinPointOrbitRadius: 46,
  bobbinPointHitRadius: 12,
  windingMaxBoundaryRadius: 112,
  windingMinBoundaryRadius: 16,
  threadPreviewSmoothingRate: 24,
  levels: [
    {
      id: "level-01",
      label: "LEVEL 01",
      difficulty: "BEGINNER",
      objectiveId: "beginner-seam",
      timerSeconds: 120,
      spoolCapacity: 200,
      startingThread: 168
    },
    {
      id: "level-02",
      label: "LEVEL 02",
      difficulty: "BEGINNER",
      objectiveId: "intermediate-seam",
      timerSeconds: 105,
      spoolCapacity: 160,
      startingThread: 160
    },
    {
      id: "level-03",
      label: "LEVEL 03",
      difficulty: "EASY",
      objectiveId: "advanced-seam",
      timerSeconds: 90,
      spoolCapacity: 120,
      startingThread: 120
    },
    {
      id: "level-04",
      label: "LEVEL 04",
      difficulty: "EASY",
      objectiveId: "easy-circuit-seam",
      timerSeconds: 85,
      spoolCapacity: 105,
      startingThread: 87
    },
    {
      id: "level-05",
      label: "LEVEL 05",
      difficulty: "INTERMEDIATE",
      objectiveId: "intermediate-reverse-seam",
      timerSeconds: 80,
      spoolCapacity: 115,
      startingThread: 93
    },
    {
      id: "level-06",
      label: "LEVEL 06",
      difficulty: "INTERMEDIATE",
      objectiveId: "intermediate-return-seam",
      timerSeconds: 75,
      spoolCapacity: 120,
      startingThread: 98
    },
    {
      id: "level-07",
      label: "LEVEL 07",
      difficulty: "HARD",
      objectiveId: "hard-reversal-seam",
      timerSeconds: 70,
      spoolCapacity: 125,
      startingThread: 103
    },
    {
      id: "level-08",
      label: "LEVEL 08",
      difficulty: "HARD",
      objectiveId: "hard-multi-run-seam",
      timerSeconds: 65,
      spoolCapacity: 130,
      startingThread: 108
    },
    {
      id: "level-09",
      label: "LEVEL 09",
      difficulty: "ADVANCED",
      objectiveId: "advanced-double-route-seam",
      timerSeconds: 60,
      spoolCapacity: 135,
      startingThread: 113
    },
    {
      id: "level-10",
      label: "LEVEL 10",
      difficulty: "ADVANCED",
      objectiveId: "advanced-three-run-seam",
      timerSeconds: 55,
      spoolCapacity: 150,
      startingThread: 124
    }
  ],
  // Phase 16 ordered seam objectives; patterns reference stable bobbin point IDs.
  objectives: {
    enabled: true,
    feedbackDuration: 1.4,
    initialObjectiveId: "beginner-seam",
    patterns: [
      {
        id: "beginner-seam",
        title: "BEGINNER SEAM PATTERN",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5",
          "bobbin-pt-6",
          "bobbin-pt-7",
          "bobbin-pt-8"
        ]
      },
      {
        id: "intermediate-seam",
        title: "INTERMEDIATE SEAM PATTERN",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-8",
          "bobbin-pt-7",
          "bobbin-pt-6",
          "bobbin-pt-5",
          "bobbin-pt-4",
          "bobbin-pt-3",
          "bobbin-pt-2"
        ]
      },
      {
        id: "advanced-seam",
        title: "ADVANCED SEAM PATTERN",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5",
          "bobbin-pt-6",
          "bobbin-pt-7",
          "bobbin-pt-8",
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4"
        ]
      },
      {
        id: "easy-circuit-seam",
        title: "EASY EXTENDED CIRCUIT",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5",
          "bobbin-pt-6",
          "bobbin-pt-7",
          "bobbin-pt-8",
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5"
        ]
      },
      {
        id: "intermediate-reverse-seam",
        title: "INTERMEDIATE REVERSE CIRCUIT",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-8",
          "bobbin-pt-7",
          "bobbin-pt-6",
          "bobbin-pt-5",
          "bobbin-pt-4",
          "bobbin-pt-3",
          "bobbin-pt-2",
          "bobbin-pt-1",
          "bobbin-pt-8",
          "bobbin-pt-7",
          "bobbin-pt-6",
          "bobbin-pt-5",
          "bobbin-pt-4"
        ]
      },
      {
        id: "intermediate-return-seam",
        title: "INTERMEDIATE RETURN ROUTE",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-2",
          "bobbin-pt-1",
          "bobbin-pt-8",
          "bobbin-pt-7",
          "bobbin-pt-6",
          "bobbin-pt-7",
          "bobbin-pt-8",
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5"
        ]
      },
      {
        id: "hard-reversal-seam",
        title: "HARD CIRCUIT REVERSAL",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-8",
          "bobbin-pt-7",
          "bobbin-pt-6",
          "bobbin-pt-5",
          "bobbin-pt-4",
          "bobbin-pt-3",
          "bobbin-pt-2",
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5",
          "bobbin-pt-6",
          "bobbin-pt-7",
          "bobbin-pt-8"
        ]
      },
      {
        id: "hard-multi-run-seam",
        title: "HARD MULTI-RUN CIRCUIT",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-3",
          "bobbin-pt-2",
          "bobbin-pt-1",
          "bobbin-pt-8",
          "bobbin-pt-7",
          "bobbin-pt-6",
          "bobbin-pt-7",
          "bobbin-pt-8",
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5"
        ]
      },
      {
        id: "advanced-double-route-seam",
        title: "ADVANCED DOUBLE ROUTE",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-8",
          "bobbin-pt-7",
          "bobbin-pt-6",
          "bobbin-pt-5",
          "bobbin-pt-4",
          "bobbin-pt-3",
          "bobbin-pt-2",
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5",
          "bobbin-pt-6",
          "bobbin-pt-7",
          "bobbin-pt-8",
          "bobbin-pt-1",
          "bobbin-pt-8"
        ]
      },
      {
        id: "advanced-three-run-seam",
        title: "ADVANCED THREE-RUN CIRCUIT",
        requiredPattern: [
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4",
          "bobbin-pt-5",
          "bobbin-pt-6",
          "bobbin-pt-7",
          "bobbin-pt-8",
          "bobbin-pt-1",
          "bobbin-pt-8",
          "bobbin-pt-7",
          "bobbin-pt-6",
          "bobbin-pt-5",
          "bobbin-pt-4",
          "bobbin-pt-3",
          "bobbin-pt-2",
          "bobbin-pt-1",
          "bobbin-pt-2",
          "bobbin-pt-3",
          "bobbin-pt-4"
        ]
      }
    ]
  },
  // Phase 17 centralized additive scoring values
  scoring: {
    enabled: true,
    initialScore: 0,
    minimumScore: 0,
    maximumScore: Number.MAX_SAFE_INTEGER,
    correctPositionPoints: 100,
    normalTensionPoints: 25,
    excessiveTensionPenalty: 20,
    invalidAttemptPenalty: 30,
    completionBonus: 500,
    efficientThreadBonus: 200,
    maxExtraThreadRatio: 0.25,
    timeBonus: 150
  },
  // Phase 9 thread tension system configuration
  tension: {
    baseline: 38,
    min: 0,
    max: 100,
    lowMax: 29,
    highMin: 71,
    smoothingRate: 7.5,
    radialDeadzone: 14,
    radialSensitivity: 0.72,
    slackSensitivity: 0.85,
    stretchDeadzone: 42,
    stretchSensitivity: 0.55,
    invalidPullPenaltyStep: 14,
    invalidPullMaxPenalty: 36,
    invalidPullRecoveryRate: 24,
    invalidPullCooldown: 0.15
  },
  // Phase 10 spool thread consumption settings
  spool: {
    pixelsPerMeter: 6 // 1 spool meter per 6 logical pixels of wound arc
  },
  // Phase 13 dynamic thread visual behaviour settings
  threadDynamics: {
    lowTensionSag: 28,
    normalTensionSag: 15,
    highTensionSag: 2,
    sagSmoothingRate: 6.5,
    ambientSwayAmp: 1.1,
    backspinVibAmp: 2.8,
    backspinVibFreq: 28,
    vibSmoothingRate: 8.0
  },
  // Phase 14 drifting industrial fog system settings
  fog: {
    enabled: true,
    baseOpacity: 0.08,
    minOpacity: 0.06,
    maxOpacity: 0.45,
    opacitySmoothingRate: 2.5,
    driftSpeed: 18,
    minSpeed: 0,
    maxSpeed: 80,
    densityPulseRate: 0.14,
    bandCount: 7,
    topFadeY: 96,
    bottomFadeY: 616,
    interactionClearRadius: 110,
    targetFadeStartDist: 34,
    targetFadeFullDist: 92,
    minTargetVisibility: 0.22
  }
};

function validateCampaignConfiguration(config = GAME_CONFIG) {
  const invalid = (message) => {
    throw new Error(`Invalid campaign configuration: ${message}`);
  };

  if (!config || typeof config !== "object") {
    invalid("configuration must be an object.");
  }
  if (!Array.isArray(config.levels) || config.levels.length !== 10) {
    invalid("exactly 10 levels must be configured.");
  }
  if (
    config.bobbinPointCount !== 8 ||
    !config.objectives ||
    !Array.isArray(config.objectives.patterns)
  ) {
    invalid("the existing 8 bobbin points and objective patterns must be configured.");
  }

  const pointIds = new Set(
    Array.from(
      { length: config.bobbinPointCount },
      (_, index) => `bobbin-pt-${index + 1}`
    )
  );
  const patternsById = new Map();
  for (const pattern of config.objectives.patterns) {
    if (!pattern || typeof pattern.id !== "string" || pattern.id.trim() === "") {
      invalid("every objective must have a non-empty ID.");
    }
    if (patternsById.has(pattern.id)) {
      invalid(`duplicate objective ID "${pattern.id}".`);
    }
    if (!Array.isArray(pattern.requiredPattern) || pattern.requiredPattern.length === 0) {
      invalid(`objective "${pattern.id}" must have a non-empty pattern.`);
    }
    for (const pointId of pattern.requiredPattern) {
      if (typeof pointId !== "string" || !pointIds.has(pointId)) {
        invalid(`objective "${pattern.id}" references an unknown bobbin point.`);
      }
    }
    patternsById.set(pattern.id, pattern);
  }

  if (
    typeof config.objectives.initialObjectiveId !== "string" ||
    !patternsById.has(config.objectives.initialObjectiveId)
  ) {
    invalid("the initial objective reference does not exist.");
  }

  const expectedDifficulties = [
    "BEGINNER",
    "BEGINNER",
    "EASY",
    "EASY",
    "INTERMEDIATE",
    "INTERMEDIATE",
    "HARD",
    "HARD",
    "ADVANCED",
    "ADVANCED"
  ];
  const levelIds = new Set();
  const referencedObjectiveIds = new Set();
  for (let index = 0; index < config.levels.length; index++) {
    const level = config.levels[index];
    if (!level || typeof level.id !== "string" || level.id.trim() === "") {
      invalid(`level ${index + 1} must have a non-empty ID.`);
    }
    if (levelIds.has(level.id)) {
      invalid(`duplicate level ID "${level.id}".`);
    }
    levelIds.add(level.id);

    const expectedLabel = `LEVEL ${String(index + 1).padStart(2, "0")}`;
    if (level.label !== expectedLabel) {
      invalid(`level ${index + 1} must use label "${expectedLabel}".`);
    }
    if (level.difficulty !== expectedDifficulties[index]) {
      invalid(`level ${index + 1} has an incorrect difficulty group.`);
    }
    if (typeof level.objectiveId !== "string" || !patternsById.has(level.objectiveId)) {
      invalid(`level "${level.id}" references a missing objective.`);
    }
    if (referencedObjectiveIds.has(level.objectiveId)) {
      invalid(`objective "${level.objectiveId}" is assigned to more than one level.`);
    }
    referencedObjectiveIds.add(level.objectiveId);

    if (!Number.isFinite(level.timerSeconds) || level.timerSeconds <= 0) {
      invalid(`level "${level.id}" must have a positive finite timer.`);
    }
    if (!Number.isFinite(level.spoolCapacity) || level.spoolCapacity <= 0) {
      invalid(`level "${level.id}" must have a positive finite spool capacity.`);
    }
    if (
      !Number.isFinite(level.startingThread) ||
      level.startingThread <= 0 ||
      level.startingThread > level.spoolCapacity
    ) {
      invalid(`level "${level.id}" has an invalid starting thread amount.`);
    }
  }

  return true;
}

validateCampaignConfiguration();

const AUDIO_EFFECTS = {
  windingStart: [
    { frequency: 880, endFrequency: 560, duration: 0.05, waveform: "square", volume: 0.2 }
  ],
  acceptedPoint: [
    { frequency: 1320, endFrequency: 990, duration: 0.075, waveform: "triangle", volume: 0.2 }
  ],
  invalidMovement: [
    { frequency: 150, endFrequency: 82, duration: 0.14, waveform: "sine", volume: 0.28 }
  ],
  torqueSurge: [
    { frequency: 104, endFrequency: 56, duration: 0.24, waveform: "sawtooth", volume: 0.22 }
  ],
  objectiveCompletion: [
    { frequency: 660, endFrequency: 784, duration: 0.16, waveform: "triangle", volume: 0.22 },
    { frequency: 880, endFrequency: 1175, duration: 0.22, waveform: "triangle", volume: 0.18, delay: 0.09 }
  ],
  failure: [
    { frequency: 190, endFrequency: 72, duration: 0.28, waveform: "sawtooth", volume: 0.24 }
  ],
  levelTransition: [
    { frequency: 520, endFrequency: 760, duration: 0.14, waveform: "triangle", volume: 0.2 }
  ],
  victory: [
    { frequency: 523, endFrequency: 659, duration: 0.18, waveform: "triangle", volume: 0.2 },
    { frequency: 659, endFrequency: 784, duration: 0.2, waveform: "triangle", volume: 0.2, delay: 0.12 },
    { frequency: 784, endFrequency: 1047, duration: 0.28, waveform: "triangle", volume: 0.2, delay: 0.24 }
  ]
};

const PALETTE = {
  letterboxBg: "#04090f",
  wallTop: "#06101a",
  wallMid: "#0a1b2b",
  wallBottom: "#06131f",
  recessedWall: "#071420",
  steelDark: "#142230",
  steelMid: "#233648",
  steelLight: "#3b566e",
  steelHighlight: "#6789a3",
  steelEdge: "#83a9c4",
  tealDark: "#0b313d",
  tealMid: "#14596b",
  tealGlow: "#2db3c4",
  tealBright: "#6ce5f0",
  amberDim: "#5e4318",
  amberGlow: "#e2a23b",
  waterSurface: "#39a9b8",
  waterTop: "#0c3547",
  waterMid: "#072230",
  waterDeep: "#030e17"
};

const GAME_LIFECYCLE_STATES = Object.freeze({
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_TRANSITION: "LEVEL_TRANSITION",
  FAILED: "FAILED",
  ALL_LEVELS_COMPLETED: "ALL_LEVELS_COMPLETED"
});

/* ==========================================================================
   2. Viewport & Game State
   ========================================================================== */

const viewport = {
  canvas: null,
  ctx: null,
  cssWidth: 0,
  cssHeight: 0,
  dpr: 1,
  scale: 1,
  offsetX: 0,
  offsetY: 0
};

const gameState = {
  lifecycleState: GAME_LIFECYCLE_STATES.PLAYING,
  isRunning: false,
  lastTimestamp: 0,
  elapsedTime: 0,
  audio: {
    isMuted: true,
    isEnabling: false,
    context: null,
    masterGain: null,
    lastInvalidSoundAt: -Infinity,
    emittedEventKeys: new Set()
  },
  // Phase 11 & Phase 12 turbine rotation and torque state
  turbine: {
    x: 640,
    y: 318,
    rotationAngle: 0,
    rotationSpeed: 0.45,
    isRotating: true,
    rotationDirection: 1, // 1 = clockwise, -1 = counterclockwise
    angularVelocity: 0.45,
    reverseTorque: 0,
    targetVelocity: 0.45,
    isBackspinning: false
  },
  // Phase 15 event state for future HUD feedback
  torqueSurge: {
    enabled: true,
    phase: "waiting",
    phaseElapsed: 0,
    timeUntilNextSurge: GAME_CONFIG.torqueSurges.initialDelay,
    eventCount: 0,
    activeStrength: 0,
    lastStrength: 0
  },
  motes: [],
  bubbles: [],
  visualEffects: {
    particles: [],
    emittedEventKeys: new Set()
  },
  // Phase 2 placeholder HUD values (driven by gameplay in future phases)
  hud: {
    levelText: GAME_CONFIG.levels[0].label,
    objectiveText: "COMPLETE THE THREAD PATTERN",
    spoolRemaining: GAME_CONFIG.levels[0].startingThread,
    spoolCapacity: GAME_CONFIG.levels[0].spoolCapacity,
    timerSeconds: GAME_CONFIG.levels[0].timerSeconds,
    tensionPercent: 38,
    tensionLabel: "NORMAL",
    fogVisibilityPercent: 92,
    fogLabel: "CLEAR",
    statusText: "READY TO WIND",
    statusLed: "teal"
  },
  // Phase 3 & Phase 35 pointer / mouse interaction state
  interaction: {
    mouseX: 0,
    mouseY: 0,
    isInside: false,
    isMouseDown: false,
    activePointerId: null,
    activePointerType: null,
    state: "READY",
    lastClickX: null,
    lastClickY: null,
    lastClickTime: null,
    clickCount: 0,
    clickPulses: [],
    statusHoldTimer: 0
  },
  // Phase 5 preparation data structures (bobbin assembly & thread spool)
  bobbin: {
    x: 640,
    y: 512,
    radius: 44,
    drumRadius: 27,
    width: 132,
    rotation: 0,
    collisionRadius: 64,
    interactionPoints: {
      center: { x: 640, y: 512 },
      leftAnchor: { x: 586, y: 512 },
      rightAnchor: { x: 694, y: 512 },
      topAttach: { x: 640, y: 485 },
      bottomAttach: { x: 640, y: 539 }
    }
  },
  // Phase 6 reusable bobbin interaction points & collision state
  bobbinPoints: [],
  bobbinCollision: {
    isInsideBoundary: false,
    hoveredPointId: null,
    selectedPointId: null
  },
  spool: {
    x: 382,
    y: 444,
    radius: 34,
    width: 60,
    remainingThread: GAME_CONFIG.levels[0].startingThread,
    maxThread: GAME_CONFIG.levels[0].spoolCapacity,
    consumedThread: GAME_CONFIG.levels[0].spoolCapacity - GAME_CONFIG.levels[0].startingThread,
    isEmpty: false,
    collisionRadius: 42,
    threadExitPoint: {
      x: 416,
      y: 432
    }
  },
  // Phase 7 & Phase 13 thread system connecting spool exit point to bobbin
  thread: {
    startX: 0,
    startY: 0,
    endX: 0,
    endY: 0,
    points: [],
    color: "#5ce0ec",
    thickness: 2.6,
    isConnected: false,
    isVisible: true,
    targetPointId: "bobbin-pt-8",
    visual: {
      currentSag: 15,
      targetSag: 15,
      vibrationOffset: 0,
      vibrationPhase: 0,
      vibrationAmplitude: 0,
      tensionTone: "NORMAL"
    }
  },
  // Phase 8 player thread-winding state
  winding: {
    isWinding: false,
    direction: null, // "clockwise" | "counterclockwise" | null (locked during active drag)
    lastDirection: null,
    currentPointIndex: null,
    woundPoints: [], // Ordered sequence of wound bobbin point nodes
    hasAdvancedThisDrag: false,
    previewPoint: null, // Clamped pointer position used by gameplay
    visualPreviewPoint: null // Smoothed display-only endpoint for the live thread
  },
  // Phase 16 active objective progress and transient sequence feedback
  objective: {
    enabled: true,
    currentObjectiveId: null,
    title: "",
    requiredPattern: [],
    completedPatternPositions: [],
    remainingPositions: [],
    isComplete: false,
    lastAttempt: "none",
    lastAttemptPointId: null,
    feedbackTimer: 0,
    startedAtElapsed: 0,
    threadUsed: 0,
    startedWithTimerSeconds: 0
  },
  // Phase 19 current level and deferred transition state
  levelProgression: {
    currentLevelIndex: 0,
    currentLevelId: GAME_CONFIG.levels[0].id,
    transitionPending: false,
    allLevelsCompleted: false
  },
  // Phase 18 terminal failure state
  failure: {
    isFailed: false,
    hasTriggered: false,
    reason: null
  },
  // Phase 17 & 34E cumulative score, level snapshot, and one-time event keys
  score: {
    current: GAME_CONFIG.scoring.initialScore,
    scoreAtLevelStart: GAME_CONFIG.scoring.initialScore,
    awardedEvents: [],
    lastChangeReason: ""
  },
  // Phase 9 thread tension state (synchronized with HUD)
  tension: {
    current: 38,
    target: 38,
    state: "NORMAL",
    radialDeviation: 0,
    dragStretch: 0,
    pathLength: 0,
    invalidPullPenalty: 0,
    invalidPenaltyCooldown: 0
  },
  // Phase 14 drifting industrial fog state (synchronized with HUD)
  fog: {
    enabled: true,
    opacity: 0.08,
    targetOpacity: 0.08,
    manualOpacity: null,
    speed: 18,
    speedMultiplier: 1.0,
    scrollOffset: 0,
    driftPhase: 0,
    visibilityPercent: 92,
    label: "CLEAR",
    layers: []
  }
};

const hudElements = {
  level: null,
  objective: null,
  objectiveProgress: null,
  lastRenderedObjectiveProgress: null,
  patternSequence: null,
  scoreValue: null,
  timer: null,
  tensionTrack: null,
  tensionValue: null,
  tensionFill: null,
  tensionMarker: null,
  lastRenderedTensionPercent: null,
  lastRenderedTensionLabel: null,
  fogTrack: null,
  fogValue: null,
  fogFill: null,
  lastRenderedFogPercent: null,
  lastRenderedFogLabel: null,
  spoolTrack: null,
  spoolValue: null,
  spoolFill: null,
  lastRenderedSpoolRemaining: null,
  lastRenderedSpoolEmpty: null,
  statusText: null,
  statusLed: null,
  gameModal: null,
  gameModalTitle: null,
  gameModalMessage: null,
  gameModalScore: null,
  btnResume: null,
  btnRetryLevel: null,
  btnRestartCampaign: null,
  btnPlayAgain: null,
  lastFocusedBeforeModal: null
};

/* ==========================================================================
   3. Initialization & Event Listeners
   ========================================================================== */

/**
 * Sets up the canvas, initial ambient particles, HUD placeholders,
 * resize handling, and starts the requestAnimationFrame loop.
 */
function initGame() {
  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  viewport.canvas = canvas;
  viewport.ctx = ctx;

  initAmbientParticles();
  createBobbinInteractionPoints();
  initObjectiveSystem(GAME_CONFIG.levels[gameState.levelProgression.currentLevelIndex].objectiveId);
  initializeThread();
  initFog();
  initHud();
  captureScoreAtLevelStart();
  resizeCanvas();
  initInteraction();
  initPauseControls();
  initAudioControl();

  if (!gameState.interaction.resizeBound) {
    window.addEventListener("resize", resizeCanvas);
    gameState.interaction.resizeBound = true;
  }

  // Start the main game loop
  setGameLifecycleState(GAME_LIFECYCLE_STATES.PLAYING);
  gameState.isRunning = true;
  gameState.lastTimestamp = 0;
  requestAnimationFrame(gameLoop);
}

function getAudioContextConstructor() {
  return window.AudioContext || window.webkitAudioContext || null;
}

function initAudioControl() {
  const toggle = document.getElementById("audioToggle");
  if (!toggle) {
    throw new Error("The audio toggle control is missing.");
  }

  toggle.addEventListener("click", toggleAudio);
  updateAudioControl();
}

function updateAudioControl() {
  const toggle = document.getElementById("audioToggle");
  if (!toggle) {
    throw new Error("The audio toggle control is missing.");
  }

  const audio = gameState.audio;
  const supported = Boolean(getAudioContextConstructor());
  toggle.disabled = audio.isEnabling || !supported;
  toggle.textContent = supported
    ? audio.isEnabling
      ? "ENABLING SOUND"
      : audio.isMuted
        ? "SOUND OFF"
        : "SOUND ON"
    : "AUDIO UNAVAILABLE";
  toggle.setAttribute(
    "aria-label",
    supported
      ? audio.isEnabling
        ? "Enabling sound"
        : audio.isMuted
          ? "Enable sound"
          : "Mute sound"
      : "Audio unavailable"
  );
  toggle.setAttribute("aria-pressed", String(!audio.isMuted));
}

function toggleAudio() {
  const audio = gameState.audio;
  if (audio.isEnabling) {
    return;
  }

  if (!audio.isMuted) {
    audio.isMuted = true;
    audio.masterGain.gain.setTargetAtTime(
      0,
      audio.context.currentTime,
      0.015
    );
    updateAudioControl();
    return;
  }

  const AudioContextConstructor = getAudioContextConstructor();
  if (!AudioContextConstructor) {
    updateAudioControl();
    return;
  }

  if (!audio.context) {
    try {
      audio.context = new AudioContextConstructor();
      audio.masterGain = audio.context.createGain();
      audio.masterGain.gain.setValueAtTime(0, audio.context.currentTime);
      audio.masterGain.connect(audio.context.destination);
    } catch (error) {
      audio.context = null;
      audio.masterGain = null;
      console.error("Web Audio initialization failed.", error);
      updateAudioControl();
      return;
    }
  }

  audio.isEnabling = true;
  updateAudioControl();
  audio.context.resume().then(() => {
    audio.isEnabling = false;
    audio.isMuted = false;
    audio.masterGain.gain.setTargetAtTime(
      GAME_CONFIG.audio.masterVolume,
      audio.context.currentTime,
      0.02
    );
    updateAudioControl();
  }).catch((error) => {
    audio.isEnabling = false;
    audio.isMuted = true;
    console.error("Web Audio could not be resumed.", error);
    updateAudioControl();
  });
}

function queueAudioEffect(effectName, eventKey = null) {
  const audio = gameState.audio;

  if (eventKey) {
    if (audio.emittedEventKeys.has(eventKey)) {
      return false;
    }
    audio.emittedEventKeys.add(eventKey);
  }

  if (
    audio.isMuted ||
    !audio.context ||
    !audio.masterGain ||
    audio.context.state !== "running"
  ) {
    return false;
  }

  // Defer synthesis so frame-update events never create audio inside the RAF callback.
  window.setTimeout(() => {
    if (!audio.isMuted && audio.context && audio.context.state === "running") {
      playAudioEffect(effectName);
    }
  }, 0);
  return true;
}

function playAudioEffect(effectName) {
  const audio = gameState.audio;
  const context = audio.context;
  const notes = AUDIO_EFFECTS[effectName];
  if (!context || !audio.masterGain || context.state !== "running" || !notes) {
    return;
  }

  for (const note of notes) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const startTime = context.currentTime + (note.delay || 0);
    const endTime = startTime + note.duration;
    const attackTime = Math.min(0.012, note.duration * 0.25);

    oscillator.type = note.waveform;
    oscillator.frequency.setValueAtTime(note.frequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(20, note.endFrequency),
      endTime
    );
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(note.volume, startTime + attackTime);
    envelope.gain.exponentialRampToValueAtTime(0.0001, endTime);
    oscillator.connect(envelope);
    envelope.connect(audio.masterGain);
    oscillator.addEventListener("ended", () => {
      oscillator.disconnect();
      envelope.disconnect();
    }, { once: true });
    oscillator.start(startTime);
    oscillator.stop(endTime + 0.015);
  }
}

function queueInvalidMovementSound() {
  const now = performance.now();
  const cooldown = GAME_CONFIG.audio.invalidMovementCooldownMs;
  if (now - gameState.audio.lastInvalidSoundAt < cooldown) {
    return false;
  }

  gameState.audio.lastInvalidSoundAt = now;
  return queueAudioEffect("invalidMovement");
}

/**
 * Initializes subtle floating air motes and underwater bubbles
 * to give the hydroelectric pit atmospheric depth.
 */
function initAmbientParticles() {
  gameState.motes = [];
  for (let i = 0; i < GAME_CONFIG.moteCount; i++) {
    gameState.motes.push({
      x: Math.random() * GAME_CONFIG.logicalWidth,
      y: Math.random() * (GAME_CONFIG.waterLevelY - 40) + 20,
      radius: 0.8 + Math.random() * 1.8,
      speedY: -4 - Math.random() * 7,
      driftAmp: 6 + Math.random() * 10,
      driftFreq: 0.5 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.12 + Math.random() * 0.25
    });
  }

  gameState.bubbles = [];
  for (let i = 0; i < GAME_CONFIG.bubbleCount; i++) {
    gameState.bubbles.push({
      x: 160 + Math.random() * (GAME_CONFIG.logicalWidth - 320),
      y: GAME_CONFIG.waterLevelY + 12 + Math.random() * (GAME_CONFIG.logicalHeight - GAME_CONFIG.waterLevelY - 20),
      radius: 1.5 + Math.random() * 3.0,
      speedY: 12 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.18 + Math.random() * 0.28
    });
  }
}

/* ==========================================================================
   4. Canvas Resize & Logical Coordinate System
   ========================================================================== */

/**
 * Keeps the canvas responsive to the browser window while preserving
 * the 16:9 logical coordinate system without stretching graphics.
 */
function resizeCanvas() {
  const canvas = viewport.canvas;
  if (!canvas) {
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const cssWidth = rect.width || window.innerWidth;
  const cssHeight = rect.height || window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, GAME_CONFIG.maxDevicePixelRatio);

  canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
  canvas.height = Math.max(1, Math.floor(cssHeight * dpr));

  const scaleX = cssWidth / GAME_CONFIG.logicalWidth;
  const scaleY = cssHeight / GAME_CONFIG.logicalHeight;
  const scale = Math.min(scaleX, scaleY);

  const renderedWidth = GAME_CONFIG.logicalWidth * scale;
  const renderedHeight = GAME_CONFIG.logicalHeight * scale;

  viewport.cssWidth = cssWidth;
  viewport.cssHeight = cssHeight;
  viewport.dpr = dpr;
  viewport.scale = scale;
  viewport.offsetX = (cssWidth - renderedWidth) * 0.5;
  viewport.offsetY = (cssHeight - renderedHeight) * 0.5;
}

/**
 * Resets transform to full physical canvas, clears letterbox margins,
 * then applies the aspect-preserving logical coordinate transform.
 */
function beginLogicalFrame(ctx) {
  const { canvas, dpr, scale, offsetX, offsetY } = viewport;

  // Clear entire physical canvas
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.letterboxBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Map logical coordinates (0..1280, 0..720) to centered viewport
  ctx.setTransform(
    dpr * scale,
    0,
    0,
    dpr * scale,
    dpr * offsetX,
    dpr * offsetY
  );

  // Clip drawing strictly to the logical game area
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, GAME_CONFIG.logicalWidth, GAME_CONFIG.logicalHeight);
  ctx.clip();
}

function endLogicalFrame(ctx) {
  ctx.restore();
}

/* ==========================================================================
   5. Player Interaction & Mouse Tracking (Phase 3)
   ========================================================================== */

/**
 * Registers unified Pointer Events (touch, mouse, stylus) on the game canvas
 * with capture and active-pointer-ID isolation, avoiding duplicate mouse
 * compatibility events, or falls back to legacy mouse events if unsupported.
 */
function initInteraction() {
  const canvas = viewport.canvas;
  if (!canvas || gameState.interaction.listenersBound) {
    return;
  }

  gameState.interaction.listenersBound = true;
  if (typeof window.PointerEvent === "function") {
    canvas.addEventListener("pointermove", handleCanvasPointerMove);
    canvas.addEventListener("pointerdown", handleCanvasPointerDown);
    canvas.addEventListener("pointerup", handleCanvasPointerUp);
    canvas.addEventListener("pointercancel", handleCanvasPointerCancel);
    canvas.addEventListener("lostpointercapture", handleCanvasLostPointerCapture);
    canvas.addEventListener("pointerleave", handleCanvasPointerLeave);
  } else {
    canvas.addEventListener("mousemove", handleCanvasMouseMove);
    canvas.addEventListener("mousedown", handleCanvasMouseDown);
    canvas.addEventListener("mouseup", handleCanvasMouseUp);
    canvas.addEventListener("mouseleave", handleCanvasMouseLeave);
    window.addEventListener("mouseup", handleWindowMouseUp);
  }

  window.addEventListener("blur", handleWindowBlur);
}

function releaseActivePointerCapture(pointerId) {
  const canvas = viewport.canvas;
  const targetId =
    pointerId !== undefined && pointerId !== null
      ? pointerId
      : gameState.interaction.activePointerId;
  if (
    !canvas ||
    targetId === null ||
    targetId === undefined ||
    typeof canvas.releasePointerCapture !== "function"
  ) {
    return;
  }

  try {
    if (
      typeof canvas.hasPointerCapture !== "function" ||
      canvas.hasPointerCapture(targetId)
    ) {
      canvas.releasePointerCapture(targetId);
    }
  } catch (_) {
    // Capture may already be released by browser cancellation or window blur
  }
}

function clearActivePointerState(pointerId) {
  releaseActivePointerCapture(pointerId);
  gameState.interaction.activePointerId = null;
  gameState.interaction.activePointerType = null;
}

/**
 * Registers Escape-key and Resume-button pause controls once.
 */
function initPauseControls() {
  if (gameState.interaction.pauseControlsBound) {
    return;
  }

  gameState.interaction.pauseControlsBound = true;
  window.addEventListener("keydown", handleKeyDown);
  document.addEventListener("focusin", handleModalFocusIn);

  if (hudElements.btnResume) {
    hudElements.btnResume.addEventListener("click", handleResumeButtonClick);
  }
  if (hudElements.btnRetryLevel) {
    hudElements.btnRetryLevel.addEventListener("click", handleRetryButtonClick);
  }
  if (hudElements.btnRestartCampaign) {
    hudElements.btnRestartCampaign.addEventListener("click", handleRestartCampaignClick);
  }
  if (hudElements.btnPlayAgain) {
    hudElements.btnPlayAgain.addEventListener("click", handlePlayAgainClick);
  }
}

function isElementVisibleForFocus(element) {
  if (!element || !element.isConnected || element.hidden || element.disabled) {
    return false;
  }
  if (typeof element.closest === "function" && (element.closest("[hidden]") || element.closest('[aria-hidden="true"]'))) {
    return false;
  }
  if (typeof window.getComputedStyle === "function") {
    const style = window.getComputedStyle(element);
    if (style && (style.display === "none" || style.visibility === "hidden")) {
      return false;
    }
  }
  return true;
}

function getModalFocusableElements() {
  const modal = hudElements.gameModal;
  if (!modal || modal.hidden) {
    return [];
  }

  const candidates = modal.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  const focusables = [];
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (
      modal.contains(candidate) &&
      isElementVisibleForFocus(candidate) &&
      typeof candidate.focus === "function" &&
      candidate.tabIndex >= 0
    ) {
      focusables.push(candidate);
    }
  }
  return focusables;
}

function canRestoreFocusElement(element, modal) {
  if (
    !element ||
    element === document.body ||
    element === document.documentElement ||
    (modal && modal.contains(element))
  ) {
    return false;
  }
  if (!isElementVisibleForFocus(element) || typeof element.focus !== "function") {
    return false;
  }
  return element.hasAttribute("tabindex") || element.tabIndex >= 0;
}

function handleModalFocusIn(event) {
  const modal = hudElements.gameModal;
  if (!modal || modal.hidden) {
    return;
  }

  const target = event.target;
  if (target && modal.contains(target)) {
    return;
  }

  const focusables = getModalFocusableElements();
  if (focusables.length > 0) {
    focusables[0].focus({ preventScroll: true });
  }
}

function handleModalTabKey(event) {
  const modal = hudElements.gameModal;
  if (!modal || modal.hidden) {
    return false;
  }

  const focusables = getModalFocusableElements();
  event.preventDefault();
  if (focusables.length === 0) {
    return true;
  }

  const currentIndex = focusables.indexOf(document.activeElement);
  let nextIndex = 0;
  if (event.shiftKey) {
    nextIndex = currentIndex <= 0 ? focusables.length - 1 : currentIndex - 1;
  } else {
    nextIndex =
      currentIndex === -1 || currentIndex === focusables.length - 1
        ? 0
        : currentIndex + 1;
  }

  focusables[nextIndex].focus({ preventScroll: true });
  return true;
}

function handleKeyDown(event) {
  if (event.key === "Tab") {
    handleModalTabKey(event);
    return;
  }

  if (event.key !== "Escape") {
    return;
  }

  const state = gameState.lifecycleState;
  const isToggleState =
    state === GAME_LIFECYCLE_STATES.PLAYING ||
    state === GAME_LIFECYCLE_STATES.PAUSED;
  if (!isToggleState) {
    return;
  }

  if (event.repeat) {
    event.preventDefault();
    return;
  }

  if (state === GAME_LIFECYCLE_STATES.PLAYING) {
    if (pauseGame()) {
      event.preventDefault();
    }
    return;
  }

  if (state === GAME_LIFECYCLE_STATES.PAUSED) {
    if (resumeGame()) {
      event.preventDefault();
    }
  }
}

function handleResumeButtonClick() {
  if (gameState.lifecycleState !== GAME_LIFECYCLE_STATES.PAUSED) {
    return false;
  }
  return resumeGame();
}

function handleRetryButtonClick() {
  if (gameState.lifecycleState !== GAME_LIFECYCLE_STATES.FAILED) {
    return false;
  }
  return retryCurrentLevel();
}

function handleRestartCampaignClick() {
  const state = gameState.lifecycleState;
  if (
    state !== GAME_LIFECYCLE_STATES.PAUSED &&
    state !== GAME_LIFECYCLE_STATES.FAILED
  ) {
    return false;
  }
  return restartCampaign();
}

function handlePlayAgainClick() {
  if (
    gameState.lifecycleState !== GAME_LIFECYCLE_STATES.ALL_LEVELS_COMPLETED ||
    !gameState.levelProgression.allLevelsCompleted
  ) {
    return false;
  }
  return playAgainFromVictory();
}

/**
 * Converts browser client coordinates into logical game coordinates (0..1280, 0..720),
 * accounting for responsive canvas scaling and letterbox/pillarbox offsets.
 */
function screenToLogical(clientX, clientY) {
  const canvas = viewport.canvas;
  if (!canvas || viewport.scale <= 0) {
    return { x: -1, y: -1 };
  }

  const rect = canvas.getBoundingClientRect();
  const cssX = clientX - rect.left;
  const cssY = clientY - rect.top;

  return {
    x: (cssX - viewport.offsetX) / viewport.scale,
    y: (cssY - viewport.offsetY) / viewport.scale
  };
}

/**
 * Checks whether a logical coordinate falls inside the active 16:9 gameplay area.
 */
function isInsideGameplayArea(x, y) {
  return (
    x >= 0 &&
    x <= GAME_CONFIG.logicalWidth &&
    y >= 0 &&
    y <= GAME_CONFIG.logicalHeight
  );
}

function isGameplayInputLocked() {
  const progression = gameState.levelProgression;
  if (gameState.lifecycleState !== GAME_LIFECYCLE_STATES.PLAYING) {
    return true;
  }

  return (
    gameState.failure.isFailed ||
    gameState.objective.isComplete ||
    progression.transitionPending ||
    progression.allLevelsCompleted
  );
}

function setGameLifecycleState(nextState) {
  if (!Object.values(GAME_LIFECYCLE_STATES).includes(nextState)) {
    throw new Error(`Invalid game lifecycle state: ${nextState}`);
  }
  gameState.lifecycleState = nextState;
}

/**
 * Transitions from PLAYING into PAUSED, safely cancelling any active winding
 * drag, clearing stale input state, and showing the Pause overlay.
 * @returns {boolean} True if pause succeeded, false if rejected by current state.
 */
function pauseGame() {
  const progression = gameState.levelProgression;
  if (
    gameState.lifecycleState !== GAME_LIFECYCLE_STATES.PLAYING ||
    gameState.failure.isFailed ||
    gameState.objective.isComplete ||
    progression.transitionPending ||
    progression.allLevelsCompleted
  ) {
    return false;
  }

  const interaction = gameState.interaction;
  clearActivePointerState();
  interaction.isMouseDown = false;
  interaction.isInside = false;
  interaction.statusHoldTimer = 0;

  if (gameState.winding.isWinding) {
    stopWinding();
  }

  updateBobbinInteraction();
  updateCanvasCursorVisibility(false);

  setGameLifecycleState(GAME_LIFECYCLE_STATES.PAUSED);
  interaction.state = "PAUSED";
  interaction.statusHoldTimer = 0;
  setInteractionStatus("PAUSED", "amber");
  showPauseOverlay();
  return true;
}

/**
 * Transitions from PAUSED back to PLAYING, hiding #gameModal and resetting
 * pointer/winding drag flags so no prior drag resumes automatically.
 * @returns {boolean} True if resume succeeded, false if not paused.
 */
function resumeGame() {
  if (gameState.lifecycleState !== GAME_LIFECYCLE_STATES.PAUSED) {
    return false;
  }

  hideGameOverlay();

  const interaction = gameState.interaction;
  clearActivePointerState();
  interaction.isMouseDown = false;
  interaction.isInside = false;
  interaction.statusHoldTimer = 0;
  interaction.state = "READY_TO_WIND";

  const winding = gameState.winding;
  winding.isWinding = false;
  winding.direction = null;
  winding.hasAdvancedThisDrag = false;
  winding.previewPoint = null;
  winding.visualPreviewPoint = null;

  updateBobbinInteraction();
  updateThreadPath();

  setGameLifecycleState(GAME_LIFECYCLE_STATES.PLAYING);
  setInteractionStatus("READY TO WIND", "teal");
  return true;
}

function renderGameOverlay({
  title,
  message,
  showResume = false,
  showRetry = false,
  showRestart = false,
  showPlayAgain = false,
  focusButton = null
}) {
  const modal = hudElements.gameModal;
  if (!modal) {
    return;
  }

  const wasModalHidden = modal.hidden;
  if (wasModalHidden) {
    const activeEl = document.activeElement;
    hudElements.lastFocusedBeforeModal = canRestoreFocusElement(activeEl, modal)
      ? activeEl
      : null;
  }

  if (hudElements.gameModalTitle) {
    hudElements.gameModalTitle.textContent = title;
  }
  if (hudElements.gameModalMessage) {
    hudElements.gameModalMessage.textContent = message;
  }
  if (hudElements.gameModalScore) {
    const score = Number.isFinite(gameState.score.current)
      ? Math.max(GAME_CONFIG.scoring.minimumScore, Math.floor(gameState.score.current))
      : GAME_CONFIG.scoring.initialScore;
    hudElements.gameModalScore.textContent = score.toLocaleString();
  }

  if (hudElements.btnResume) {
    hudElements.btnResume.hidden = !showResume;
  }
  if (hudElements.btnRetryLevel) {
    hudElements.btnRetryLevel.hidden = !showRetry;
  }
  if (hudElements.btnRestartCampaign) {
    hudElements.btnRestartCampaign.hidden = !showRestart;
  }
  if (hudElements.btnPlayAgain) {
    hudElements.btnPlayAgain.hidden = !showPlayAgain;
  }

  modal.hidden = false;

  if (
    focusButton &&
    !focusButton.hidden &&
    typeof focusButton.focus === "function"
  ) {
    focusButton.focus({ preventScroll: true });
  }
}

function showPauseOverlay() {
  renderGameOverlay({
    title: "GAME PAUSED",
    message: "Turbine winding paused.",
    showResume: true,
    showRetry: false,
    showRestart: true,
    showPlayAgain: false,
    focusButton: hudElements.btnResume
  });
}

/**
 * Displays #gameModal configured for a terminal level failure (TIME EXPIRED
 * or SPOOL EMPTY) and moves keyboard focus to #btnRetryLevel.
 * @param {string} reason
 */
function showFailureOverlay(reason) {
  const level = GAME_CONFIG.levels[gameState.levelProgression.currentLevelIndex];
  const levelLabel = level ? level.label : gameState.hud.levelText;
  const safeReason =
    typeof reason === "string" && reason.trim() ? reason.trim() : "LEVEL FAILED";
  const detail =
    safeReason === "SPOOL EMPTY"
      ? "Thread spool ran empty before completing the pattern."
      : safeReason === "TIME EXPIRED"
        ? "Cycle timer expired before completing the pattern."
        : "Objective failed before completing the pattern.";

  renderGameOverlay({
    title: "LEVEL FAILED",
    message: `${levelLabel} · ${safeReason} — ${detail}`,
    showResume: false,
    showRetry: true,
    showRestart: true,
    showPlayAgain: false,
    focusButton: hudElements.btnRetryLevel
  });
}

/**
 * Displays #gameModal configured for campaign victory (ALL_LEVELS_COMPLETED)
 * showing final score and focusing #btnPlayAgain.
 */
function showVictoryOverlay() {
  renderGameOverlay({
    title: "CAMPAIGN COMPLETE",
    message: `All ${GAME_CONFIG.levels.length} hydroelectric turbine levels completed.`,
    showResume: false,
    showRetry: false,
    showRestart: false,
    showPlayAgain: true,
    focusButton: hudElements.btnPlayAgain
  });
}

function hideGameOverlay() {
  const modal = hudElements.gameModal;
  const previouslyFocused = hudElements.lastFocusedBeforeModal;
  hudElements.lastFocusedBeforeModal = null;

  if (modal) {
    const activeEl = document.activeElement;
    if (activeEl && modal.contains(activeEl) && typeof activeEl.blur === "function") {
      activeEl.blur();
    }
    modal.hidden = true;
  }

  if (canRestoreFocusElement(previouslyFocused, modal)) {
    previouslyFocused.focus({ preventScroll: true });
    return;
  }

  const canvas = viewport.canvas;
  if (
    canvas &&
    (canvas.hasAttribute("tabindex") || canvas.tabIndex >= 0) &&
    typeof canvas.focus === "function"
  ) {
    canvas.focus({ preventScroll: true });
  }
}

function handlePointerMoveInput(event) {
  if (isGameplayInputLocked()) {
    return;
  }

  const interaction = gameState.interaction;
  if (
    event.pointerId !== undefined &&
    interaction.activePointerId !== null &&
    event.pointerId !== interaction.activePointerId
  ) {
    return;
  }

  if (
    interaction.activePointerId === null &&
    event.pointerType === "touch" &&
    event.isPrimary === false
  ) {
    return;
  }

  const pos = screenToLogical(event.clientX, event.clientY);
  const inside = isInsideGameplayArea(pos.x, pos.y);
  const isTouch = event.pointerType === "touch";

  interaction.isInside = inside;
  updateCanvasCursorVisibility(inside && !isTouch);

  if (!inside) {
    updateBobbinInteraction();
    if (gameState.winding.isWinding) {
      updateWinding(pos.x, pos.y);
    } else if (!interaction.isMouseDown && interaction.statusHoldTimer <= 0) {
      applyIdleInteractionStatus();
    }
    return;
  }

  interaction.mouseX = pos.x;
  interaction.mouseY = pos.y;
  updateBobbinInteraction();

  if (gameState.winding.isWinding) {
    updateWinding(pos.x, pos.y);
    return;
  }

  // Update status gently when entering or moving (without spamming every move)
  if (interaction.statusHoldTimer <= 0 && !interaction.isMouseDown) {
    applyIdleInteractionStatus();
  }
}

function handlePointerDownInput(event) {
  if (isGameplayInputLocked()) {
    return;
  }

  // Ignore non-primary mouse buttons or events originating outside the canvas
  if (event.target !== viewport.canvas) {
    return;
  }
  const pointerType = event.pointerType || "mouse";
  if (pointerType === "mouse" && typeof event.button === "number" && event.button !== 0) {
    return;
  }

  const interaction = gameState.interaction;
  if (
    event.pointerId !== undefined &&
    interaction.activePointerId !== null &&
    event.pointerId !== interaction.activePointerId
  ) {
    return;
  }

  const pos = screenToLogical(event.clientX, event.clientY);
  if (!isInsideGameplayArea(pos.x, pos.y)) {
    return;
  }

  if (pointerType === "touch" && typeof event.preventDefault === "function" && event.cancelable) {
    event.preventDefault();
  }

  interaction.activePointerId = event.pointerId !== undefined ? event.pointerId : null;
  interaction.activePointerType = pointerType;
  if (
    event.pointerId !== undefined &&
    viewport.canvas &&
    typeof viewport.canvas.setPointerCapture === "function"
  ) {
    try {
      viewport.canvas.setPointerCapture(event.pointerId);
    } catch (_) {
      // Synthetic events without a live browser pointer may not allow capture
    }
  }

  interaction.mouseX = pos.x;
  interaction.mouseY = pos.y;
  interaction.isInside = true;
  interaction.isMouseDown = true;
  interaction.state = "PRESSED";
  interaction.lastClickX = pos.x;
  interaction.lastClickY = pos.y;
  interaction.lastClickTime = gameState.elapsedTime;
  interaction.clickCount += 1;

  updateCanvasCursorVisibility(pointerType !== "touch");
  spawnClickPulse(pos.x, pos.y);

  const collision = updateBobbinInteraction();
  if (gameState.spool.isEmpty) {
    interaction.statusHoldTimer = GAME_CONFIG.statusHoldDuration;
    setInteractionStatus("SPOOL EMPTY", "amber");
    return;
  }

  const startResult = collision.hoveredPoint
    ? startWinding(collision.hoveredPoint)
    : false;
  if (startResult === true) {
    interaction.statusHoldTimer = 0;
    return;
  }
  if (startResult === "incorrect-objective") {
    clearActivePointerState(event.pointerId);
    interaction.isMouseDown = false;
    interaction.statusHoldTimer = GAME_CONFIG.objectives.feedbackDuration;
    return;
  }
  if (startResult === "spool-empty") {
    clearActivePointerState(event.pointerId);
    interaction.isMouseDown = false;
    interaction.state = "SPOOL_EMPTY";
    interaction.statusHoldTimer = 0;
    setInteractionStatus("SPOOL EMPTY", "amber");
    return;
  }
  if (startResult === "level-complete") {
    clearActivePointerState(event.pointerId);
    interaction.isMouseDown = false;
    interaction.statusHoldTimer = 0;
    return;
  }

  interaction.statusHoldTimer = GAME_CONFIG.statusHoldDuration;
  if (!collision.hoveredPoint) {
    clearBobbinSelection();
  }
  queueInvalidMovementSound();
  registerInvalidPullPenalty();
  setInteractionStatus("INVALID WINDING POSITION", "amber");
}

function handlePointerUpInput(event) {
  const interaction = gameState.interaction;
  if (
    event &&
    event.pointerId !== undefined &&
    interaction.activePointerId !== null &&
    event.pointerId !== interaction.activePointerId
  ) {
    return;
  }

  const pointerType = event?.pointerType || interaction.activePointerType || "mouse";
  if (pointerType === "mouse" && typeof event?.button === "number" && event.button !== 0) {
    return;
  }

  clearActivePointerState(event?.pointerId);

  if (
    gameState.failure.isFailed ||
    gameState.lifecycleState === GAME_LIFECYCLE_STATES.PAUSED
  ) {
    interaction.isMouseDown = false;
    return;
  }

  if (!interaction.isMouseDown && !gameState.winding.isWinding) {
    return;
  }

  interaction.isMouseDown = false;
  if (gameState.winding.isWinding) {
    stopWinding();
    if (pointerType === "touch") {
      interaction.isInside = false;
      updateCanvasCursorVisibility(false);
      updateBobbinInteraction();
    }
    return;
  }

  if (pointerType === "touch") {
    interaction.isInside = false;
    updateCanvasCursorVisibility(false);
    updateBobbinInteraction();
  }

  if (isGameplayInputLocked()) {
    return;
  }

  if (interaction.statusHoldTimer <= 0) {
    applyIdleInteractionStatus();
  }
}

function cancelActivePointerInteraction(pointerId) {
  const interaction = gameState.interaction;
  if (
    pointerId !== undefined &&
    interaction.activePointerId !== null &&
    pointerId !== interaction.activePointerId
  ) {
    return;
  }

  const wasActive =
    interaction.isMouseDown ||
    gameState.winding.isWinding ||
    interaction.activePointerId !== null;
  clearActivePointerState(pointerId);
  interaction.isInside = false;
  interaction.isMouseDown = false;
  updateCanvasCursorVisibility(false);
  updateBobbinInteraction();

  if (!wasActive) {
    return;
  }

  if (
    gameState.failure.isFailed ||
    gameState.lifecycleState === GAME_LIFECYCLE_STATES.PAUSED ||
    gameState.lifecycleState === GAME_LIFECYCLE_STATES.ALL_LEVELS_COMPLETED ||
    gameState.levelProgression.allLevelsCompleted
  ) {
    if (gameState.winding.isWinding) {
      gameState.winding.isWinding = false;
      gameState.winding.direction = null;
      gameState.winding.previewPoint = null;
      gameState.winding.visualPreviewPoint = null;
      gameState.winding.hasAdvancedThisDrag = false;
      updateThreadPath();
    }
    return;
  }

  if (gameState.winding.isWinding) {
    stopWinding();
    return;
  }

  if (interaction.statusHoldTimer <= 0) {
    applyIdleInteractionStatus();
  }
}

function handleCanvasPointerMove(event) {
  handlePointerMoveInput(event);
}

function handleCanvasPointerDown(event) {
  handlePointerDownInput(event);
}

function handleCanvasPointerUp(event) {
  handlePointerUpInput(event);
}

function handleCanvasPointerCancel(event) {
  cancelActivePointerInteraction(event?.pointerId);
}

function handleCanvasLostPointerCapture(event) {
  const interaction = gameState.interaction;
  if (
    interaction.activePointerId === null ||
    (event?.pointerId !== undefined && event.pointerId !== interaction.activePointerId)
  ) {
    return;
  }
  cancelActivePointerInteraction(event?.pointerId);
}

function handleCanvasPointerLeave(event) {
  const interaction = gameState.interaction;
  if (
    event?.pointerId !== undefined &&
    interaction.activePointerId !== null &&
    event.pointerId === interaction.activePointerId
  ) {
    // Captured drags continue tracking cleanly until pointerup/pointercancel
    return;
  }
  handleCanvasMouseLeave();
}

function handleWindowBlur() {
  cancelActivePointerInteraction();
  handleCanvasMouseLeave();
}

function handleCanvasMouseMove(event) {
  handlePointerMoveInput(event);
}

function handleCanvasMouseDown(event) {
  handlePointerDownInput(event);
}

function handleCanvasMouseUp(event) {
  handlePointerUpInput(event);
}

function handleWindowMouseUp() {
  handlePointerUpInput();
}

function handleCanvasMouseLeave() {
  const interaction = gameState.interaction;
  if (gameState.failure.isFailed) {
    clearActivePointerState();
    interaction.isInside = false;
    interaction.isMouseDown = false;
    updateCanvasCursorVisibility(false);
    return;
  }

  if (isGameplayInputLocked()) {
    clearActivePointerState();
    interaction.isInside = false;
    interaction.isMouseDown = false;
    updateCanvasCursorVisibility(false);
    if (gameState.winding.isWinding) {
      stopWinding();
    }
    return;
  }

  clearActivePointerState();
  interaction.isInside = false;
  interaction.isMouseDown = false;
  updateCanvasCursorVisibility(false);
  updateBobbinInteraction();

  if (gameState.winding.isWinding) {
    stopWinding();
    return;
  }

  if (interaction.statusHoldTimer <= 0) {
    applyIdleInteractionStatus();
  }
}

function applyIdleInteractionStatus() {
  const interaction = gameState.interaction;
  if (gameState.spool.isEmpty) {
    interaction.state = "SPOOL_EMPTY";
    setInteractionStatus("SPOOL EMPTY", "amber");
    return;
  }

  if (!interaction.isInside) {
    interaction.state = "READY_TO_WIND";
    setInteractionStatus("READY TO WIND", "teal");
    return;
  }

  if (gameState.bobbinCollision.hoveredPointId) {
    interaction.state = "POINT_DETECTED";
    setInteractionStatus("READY TO WIND", "teal");
    return;
  }

  interaction.state = "READY_TO_WIND";
  setInteractionStatus("READY TO WIND", "teal");
}

function updateCanvasCursorVisibility(isCustomCursorVisible) {
  if (viewport.canvas) {
    viewport.canvas.classList.toggle("cursor-hidden", isCustomCursorVisible);
  }
}

/**
 * Reusable click feedback helper that spawns a short-lived expanding
 * cyan pulse ring at the specified logical coordinates.
 */
function spawnClickPulse(x, y) {
  gameState.interaction.clickPulses.push({
    x: x,
    y: y,
    age: 0,
    duration: GAME_CONFIG.clickPulseDuration,
    maxRadius: GAME_CONFIG.clickPulseMaxRadius
  });
}

/* --- 5.1 Bobbin Interaction Points & Collision Detection (Phase 6) ------ */

/**
 * Creates evenly distributed interaction points around the bobbin circumference
 * and stores them in gameState.bobbinPoints.
 */
function createBobbinInteractionPoints() {
  const count = GAME_CONFIG.bobbinPointCount;
  const startAngle = -Math.PI / 2;
  const points = [];

  for (let i = 0; i < count; i++) {
    const angle = startAngle + (i / count) * Math.PI * 2;
    points.push({
      id: `bobbin-pt-${i + 1}`,
      index: i,
      angle: angle,
      x: 0,
      y: 0,
      radius: GAME_CONFIG.bobbinPointHitRadius,
      active: true,
      selected: false,
      hovered: false
    });
  }

  gameState.bobbinPoints = points;
  gameState.bobbinCollision.selectedPointId = null;
  gameState.bobbinCollision.hoveredPointId = null;
  syncBobbinInteractionPointPositions();
}

/**
 * Loads the configured seam objective and validates its point references.
 */
function initObjectiveSystem(objectiveId = GAME_CONFIG.objectives.initialObjectiveId) {
  const cfg = GAME_CONFIG.objectives;
  const objective = gameState.objective;
  const definition = cfg.patterns.find((pattern) => pattern.id === objectiveId);
  if (!definition || !Array.isArray(definition.requiredPattern) || definition.requiredPattern.length === 0) {
    throw new Error(`Invalid seam objective: ${objectiveId}`);
  }

  const pointIds = new Set(gameState.bobbinPoints.map((point) => point.id));
  if (definition.requiredPattern.some((pointId) => !pointIds.has(pointId))) {
    throw new Error(`Seam objective "${definition.id}" references an unknown bobbin point.`);
  }

  objective.enabled = cfg.enabled;
  objective.currentObjectiveId = definition.id;
  objective.title = definition.title;
  objective.requiredPattern = definition.requiredPattern.slice();
  objective.completedPatternPositions = [];
  objective.remainingPositions = definition.requiredPattern.slice();
  objective.isComplete = false;
  objective.lastAttempt = "none";
  objective.lastAttemptPointId = null;
  objective.feedbackTimer = 0;
  objective.startedAtElapsed = gameState.elapsedTime;
  objective.threadUsed = 0;
  objective.startedWithTimerSeconds = gameState.hud.timerSeconds;
  gameState.hud.objectiveText = definition.title;
}

/**
 * Recomputes interaction point logical coordinates from the current
 * bobbin center, orbit radius, and rotation.
 */
function syncBobbinInteractionPointPositions() {
  const bobbin = gameState.bobbin;
  const orbitRadius = GAME_CONFIG.bobbinPointOrbitRadius;
  const points = gameState.bobbinPoints;

  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const worldAngle = point.angle + bobbin.rotation;
    point.x = bobbin.x + Math.cos(worldAngle) * orbitRadius;
    point.y = bobbin.y + Math.sin(worldAngle) * orbitRadius;
  }

  // Keep Phase 5 reference anchors synchronized with bobbin position
  const halfDrumSpan = bobbin.width * 0.5 - 12;
  bobbin.interactionPoints.center.x = bobbin.x;
  bobbin.interactionPoints.center.y = bobbin.y;
  bobbin.interactionPoints.leftAnchor.x = bobbin.x - halfDrumSpan;
  bobbin.interactionPoints.leftAnchor.y = bobbin.y;
  bobbin.interactionPoints.rightAnchor.x = bobbin.x + halfDrumSpan;
  bobbin.interactionPoints.rightAnchor.y = bobbin.y;
  bobbin.interactionPoints.topAttach.x = bobbin.x;
  bobbin.interactionPoints.topAttach.y = bobbin.y - bobbin.drumRadius;
  bobbin.interactionPoints.bottomAttach.x = bobbin.x;
  bobbin.interactionPoints.bottomAttach.y = bobbin.y + bobbin.drumRadius;
}

/**
 * Pure circular collision detection between the mouse pointer and the
 * bobbin assembly boundary plus all active interaction points.
 */
function detectBobbinCollision(mouseX, mouseY) {
  const bobbin = gameState.bobbin;
  const boundaryDistance = Math.sqrt(
    (mouseX - bobbin.x) ** 2 +
    (mouseY - bobbin.y) ** 2
  );
  const isInsideBoundary = boundaryDistance <= bobbin.collisionRadius;

  if (!isInsideBoundary) {
    return {
      isInsideBoundary: false,
      hoveredPoint: null,
      closestDistance: Infinity,
      boundaryDistance: boundaryDistance
    };
  }

  let closestPoint = null;
  let closestDistance = Infinity;
  const points = gameState.bobbinPoints;

  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    if (!point.active) {
      continue;
    }

    const distance = Math.sqrt(
      (mouseX - point.x) ** 2 +
      (mouseY - point.y) ** 2
    );

    if (distance <= point.radius && distance < closestDistance) {
      closestDistance = distance;
      closestPoint = point;
    }
  }

  return {
    isInsideBoundary: true,
    hoveredPoint: closestPoint,
    closestDistance: closestDistance,
    boundaryDistance: boundaryDistance
  };
}

/**
 * Updates bobbin interaction point coordinates and hover collision state.
 */
function updateBobbinInteraction() {
  syncBobbinInteractionPointPositions();

  const interaction = gameState.interaction;
  const points = gameState.bobbinPoints;

  if (!interaction.isInside) {
    for (let i = 0; i < points.length; i++) {
      points[i].hovered = false;
    }
    gameState.bobbinCollision.isInsideBoundary = false;
    gameState.bobbinCollision.hoveredPointId = null;
    return { isInsideBoundary: false, hoveredPoint: null };
  }

  const collision = detectBobbinCollision(interaction.mouseX, interaction.mouseY);
  for (let i = 0; i < points.length; i++) {
    points[i].hovered = points[i] === collision.hoveredPoint;
  }

  gameState.bobbinCollision.isInsideBoundary = collision.isInsideBoundary;
  gameState.bobbinCollision.hoveredPointId = collision.hoveredPoint
    ? collision.hoveredPoint.id
    : null;

  return collision;
}

function selectBobbinPoint(targetPoint) {
  const points = gameState.bobbinPoints;
  for (let i = 0; i < points.length; i++) {
    points[i].selected = points[i] === targetPoint;
  }
  gameState.bobbinCollision.selectedPointId = targetPoint.id;
}

function clearBobbinSelection() {
  const points = gameState.bobbinPoints;
  for (let i = 0; i < points.length; i++) {
    points[i].selected = false;
  }
  gameState.bobbinCollision.selectedPointId = null;
}

/* --- 5.2 Player Thread-Winding Controls (Phase 8) ----------------------- */

/**
 * Starts an active mouse-controlled winding action from a valid bobbin point.
 * @returns {boolean|string} True when started, false for invalid input, or a
 * status string for an objective mismatch or accepted point that empties spool.
 */
function startWinding(startPoint) {
  if (
    isGameplayInputLocked() ||
    !startPoint ||
    !startPoint.active ||
    gameState.spool.isEmpty ||
    gameState.spool.remainingThread <= 0
  ) {
    return false;
  }

  const winding = gameState.winding;
  winding.visualPreviewPoint = null;

  if (winding.woundPoints.length === 0) {
    if (getIncorrectObjectivePoint([startPoint])) {
      rejectIncorrectObjectivePoint(startPoint);
      return "incorrect-objective";
    }

    // First winding action: anchor feeder thread at this valid bobbin point
    gameState.thread.targetPointId = startPoint.id;
    winding.woundPoints.push({
      x: startPoint.x,
      y: startPoint.y,
      pointId: startPoint.id,
      index: startPoint.index
    });
    winding.currentPointIndex = startPoint.index;
    recordObjectivePoint(startPoint);
    queueAudioEffect("acceptedPoint");
    if (gameState.levelProgression.transitionPending) {
      selectBobbinPoint(startPoint);
      updateThreadPath();
      setInteractionStatus("LEVEL COMPLETE", "teal");
      return "level-complete";
    }
  } else if (startPoint.index === winding.currentPointIndex) {
    // Resuming cleanly from the current wound thread end point
    winding.currentPointIndex = startPoint.index;
  } else {
    // Allow starting directly from an adjacent point without jumping across bobbin
    const stepDir = getWindingDirection(winding.currentPointIndex, startPoint.index);
    if (!stepDir) {
      return false;
    }
    if (getIncorrectObjectivePoint([startPoint])) {
      rejectIncorrectObjectivePoint(startPoint);
      return "incorrect-objective";
    }
    if (!addThreadPathPoint(startPoint)) {
      return false;
    }
    winding.direction = stepDir;
    if (gameState.spool.isEmpty) {
      winding.lastDirection = stepDir;
      winding.direction = null;
      winding.hasAdvancedThisDrag = false;
      winding.previewPoint = null;
      winding.visualPreviewPoint = null;
      return "spool-empty";
    }
    if (gameState.levelProgression.transitionPending) {
      winding.lastDirection = stepDir;
      winding.direction = null;
      winding.hasAdvancedThisDrag = false;
      winding.previewPoint = null;
      winding.visualPreviewPoint = null;
      setInteractionStatus("LEVEL COMPLETE", "teal");
      return "level-complete";
    }
  }

  winding.isWinding = true;
  winding.hasAdvancedThisDrag = false;
  winding.previewPoint = { x: startPoint.x, y: startPoint.y };
  winding.visualPreviewPoint = { x: startPoint.x, y: startPoint.y };

  queueAudioEffect("windingStart");
  selectBobbinPoint(startPoint);
  updateThreadPath();
  setInteractionStatus("WINDING IN PROGRESS", "teal");
  return true;
}

/**
 * Updates active mouse-controlled winding as the player drags around the bobbin.
 */
function updateWinding(mouseX, mouseY) {
  const winding = gameState.winding;
  if (isGameplayInputLocked() || !winding.isWinding || gameState.spool.isEmpty) {
    return;
  }

  const validation = validateWindingPosition(mouseX, mouseY);
  if (!validation.valid) {
    winding.previewPoint = null;
    winding.visualPreviewPoint = null;
    queueInvalidMovementSound();
    registerInvalidPullPenalty();
    setInteractionStatus("INVALID WINDING POSITION", "amber");
    return;
  }

  const incorrectPoint = getIncorrectObjectivePoint(validation.nextPoints);
  if (incorrectPoint) {
    winding.previewPoint = null;
    winding.visualPreviewPoint = null;
    rejectIncorrectObjectivePoint(incorrectPoint);
    return;
  }

  winding.previewPoint = { x: mouseX, y: mouseY };

  if (validation.isNewPoint && validation.nextPoints.length > 0) {
    if (winding.direction === null && validation.direction) {
      winding.direction = validation.direction;
    }

    for (let i = 0; i < validation.nextPoints.length; i++) {
      if (!addThreadPathPoint(validation.nextPoints[i])) {
        return;
      }
      if (gameState.levelProgression.transitionPending) {
        stopWinding();
        if (!gameState.spool.isEmpty) {
          setInteractionStatus("LEVEL COMPLETE", "teal");
        }
        return;
      }
      if (gameState.spool.isEmpty) {
        return;
      }
    }
  }

  if (!isIncorrectObjectiveFeedbackActive()) {
    setInteractionStatus("WINDING IN PROGRESS", "teal");
  }
  updateThreadPath();
}

/**
 * Completes the current winding action on mouse release or canvas exit,
 * preserving all completed wound thread sections.
 */
function stopWinding() {
  const winding = gameState.winding;
  if (!winding.isWinding) {
    winding.visualPreviewPoint = null;
    return;
  }

  if (winding.direction) {
    winding.lastDirection = winding.direction;
  }

  const advanced = winding.hasAdvancedThisDrag;
  winding.isWinding = false;
  winding.previewPoint = null;
  winding.visualPreviewPoint = null;
  winding.direction = null;
  winding.hasAdvancedThisDrag = false;

  updateThreadPath();

  if (gameState.spool.isEmpty) {
    gameState.interaction.statusHoldTimer = 0;
    setInteractionStatus("SPOOL EMPTY", "amber");
    return;
  }

  if (gameState.levelProgression.transitionPending) {
    gameState.interaction.statusHoldTimer = 0;
    setInteractionStatus("LEVEL COMPLETE", "teal");
    return;
  }

  if (isIncorrectObjectiveFeedbackActive()) {
    gameState.interaction.statusHoldTimer = gameState.objective.feedbackTimer;
    return;
  }

  if (advanced) {
    gameState.interaction.statusHoldTimer = GAME_CONFIG.statusHoldDuration;
    setInteractionStatus("THREAD CONNECTED", "teal");
  } else {
    applyIdleInteractionStatus();
  }
}

/**
 * Smooths only the rendered winding preview toward the latest validated pointer.
 * @param {number} dt
 */
function updateWindingPreviewVisual(dt) {
  const winding = gameState.winding;
  if (!winding.isWinding || !winding.previewPoint) {
    winding.visualPreviewPoint = null;
    return;
  }

  if (!winding.visualPreviewPoint) {
    winding.visualPreviewPoint = {
      x: winding.previewPoint.x,
      y: winding.previewPoint.y
    };
    return;
  }

  if (!Number.isFinite(dt) || dt <= 0) {
    return;
  }

  const blend = 1 - Math.exp(-GAME_CONFIG.threadPreviewSmoothingRate * dt);
  winding.visualPreviewPoint.x +=
    (winding.previewPoint.x - winding.visualPreviewPoint.x) * blend;
  winding.visualPreviewPoint.y +=
    (winding.previewPoint.y - winding.visualPreviewPoint.y) * blend;
}

/**
 * Calculates circular arc thread consumption (in spool meters) between two
 * consecutive bobbin interaction points.
 */
function calculateThreadConsumption(fromPoint, toPoint) {
  if (!fromPoint || !toPoint) {
    return 0;
  }

  const count = gameState.bobbinPoints.length;
  const dir = getWindingDirection(fromPoint.index, toPoint.index);
  let arcLengthPx = 0;

  if (dir && count > 0) {
    const stepAngle = (Math.PI * 2) / count;
    arcLengthPx = GAME_CONFIG.bobbinPointOrbitRadius * stepAngle;
  } else {
    arcLengthPx = Math.hypot(toPoint.x - fromPoint.x, toPoint.y - fromPoint.y);
  }

  const pxPerMeter = GAME_CONFIG.spool.pixelsPerMeter || 1;
  return arcLengthPx / pxPerMeter;
}

/**
 * Subtracts consumed thread from gameState.spool without allowing negative
 * values, updates HUD, and halts winding safely when the spool empties.
 */
function consumeSpoolThread(amount) {
  const spool = gameState.spool;
  if (
    gameState.failure.isFailed ||
    spool.isEmpty ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return 0;
  }

  const actualConsumed = Math.min(spool.remainingThread, amount);
  spool.remainingThread = Math.max(0, spool.remainingThread - actualConsumed);

  if (spool.remainingThread <= 0.0001) {
    spool.remainingThread = 0;
    spool.isEmpty = true;
  }

  spool.consumedThread = Math.min(spool.maxThread, spool.maxThread - spool.remainingThread);
  gameState.hud.spoolRemaining = spool.remainingThread;
  gameState.hud.spoolCapacity = spool.maxThread;

  updateSpoolHud();

  if (spool.isEmpty) {
    if (gameState.winding.isWinding) {
      stopWinding();
    } else {
      gameState.interaction.statusHoldTimer = 0;
      setInteractionStatus("SPOOL EMPTY", "amber");
    }
    updateFailureState();
  }

  return actualConsumed;
}

/**
 * Appends a validated bobbin point to the continuous wound thread path
 * and consumes the newly added arc segment from the spool.
 */
function addThreadPathPoint(point) {
  if (isGameplayInputLocked() || gameState.spool.isEmpty) {
    return false;
  }
  if (getIncorrectObjectivePoint([point])) {
    rejectIncorrectObjectivePoint(point);
    return false;
  }

  const winding = gameState.winding;
  const prevPoint =
    winding.woundPoints.length > 0
      ? winding.woundPoints[winding.woundPoints.length - 1]
      : null;

  const consumptionAmount = prevPoint
    ? calculateThreadConsumption(prevPoint, point)
    : 0;

  winding.woundPoints.push({
    x: point.x,
    y: point.y,
    pointId: point.id,
    index: point.index
  });
  winding.currentPointIndex = point.index;
  winding.hasAdvancedThisDrag = true;
  selectBobbinPoint(point);
  updateThreadPath();

  recordObjectivePoint(point, consumptionAmount);

  if (consumptionAmount > 0) {
    consumeSpoolThread(consumptionAmount);
  }

  queueAudioEffect("acceptedPoint");
  return true;
}

/**
 * Returns the first point that does not match the objective positions at the
 * current progress offset, or null when the sequence accepts the entire list.
 * @param {Array<{id: string}>} points
 * @returns {{id: string}|null}
 */
function getIncorrectObjectivePoint(points) {
  const objective = gameState.objective;
  if (!objective.enabled || objective.isComplete) {
    return null;
  }

  let position = objective.completedPatternPositions.length;
  for (const point of points) {
    if (objective.requiredPattern[position] !== point.id) {
      return point;
    }
    position += 1;
  }

  return null;
}

/**
 * Records visible feedback for a seam-pattern mismatch without applying a
 * winding, spool, tension, or score change.
 * @param {{id: string}} point
 */
function rejectIncorrectObjectivePoint(point) {
  const objective = gameState.objective;
  const position = objective.completedPatternPositions.length;
  const expectedId = objective.requiredPattern[position];
  const expectedPoint = gameState.bobbinPoints.find(
    (candidate) => candidate.id === expectedId
  );
  const expectedLabel = expectedPoint
    ? String(expectedPoint.index + 1).padStart(2, "0")
    : "--";

  objective.lastAttempt = "incorrect";
  objective.lastAttemptPointId = point.id;
  objective.feedbackTimer = GAME_CONFIG.objectives.feedbackDuration;
  queueInvalidMovementSound();
  updateObjectiveHud();
  setInteractionStatus(`INCORRECT POSITION · EXPECTED ${expectedLabel}`, "amber");
}

/**
 * Reports whether the incorrect-attempt feedback period is still active.
 */
function isIncorrectObjectiveFeedbackActive() {
  const objective = gameState.objective;
  return objective.lastAttempt === "incorrect" && objective.feedbackTimer > 0;
}

function getLevelScoreEventKey(eventKey) {
  return `${gameState.levelProgression.currentLevelId}:${eventKey}`;
}

function queueLevelTransition() {
  const progression = gameState.levelProgression;
  if (
    gameState.lifecycleState === GAME_LIFECYCLE_STATES.PLAYING &&
    gameState.objective.isComplete &&
    !gameState.failure.isFailed &&
    !progression.transitionPending &&
    !progression.allLevelsCompleted
  ) {
    progression.transitionPending = true;
    setGameLifecycleState(GAME_LIFECYCLE_STATES.LEVEL_TRANSITION);
  }
}

/**
 * Records a point already accepted by the winding path against the next
 * required seam position. This never changes winding validation or consumption.
 * @param {{id: string}} point
 */
function recordObjectivePoint(point, consumedThread = 0) {
  const objective = gameState.objective;
  if (
    gameState.failure.isFailed ||
    !objective.enabled ||
    objective.isComplete ||
    gameState.spool.isEmpty
  ) {
    return;
  }

  if (getIncorrectObjectivePoint([point])) {
    rejectIncorrectObjectivePoint(point);
    return;
  }

  if (Number.isFinite(consumedThread) && consumedThread > 0) {
    objective.threadUsed += consumedThread;
  }

  if (gameState.tension.current >= GAME_CONFIG.tension.highMin) {
    awardScoreOnce(
      getLevelScoreEventKey(
        `${objective.currentObjectiveId}:wound:${gameState.winding.woundPoints.length - 1}:excessive-tension`
      ),
      -GAME_CONFIG.scoring.excessiveTensionPenalty,
      "excessive-tension"
    );
  }

  const position = objective.completedPatternPositions.length;
  objective.lastAttemptPointId = point.id;
  objective.feedbackTimer = GAME_CONFIG.objectives.feedbackDuration;

  objective.completedPatternPositions.push({
    position: position,
    pointId: point.id
  });
  const scoreEventKey = getLevelScoreEventKey(
    `${objective.currentObjectiveId}:position:${position}`
  );
  awardScoreOnce(
    scoreEventKey,
    GAME_CONFIG.scoring.correctPositionPoints,
    "correct-position"
  );
  if (isNormalScoringTension()) {
    awardScoreOnce(
      `${scoreEventKey}:normal-tension`,
      GAME_CONFIG.scoring.normalTensionPoints,
      "normal-tension"
    );
  }

  objective.remainingPositions = objective.requiredPattern.slice(
    objective.completedPatternPositions.length
  );
  objective.isComplete = objective.remainingPositions.length === 0 && !gameState.spool.isEmpty;
  objective.lastAttempt = objective.isComplete ? "complete" : "correct";
  const effectEventPrefix =
    `${gameState.levelProgression.currentLevelId}:${objective.currentObjectiveId}:position:${position}`;
  spawnWindingParticleBurst(point, `${effectEventPrefix}:point`, false);

  if (objective.isComplete) {
    queueAudioEffect(
      "objectiveCompletion",
      `objective-complete:${gameState.levelProgression.currentLevelId}:${objective.currentObjectiveId}`
    );
    awardObjectiveCompletion(objective);
    queueLevelTransition();
    spawnWindingParticleBurst(
      point,
      `${gameState.levelProgression.currentLevelId}:${objective.currentObjectiveId}:completion`,
      true
    );
  }

  updateObjectiveHud();
}

/**
 * Returns whether the current tension lies in the existing NORMAL range.
 */
function isNormalScoringTension() {
  const tensionValue = gameState.tension.current;
  return Number.isFinite(tensionValue) &&
    tensionValue > GAME_CONFIG.tension.lowMax &&
    tensionValue < GAME_CONFIG.tension.highMin;
}

/**
 * Awards objective completion and its simple efficiency/time bonuses once.
 */
function awardObjectiveCompletion(objective) {
  const cfg = GAME_CONFIG.scoring;
  awardScoreOnce(
    getLevelScoreEventKey(`${objective.currentObjectiveId}:completion`),
    cfg.completionBonus,
    "objective-completion"
  );

  const expectedThread = getRequiredPatternThreadLength(objective.requiredPattern);
  const efficientLimit = expectedThread * (1 + cfg.maxExtraThreadRatio);
  if (objective.threadUsed <= efficientLimit) {
    awardScoreOnce(
      getLevelScoreEventKey(`${objective.currentObjectiveId}:efficiency`),
      cfg.efficientThreadBonus,
      "thread-efficiency"
    );
  }

  const elapsed = gameState.elapsedTime - objective.startedAtElapsed;
  const allowedTime = Math.max(0, objective.startedWithTimerSeconds);
  if (
    Number.isFinite(elapsed) &&
    elapsed <= allowedTime &&
    gameState.hud.timerSeconds > 0
  ) {
    awardScoreOnce(
      getLevelScoreEventKey(`${objective.currentObjectiveId}:time`),
      cfg.timeBonus,
      "time-bonus"
    );
  }
}

/**
 * Estimates required thread from the configured sequence's adjacent legs.
 */
function getRequiredPatternThreadLength(pattern) {
  let requiredLength = 0;
  for (let i = 1; i < pattern.length; i++) {
    const from = gameState.bobbinPoints.find((point) => point.id === pattern[i - 1]);
    const to = gameState.bobbinPoints.find((point) => point.id === pattern[i]);
    if (from && to) {
      requiredLength += calculateThreadConsumption(from, to);
    }
  }
  return requiredLength;
}

/**
 * Applies one score change and synchronizes its HUD readout.
 * Invalid inputs are ignored and corrupted prior values recover to zero.
 * @param {number} amount
 * @param {string} reason
 */
function adjustScore(amount, reason) {
  const cfg = GAME_CONFIG.scoring;
  const score = gameState.score;
  if (
    gameState.lifecycleState === GAME_LIFECYCLE_STATES.FAILED ||
    gameState.failure.isFailed
  ) {
    return false;
  }

  if (!cfg.enabled) {
    updateScoreHud();
    return false;
  }
  const current = Number.isFinite(score.current)
    ? Math.max(cfg.minimumScore, score.current)
    : cfg.initialScore;
  if (!Number.isFinite(amount)) {
    score.current = current;
    updateScoreHud();
    return false;
  }

  const next = current + Math.round(amount);
  score.current = Math.max(
    cfg.minimumScore,
    Math.min(cfg.maximumScore, Number.isFinite(next) ? next : cfg.maximumScore)
  );
  score.lastChangeReason = reason;
  updateScoreHud();
  return true;
}

/**
 * Prevents repeat awards for the same objective event.
 */
function awardScoreOnce(eventKey, amount, reason) {
  const score = gameState.score;
  if (!GAME_CONFIG.scoring.enabled || score.awardedEvents.includes(eventKey)) {
    return false;
  }
  if (!adjustScore(amount, reason)) {
    return false;
  }
  score.awardedEvents.push(eventKey);
  return true;
}

/**
 * Captures the current cumulative score at the start of a level attempt
 * so future retry logic can restore without score-farming duplicates.
 */
function captureScoreAtLevelStart() {
  const cfg = GAME_CONFIG.scoring;
  const current = Number.isFinite(gameState.score.current)
    ? Math.max(cfg.minimumScore, Math.min(cfg.maximumScore, Math.round(gameState.score.current)))
    : cfg.initialScore;
  gameState.score.scoreAtLevelStart = current;
  return current;
}

/**
 * Restores only the cumulative score back to the current level's start snapshot
 * and updates the score HUD readout.
 */
function restoreScoreToLevelStart() {
  const cfg = GAME_CONFIG.scoring;
  const snapshot = Number.isFinite(gameState.score.scoreAtLevelStart)
    ? Math.max(cfg.minimumScore, Math.min(cfg.maximumScore, Math.round(gameState.score.scoreAtLevelStart)))
    : cfg.initialScore;
  gameState.score.current = snapshot;
  gameState.score.lastChangeReason = "restore-level-start";
  updateScoreHud();
  return snapshot;
}

/**
 * Removes only current-level deduplication keys from score, visual effects,
 * and audio event records, preserving previous levels and torque-surge keys.
 * @param {string} levelId
 */
function clearLevelAttemptEventKeys(levelId) {
  if (typeof levelId !== "string" || levelId.trim() === "") {
    return false;
  }

  const levelPrefix = `${levelId}:`;

  gameState.score.awardedEvents = gameState.score.awardedEvents.filter(
    (eventKey) => typeof eventKey === "string" && !eventKey.startsWith(levelPrefix)
  );

  const vfxKeys = gameState.visualEffects.emittedEventKeys;
  for (const eventKey of Array.from(vfxKeys)) {
    if (typeof eventKey === "string" && eventKey.startsWith(levelPrefix)) {
      vfxKeys.delete(eventKey);
    }
  }

  const audioKeys = gameState.audio.emittedEventKeys;
  const exactLevelStartKey = `level-start:${levelId}`;
  const exactVictoryKey = `victory:${levelId}`;
  const failurePrefix = `failure:${levelId}:`;
  const objectivePrefix = `objective-complete:${levelId}:`;

  for (const eventKey of Array.from(audioKeys)) {
    if (
      eventKey === exactLevelStartKey ||
      eventKey === exactVictoryKey ||
      (typeof eventKey === "string" &&
        (eventKey.startsWith(failurePrefix) || eventKey.startsWith(objectivePrefix)))
    ) {
      audioKeys.delete(eventKey);
    }
  }

  return true;
}

/**
 * Expires temporary objective feedback while keeping completion persistent.
 * @param {number} dt
 */
function updateObjective(dt) {
  const objective = gameState.objective;
  if (objective.isComplete || objective.feedbackTimer <= 0 || !Number.isFinite(dt) || dt <= 0) {
    return;
  }

  objective.feedbackTimer = Math.max(0, objective.feedbackTimer - dt);
  if (objective.feedbackTimer === 0) {
    const restoreWindingStatus =
      objective.lastAttempt === "incorrect" &&
      gameState.winding.isWinding &&
      gameState.hud.statusText.startsWith("INCORRECT POSITION");
    objective.lastAttempt = "none";
    objective.lastAttemptPointId = null;
    updateObjectiveHud();
    if (restoreWindingStatus) {
      setInteractionStatus("WINDING IN PROGRESS", "teal");
    }
  }
}

/**
 * Determines whether a transition between two adjacent bobbin point indices
 * is clockwise, counterclockwise, or non-adjacent (null).
 */
function getWindingDirection(fromIndex, toIndex) {
  const count = gameState.bobbinPoints.length;
  if (count === 0 || fromIndex === null || toIndex === null || fromIndex === toIndex) {
    return null;
  }

  const cwSteps = (toIndex - fromIndex + count) % count;
  if (cwSteps === 1) {
    return "clockwise";
  }

  const ccwSteps = (fromIndex - toIndex + count) % count;
  if (ccwSteps === 1) {
    return "counterclockwise";
  }

  return null;
}

/**
 * Validates whether the mouse position is inside the safe winding corridor
 * around the bobbin and whether any hovered point advances cleanly without
 * jumping randomly or reversing the locked direction.
 */
function validateWindingPosition(mouseX, mouseY) {
  if (!isInsideGameplayArea(mouseX, mouseY)) {
    return { valid: false, reason: "OUT_OF_BOUNDS", isNewPoint: false, nextPoints: [] };
  }

  const bobbin = gameState.bobbin;
  const distFromCenter = Math.sqrt(
    (mouseX - bobbin.x) ** 2 +
    (mouseY - bobbin.y) ** 2
  );

  if (
    distFromCenter < GAME_CONFIG.windingMinBoundaryRadius ||
    distFromCenter > GAME_CONFIG.windingMaxBoundaryRadius
  ) {
    return { valid: false, reason: "OUT_OF_RANGE", isNewPoint: false, nextPoints: [] };
  }

  const collision = detectBobbinCollision(mouseX, mouseY);
  const candidate = collision.hoveredPoint;
  if (!candidate) {
    return {
      valid: true,
      isNewPoint: false,
      nextPoints: [],
      direction: gameState.winding.direction
    };
  }

  const winding = gameState.winding;
  const count = gameState.bobbinPoints.length;
  const current = winding.currentPointIndex;

  if (candidate.index === current) {
    return {
      valid: true,
      isNewPoint: false,
      nextPoints: [],
      direction: winding.direction
    };
  }

  const cwSteps = (candidate.index - current + count) % count;
  const ccwSteps = (current - candidate.index + count) % count;

  // Before direction is locked, require a clean 1-step CW or CCW advance
  if (winding.direction === null) {
    const dir = getWindingDirection(current, candidate.index);
    if (!dir) {
      return { valid: false, reason: "NON_ADJACENT_JUMP", isNewPoint: false, nextPoints: [] };
    }
    return { valid: true, isNewPoint: true, nextPoints: [candidate], direction: dir };
  }

  // Once direction is locked, allow 1-step advance (or 2-step interpolation on rapid sweep)
  if (winding.direction === "clockwise") {
    if (cwSteps === 1) {
      return { valid: true, isNewPoint: true, nextPoints: [candidate], direction: "clockwise" };
    }
    if (cwSteps === 2) {
      const midPoint = gameState.bobbinPoints[(current + 1) % count];
      if (midPoint && midPoint.active) {
        return {
          valid: true,
          isNewPoint: true,
          nextPoints: [midPoint, candidate],
          direction: "clockwise"
        };
      }
    }
    return { valid: false, reason: "INVALID_DIRECTION_OR_JUMP", isNewPoint: false, nextPoints: [] };
  }

  if (winding.direction === "counterclockwise") {
    if (ccwSteps === 1) {
      return { valid: true, isNewPoint: true, nextPoints: [candidate], direction: "counterclockwise" };
    }
    if (ccwSteps === 2) {
      const midPoint = gameState.bobbinPoints[(current - 1 + count) % count];
      if (midPoint && midPoint.active) {
        return {
          valid: true,
          isNewPoint: true,
          nextPoints: [midPoint, candidate],
          direction: "counterclockwise"
        };
      }
    }
    return { valid: false, reason: "INVALID_DIRECTION_OR_JUMP", isNewPoint: false, nextPoints: [] };
  }

  return { valid: false, reason: "INVALID_STATE", isNewPoint: false, nextPoints: [] };
}

/* ==========================================================================
   6. Main Game Loop & Delta Time
   ========================================================================== */

/**
 * Main animation frame loop driven by requestAnimationFrame.
 * @param {DOMHighResTimeStamp} timestamp
 */
function gameLoop(timestamp) {
  if (!gameState.isRunning) {
    return;
  }

  if (gameState.lastTimestamp === 0) {
    gameState.lastTimestamp = timestamp;
  }

  // Compute delta time in seconds and clamp to keep simulation stable
  const rawDelta = (timestamp - gameState.lastTimestamp) / 1000;
  const dt = Math.min(Math.max(rawDelta, 0), GAME_CONFIG.maxDeltaTime);
  gameState.lastTimestamp = timestamp;

  if (gameState.lifecycleState !== GAME_LIFECYCLE_STATES.PAUSED) {
    update(dt);
  }
  render();

  requestAnimationFrame(gameLoop);
}

/* ==========================================================================
   7. Update Logic
   ========================================================================== */

/**
 * Updates ambient environmental motion and Phase 3 interaction feedback.
 * @param {number} dt - Elapsed time since last frame in seconds.
 */
function update(dt) {
  if (gameState.lifecycleState === GAME_LIFECYCLE_STATES.PAUSED) {
    return;
  }

  updateVisualEffectParticles(dt);

  if (
    gameState.lifecycleState === GAME_LIFECYCLE_STATES.FAILED ||
    gameState.failure.isFailed ||
    gameState.lifecycleState === GAME_LIFECYCLE_STATES.ALL_LEVELS_COMPLETED ||
    gameState.levelProgression.allLevelsCompleted
  ) {
    return;
  }

  gameState.elapsedTime += dt;
  updateCycleTimer(dt);
  if (updateFailureState()) {
    return;
  }
  if (processPendingLevelTransition()) {
    return;
  }

  updateTorqueSurges(dt);
  updateTurbineTorque(dt);
  updateTurbineRotation(dt);

  // Update floating air motes
  for (let i = 0; i < gameState.motes.length; i++) {
    const mote = gameState.motes[i];
    mote.y += mote.speedY * dt;
    if (mote.y < 20) {
      mote.y = GAME_CONFIG.waterLevelY - 25;
      mote.x = Math.random() * GAME_CONFIG.logicalWidth;
    }
  }

  // Update rising underwater bubbles
  for (let i = 0; i < gameState.bubbles.length; i++) {
    const bubble = gameState.bubbles[i];
    bubble.y -= bubble.speedY * dt;
    if (bubble.y < GAME_CONFIG.waterLevelY + 6) {
      bubble.y = GAME_CONFIG.logicalHeight - 8;
      bubble.x = 160 + Math.random() * (GAME_CONFIG.logicalWidth - 320);
    }
  }

  updateInteraction(dt);
  updateBobbinInteraction();
  updateTension(dt);
  updateWindingPreviewVisual(dt);
  updateThreadDynamicVisuals(dt);
  updateThreadPath();
  updateObjective(dt);
  updateFog(dt);
}

/**
 * Decrements the cycle timer only while gameplay is running and updates its
 * display only when the visible MM:SS value changes.
 * @param {number} dt - Elapsed time since the previous frame in seconds.
 */
function updateCycleTimer(dt) {
  const hud = gameState.hud;
  if (
    gameState.levelProgression.allLevelsCompleted ||
    !gameState.isRunning ||
    !Number.isFinite(dt) ||
    dt <= 0 ||
    !Number.isFinite(hud.timerSeconds) ||
    hud.timerSeconds <= 0
  ) {
    return;
  }

  hud.timerSeconds = Math.max(0, hud.timerSeconds - dt);
  if (hud.timerSeconds <= 1e-9) {
    hud.timerSeconds = 0;
  }

  if (hudElements.timer) {
    const timerText = formatTimer(hud.timerSeconds);
    if (hudElements.timer.textContent !== timerText) {
      hudElements.timer.textContent = timerText;
    }
  }
}

/**
 * Detects a terminal condition once, giving completed objectives priority.
 * @returns {boolean} True if a failure was triggered.
 */
function updateFailureState() {
  if (
    gameState.lifecycleState !== GAME_LIFECYCLE_STATES.PLAYING ||
    gameState.failure.hasTriggered ||
    gameState.failure.isFailed ||
    gameState.objective.isComplete
  ) {
    return false;
  }

  if (gameState.hud.timerSeconds <= 0) {
    return triggerFailure("TIME EXPIRED");
  }
  if (gameState.spool.isEmpty) {
    return triggerFailure("SPOOL EMPTY");
  }

  return false;
}

/**
 * Locks gameplay interactions while preserving the final objective and score.
 * @param {"TIME EXPIRED"|"SPOOL EMPTY"} reason
 * @returns {boolean} True when this call triggered failure.
 */
function triggerFailure(reason) {
  const failure = gameState.failure;
  if (
    gameState.lifecycleState !== GAME_LIFECYCLE_STATES.PLAYING ||
    failure.hasTriggered ||
    failure.isFailed ||
    gameState.objective.isComplete
  ) {
    return false;
  }

  failure.hasTriggered = true;
  failure.isFailed = true;
  failure.reason = reason;
  setGameLifecycleState(GAME_LIFECYCLE_STATES.FAILED);
  queueAudioEffect(
    "failure",
    `failure:${gameState.levelProgression.currentLevelId}:${reason}`
  );

  const winding = gameState.winding;
  winding.isWinding = false;
  winding.direction = null;
  winding.previewPoint = null;
  winding.visualPreviewPoint = null;
  winding.hasAdvancedThisDrag = false;

  const interaction = gameState.interaction;
  clearActivePointerState();
  interaction.isInside = false;
  interaction.isMouseDown = false;
  interaction.state = "FAILED";
  interaction.statusHoldTimer = 0;

  updateBobbinInteraction();
  updateCanvasCursorVisibility(false);
  updateThreadPath();
  setInteractionStatus(reason, "amber");
  showFailureOverlay(reason);
  return true;
}

/**
 * Applies a queued level change only after winding and pointer input have ended.
 * @returns {boolean} True if a transition was completed this frame.
 */
function processPendingLevelTransition() {
  const progression = gameState.levelProgression;
  if (
    gameState.lifecycleState !== GAME_LIFECYCLE_STATES.LEVEL_TRANSITION ||
    !progression.transitionPending ||
    gameState.failure.isFailed ||
    !gameState.objective.isComplete ||
    gameState.winding.isWinding ||
    gameState.interaction.isMouseDown
  ) {
    return false;
  }

  const nextLevelIndex = progression.currentLevelIndex + 1;
  if (nextLevelIndex >= GAME_CONFIG.levels.length) {
    progression.transitionPending = false;
    progression.allLevelsCompleted = true;
    setGameLifecycleState(GAME_LIFECYCLE_STATES.ALL_LEVELS_COMPLETED);
    gameState.interaction.state = "ALL_LEVELS_COMPLETED";
    updateCanvasCursorVisibility(false);
    queueAudioEffect("victory", `victory:${progression.currentLevelId}`);
    setInteractionStatus("ALL LEVELS COMPLETE", "teal");
    showVictoryOverlay();
    return true;
  }

  return initializeNextLevel(nextLevelIndex);
}

/**
 * Resets level-specific gameplay state (timer, spool, objective, winding,
 * input, thread visuals, tension, torque surge, failure guard, transient VFX)
 * while preserving campaign-wide state (cumulative score, scoreAtLevelStart,
 * awardedEvents, elapsedTime, audio mute/AudioContext, turbine angle, fog).
 * @param {number} levelIndex
 * @returns {boolean}
 */
function applyLevelReset(levelIndex) {
  const level = GAME_CONFIG.levels[levelIndex];
  if (
    !level ||
    !Number.isFinite(level.timerSeconds) ||
    level.timerSeconds <= 0 ||
    !Number.isFinite(level.spoolCapacity) ||
    level.spoolCapacity <= 0 ||
    !Number.isFinite(level.startingThread) ||
    level.startingThread <= 0 ||
    level.startingThread > level.spoolCapacity
  ) {
    throw new Error(`Invalid level configuration at index ${levelIndex}.`);
  }

  const progression = gameState.levelProgression;
  progression.currentLevelIndex = levelIndex;
  progression.currentLevelId = level.id;
  progression.transitionPending = false;

  const failure = gameState.failure;
  failure.isFailed = false;
  failure.hasTriggered = false;
  failure.reason = null;

  gameState.hud.levelText = level.label;
  gameState.hud.timerSeconds = level.timerSeconds;

  const spool = gameState.spool;
  spool.maxThread = level.spoolCapacity;
  spool.remainingThread = level.startingThread;
  spool.consumedThread = level.spoolCapacity - level.startingThread;
  spool.isEmpty = false;
  gameState.hud.spoolRemaining = spool.remainingThread;
  gameState.hud.spoolCapacity = spool.maxThread;

  initObjectiveSystem(level.objectiveId);

  const winding = gameState.winding;
  winding.isWinding = false;
  winding.direction = null;
  winding.lastDirection = null;
  winding.currentPointIndex = null;
  winding.woundPoints = [];
  winding.hasAdvancedThisDrag = false;
  winding.previewPoint = null;
  winding.visualPreviewPoint = null;

  const interaction = gameState.interaction;
  clearActivePointerState();
  interaction.isInside = false;
  interaction.isMouseDown = false;
  interaction.state = "READY";
  interaction.lastClickX = null;
  interaction.lastClickY = null;
  interaction.lastClickTime = null;
  interaction.clickPulses = [];
  interaction.statusHoldTimer = 0;
  clearBobbinSelection();
  updateBobbinInteraction();
  updateCanvasCursorVisibility(false);

  const tensionCfg = GAME_CONFIG.tension;
  const tension = gameState.tension;
  tension.current = tensionCfg.baseline;
  tension.target = tensionCfg.baseline;
  tension.state = classifyTensionState(tensionCfg.baseline);
  tension.radialDeviation = 0;
  tension.dragStretch = 0;
  tension.pathLength = 0;
  tension.invalidPullPenalty = 0;
  tension.invalidPenaltyCooldown = 0;
  gameState.hud.tensionPercent = Math.round(tensionCfg.baseline);
  gameState.hud.tensionLabel = tension.state;

  const surge = gameState.torqueSurge;
  surge.phase = "waiting";
  surge.phaseElapsed = 0;
  surge.timeUntilNextSurge = GAME_CONFIG.torqueSurges.initialDelay;
  surge.activeStrength = 0;
  surge.lastStrength = 0;

  const turbineCfg = GAME_CONFIG.turbine;
  const turbine = gameState.turbine;
  turbine.reverseTorque = 0;
  turbine.angularVelocity = turbineCfg.baseRotationSpeed;
  turbine.targetVelocity = turbineCfg.baseRotationSpeed;
  turbine.rotationSpeed = turbineCfg.baseRotationSpeed;
  turbine.rotationDirection = turbineCfg.direction;
  turbine.isBackspinning = false;

  gameState.visualEffects.particles = [];

  gameState.thread.targetPointId = "bobbin-pt-8";
  initializeThread();

  hideGameOverlay();
  setInteractionStatus("READY TO WIND", "teal");
  syncHudDisplay();
  setGameLifecycleState(GAME_LIFECYCLE_STATES.PLAYING);
  return true;
}

/**
 * Loads a level after successful completion without resetting global systems.
 * @param {number} levelIndex
 */
function initializeNextLevel(levelIndex) {
  const progression = gameState.levelProgression;
  if (
    gameState.lifecycleState !== GAME_LIFECYCLE_STATES.LEVEL_TRANSITION ||
    gameState.failure.isFailed ||
    !gameState.objective.isComplete ||
    !progression.transitionPending ||
    gameState.winding.isWinding ||
    gameState.interaction.isMouseDown
  ) {
    return false;
  }

  if (!applyLevelReset(levelIndex)) {
    return false;
  }

  captureScoreAtLevelStart();
  const level = GAME_CONFIG.levels[levelIndex];
  queueAudioEffect("levelTransition", `level-start:${level.id}`);
  return true;
}

/**
 * Retries the current failed level by rolling back score to scoreAtLevelStart,
 * clearing only current-level deduplication keys, and resetting level state.
 * @returns {boolean} True when retry succeeds.
 */
function retryCurrentLevel() {
  const progression = gameState.levelProgression;
  if (
    gameState.lifecycleState !== GAME_LIFECYCLE_STATES.FAILED ||
    !gameState.failure.isFailed ||
    progression.allLevelsCompleted
  ) {
    return false;
  }

  const levelIndex = progression.currentLevelIndex;
  const level = GAME_CONFIG.levels[levelIndex];
  if (!Number.isInteger(levelIndex) || !level) {
    return false;
  }

  restoreScoreToLevelStart();
  clearLevelAttemptEventKeys(level.id);

  if (!applyLevelReset(levelIndex)) {
    return false;
  }

  return gameState.lifecycleState === GAME_LIFECYCLE_STATES.PLAYING;
}

/**
 * Resets all campaign-wide state (score, award/VFX/audio event histories,
 * progression, elapsedTime, fog, ambient motes/bubbles, surge counter) and
 * starts Level 1 cleanly while preserving audio mute & reusable AudioContext.
 * @returns {boolean} True when campaign reset succeeds.
 */
function resetCampaignToLevelOne() {
  gameState.levelProgression.allLevelsCompleted = false;
  gameState.levelProgression.transitionPending = false;

  gameState.score.current = GAME_CONFIG.scoring.initialScore;
  gameState.score.scoreAtLevelStart = GAME_CONFIG.scoring.initialScore;
  gameState.score.awardedEvents = [];
  gameState.score.lastChangeReason = "";

  gameState.visualEffects.emittedEventKeys.clear();
  gameState.visualEffects.particles = [];
  gameState.audio.emittedEventKeys.clear();
  gameState.torqueSurge.eventCount = 0;

  gameState.elapsedTime = 0;
  gameState.turbine.rotationAngle = 0;
  initFog();
  initAmbientParticles();

  if (!applyLevelReset(0)) {
    return false;
  }

  captureScoreAtLevelStart();
  return gameState.lifecycleState === GAME_LIFECYCLE_STATES.PLAYING;
}

/**
 * Restarts the full campaign from Level 1 when invoked from PAUSED or FAILED.
 * @returns {boolean} True when restart succeeds.
 */
function restartCampaign() {
  const state = gameState.lifecycleState;
  if (
    state !== GAME_LIFECYCLE_STATES.PAUSED &&
    state !== GAME_LIFECYCLE_STATES.FAILED
  ) {
    return false;
  }
  return resetCampaignToLevelOne();
}

/**
 * Starts a fresh Level 1 campaign when invoked from ALL_LEVELS_COMPLETED.
 * @returns {boolean} True when replay succeeds.
 */
function playAgainFromVictory() {
  if (
    gameState.lifecycleState !== GAME_LIFECYCLE_STATES.ALL_LEVELS_COMPLETED ||
    !gameState.levelProgression.allLevelsCompleted
  ) {
    return false;
  }
  return resetCampaignToLevelOne();
}

/* --- 7.0 Phase 11, Phase 12 & Phase 15: Turbine Torque & Rotation -------- */

/**
 * Applies a bounded positive reverse torque impulse to the turbine without
 * modifying thread tension or spool state.
 * @param {number} amount - Finite positive reverse torque in [0, 1].
 * @returns {boolean} True if torque was applied, false if input was invalid.
 */
function applyReverseTorque(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    return false;
  }

  const cfg = GAME_CONFIG.turbine;
  const turbine = gameState.turbine;
  const current = Number.isFinite(turbine.reverseTorque) ? turbine.reverseTorque : 0;

  turbine.reverseTorque = Math.max(
    0,
    Math.min(cfg.maxReverseTorque, current + amount)
  );
  return true;
}

/**
 * Schedules non-stacking torque surges during winding, applying their
 * configured torque rate only through applyReverseTorque().
 * @param {number} dt
 */
function updateTorqueSurges(dt) {
  if (!Number.isFinite(dt) || dt <= 0) {
    return;
  }

  const cfg = GAME_CONFIG.torqueSurges;
  const surge = gameState.torqueSurge;
  if (!cfg.enabled || !surge.enabled) {
    return;
  }

  if (surge.phase === "waiting") {
    if (!gameState.winding.isWinding) {
      return;
    }

    surge.timeUntilNextSurge = Math.max(0, surge.timeUntilNextSurge - dt);
    if (surge.timeUntilNextSurge > 0) {
      return;
    }

    surge.phase = "active";
    surge.phaseElapsed = 0;
    surge.activeStrength = Math.max(0, cfg.strength);
    surge.lastStrength = surge.activeStrength;
    surge.eventCount += 1;
    queueAudioEffect("torqueSurge", `torque-surge:${surge.eventCount}`);
  }

  if (surge.phase === "active") {
    applyReverseTorque(surge.activeStrength * dt);
    surge.phaseElapsed += dt;

    if (surge.phaseElapsed >= cfg.duration - 1e-9) {
      surge.phase = "recovery";
      surge.phaseElapsed = 0;
      surge.activeStrength = 0;
    }
    return;
  }

  if (surge.phase === "recovery") {
    surge.phaseElapsed += dt;
    if (surge.phaseElapsed >= cfg.recoveryPeriod - 1e-9) {
      surge.phase = "waiting";
      surge.phaseElapsed = 0;
      surge.timeUntilNextSurge = Math.max(
        0,
        cfg.timeBetweenPossibleSurges - cfg.duration - cfg.recoveryPeriod
      );
    }
  }
}

/**
 * Recovers reverse torque gradually and smoothly updates signed turbine
 * angular velocity, synchronizing speed, direction, and backspin flags.
 * @param {number} dt
 */
function updateTurbineTorque(dt) {
  if (!Number.isFinite(dt) || dt <= 0) {
    return;
  }

  const cfg = GAME_CONFIG.turbine;
  const turbine = gameState.turbine;

  if (!Number.isFinite(turbine.reverseTorque)) {
    turbine.reverseTorque = 0;
  }
  if (!Number.isFinite(turbine.angularVelocity)) {
    turbine.angularVelocity = cfg.baseRotationSpeed;
  }

  turbine.reverseTorque = Math.max(
    0,
    turbine.reverseTorque - cfg.torqueRecoveryRate * dt
  );

  const rawTarget =
    cfg.baseRotationSpeed -
    turbine.reverseTorque * (cfg.baseRotationSpeed + cfg.maxBackspinSpeed);
  turbine.targetVelocity = Math.max(
    -cfg.maxBackspinSpeed,
    Math.min(cfg.baseRotationSpeed, rawTarget)
  );

  const blend = 1 - Math.exp(-cfg.torqueResponseRate * dt);
  const nextVelocity =
    turbine.angularVelocity + (turbine.targetVelocity - turbine.angularVelocity) * blend;

  turbine.angularVelocity = Math.max(
    -cfg.maxBackspinSpeed,
    Math.min(cfg.baseRotationSpeed, nextVelocity)
  );

  turbine.rotationSpeed = Math.abs(turbine.angularVelocity);
  turbine.rotationDirection = turbine.angularVelocity >= 0 ? 1 : -1;
  turbine.isBackspinning = turbine.angularVelocity < -0.01;
}

/**
 * Advances turbine rotation smoothly using signed angularVelocity and dt,
 * normalizing the angle to [0, 2*PI) across forward and backspin motion.
 * @param {number} dt
 */
function updateTurbineRotation(dt) {
  const turbine = gameState.turbine;
  if (!turbine.isRotating || !Number.isFinite(dt) || dt <= 0) {
    return;
  }

  const velocity = Number.isFinite(turbine.angularVelocity)
    ? turbine.angularVelocity
    : GAME_CONFIG.turbine.baseRotationSpeed;
  const twoPi = Math.PI * 2;

  const nextAngle = turbine.rotationAngle + velocity * dt;
  if (!Number.isFinite(nextAngle)) {
    turbine.rotationAngle = 0;
    return;
  }

  turbine.rotationAngle = ((nextAngle % twoPi) + twoPi) % twoPi;
}

/* --- 7.1 Phase 9: Thread Tension System --------------------------------- */

function clampTension(value) {
  const cfg = GAME_CONFIG.tension;
  return Math.max(cfg.min, Math.min(cfg.max, value));
}

function classifyTensionState(percent) {
  const cfg = GAME_CONFIG.tension;
  if (percent <= cfg.lowMax) {
    return "LOW";
  }
  if (percent >= cfg.highMin) {
    return "HIGH";
  }
  return "NORMAL";
}

/**
 * Applies a bounded, cooldown-gated temporary strain penalty when an
 * invalid winding position or reverse-direction attempt is rejected.
 */
function registerInvalidPullPenalty() {
  const cfg = GAME_CONFIG.tension;
  const tension = gameState.tension;

  if (tension.invalidPenaltyCooldown > 0) {
    return;
  }

  adjustScore(-GAME_CONFIG.scoring.invalidAttemptPenalty, "invalid-attempt");
  tension.invalidPullPenalty = Math.min(
    cfg.invalidPullMaxPenalty,
    tension.invalidPullPenalty + cfg.invalidPullPenaltyStep
  );
  tension.invalidPenaltyCooldown = cfg.invalidPullCooldown;
}

/**
 * Computes total spool-feeder + circular wound-arc + active drag-pull
 * thread path length in logical pixels for diagnostics.
 */
function calculateThreadPathLength() {
  const pts = gameState.thread.points;
  const feederCount = Math.min(
    gameState.thread.feederPointCount || pts.length,
    pts.length
  );

  let length = 0;
  for (let i = 1; i < feederCount; i++) {
    length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }

  const wound = gameState.winding.woundPoints;
  const count = gameState.bobbinPoints.length;
  const arcStepLength =
    count > 0
      ? GAME_CONFIG.bobbinPointOrbitRadius * ((Math.PI * 2) / count)
      : 0;

  for (let i = 1; i < wound.length; i++) {
    const dir = getWindingDirection(wound[i - 1].index, wound[i].index);
    if (dir) {
      length += arcStepLength;
    } else {
      length += Math.hypot(wound[i].x - wound[i - 1].x, wound[i].y - wound[i - 1].y);
    }
  }

  if (gameState.winding.isWinding && wound.length > 0) {
    const tip = wound[wound.length - 1];
    const pointer = gameState.winding.previewPoint || gameState.interaction;
    const px = pointer.x !== undefined ? pointer.x : pointer.mouseX;
    const py = pointer.y !== undefined ? pointer.y : pointer.mouseY;
    length += Math.hypot(px - tip.x, py - tip.y);
  }

  return length;
}

/**
 * Computes deterministic target tension (0-100) from radial orbit deviation,
 * drag stretch from the current winding tip, and temporary invalid-pull strain.
 */
function calculateTargetTension() {
  const cfg = GAME_CONFIG.tension;
  const tension = gameState.tension;
  const winding = gameState.winding;
  const bobbin = gameState.bobbin;

  tension.pathLength = Math.round(calculateThreadPathLength());

  if (!winding.isWinding) {
    tension.radialDeviation = 0;
    tension.dragStretch = 0;
    tension.target = clampTension(cfg.baseline + tension.invalidPullPenalty);
    return tension.target;
  }

  const pointerX = winding.previewPoint
    ? winding.previewPoint.x
    : gameState.interaction.mouseX;
  const pointerY = winding.previewPoint
    ? winding.previewPoint.y
    : gameState.interaction.mouseY;

  const distFromCenter = Math.hypot(pointerX - bobbin.x, pointerY - bobbin.y);
  const radialOffset = distFromCenter - GAME_CONFIG.bobbinPointOrbitRadius;
  tension.radialDeviation = Math.abs(radialOffset);

  const wound = winding.woundPoints;
  const tip = wound.length > 0 ? wound[wound.length - 1] : null;
  tension.dragStretch = tip ? Math.hypot(pointerX - tip.x, pointerY - tip.y) : 0;

  let radialEffect = 0;
  if (radialOffset > cfg.radialDeadzone) {
    radialEffect = (radialOffset - cfg.radialDeadzone) * cfg.radialSensitivity;
  } else if (radialOffset < -cfg.radialDeadzone) {
    radialEffect = -((-radialOffset - cfg.radialDeadzone) * cfg.slackSensitivity);
  }

  const stretchExcess = Math.max(0, tension.dragStretch - cfg.stretchDeadzone);
  const stretchEffect = stretchExcess * cfg.stretchSensitivity;

  tension.target = clampTension(
    cfg.baseline + radialEffect + stretchEffect + tension.invalidPullPenalty
  );
  return tension.target;
}

/**
 * Smoothly updates tension over time using dt, recovers temporary invalid-pull
 * strain, classifies LOW / NORMAL / HIGH, and syncs the tension HUD.
 */
function updateTension(dt) {
  const cfg = GAME_CONFIG.tension;
  const tension = gameState.tension;

  if (tension.invalidPenaltyCooldown > 0) {
    tension.invalidPenaltyCooldown = Math.max(0, tension.invalidPenaltyCooldown - dt);
  }

  if (tension.invalidPullPenalty > 0) {
    tension.invalidPullPenalty = Math.max(
      0,
      tension.invalidPullPenalty - cfg.invalidPullRecoveryRate * dt
    );
  }

  calculateTargetTension();

  const blend = 1 - Math.exp(-cfg.smoothingRate * dt);
  tension.current = clampTension(
    tension.current + (tension.target - tension.current) * blend
  );

  const displayPercent = Math.round(tension.current);
  const nextState = classifyTensionState(displayPercent);

  tension.state = nextState;
  gameState.hud.tensionPercent = displayPercent;
  gameState.hud.tensionLabel = nextState;

  updateTensionHud();
}

/* --- 7.2 Phase 14: Drifting Fog System ---------------------------------- */

function clampFogOpacity(value) {
  const cfg = GAME_CONFIG.fog;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return cfg.baseOpacity;
  }
  return Math.max(cfg.minOpacity, Math.min(cfg.maxOpacity, value));
}

function classifyFogVisibility(visibilityPercent) {
  if (visibilityPercent >= 78) {
    return "CLEAR";
  }
  if (visibilityPercent >= 62) {
    return "MISTY";
  }
  return "DENSE";
}

/**
 * Initializes drifting industrial fog plumes inside logical canvas bounds.
 */
function initFog() {
  const cfg = GAME_CONFIG.fog;
  const fog = gameState.fog;
  const w = GAME_CONFIG.logicalWidth;
  const spanY = cfg.bottomFadeY - cfg.topFadeY;
  const baseRatio =
    (cfg.baseOpacity - cfg.minOpacity) / Math.max(0.01, cfg.maxOpacity - cfg.minOpacity);
  const clampedRatio = Math.max(0, Math.min(1, baseRatio));

  fog.enabled = cfg.enabled;
  fog.opacity = clampFogOpacity(cfg.baseOpacity);
  fog.targetOpacity = fog.opacity;
  fog.manualOpacity = null;
  fog.speed = cfg.driftSpeed;
  fog.speedMultiplier = 1.0;
  fog.scrollOffset = 0;
  fog.driftPhase = Math.acos(1 - 2 * clampedRatio);
  fog.visibilityPercent = Math.round((1 - fog.opacity) * 100);
  fog.label = classifyFogVisibility(fog.visibilityPercent);

  const tintPalette = [
    [48, 92, 110],
    [34, 72, 88],
    [68, 118, 134],
    [42, 84, 102]
  ];

  fog.layers = [];
  for (let i = 0; i < cfg.bandCount; i++) {
    const t = (i + 0.5) / cfg.bandCount;
    const baseY = cfg.topFadeY + 34 + t * (spanY - 68);
    const tint = tintPalette[i % tintPalette.length];
    fog.layers.push({
      x: ((i / cfg.bandCount) * w + (i % 2 === 0 ? 40 : 120)) % w,
      baseY: baseY,
      y: baseY,
      rx: 220 + ((i * 37) % 115),
      ry: 52 + ((i * 19) % 34),
      speedFactor: 0.65 + ((i * 23) % 60) / 100,
      alphaWeight: 0.62 + ((i * 17) % 36) / 100,
      phase: i * 1.15,
      verticalAmp: 8 + (i % 3) * 4,
      verticalFreq: 0.28 + (i % 4) * 0.08,
      tint: tint
    });
  }
}

/**
 * Sets a manually overridden fog opacity within [minOpacity, maxOpacity],
 * or passes null to resume organic smooth oscillation.
 */
function setFogOpacity(opacity) {
  if (opacity === null) {
    gameState.fog.manualOpacity = null;
    return true;
  }
  if (typeof opacity !== "number" || !Number.isFinite(opacity)) {
    return false;
  }
  gameState.fog.manualOpacity = clampFogOpacity(opacity);
  return true;
}

/**
 * Sets drifting fog horizontal speed (logical pixels/sec), clamped cleanly.
 */
function setFogSpeed(speed) {
  if (typeof speed !== "number" || !Number.isFinite(speed)) {
    return false;
  }
  const cfg = GAME_CONFIG.fog;
  gameState.fog.speed = Math.max(cfg.minSpeed, Math.min(cfg.maxSpeed, speed));
  return true;
}

/**
 * Returns the player's current interaction focal coordinates used to keep
 * nearby controls readable while fog obscures distant target indicators.
 */
function getFogInteractionFocus() {
  const interaction = gameState.interaction;
  const winding = gameState.winding;

  if (winding.isWinding && winding.previewPoint) {
    return { x: winding.previewPoint.x, y: winding.previewPoint.y };
  }

  if (interaction.isInside) {
    return { x: interaction.mouseX, y: interaction.mouseY };
  }

  const endPt = getThreadEndPoint();
  return { x: endPt.x, y: endPt.y };
}

/**
 * Evaluates local mist plume concentration at logical coordinates (x, y) in [0, 1].
 */
function getLocalFogLayerStrength(x, y) {
  const layers = gameState.fog.layers;
  const w = GAME_CONFIG.logicalWidth;
  if (!layers || layers.length === 0) {
    return 0;
  }

  let total = 0;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    let dx = Math.abs(x - layer.x);
    if (dx > w * 0.5) {
      dx = w - dx;
    }
    const nx = dx / Math.max(1, layer.rx);
    const ny = (y - layer.y) / Math.max(1, layer.ry);
    const d2 = nx * nx + ny * ny;
    if (d2 < 1) {
      total += (1 - d2) * layer.alphaWeight;
    }
  }

  return Math.max(0, Math.min(1, total * 0.65));
}

/**
 * Computes visual visibility [minTargetVisibility..1] for a bobbin target marker.
 * Nearby or actively hovered/selected targets stay clear; distant indicators
 * gradually dim as fog thickens or mist banks drift across them.
 */
function getTargetIndicatorVisibility(point) {
  if (!point) {
    return 1;
  }

  const cfg = GAME_CONFIG.fog;
  const fog = gameState.fog;
  if (!cfg.enabled || !fog.enabled || fog.opacity <= 0) {
    return 1;
  }

  if (point.hovered || point.selected) {
    return 1;
  }

  const focus = getFogInteractionFocus();
  const dist = Math.hypot(point.x - focus.x, point.y - focus.y);
  const span = Math.max(1, cfg.targetFadeFullDist - cfg.targetFadeStartDist);
  const distanceFactor = Math.max(
    0,
    Math.min(1, (dist - cfg.targetFadeStartDist) / span)
  );

  const globalRatio = Math.max(
    0,
    Math.min(1, (fog.opacity - cfg.minOpacity * 0.5) / Math.max(0.01, cfg.maxOpacity))
  );
  const localDensity = getLocalFogLayerStrength(point.x, point.y);
  const localWeight = localDensity * (fog.opacity / Math.max(0.01, cfg.maxOpacity));
  const combinedDensity = Math.max(
    0,
    Math.min(1, globalRatio * 0.72 + localWeight * 0.45)
  );

  const maxReduction = 1 - cfg.minTargetVisibility;
  const reduction = distanceFactor * combinedDensity * maxReduction;
  return Math.max(cfg.minTargetVisibility, Math.min(1, 1 - reduction));
}

/**
 * Advances drifting fog plumes and modulates fog opacity smoothly with dt.
 */
function updateFog(dt) {
  if (!Number.isFinite(dt) || dt <= 0) {
    return;
  }

  const cfg = GAME_CONFIG.fog;
  const fog = gameState.fog;
  if (!cfg.enabled || !fog.enabled) {
    return;
  }

  const w = GAME_CONFIG.logicalWidth;
  const twoPi = Math.PI * 2;
  fog.driftPhase = (fog.driftPhase + cfg.densityPulseRate * dt) % twoPi;

  if (fog.manualOpacity !== null && Number.isFinite(fog.manualOpacity)) {
    fog.targetOpacity = clampFogOpacity(fog.manualOpacity);
  } else {
    const wave = 0.5 - 0.5 * Math.cos(fog.driftPhase);
    fog.targetOpacity = clampFogOpacity(
      cfg.minOpacity + (cfg.maxOpacity - cfg.minOpacity) * wave
    );
  }

  const blend = 1 - Math.exp(-cfg.opacitySmoothingRate * dt);
  fog.opacity = clampFogOpacity(
    fog.opacity + (fog.targetOpacity - fog.opacity) * blend
  );

  const safeSpeed = Number.isFinite(fog.speed) ? fog.speed : cfg.driftSpeed;
  const safeMult = Number.isFinite(fog.speedMultiplier) ? fog.speedMultiplier : 1;
  const effectiveSpeed = Math.max(
    cfg.minSpeed,
    Math.min(cfg.maxSpeed, safeSpeed * safeMult)
  );
  fog.scrollOffset = (((fog.scrollOffset + effectiveSpeed * dt) % w) + w) % w;

  for (let i = 0; i < fog.layers.length; i++) {
    const layer = fog.layers[i];
    layer.x = (((layer.x + effectiveSpeed * layer.speedFactor * dt) % w) + w) % w;
    const bob = Math.sin(gameState.elapsedTime * layer.verticalFreq + layer.phase) * layer.verticalAmp;
    layer.y = Math.max(cfg.topFadeY + 12, Math.min(cfg.bottomFadeY - 12, layer.baseY + bob));
  }

  const visibilityPercent = Math.max(
    0,
    Math.min(100, Math.round((1 - fog.opacity) * 100))
  );
  const label = classifyFogVisibility(visibilityPercent);
  fog.visibilityPercent = visibilityPercent;
  fog.label = label;
  gameState.hud.fogVisibilityPercent = visibilityPercent;
  gameState.hud.fogLabel = label;

  updateFogHud();
}

/**
 * Updates click feedback pulses and non-intrusive HUD status cooldown.
 */
function updateInteraction(dt) {
  const interaction = gameState.interaction;

  // Advance and prune expired click pulses
  for (let i = interaction.clickPulses.length - 1; i >= 0; i--) {
    const pulse = interaction.clickPulses[i];
    pulse.age += dt;
    if (pulse.age >= pulse.duration) {
      interaction.clickPulses.splice(i, 1);
    }
  }

  // Calmly return status message after click confirmation finishes
  if (interaction.statusHoldTimer > 0) {
    interaction.statusHoldTimer = Math.max(0, interaction.statusHoldTimer - dt);
    if (interaction.statusHoldTimer === 0 && !interaction.isMouseDown) {
      applyIdleInteractionStatus();
    }
  }
}

function spawnWindingParticleBurst(point, eventKey, isCompletion) {
  const cfg = GAME_CONFIG.visualEffects;
  const effects = gameState.visualEffects;
  if (!point || effects.emittedEventKeys.has(eventKey)) {
    return false;
  }

  const maxParticles = Math.max(0, Math.floor(cfg.maxParticles));
  if (maxParticles === 0) {
    return false;
  }

  effects.emittedEventKeys.add(eventKey);

  const particleCount = isCompletion
    ? cfg.completionParticleCount
    : cfg.windingParticleCount;
  const lifetime = isCompletion
    ? cfg.completionParticleLifetime
    : cfg.windingParticleLifetime;
  const minSpeed = isCompletion ? 28 : 18;
  const speedRange = isCompletion ? 34 : 22;
  const minRadius = isCompletion ? 1.8 : 1.2;
  const radiusRange = isCompletion ? 1.4 : 0.8;
  const color = isCompletion ? "#8ff7ff" : "#b4fbff";

  for (let i = 0; i < particleCount; i++) {
    while (effects.particles.length >= maxParticles) {
      effects.particles.shift();
    }

    const angle = (i / particleCount) * Math.PI * 2 + Math.random() * 0.2;
    const speed = minSpeed + Math.random() * speedRange;
    effects.particles.push({
      x: point.x,
      y: point.y,
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed,
      lifetime: lifetime,
      maxLifetime: lifetime,
      radius: minRadius + Math.random() * radiusRange,
      color: color,
      alpha: isCompletion ? 0.9 : 0.76
    });
  }

  return true;
}

function updateVisualEffectParticles(dt) {
  if (!Number.isFinite(dt) || dt <= 0) {
    return;
  }

  const particles = gameState.visualEffects.particles;
  const maxParticles = Math.max(0, Math.floor(GAME_CONFIG.visualEffects.maxParticles));
  while (particles.length > maxParticles) {
    particles.shift();
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.x += particle.velocityX * dt;
    particle.y += particle.velocityY * dt;
    particle.lifetime -= dt;
    if (particle.lifetime <= 0) {
      particles.splice(i, 1);
    }
  }
}

/* ==========================================================================
   8. Render Pipeline, Environment & Cursor Drawing
   ========================================================================== */

/**
 * Renders one complete frame of the hydroelectric turbine pit environment,
 * Phase 4 turbine machinery, Phase 5 bobbin & spool, and Phase 3 cursor/clicks.
 */
function render() {
  const ctx = viewport.ctx;
  if (!ctx) {
    return;
  }

  beginLogicalFrame(ctx);

  drawIndustrialBackground(ctx);
  drawIndustrialPipes(ctx, "background");
  drawCatwalkBridge(ctx, 410, 474, 460, 18);
  drawMechanicalSupports(ctx);
  drawTurbine(ctx);
  drawMetallicPlatforms(ctx);
  drawThreadSpool(ctx);
  drawBobbin(ctx);
  drawBobbinInteractionPoints(ctx);
  drawThread(ctx);
  drawWoundThread(ctx);
  drawIndustrialPipes(ctx, "foreground");
  drawWaterArea(ctx);
  drawSubtleLighting(ctx);
  drawAtmosphere(ctx);
  drawDriftingFog(ctx);
  drawTurbineStatusIndicator(ctx);
  drawVisualEffectParticles(ctx);
  drawClickPulses(ctx);
  drawCustomCursor(ctx);

  endLogicalFrame(ctx);
}

function drawTurbineStatusIndicator(ctx) {
  if (gameState.lifecycleState !== GAME_LIFECYCLE_STATES.PLAYING) {
    return;
  }

  const labels = [];
  if (
    GAME_CONFIG.torqueSurges.enabled &&
    gameState.torqueSurge.enabled &&
    gameState.torqueSurge.phase === "active"
  ) {
    labels.push({ text: "SURGE", color: PALETTE.amberGlow });
  }
  if (gameState.turbine.isBackspinning) {
    labels.push({ text: "BACKSPIN", color: PALETTE.tealBright });
  }
  if (labels.length === 0 || !Number.isFinite(viewport.scale) || viewport.scale <= 0) {
    return;
  }

  const inverseScale = 1 / viewport.scale;
  const rowHeight = 22;
  const rowGap = 3;
  const paddingY = 5;
  const width = 104;
  const height = paddingY * 2 + labels.length * rowHeight + (labels.length - 1) * rowGap;
  const top = -height / 2;
  const x = GAME_CONFIG.turbineCenterX + 230;
  const y = GAME_CONFIG.turbineCenterY;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(inverseScale, inverseScale);

  ctx.beginPath();
  ctx.roundRect(0, top, width, height, 5);
  ctx.fillStyle = "rgba(6, 14, 22, 0.94)";
  ctx.shadowColor = labels[0].color;
  ctx.shadowBlur = 9;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1;
  ctx.strokeStyle = labels.length > 1
    ? "rgba(143, 166, 177, 0.68)"
    : labels[0].color;
  ctx.stroke();

  ctx.font = "700 12px Consolas, 'Cascadia Mono', monospace";
  ctx.textBaseline = "middle";
  for (let i = 0; i < labels.length; i++) {
    const rowY = top + paddingY + i * (rowHeight + rowGap);
    ctx.beginPath();
    ctx.arc(11, rowY + rowHeight / 2, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = labels[i].color;
    ctx.fill();

    ctx.fillStyle = "#d9ebf5";
    ctx.fillText(labels[i].text, 21, rowY + rowHeight / 2);
  }
  ctx.restore();
}

function drawVisualEffectParticles(ctx) {
  const particles = gameState.visualEffects.particles;
  if (particles.length === 0) {
    return;
  }

  ctx.save();
  for (let i = 0; i < particles.length; i++) {
    const particle = particles[i];
    const lifeRatio = Math.max(0, particle.lifetime / particle.maxLifetime);
    ctx.globalAlpha = particle.alpha * lifeRatio;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* --- 7.1 Dark Industrial Background ------------------------------------- */

function drawIndustrialBackground(ctx) {
  const w = GAME_CONFIG.logicalWidth;
  const h = GAME_CONFIG.logicalHeight;

  // Deep abyssal blue-teal base wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  wallGrad.addColorStop(0, PALETTE.wallTop);
  wallGrad.addColorStop(0.55, PALETTE.wallMid);
  wallGrad.addColorStop(1, PALETTE.wallBottom);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Distant recessed bulkhead panels
  ctx.fillStyle = PALETTE.recessedWall;
  const panelWidth = 180;
  for (let x = 110; x < w - 180; x += 220) {
    ctx.fillRect(x, 65, panelWidth, 490);
    ctx.strokeStyle = "rgba(103, 137, 163, 0.08)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 6, 72, panelWidth - 12, 476);
  }

  // Vertical structural steel ribs / pit columns
  const ribPositions = [18, 220, 445, 835, 1060, 1234];
  for (let i = 0; i < ribPositions.length; i++) {
    const rx = ribPositions[i];
    const ribGrad = ctx.createLinearGradient(rx, 0, rx + 28, 0);
    ribGrad.addColorStop(0, "#0b1622");
    ribGrad.addColorStop(0.45, "#192a3a");
    ribGrad.addColorStop(1, "#09121c");
    ctx.fillStyle = ribGrad;
    ctx.fillRect(rx, 0, 28, GAME_CONFIG.waterLevelY + 60);

    // Subtle rivet column along each steel rib
    ctx.fillStyle = "rgba(131, 169, 196, 0.16)";
    for (let ry = 76; ry < GAME_CONFIG.waterLevelY; ry += 42) {
      ctx.beginPath();
      ctx.arc(rx + 14, ry, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Horizontal structural cross-girders in the background
  const girderYs = [138, 392];
  for (let i = 0; i < girderYs.length; i++) {
    const gy = girderYs[i];
    const girderGrad = ctx.createLinearGradient(0, gy, 0, gy + 22);
    girderGrad.addColorStop(0, "#1c2e3f");
    girderGrad.addColorStop(0.5, "#111f2c");
    girderGrad.addColorStop(1, "#081119");
    ctx.fillStyle = girderGrad;
    ctx.fillRect(0, gy, w, 22);

    ctx.fillStyle = "rgba(131, 169, 196, 0.14)";
    ctx.fillRect(0, gy, w, 1.5);
  }

  // Overhead gantry ceiling beam
  const ceilingGrad = ctx.createLinearGradient(0, 0, 0, 46);
  ceilingGrad.addColorStop(0, "#0b1520");
  ceilingGrad.addColorStop(0.75, "#172736");
  ceilingGrad.addColorStop(1, "#0a131c");
  ctx.fillStyle = ceilingGrad;
  ctx.fillRect(0, 0, w, 46);

  ctx.fillStyle = "rgba(103, 137, 163, 0.25)";
  ctx.fillRect(0, 44, w, 2);

  // Subtle background auxiliary machinery (tanks & generator bays)
  drawBackgroundMachinery(ctx);

  // Subtle overhead light fixtures along the gantry
  const lampXs = [270, 640, 1010];
  for (let i = 0; i < lampXs.length; i++) {
    drawCeilingLamp(ctx, lampXs[i], 46);
  }
}

/**
 * Draws recessed background hydro machinery (pressure tanks, cooling fins,
 * and junction housings) to add depth without crowding the central pit.
 */
function drawBackgroundMachinery(ctx) {
  // Left & right cylindrical hydro-accumulator tanks behind outer pipes
  drawAccumulatorTank(ctx, 168, 268, 52, 168);
  drawAccumulatorTank(ctx, 1060, 268, 52, 168);

  // Recessed wall control cabinets flanking the central pit
  drawWallCabinet(ctx, 275, 290, 74, 108, true);
  drawWallCabinet(ctx, 931, 290, 74, 108, false);
}

function drawAccumulatorTank(ctx, x, y, width, height) {
  const grad = ctx.createLinearGradient(x, 0, x + width, 0);
  grad.addColorStop(0, "#0b1620");
  grad.addColorStop(0.35, "#213445");
  grad.addColorStop(0.7, "#132230");
  grad.addColorStop(1, "#081018");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 16);
  ctx.fill();

  ctx.strokeStyle = "rgba(103, 137, 163, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Horizontal steel mounting bands
  ctx.fillStyle = "#263b4e";
  ctx.fillRect(x - 3, y + 36, width + 6, 8);
  ctx.fillRect(x - 3, y + height - 44, width + 6, 8);
}

function drawWallCabinet(ctx, x, y, width, height, isLeft) {
  ctx.fillStyle = "#0e1d2b";
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = "rgba(83, 134, 163, 0.24)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, width, height);

  // Cooling vent louvers
  ctx.fillStyle = "rgba(5, 13, 21, 0.7)";
  for (let vy = y + 16; vy < y + 54; vy += 9) {
    ctx.fillRect(x + 12, vy, width - 24, 4);
  }

  // Subtle cyan status indicator LED
  const ledX = isLeft ? x + width - 16 : x + 16;
  ctx.beginPath();
  ctx.arc(ledX, y + height - 18, 3, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.fill();
}

function drawCeilingLamp(ctx, cx, y) {
  // Housing trapezoid
  ctx.fillStyle = "#1d2f40";
  ctx.beginPath();
  ctx.moveTo(cx - 38, y);
  ctx.lineTo(cx + 38, y);
  ctx.lineTo(cx + 28, y + 14);
  ctx.lineTo(cx - 28, y + 14);
  ctx.closePath();
  ctx.fill();

  // Glowing teal-white lens strip
  ctx.fillStyle = "#9feaf2";
  ctx.fillRect(cx - 22, y + 12, 44, 4);
}

/* --- 8.2 Industrial Pipes & Water Channels ------------------------------ */

/**
 * Reusable Phase 4 pipe renderer supporting layered depth ("background",
 * "foreground", or "all" when invoked directly).
 */
function drawIndustrialPipes(ctx, layer = "all") {
  if (layer === "background" || layer === "all") {
    drawBackgroundPipes(ctx);
  }
  if (layer === "foreground" || layer === "all") {
    drawForegroundPipes(ctx);
  }
}

function drawBackgroundPipes(ctx) {
  // Upper horizontal intake manifold pipes feeding the turbine housing
  drawHorizontalPipe(ctx, 85, 110, 480, 26, "#1f3243", "#385269", "#101b26");
  drawHorizontalPipe(ctx, 715, 110, 480, 26, "#1f3243", "#385269", "#101b26");

  // Lower horizontal cooling conduits
  drawHorizontalPipe(ctx, 90, 212, 405, 18, "#192a39", "#2e465b", "#0e1822");
  drawHorizontalPipe(ctx, 785, 212, 405, 18, "#192a39", "#2e465b", "#0e1822");

  // Connecting pipe elbows joining vertical penstocks to horizontal manifolds
  drawPipeElbow(ctx, 85, 123, 22, "#24384a");
  drawPipeElbow(ctx, 1195, 123, 22, "#24384a");

  // Bolted pipe joint flanges on upper manifold
  drawVerticalFlange(ctx, 240, 104, 14, 38, true);
  drawVerticalFlange(ctx, 430, 104, 14, 38, true);
  drawVerticalFlange(ctx, 850, 104, 14, 38, true);
  drawVerticalFlange(ctx, 1040, 104, 14, 38, true);

  // Left & Right side vertical penstock pipes descending into the water
  drawVerticalPipe(ctx, 64, 46, 565, 42, "#1c2e3f", "#3a566e", "#0d1721");
  drawVerticalPipe(ctx, 1174, 46, 565, 42, "#1c2e3f", "#3a566e", "#0d1721");

  // Horizontal bolted flanges on main vertical penstocks
  const flangeYs = [108, 250, 395, 515];
  for (let i = 0; i < flangeYs.length; i++) {
    drawHorizontalFlange(ctx, 57, flangeYs[i], 56, 13, true);
    drawHorizontalFlange(ctx, 1167, flangeYs[i], 56, 13, true);
  }

  // Recessed side water channels / sluice outlets in open bays above the sump
  drawWaterChannel(ctx, 266, 528, 82, 40);
  drawWaterChannel(ctx, 932, 528, 82, 40);

  // Industrial pressure gauges mounted on side conduits
  drawPressureGauge(ctx, 145, 184, 18, -0.6);
  drawPressureGauge(ctx, 1135, 184, 18, 0.35);
}

function drawForegroundPipes(ctx) {
  // Secondary drainage pipes flanking the central pit descending into the water
  drawVerticalPipe(ctx, 136, 480, 160, 20, "#1c2e3f", "#365066", "#0d1721");
  drawVerticalPipe(ctx, 1124, 480, 160, 20, "#1c2e3f", "#365066", "#0d1721");

  drawHorizontalFlange(ctx, 131, 535, 30, 10, true);
  drawHorizontalFlange(ctx, 1119, 535, 30, 10, true);

  // Valve wheel accents on vertical pipes
  drawValveWheel(ctx, 114, 326, 16);
  drawValveWheel(ctx, 1166, 326, 16);
}

function drawPipeElbow(ctx, cx, cy, radius, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "rgba(131, 169, 196, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Center joint rivet
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#5a7c96";
  ctx.fill();
}

function drawWaterChannel(ctx, x, y, width, height) {
  // Steel sluice housing opening into the tailrace pit
  ctx.fillStyle = "#08141e";
  ctx.fillRect(x, y, width, height);

  ctx.strokeStyle = "#354e63";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);

  // Protective vertical grate bars
  ctx.fillStyle = "#223648";
  for (let gx = x + 10; gx < x + width - 6; gx += 12) {
    ctx.fillRect(gx, y + 4, 4, height - 8);
  }

  // Subtle cyan water stream reflection exiting the channel
  const streamGrad = ctx.createLinearGradient(0, y + 18, 0, GAME_CONFIG.waterLevelY + 14);
  streamGrad.addColorStop(0, "rgba(57, 169, 184, 0.28)");
  streamGrad.addColorStop(1, "rgba(57, 169, 184, 0)");
  ctx.fillStyle = streamGrad;
  ctx.fillRect(x + 8, y + 18, width - 16, GAME_CONFIG.waterLevelY + 14 - (y + 18));
}

function drawHorizontalPipe(ctx, x, y, width, height, darkColor, lightColor, shadowColor) {
  const grad = ctx.createLinearGradient(0, y, 0, y + height);
  grad.addColorStop(0, shadowColor);
  grad.addColorStop(0.28, lightColor);
  grad.addColorStop(0.6, darkColor);
  grad.addColorStop(1, shadowColor);

  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);

  // Crisp top specular edge
  ctx.fillStyle = "rgba(131, 169, 196, 0.25)";
  ctx.fillRect(x, y + 2, width, 1.5);
}

function drawVerticalPipe(ctx, x, y, height, width, darkColor, lightColor, shadowColor) {
  const grad = ctx.createLinearGradient(x, 0, x + width, 0);
  grad.addColorStop(0, shadowColor);
  grad.addColorStop(0.3, lightColor);
  grad.addColorStop(0.65, darkColor);
  grad.addColorStop(1, shadowColor);

  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);

  // Specular vertical highlight
  ctx.fillStyle = "rgba(131, 169, 196, 0.22)";
  ctx.fillRect(x + width * 0.25, y, 2, height);
}

function drawVerticalFlange(ctx, x, y, width, height, withBolts = false) {
  const grad = ctx.createLinearGradient(0, y, 0, y + height);
  grad.addColorStop(0, "#101b26");
  grad.addColorStop(0.35, "#425f78");
  grad.addColorStop(1, "#0d161f");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = "rgba(131, 169, 196, 0.3)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  if (withBolts) {
    drawBoltRow(ctx, x + width * 0.5, y + 6, 0, 12, 3);
  }
}

function drawHorizontalFlange(ctx, x, y, width, height, withBolts = false) {
  const grad = ctx.createLinearGradient(x, 0, x + width, 0);
  grad.addColorStop(0, "#0d161f");
  grad.addColorStop(0.35, "#425f78");
  grad.addColorStop(1, "#0d161f");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = "rgba(131, 169, 196, 0.3)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  if (withBolts) {
    const count = Math.max(2, Math.floor(width / 22));
    const stepX = (width - 14) / Math.max(1, count - 1);
    drawBoltRow(ctx, x + 7, y + height * 0.5, stepX, 0, count);
  }
}

function drawBoltRow(ctx, startX, startY, stepX, stepY, count) {
  ctx.fillStyle = "#7ea3be";
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * stepX, startY + i * stepY, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPressureGauge(ctx, cx, cy, radius, needleAngle) {
  // Small mounting stem
  ctx.fillStyle = "#293e52";
  ctx.fillRect(cx - 4, cy + radius - 2, 8, 12);

  // Outer metallic bezel
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#2c4357";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#5a7c96";
  ctx.stroke();

  // Inner dark teal face
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
  ctx.fillStyle = "#081c26";
  ctx.fill();

  // Dial ticks
  ctx.strokeStyle = "rgba(108, 229, 240, 0.45)";
  ctx.lineWidth = 1.2;
  for (let a = -2.2; a <= 0.8; a += 0.6) {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (radius - 8), cy + Math.sin(a) * (radius - 8));
    ctx.lineTo(cx + Math.cos(a) * (radius - 5), cy + Math.sin(a) * (radius - 5));
    ctx.stroke();
  }

  // Needle
  const liveAngle = needleAngle + Math.sin(gameState.elapsedTime * 1.4 + cx) * 0.06;
  ctx.strokeStyle = PALETTE.amberGlow;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(liveAngle) * (radius - 6), cy + Math.sin(liveAngle) * (radius - 6));
  ctx.stroke();

  // Center pin
  ctx.beginPath();
  ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = "#83a9c4";
  ctx.fill();
}

function drawValveWheel(ctx, cx, cy, radius) {
  ctx.save();
  ctx.translate(cx, cy);

  // Connecting stem
  ctx.fillStyle = "#263a4d";
  ctx.fillRect(-10, -4, 20, 8);

  // Wheel rim
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "#3f657a";
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Spokes
  ctx.strokeStyle = "#2b4759";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -radius, Math.sin(a) * -radius);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#6789a3";
  ctx.fill();

  ctx.restore();
}

/* --- 8.3 Mechanical Supports & Hydroelectric Turbine Structure ---------- */

/**
 * Draws the industrial mounting platform, heavy metal support brackets,
 * diagonal truss struts, and bolted gusset plates anchoring the turbine.
 */
function drawMechanicalSupports(ctx) {
  const cx = GAME_CONFIG.turbineCenterX;
  const cy = GAME_CONFIG.turbineCenterY;

  // Heavy upper bearing bridge girder connecting the turbine shaft to side ribs
  const bridgeGrad = ctx.createLinearGradient(0, 146, 0, 174);
  bridgeGrad.addColorStop(0, "#2c4459");
  bridgeGrad.addColorStop(0.5, "#192a39");
  bridgeGrad.addColorStop(1, "#0c1620");
  ctx.fillStyle = bridgeGrad;
  ctx.fillRect(445, 148, 390, 22);
  ctx.fillStyle = "rgba(131, 169, 196, 0.22)";
  ctx.fillRect(445, 148, 390, 1.5);

  // Diagonal upper & lower steel support brackets anchoring the circular housing
  drawSupportBracket(ctx, cx - 156, cy - 52, 462, 166, true);
  drawSupportBracket(ctx, cx + 156, cy - 52, 818, 166, false);
  drawSupportBracket(ctx, cx - 144, cy + 78, 426, 502, true);
  drawSupportBracket(ctx, cx + 144, cy + 78, 854, 502, false);

  // Side horizontal anchor arms with bolted gusset plates
  drawHorizontalAnchorArm(ctx, 445, cy - 12, cx - 164, 24);
  drawHorizontalAnchorArm(ctx, cx + 164, cy - 12, 835, 24);

  // Industrial turbine mounting base / cradle supporting the circular frame
  const mountGrad = ctx.createLinearGradient(0, 476, 0, 506);
  mountGrad.addColorStop(0, "#314a60");
  mountGrad.addColorStop(0.5, "#1e3040");
  mountGrad.addColorStop(1, "#0f1a24");
  ctx.fillStyle = mountGrad;
  ctx.fillRect(cx - 165, 476, 330, 28);

  ctx.strokeStyle = "rgba(131, 169, 196, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 165, 476, 330, 28);

  // Anchor bolts along mounting cradle
  drawBoltRow(ctx, cx - 148, 490, 27, 0, 12);
}

function drawSupportBracket(ctx, startX, startY, endX, endY, isLeft) {
  ctx.save();

  // Outer shadow strut
  ctx.strokeStyle = "#0e1a24";
  ctx.lineWidth = 18;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Inner metallic steel beam
  ctx.strokeStyle = "#2b4257";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Top edge highlight
  ctx.strokeStyle = "rgba(131, 169, 196, 0.32)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(startX, startY - 3);
  ctx.lineTo(endX, endY - 3);
  ctx.stroke();

  // Bolted gusset plate at outer joint
  const plateX = isLeft ? endX - 10 : endX - 14;
  ctx.fillStyle = "#324c63";
  ctx.fillRect(plateX, endY - 12, 24, 24);
  ctx.strokeStyle = "rgba(131, 169, 196, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(plateX, endY - 12, 24, 24);
  drawBoltRow(ctx, plateX + 6, endY - 6, 12, 0, 2);
  drawBoltRow(ctx, plateX + 6, endY + 6, 12, 0, 2);

  ctx.restore();
}

function drawHorizontalAnchorArm(ctx, x1, y, x2, height) {
  const width = x2 - x1;
  if (width <= 0) {
    return;
  }

  const armGrad = ctx.createLinearGradient(0, y, 0, y + height);
  armGrad.addColorStop(0, "#355068");
  armGrad.addColorStop(0.5, "#1f3243");
  armGrad.addColorStop(1, "#0f1a24");
  ctx.fillStyle = armGrad;
  ctx.fillRect(x1, y, width, height);

  ctx.strokeStyle = "rgba(131, 169, 196, 0.3)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x1, y, width, height);

  // Joint bolts at both ends
  drawBoltRow(ctx, x1 + 10, y + height * 0.5, 16, 0, 2);
  drawBoltRow(ctx, x2 - 26, y + height * 0.5, 16, 0, 2);
}

/**
 * Draws the detailed 2D hydroelectric turbine assembly:
 * draft tube, vertical shaft, bolted outer circular frame, guide vanes,
 * rotating steel blades, and central rotor hub.
 */
function drawTurbine(ctx) {
  const turbine = gameState.turbine;
  const cx = turbine.x;
  const cy = turbine.y;
  const rotationAngle = turbine.rotationAngle;

  // Vertical drive shaft and bearing pedestal (stationary housing view)
  drawTurbineShaft(ctx);

  // Lower draft tube / discharge housing plunging down into water
  const draftGrad = ctx.createLinearGradient(cx - 125, 0, cx + 125, 0);
  draftGrad.addColorStop(0, "#0c1722");
  draftGrad.addColorStop(0.25, "#22374a");
  draftGrad.addColorStop(0.5, "#2f4a61");
  draftGrad.addColorStop(0.75, "#192938");
  draftGrad.addColorStop(1, "#0a131c");

  ctx.fillStyle = draftGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 110, cy + 75);
  ctx.lineTo(cx + 110, cy + 75);
  ctx.lineTo(cx + 148, GAME_CONFIG.logicalHeight);
  ctx.lineTo(cx - 148, GAME_CONFIG.logicalHeight);
  ctx.closePath();
  ctx.fill();

  // Draft tube flange collar cleanly below the mounting cradle
  drawHorizontalFlange(ctx, cx - 134, 504, 268, 18, true);

  // Circular outer spiral scroll-case housing ring
  const outerRadius = 176;
  const housingGrad = ctx.createRadialGradient(
    cx - 38,
    cy - 38,
    45,
    cx,
    cy,
    outerRadius
  );
  housingGrad.addColorStop(0, "#355169");
  housingGrad.addColorStop(0.7, "#1e3244");
  housingGrad.addColorStop(1, "#0d1822");

  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.fillStyle = housingGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#527491";
  ctx.stroke();

  // Segmented outer stator plate seams
  ctx.strokeStyle = "rgba(8, 17, 25, 0.65)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 138, cy + Math.sin(a) * 138);
    ctx.lineTo(cx + Math.cos(a) * outerRadius, cy + Math.sin(a) * outerRadius);
    ctx.stroke();
  }

  // Outer stator bolt ring (24 bolts)
  const boltCount = 24;
  ctx.fillStyle = "#7ba0bc";
  for (let i = 0; i < boltCount; i++) {
    const angle = (i / boltCount) * Math.PI * 2;
    const bx = cx + Math.cos(angle) * (outerRadius - 14);
    const by = cy + Math.sin(angle) * (outerRadius - 14);
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle cyan cardinal alignment indicators on outer frame
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const ix = cx + Math.cos(angle) * (outerRadius - 26);
    const iy = cy + Math.sin(angle) * (outerRadius - 26);
    ctx.beginPath();
    ctx.arc(ix, iy, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.tealGlow;
    ctx.fill();
  }

  // Recessed hydro-chamber interior
  const innerRadius = 134;
  const chamberGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, innerRadius);
  chamberGrad.addColorStop(0, "#145364");
  chamberGrad.addColorStop(0.65, "#092633");
  chamberGrad.addColorStop(1, "#041119");

  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
  ctx.fillStyle = chamberGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#163040";
  ctx.stroke();

  // Fixed stator guide vanes lining the outer perimeter of the chamber
  drawStatorGuideVanes(ctx, cx, cy, innerRadius - 2);

  // Circular arrangement of rotating metallic turbine runner blades
  drawTurbineBlades(ctx, cx, cy, innerRadius - 14, rotationAngle);

  // Protective inner runner shroud ring
  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius - 12, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(92, 224, 236, 0.28)";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Central rotor hub & shaft coupling cap rotating with the blades
  drawTurbineHub(ctx, cx, cy, rotationAngle);
}

/**
 * Draws the vertical central drive shaft, stepped bearing housings,
 * and upper generator flange couplings.
 */
function drawTurbineShaft(ctx) {
  const cx = GAME_CONFIG.turbineCenterX;
  const cy = GAME_CONFIG.turbineCenterY;

  // Main machined steel vertical shaft
  const shaftGrad = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
  shaftGrad.addColorStop(0, "#0e1924");
  shaftGrad.addColorStop(0.28, "#4b6a82");
  shaftGrad.addColorStop(0.5, "#6b8ea8");
  shaftGrad.addColorStop(0.75, "#24394b");
  shaftGrad.addColorStop(1, "#0b131c");
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(cx - 26, 46, 52, cy - 46);

  // Vertical specular steel reflection
  ctx.fillStyle = "rgba(180, 232, 245, 0.22)";
  ctx.fillRect(cx - 12, 46, 4, cy - 46);

  // Stepped bearing collars and bolted shaft couplings
  drawHorizontalFlange(ctx, cx - 54, 70, 108, 22, true);
  drawHorizontalFlange(ctx, cx - 44, 150, 88, 18, true);
  drawHorizontalFlange(ctx, cx - 38, 114, 76, 12, true);
}

function drawStatorGuideVanes(ctx, cx, cy, radius) {
  const vaneCount = 16;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "rgba(72, 108, 134, 0.55)";
  ctx.lineWidth = 3;

  for (let i = 0; i < vaneCount; i++) {
    const angle = (i / vaneCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(radius - 11, -3);
    ctx.lineTo(radius, 4);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawTurbineHub(ctx, cx, cy, rotationAngle) {
  // Outer machined rotor hub (static directional lighting)
  const hubGrad = ctx.createRadialGradient(cx - 12, cy - 12, 4, cx, cy, 42);
  hubGrad.addColorStop(0, "#7ea3be");
  hubGrad.addColorStop(0.5, "#2f495f");
  hubGrad.addColorStop(1, "#0f1a24");

  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#567996";
  ctx.stroke();

  // Rotating hub coupling bolts & keyed cap splines locked to the blades
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationAngle);

  ctx.fillStyle = "#98bdd6";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 29, Math.sin(a) * 29, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center shaft lock-cap & cyan telemetry ring
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fillStyle = "#11212e";
  ctx.fill();
  ctx.strokeStyle = PALETTE.tealGlow;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Rotating machined keyway splines connecting lock-cap to hub
  ctx.strokeStyle = "rgba(108, 229, 240, 0.48)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
    ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.tealBright;
  ctx.fill();

  ctx.restore();
}

/**
 * Draws evenly spaced metallic turbine blades arranged in a circle
 * around the central shaft using multi-shade steel bevels.
 */
function drawTurbineBlades(ctx, cx, cy, maxRadius, baseAngle) {
  const bladeCount = 8;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(baseAngle);

  for (let i = 0; i < bladeCount; i++) {
    ctx.save();
    ctx.rotate((i / bladeCount) * Math.PI * 2);

    // Primary blade body (mid-to-light steel gradient)
    const bladeGrad = ctx.createLinearGradient(34, -18, maxRadius, 20);
    bladeGrad.addColorStop(0, "#243b4d");
    bladeGrad.addColorStop(0.45, "#4c728d");
    bladeGrad.addColorStop(0.85, "#2b4559");
    bladeGrad.addColorStop(1, "#162936");

    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(34, -9);
    ctx.quadraticCurveTo(maxRadius * 0.58, -24, maxRadius, -5);
    ctx.lineTo(maxRadius - 3, 14);
    ctx.quadraticCurveTo(maxRadius * 0.54, 4, 34, 12);
    ctx.closePath();
    ctx.fill();

    // Lower darker steel bevel face for metallic 3D depth
    ctx.fillStyle = "rgba(10, 20, 29, 0.42)";
    ctx.beginPath();
    ctx.moveTo(34, 2);
    ctx.quadraticCurveTo(maxRadius * 0.56, -4, maxRadius - 1, 5);
    ctx.lineTo(maxRadius - 3, 14);
    ctx.quadraticCurveTo(maxRadius * 0.54, 4, 34, 12);
    ctx.closePath();
    ctx.fill();

    // Subtle cyan specular reflection along leading edge
    ctx.strokeStyle = "rgba(108, 229, 240, 0.34)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(34, -9);
    ctx.quadraticCurveTo(maxRadius * 0.58, -24, maxRadius, -5);
    ctx.stroke();

    // Root blade collar pin
    ctx.beginPath();
    ctx.arc(44, 1, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = "#6c8ea8";
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

/* --- 7.4 Metallic Platforms --------------------------------------------- */

function drawMetallicPlatforms(ctx) {
  // Left metallic service deck
  drawServiceDeck(ctx, 0, 492, 430, 32, true);

  // Right metallic service deck
  drawServiceDeck(ctx, 850, 492, 430, 32, false);
}

function drawCatwalkBridge(ctx, x, y, width, height) {
  // Background safety handrail behind catwalk
  ctx.strokeStyle = "rgba(95, 130, 156, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 28);
  ctx.lineTo(x + width, y - 28);
  ctx.moveTo(x, y - 14);
  ctx.lineTo(x + width, y - 14);
  ctx.stroke();

  for (let px = x + 20; px < x + width; px += 68) {
    ctx.fillStyle = "#263a4d";
    ctx.fillRect(px - 2, y - 28, 4, 28);
  }

  // Steel truss deck
  const grad = ctx.createLinearGradient(0, y, 0, y + height);
  grad.addColorStop(0, "#2c4257");
  grad.addColorStop(1, "#121e29");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);

  ctx.fillStyle = "rgba(131, 169, 196, 0.28)";
  ctx.fillRect(x, y, width, 2);
}

function drawServiceDeck(ctx, x, y, width, height, isLeft) {
  // Support piers extending down into the water
  const pierXs = isLeft ? [48, 220, 378] : [882, 1040, 1212];
  for (let i = 0; i < pierXs.length; i++) {
    const px = pierXs[i];
    const pierGrad = ctx.createLinearGradient(px, 0, px + 22, 0);
    pierGrad.addColorStop(0, "#0c151e");
    pierGrad.addColorStop(0.4, "#24384a");
    pierGrad.addColorStop(1, "#091119");
    ctx.fillStyle = pierGrad;
    ctx.fillRect(px, y + height, 22, GAME_CONFIG.logicalHeight - (y + height));
  }

  // Diagonal under-deck gusset struts
  ctx.strokeStyle = "#1f3243";
  ctx.lineWidth = 8;
  const strutAnchorX = isLeft ? x + width - 38 : x + 38;
  const strutBaseX = isLeft ? x + width - 115 : x + 115;
  ctx.beginPath();
  ctx.moveTo(strutAnchorX, y + height);
  ctx.lineTo(strutBaseX, y + height + 58);
  ctx.stroke();

  // Safety handrail posts & rails
  const railTopY = y - 34;
  ctx.strokeStyle = "#3c5870";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, railTopY);
  ctx.lineTo(x + width, railTopY);
  ctx.stroke();

  ctx.strokeStyle = "#293f52";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 17);
  ctx.lineTo(x + width, y - 17);
  ctx.stroke();

  const postStart = isLeft ? 28 : x + 12;
  const postEnd = isLeft ? width - 12 : x + width - 28;
  ctx.fillStyle = "#324b61";
  for (let px = postStart; px <= postEnd; px += 80) {
    ctx.fillRect(px - 2.5, railTopY, 5, 34);
  }

  // Main metallic deck beam
  const deckGrad = ctx.createLinearGradient(0, y, 0, y + height);
  deckGrad.addColorStop(0, "#3d5870");
  deckGrad.addColorStop(0.2, "#293f52");
  deckGrad.addColorStop(0.8, "#162431");
  deckGrad.addColorStop(1, "#0b141c");
  ctx.fillStyle = deckGrad;
  ctx.fillRect(x, y, width, height);

  // Top metallic tread plate highlight
  ctx.fillStyle = "#6c8ea8";
  ctx.fillRect(x, y, width, 3);

  // Muted industrial hazard striping near inner pit edge
  const trimX = isLeft ? x + width - 64 : x;
  ctx.fillStyle = "rgba(226, 162, 59, 0.35)";
  ctx.fillRect(trimX, y + 4, 64, 5);

  // Rivets along deck girder
  ctx.fillStyle = "rgba(131, 169, 196, 0.32)";
  for (let rx = x + 18; rx < x + width - 12; rx += 32) {
    ctx.beginPath();
    ctx.arc(rx, y + height * 0.55, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* --- 8.5 Phase 5: Bobbin Assembly & Thread Spool ------------------------ */

/**
 * Draws the central mechanical bobbin assembly mounted across the pit:
 * foreground mounting crossbar, circular bearing brackets, horizontal shaft,
 * left/right circular side plates, and central machined steel drum.
 */
function drawBobbin(ctx) {
  const bobbin = gameState.bobbin;
  const cx = bobbin.x;
  const cy = bobbin.y;
  const halfW = bobbin.width * 0.5;

  // Foreground steel mounting beam bridging left and right service decks
  const beamGrad = ctx.createLinearGradient(0, cy + 32, 0, cy + 48);
  beamGrad.addColorStop(0, "#324c63");
  beamGrad.addColorStop(0.5, "#1b2d3d");
  beamGrad.addColorStop(1, "#0b141d");
  ctx.fillStyle = beamGrad;
  ctx.fillRect(424, cy + 32, 432, 16);
  ctx.strokeStyle = "rgba(131, 169, 196, 0.28)";
  ctx.lineWidth = 1;
  ctx.strokeRect(424, cy + 32, 432, 16);

  // Bolted end-plates anchoring the bobbin beam to both decks
  drawVerticalFlange(ctx, 424, cy + 28, 14, 24, true);
  drawVerticalFlange(ctx, 842, cy + 28, 14, 24, true);

  // Circular bearing mounting brackets & pedestals on left and right sides
  drawBobbinMountingBracket(ctx, cx - halfW - 14, cy, cy + 32);
  drawBobbinMountingBracket(ctx, cx + halfW + 14, cy, cy + 32);

  // Central horizontal bobbin shaft
  drawBobbinShaft(ctx, cx, cy, bobbin.width);

  // Left circular side plate (behind drum for 3D cylindrical depth)
  drawBobbinSidePlates(ctx, cx, cy, bobbin.width, bobbin.radius, bobbin.rotation, "left");

  // Central machined steel cylindrical bobbin drum
  drawBobbinDrum(ctx, cx, cy, bobbin.width - 20, bobbin.drumRadius);

  // Right circular side plate (foreground flange face)
  drawBobbinSidePlates(ctx, cx, cy, bobbin.width, bobbin.radius, bobbin.rotation, "right");
}

function drawBobbinMountingBracket(ctx, x, shaftY, baseY) {
  // Vertical mounting pedestal from foreground beam up to bearing collar
  const pedGrad = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
  pedGrad.addColorStop(0, "#101b26");
  pedGrad.addColorStop(0.45, "#3a566e");
  pedGrad.addColorStop(1, "#0d161f");
  ctx.fillStyle = pedGrad;
  ctx.fillRect(x - 10, shaftY, 20, baseY - shaftY);

  // Bolted pedestal foot flange
  drawHorizontalFlange(ctx, x - 16, baseY - 6, 32, 8, true);

  // Circular pillow-block bearing housing around shaft
  const ringGrad = ctx.createRadialGradient(x - 4, shaftY - 4, 2, x, shaftY, 17);
  ringGrad.addColorStop(0, "#5c7e99");
  ringGrad.addColorStop(0.65, "#283e52");
  ringGrad.addColorStop(1, "#101b26");
  ctx.beginPath();
  ctx.arc(x, shaftY, 17, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#6c8ea8";
  ctx.stroke();

  // Bearing cap bolts
  ctx.fillStyle = "#9abfd8";
  ctx.beginPath();
  ctx.arc(x - 9, shaftY - 8, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 9, shaftY - 8, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draws the central horizontal steel shaft passing through the bobbin
 * with stepped collars and machined end caps.
 */
function drawBobbinShaft(ctx, cx, cy, width) {
  const shaftHalfLen = width * 0.5 + 32;
  const shaftRadius = 8;

  const shaftGrad = ctx.createLinearGradient(0, cy - shaftRadius, 0, cy + shaftRadius);
  shaftGrad.addColorStop(0, "#0f1a24");
  shaftGrad.addColorStop(0.3, "#7da3bf");
  shaftGrad.addColorStop(0.55, "#425f78");
  shaftGrad.addColorStop(1, "#0b131c");

  ctx.fillStyle = shaftGrad;
  ctx.fillRect(cx - shaftHalfLen, cy - shaftRadius, shaftHalfLen * 2, shaftRadius * 2);

  // Crisp top highlight along the axle
  ctx.fillStyle = "rgba(200, 238, 248, 0.35)";
  ctx.fillRect(cx - shaftHalfLen, cy - shaftRadius + 2, shaftHalfLen * 2, 1.5);

  // Machined shaft end caps
  drawVerticalFlange(ctx, cx - shaftHalfLen - 4, cy - 10, 6, 20, false);
  drawVerticalFlange(ctx, cx + shaftHalfLen - 2, cy - 10, 6, 20, false);
}

function drawBobbinDrum(ctx, cx, cy, drumWidth, drumRadius) {
  const leftX = cx - drumWidth * 0.5;

  // Steel-grey cylindrical core gradient
  const drumGrad = ctx.createLinearGradient(0, cy - drumRadius, 0, cy + drumRadius);
  drumGrad.addColorStop(0, "#12202d");
  drumGrad.addColorStop(0.22, "#4f708a");
  drumGrad.addColorStop(0.38, "#6f93ad");
  drumGrad.addColorStop(0.68, "#2a4154");
  drumGrad.addColorStop(1, "#0c1620");

  ctx.fillStyle = drumGrad;
  ctx.fillRect(leftX, cy - drumRadius, drumWidth, drumRadius * 2);

  // Machined thread-guide grooves along the steel cylinder
  ctx.strokeStyle = "rgba(8, 16, 24, 0.48)";
  ctx.lineWidth = 1.5;
  for (let gx = leftX + 12; gx < leftX + drumWidth - 6; gx += 11) {
    ctx.beginPath();
    ctx.moveTo(gx, cy - drumRadius + 2);
    ctx.lineTo(gx, cy + drumRadius - 2);
    ctx.stroke();
  }

  // Subtle cyan calibration ring at drum center (thread attachment reference)
  ctx.strokeStyle = "rgba(92, 224, 236, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - drumRadius + 1);
  ctx.lineTo(cx, cy + drumRadius - 1);
  ctx.stroke();

  // Top cylindrical specular edge
  ctx.fillStyle = "rgba(180, 232, 245, 0.28)";
  ctx.fillRect(leftX, cy - drumRadius + 2, drumWidth, 2);
}

/**
 * Draws the left and right circular bobbin side plates with metallic outer rims,
 * recessed flange faces, and rotating mechanical bolt details.
 */
function drawBobbinSidePlates(ctx, cx, cy, width, radius, rotation, side = "all") {
  const plateOffset = width * 0.5 - 8;

  if (side === "left" || side === "all") {
    drawSingleBobbinPlate(ctx, cx - plateOffset, cy, 13, radius, rotation, false);
  }
  if (side === "right" || side === "all") {
    drawSingleBobbinPlate(ctx, cx + plateOffset, cy, 14, radius, rotation, true);
  }
}

function drawSingleBobbinPlate(ctx, px, py, rx, ry, rotation, isFrontFace) {
  ctx.save();
  ctx.translate(px, py);

  // Outer metallic rim thickness (extruded cylinder edge)
  ctx.beginPath();
  ctx.ellipse(isFrontFace ? -4 : 4, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#162634";
  ctx.fill();

  // Main circular steel plate face
  const plateGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  plateGrad.addColorStop(0, "#5e819c");
  plateGrad.addColorStop(0.5, "#2b4257");
  plateGrad.addColorStop(1, "#13212e");

  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = plateGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#7da3bf";
  ctx.stroke();

  // Recessed inner flange groove
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.72, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#1a2c3b";
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(92, 224, 236, 0.3)";
  ctx.stroke();

  // Mechanical bolt pattern around the flange
  const boltCount = 6;
  ctx.fillStyle = "#8cb2cc";
  for (let i = 0; i < boltCount; i++) {
    const a = rotation + (i / boltCount) * Math.PI * 2;
    const bx = Math.cos(a) * (rx * 0.56);
    const by = Math.sin(a) * (ry * 0.68);
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Raised central hub boss around the bobbin shaft
  if (isFrontFace) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.42, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#365169";
    ctx.fill();
    ctx.strokeStyle = "#7da3bf";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Shaft end bore highlight
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.2, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#5c809c";
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the separate thread spool assembly near the bobbin:
 * metallic spool holder, left/right circular spool sides, layered cyan thread,
 * central spool hole, and thread exit guide point.
 */
function drawThreadSpool(ctx) {
  const spool = gameState.spool;
  const sx = spool.x;
  const sy = spool.y;
  const fillRatio = spool.maxThread > 0
    ? Math.max(0, Math.min(1, spool.remainingThread / spool.maxThread))
    : 0;

  // Metallic holder bracket bolted to the left service deck
  drawSpoolHolder(ctx, sx, sy, spool.width, spool.radius);

  // Left circular spool side (rear flange)
  drawSpoolFlange(ctx, sx - spool.width * 0.4, sy, 9, spool.radius, false);

  // Wound cyan thread layers around the cylindrical core
  drawSpoolThreadLayers(ctx, sx, sy, spool.width * 0.8, spool.radius, fillRatio);

  // Right circular spool side (front flange with central spool hole)
  drawSpoolFlange(ctx, sx + spool.width * 0.4, sy, 10, spool.radius, true);

  // Thread exit nozzle & cyan leader indicator
  drawSpoolExitPoint(ctx, spool.threadExitPoint.x, spool.threadExitPoint.y);
}

/**
 * Draws the metallic spool holder stand and yoke arms mounted on the deck.
 */
function drawSpoolHolder(ctx, x, y, width, radius) {
  const deckTopY = 492;
  const halfSpan = width * 0.5 + 8;

  // Bolted steel mounting base on top of the left service deck
  const baseGrad = ctx.createLinearGradient(0, deckTopY - 10, 0, deckTopY);
  baseGrad.addColorStop(0, "#3b566e");
  baseGrad.addColorStop(1, "#162431");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(x - halfSpan - 6, deckTopY - 10, (halfSpan + 6) * 2, 10);
  ctx.strokeStyle = "rgba(131, 169, 196, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - halfSpan - 6, deckTopY - 10, (halfSpan + 6) * 2, 10);
  drawBoltRow(ctx, x - halfSpan, deckTopY - 5, halfSpan * 2, 0, 2);

  // Left & right vertical yoke support arms
  const armXs = [x - halfSpan + 2, x + halfSpan - 8];
  for (let i = 0; i < armXs.length; i++) {
    const ax = armXs[i];
    const armGrad = ctx.createLinearGradient(ax, 0, ax + 6, 0);
    armGrad.addColorStop(0, "#192a38");
    armGrad.addColorStop(0.5, "#466580");
    armGrad.addColorStop(1, "#13212e");
    ctx.fillStyle = armGrad;
    ctx.fillRect(ax, y - 4, 6, deckTopY - 10 - (y - 4));

    // Axle bearing ring at top of yoke arm
    ctx.beginPath();
    ctx.arc(ax + 3, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#355068";
    ctx.fill();
    ctx.strokeStyle = "#7da3bf";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Horizontal central spindle rod supporting the spool
  ctx.fillStyle = "#5c809c";
  ctx.fillRect(x - halfSpan, y - 3, halfSpan * 2, 6);

  // Small bracket arm reaching up to the thread exit guide
  const exit = gameState.spool.threadExitPoint;
  ctx.strokeStyle = "#3c5870";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + halfSpan - 5, y - 2);
  ctx.lineTo(exit.x, exit.y);
  ctx.stroke();
}

/**
 * Draws the cylindrical spool core and stacked cyan/teal thread layers
 * scaled smoothly by the remaining thread ratio.
 */
function drawSpoolThreadLayers(ctx, x, y, bodyWidth, maxFlangeRadius, fillRatio) {
  const leftX = x - bodyWidth * 0.5;
  const coreRadius = 11;
  const maxThreadRadius = maxFlangeRadius - 5;
  const activeRadius = coreRadius + (maxThreadRadius - coreRadius) * fillRatio;

  // Inner steel spool barrel
  ctx.fillStyle = "#182836";
  ctx.fillRect(leftX, y - coreRadius, bodyWidth, coreRadius * 2);

  if (fillRatio <= 0) {
    return;
  }

  // Cyan/teal wound thread cylinder shading
  const threadGrad = ctx.createLinearGradient(0, y - activeRadius, 0, y + activeRadius);
  threadGrad.addColorStop(0, "#0e4d5c");
  threadGrad.addColorStop(0.24, "#5ce0ec");
  threadGrad.addColorStop(0.4, "#8ff7ff");
  threadGrad.addColorStop(0.7, "#249dad");
  threadGrad.addColorStop(1, "#09323d");

  ctx.fillStyle = threadGrad;
  ctx.fillRect(leftX, y - activeRadius, bodyWidth, activeRadius * 2);

  // Individual vertical thread coil texture lines across spool width
  ctx.strokeStyle = "rgba(8, 46, 58, 0.45)";
  ctx.lineWidth = 1;
  for (let tx = leftX + 3; tx < leftX + bodyWidth - 2; tx += 4) {
    ctx.beginPath();
    ctx.moveTo(tx, y - activeRadius + 1);
    ctx.lineTo(tx, y + activeRadius - 1);
    ctx.stroke();
  }

  // Layered concentric edge rings showing stacked thread depth
  ctx.strokeStyle = "rgba(143, 247, 255, 0.35)";
  ctx.lineWidth = 1;
  for (let r = coreRadius + 4; r < activeRadius; r += 4.5) {
    ctx.beginPath();
    ctx.moveTo(leftX, y - r);
    ctx.lineTo(leftX + bodyWidth, y - r);
    ctx.stroke();
  }
}

function drawSpoolFlange(ctx, fx, fy, rx, ry, hasCenterHole) {
  ctx.save();
  ctx.translate(fx, fy);

  const flangeGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  flangeGrad.addColorStop(0, "#5c809c");
  flangeGrad.addColorStop(0.5, "#283f52");
  flangeGrad.addColorStop(1, "#121f2b");

  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = flangeGrad;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "#7da3bf";
  ctx.stroke();

  if (hasCenterHole) {
    // Central spool hole bore
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.42, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#08121b";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#5c809c";
    ctx.stroke();

    // Spindle pin center tip
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.22, 4.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#8cb2cc";
    ctx.fill();
  }

  ctx.restore();
}

function drawSpoolExitPoint(ctx, ex, ey) {
  const isEmpty = gameState.spool.isEmpty;

  // Metallic fairlead guide eyelet
  ctx.beginPath();
  ctx.arc(ex, ey, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = "#162634";
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = isEmpty ? "#5c809c" : PALETTE.tealBright;
  ctx.stroke();

  if (!isEmpty) {
    // Bright cyan thread tip resting in exit nozzle
    ctx.beginPath();
    ctx.arc(ex, ey, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = "#a8fbff";
    ctx.fill();
  }
}

/* --- 8.6 Phase 6: Bobbin Interaction Points & Highlights ---------------- */

/**
 * Draws the evenly distributed interaction markers around the bobbin
 * circumference, plus subtle boundary guidance and hover/selection highlights.
 */
function drawBobbinInteractionPoints(ctx) {
  const bobbin = gameState.bobbin;
  const points = gameState.bobbinPoints;
  if (points.length === 0) {
    return;
  }

  ctx.save();

  // Subtle circumference guide ring connecting interaction markers
  ctx.beginPath();
  ctx.arc(bobbin.x, bobbin.y, GAME_CONFIG.bobbinPointOrbitRadius, 0, Math.PI * 2);
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = gameState.bobbinCollision.isInsideBoundary
    ? "rgba(92, 224, 236, 0.32)"
    : "rgba(92, 224, 236, 0.14)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle bobbin collision boundary ring shown only while pointer is inside it
  if (gameState.bobbinCollision.isInsideBoundary) {
    ctx.beginPath();
    ctx.arc(bobbin.x, bobbin.y, bobbin.collisionRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(92, 224, 236, 0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Draw all circumference interaction markers
  const t = gameState.elapsedTime;
  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.0 + point.index * 0.78);
    const visibility = getTargetIndicatorVisibility(point);
    const objectiveState = getObjectivePointState(point.id);

    if (!point.active) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(103, 137, 163, ${(0.35 * visibility).toFixed(3)})`;
      ctx.fill();
      continue;
    }

    if (point.hovered || point.selected) {
      drawInteractionHighlight(ctx, point, pulse);
      continue;
    }

    // Normal state: small glowing outer ring + cyan circular marker dimmed by fog distance
    ctx.beginPath();
    const ringRadius = objectiveState === "next"
      ? 9 + pulse * 2
      : 7.5 + pulse * 1.3 * visibility;
    ctx.arc(point.x, point.y, ringRadius, 0, Math.PI * 2);
    if (objectiveState === "next") {
      ctx.strokeStyle = `rgba(226, 162, 59, ${(0.72 + pulse * 0.24).toFixed(3)})`;
    } else if (objectiveState === "incorrect") {
      ctx.strokeStyle = `rgba(255, 117, 86, ${(0.62 + pulse * 0.28).toFixed(3)})`;
    } else if (objectiveState === "remaining") {
      ctx.strokeStyle = `rgba(92, 224, 236, ${((0.5 + pulse * 0.2) * visibility).toFixed(3)})`;
    } else {
      const completedBoost = objectiveState === "completed" ? 0.18 : 0;
      ctx.strokeStyle = `rgba(45, 179, 196, ${((0.32 + pulse * 0.2 + completedBoost) * visibility).toFixed(3)})`;
    }
    ctx.lineWidth = objectiveState === "next" || objectiveState === "incorrect"
      ? 2
      : objectiveState === "remaining"
        ? 1.6
        : 1.2;
    ctx.stroke();

    ctx.save();
    ctx.globalAlpha = visibility;

    ctx.beginPath();
    ctx.arc(point.x, point.y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = "#102736";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = objectiveState === "next"
      ? PALETTE.amberGlow
      : objectiveState === "incorrect"
        ? "#ff7556"
        : PALETTE.tealBright;
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Returns the current objective role for a bobbin indicator.
 */
function getObjectivePointState(pointId) {
  const objective = gameState.objective;
  if (!objective.enabled || objective.isComplete) {
    return objective.isComplete && objective.completedPatternPositions.some((position) => position.pointId === pointId)
      ? "completed"
      : "normal";
  }

  const expectedPointId = objective.remainingPositions[0];
  if (pointId === expectedPointId) {
    return "next";
  }
  if (
    objective.lastAttempt === "incorrect" &&
    objective.feedbackTimer > 0 &&
    pointId === objective.lastAttemptPointId
  ) {
    return "incorrect";
  }
  if (objective.remainingPositions.includes(pointId)) {
    return "remaining";
  }
  if (objective.completedPatternPositions.some((position) => position.pointId === pointId)) {
    return "completed";
  }
  return "normal";
}

/**
 * Draws the visual hover and/or selection highlight for an active bobbin point.
 */
function drawInteractionHighlight(ctx, point, pulse = 0.5) {
  ctx.save();
  ctx.translate(point.x, point.y);

  // Soft radial cyan glow
  const glowRadius = point.selected ? 22 : 19;
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, glowRadius);
  glow.addColorStop(
    0,
    point.selected ? "rgba(168, 251, 255, 0.55)" : "rgba(108, 229, 240, 0.42)"
  );
  glow.addColorStop(1, "rgba(45, 179, 196, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Outer highlight ring matching interaction radius
  const ringRadius = point.selected ? point.radius + 1.5 : point.radius - 1 + pulse * 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
  ctx.strokeStyle = point.selected ? "#c9fcff" : "#8ff7ff";
  ctx.lineWidth = point.selected ? 2 : 1.6;
  ctx.stroke();

  // Extra lock-reticle ticks when selected
  if (point.selected) {
    const inner = ringRadius + 2;
    const outer = ringRadius + 5;
    ctx.strokeStyle = "#a8fbff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-outer, 0);
    ctx.lineTo(-inner, 0);
    ctx.moveTo(inner, 0);
    ctx.lineTo(outer, 0);
    ctx.moveTo(0, -outer);
    ctx.lineTo(0, -inner);
    ctx.moveTo(0, inner);
    ctx.lineTo(0, outer);
    ctx.stroke();
  }

  // Bright highlighted center dot
  ctx.beginPath();
  ctx.arc(0, 0, point.selected ? 5.2 : 4.6, 0, Math.PI * 2);
  ctx.fillStyle = point.selected ? "#e8feff" : "#a8fbff";
  ctx.fill();

  ctx.restore();
}

/* --- 8.7 Phase 7: Thread System & Visual Rendering ---------------------- */

/**
 * Initializes the thread data structure and builds the initial
 * spool-to-bobbin thread path.
 */
function initializeThread() {
  const thread = gameState.thread;
  thread.color = PALETTE.tealBright;
  thread.thickness = 2.6;
  thread.isVisible = true;
  thread.targetPointId = thread.targetPointId || "bobbin-pt-8";
  thread.visual.currentSag = GAME_CONFIG.threadDynamics.normalTensionSag;
  thread.visual.targetSag = GAME_CONFIG.threadDynamics.normalTensionSag;
  thread.visual.vibrationAmplitude = 0;
  thread.visual.vibrationOffset = 0;
  thread.visual.vibrationPhase = 0;
  thread.visual.tensionTone = gameState.tension.state;
  updateThreadPath();
}

/**
 * Returns the logical coordinates of the thread origin at the spool exit point.
 */
function getThreadStartPoint() {
  const exit = gameState.spool.threadExitPoint;
  return { x: exit.x, y: exit.y };
}

/**
 * Returns the logical coordinates of the connected active bobbin interaction point.
 */
function getThreadEndPoint() {
  const points = gameState.bobbinPoints;
  const preferredId = gameState.thread.targetPointId;

  for (let i = 0; i < points.length; i++) {
    if (points[i].id === preferredId && points[i].active) {
      return { x: points[i].x, y: points[i].y, id: points[i].id };
    }
  }

  for (let i = 0; i < points.length; i++) {
    if (points[i].active) {
      return { x: points[i].x, y: points[i].y, id: points[i].id };
    }
  }

  return null;
}

/**
 * Updates smooth visual thread sag and subtle backspin vibration using dt,
 * without altering winding validation, path endpoints, or spool consumption.
 * @param {number} dt
 */
function updateThreadDynamicVisuals(dt) {
  if (!Number.isFinite(dt) || dt <= 0) {
    return;
  }

  const dyn = GAME_CONFIG.threadDynamics;
  const tensionCfg = GAME_CONFIG.tension;
  const visual = gameState.thread.visual;
  const tensionVal = Number.isFinite(gameState.tension.current)
    ? gameState.tension.current
    : tensionCfg.baseline;

  // Map tension (0..100) smoothly to sag: loose at LOW, stable at NORMAL, tight at HIGH
  if (tensionVal <= tensionCfg.baseline) {
    const ratio = tensionCfg.baseline > 0 ? Math.max(0, tensionVal / tensionCfg.baseline) : 1;
    visual.targetSag = dyn.lowTensionSag + (dyn.normalTensionSag - dyn.lowTensionSag) * ratio;
  } else {
    const span = Math.max(1, tensionCfg.max - tensionCfg.baseline);
    const ratio = Math.min(1, (tensionVal - tensionCfg.baseline) / span);
    visual.targetSag = dyn.normalTensionSag + (dyn.highTensionSag - dyn.normalTensionSag) * ratio;
  }

  const sagBlend = 1 - Math.exp(-dyn.sagSmoothingRate * dt);
  visual.currentSag += (visual.targetSag - visual.currentSag) * sagBlend;
  visual.tensionTone = gameState.tension.state;

  // Subtle bounded vibration during turbine backspin
  const turbine = gameState.turbine;
  const backspinRatio = turbine.isBackspinning
    ? Math.min(1, Math.abs(turbine.angularVelocity) / GAME_CONFIG.turbine.maxBackspinSpeed)
    : 0;
  const targetVibAmp = backspinRatio * dyn.backspinVibAmp;
  const vibBlend = 1 - Math.exp(-dyn.vibSmoothingRate * dt);

  visual.vibrationAmplitude += (targetVibAmp - visual.vibrationAmplitude) * vibBlend;
  visual.vibrationPhase =
    (visual.vibrationPhase + dyn.backspinVibFreq * dt) % (Math.PI * 2);
  visual.vibrationOffset = Math.sin(visual.vibrationPhase) * visual.vibrationAmplitude;
}

/**
 * Rebuilds the ordered thread path array from the spool exit point
 * to the connected bobbin interaction point with tension-based sag
 * and subtle backspin vibration while keeping endpoints locked.
 */
function updateThreadPath() {
  const thread = gameState.thread;
  const start = getThreadStartPoint();
  const end = getThreadEndPoint();

  thread.startX = start.x;
  thread.startY = start.y;

  if (!end) {
    thread.isConnected = false;
    thread.endX = start.x;
    thread.endY = start.y;
    thread.points = [{ x: start.x, y: start.y }];
    return;
  }

  thread.isConnected = true;
  thread.endX = end.x;
  thread.endY = end.y;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const span = Math.sqrt(dx ** 2 + dy ** 2);
  const dyn = GAME_CONFIG.threadDynamics;
  const visual = thread.visual;

  // Scale sag gently by span while reflecting LOW / NORMAL / HIGH tension
  const baseSag = Math.min(visual.currentSag, span * 0.16);
  const swayScale = visual.tensionTone === "HIGH" ? 0.35 : visual.tensionTone === "LOW" ? 1.35 : 1.0;
  const sag = baseSag + Math.sin(gameState.elapsedTime * 1.5) * dyn.ambientSwayAmp * swayScale;

  const ctrlX = (start.x + end.x) * 0.5;
  const ctrlY = (start.y + end.y) * 0.5 + sag;

  // Unit perpendicular vector for bounded transverse vibration
  const safeSpan = span > 0.001 ? span : 1;
  const perpX = -dy / safeSpan;
  const perpY = dx / safeSpan;

  const segmentCount = 14;
  const pathPoints = [];

  for (let i = 0; i <= segmentCount; i++) {
    const t = i / segmentCount;
    const inv = 1 - t;
    let px = inv * inv * start.x + 2 * inv * t * ctrlX + t * t * end.x;
    let py = inv * inv * start.y + 2 * inv * t * ctrlY + t * t * end.y;

    // Keep endpoints (i=0, i=segmentCount) strictly locked to start and end
    if (i > 0 && i < segmentCount && visual.vibrationAmplitude > 0.01) {
      const envelope = Math.sin(t * Math.PI);
      const wave = Math.sin(t * Math.PI * 2 + visual.vibrationPhase);
      const offset = envelope * wave * visual.vibrationAmplitude;
      px += perpX * offset;
      py += perpY * offset;
    }

    pathPoints.push({
      x: Math.max(0, Math.min(GAME_CONFIG.logicalWidth, px)),
      y: Math.max(0, Math.min(GAME_CONFIG.logicalHeight, py))
    });
  }

  thread.feederPointCount = pathPoints.length;

  // Sync and append preserved wound thread points around the bobbin
  const wound = gameState.winding.woundPoints;
  for (let i = 0; i < wound.length; i++) {
    const node = wound[i];
    const bobbinPt = gameState.bobbinPoints[node.index];
    if (bobbinPt) {
      node.x = bobbinPt.x;
      node.y = bobbinPt.y;
    }
    if (i > 0) {
      pathPoints.push({ x: node.x, y: node.y });
    }
  }

  thread.points = pathPoints;
}

/**
 * Shared helper to stroke a smooth cyan/teal thread curve with ambient glow
 * and bright inner filament highlight.
 */
function strokeCyanThreadPath(ctx, traceCurveFn, thickness, color, glowAlpha = 0.28) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  traceCurveFn();
  ctx.strokeStyle = `rgba(45, 179, 196, ${glowAlpha})`;
  ctx.lineWidth = thickness + 5;
  ctx.stroke();

  traceCurveFn();
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.stroke();

  traceCurveFn();
  ctx.strokeStyle = "rgba(214, 254, 255, 0.65)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the smooth flexible cyan/teal thread connecting the spool exit point
 * to the bobbin interaction point, visually reflecting tension & backspin.
 */
function drawThread(ctx) {
  const thread = gameState.thread;
  const feederLen = thread.feederPointCount || thread.points.length;
  if (!thread.isVisible || feederLen < 2) {
    return;
  }

  const pts = thread.points;
  const tone = thread.visual.tensionTone;
  const visualColor =
    tone === "HIGH" ? "#9ff9ff" : tone === "LOW" ? "#45c4d4" : thread.color;
  const visualThickness =
    tone === "HIGH"
      ? Math.max(2.0, thread.thickness - 0.3)
      : tone === "LOW"
        ? thread.thickness + 0.25
        : thread.thickness;
  const glowAlpha = tone === "HIGH" ? 0.42 : tone === "LOW" ? 0.2 : 0.28;

  strokeCyanThreadPath(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < feederLen - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) * 0.5;
        const midY = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[feederLen - 1];
      ctx.lineTo(last.x, last.y);
    },
    visualThickness,
    visualColor,
    glowAlpha
  );

  // Subtle glowing feedback near the spool exit and bobbin connection point
  if (thread.isConnected) {
    const pulse = 0.7 + 0.3 * Math.sin(gameState.elapsedTime * 2.6);
    drawPointGlow(
      ctx,
      thread.startX,
      thread.startY,
      14,
      `rgba(108, 229, 240, ${0.32 * pulse})`
    );
    drawPointGlow(
      ctx,
      thread.endX,
      thread.endY,
      18,
      `rgba(143, 247, 255, ${0.42 * pulse})`
    );

    ctx.save();
    ctx.beginPath();
    ctx.arc(thread.endX, thread.endY, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = "#e8feff";
    ctx.fill();
    ctx.restore();
  }
}

/* --- 8.8 Phase 8: Wound Thread Rendering -------------------------------- */

/**
 * Draws completed continuous thread segments wound around the bobbin
 * plus the live trailing drag segment while winding is in progress.
 */
function drawWoundThread(ctx) {
  const thread = gameState.thread;
  const winding = gameState.winding;
  const wound = winding.woundPoints;

  if (!thread.isVisible || wound.length === 0) {
    return;
  }

  const bobbin = gameState.bobbin;
  const orbitRadius = GAME_CONFIG.bobbinPointOrbitRadius;
  const count = gameState.bobbinPoints.length;

  // Draw completed continuous wound segments hugging the bobbin circumference
  if (wound.length >= 2) {
    strokeCyanThreadPath(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(wound[0].x, wound[0].y);

        for (let i = 1; i < wound.length; i++) {
          const prev = wound[i - 1];
          const curr = wound[i];
          const stepDir = getWindingDirection(prev.index, curr.index);

          if (stepDir && count > 0) {
            const prevPt = gameState.bobbinPoints[prev.index];
            const currPt = gameState.bobbinPoints[curr.index];
            const a1 = prevPt ? prevPt.angle + bobbin.rotation : Math.atan2(prev.y - bobbin.y, prev.x - bobbin.x);
            const a2 = currPt ? currPt.angle + bobbin.rotation : Math.atan2(curr.y - bobbin.y, curr.x - bobbin.x);
            const ccw = stepDir === "counterclockwise";
            ctx.arc(bobbin.x, bobbin.y, orbitRadius, a1, a2, ccw);
          } else {
            ctx.lineTo(curr.x, curr.y);
          }
        }
      },
      thread.thickness + 0.2,
      "#7df2fc"
    );

    // Subtle wrap-joint glow nodes along completed bobbin points
    ctx.save();
    ctx.fillStyle = "#d8feff";
    for (let i = 0; i < wound.length; i++) {
      ctx.beginPath();
      ctx.arc(wound[i].x, wound[i].y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw active trailing thread guide from current bobbin point to mouse during drag
  if (
    winding.isWinding &&
    winding.previewPoint &&
    winding.visualPreviewPoint &&
    wound.length > 0
  ) {
    const tip = wound[wound.length - 1];
    const preview = winding.visualPreviewPoint;
    const tone = thread.visual.tensionTone;
    const midX = (tip.x + preview.x) * 0.5;
    const midY = (tip.y + preview.y) * 0.5;
    const dragSag = tone === "LOW" ? 9 : tone === "NORMAL" ? 2.5 : 0;
    const vibOffset = thread.visual.vibrationOffset;

    const traceDragLine = () => {
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(midX, midY + dragSag + vibOffset, preview.x, preview.y);
    };

    ctx.save();
    ctx.lineCap = "round";
    traceDragLine();
    ctx.strokeStyle =
      tone === "HIGH" ? "rgba(159, 249, 255, 0.58)" : "rgba(108, 229, 240, 0.45)";
    ctx.lineWidth = thread.thickness + 2;
    ctx.stroke();

    traceDragLine();
    ctx.strokeStyle = tone === "HIGH" ? "#e8feff" : "#b4fbff";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
}

/* --- 7.5 Water / Dark Tailrace Sump Area -------------------------------- */

function drawWaterArea(ctx) {
  const w = GAME_CONFIG.logicalWidth;
  const h = GAME_CONFIG.logicalHeight;
  const waterY = GAME_CONFIG.waterLevelY;
  const t = gameState.elapsedTime;

  // Build animated wave path for the water surface
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, waterY);

  const step = 24;
  for (let x = 0; x <= w; x += step) {
    const wave1 = Math.sin(x * 0.015 + t * 1.4) * 3.2;
    const wave2 = Math.cos(x * 0.032 - t * 2.1) * 1.6;
    ctx.lineTo(x, waterY + wave1 + wave2);
  }
  ctx.lineTo(w, h);
  ctx.closePath();

  // Deep translucent water gradient
  const waterGrad = ctx.createLinearGradient(0, waterY, 0, h);
  waterGrad.addColorStop(0, "rgba(14, 64, 84, 0.78)");
  waterGrad.addColorStop(0.35, "rgba(8, 36, 52, 0.88)");
  waterGrad.addColorStop(1, "rgba(3, 14, 23, 0.96)");
  ctx.fillStyle = waterGrad;
  ctx.fill();

  // Clip underwater effects to the water body
  ctx.clip();

  // Subtle horizontal caustic shimmer bands
  for (let i = 0; i < 4; i++) {
    const bandY = waterY + 24 + i * 32;
    const offset = Math.sin(t * 0.9 + i * 1.7) * 35;
    const causticGrad = ctx.createLinearGradient(200 + offset, bandY, 1080 + offset, bandY);
    causticGrad.addColorStop(0, "rgba(45, 179, 196, 0)");
    causticGrad.addColorStop(0.5, "rgba(45, 179, 196, 0.08)");
    causticGrad.addColorStop(1, "rgba(45, 179, 196, 0)");
    ctx.fillStyle = causticGrad;
    ctx.fillRect(0, bandY, w, 6);
  }

  // Rising underwater micro-bubbles
  for (let i = 0; i < gameState.bubbles.length; i++) {
    const b = gameState.bubbles[i];
    const wobbleX = b.x + Math.sin(t * 2.2 + b.phase) * 3;
    ctx.beginPath();
    ctx.arc(wobbleX, b.y, b.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(108, 229, 240, ${b.alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();

  // Crisp glowing water meniscus line on the surface
  ctx.beginPath();
  for (let x = 0; x <= w; x += step) {
    const wave1 = Math.sin(x * 0.015 + t * 1.4) * 3.2;
    const wave2 = Math.cos(x * 0.032 - t * 2.1) * 1.6;
    const py = waterY + wave1 + wave2;
    if (x === 0) {
      ctx.moveTo(x, py);
    } else {
      ctx.lineTo(x, py);
    }
  }
  ctx.strokeStyle = "rgba(92, 206, 222, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

/* --- 7.6 Subtle Lighting ------------------------------------------------ */

function drawSubtleLighting(ctx) {
  const lampXs = [270, 640, 1010];

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  // Overhead volumetric spotlight cones
  for (let i = 0; i < lampXs.length; i++) {
    const lx = lampXs[i];
    const coneGrad = ctx.createLinearGradient(lx, 60, lx, 590);
    coneGrad.addColorStop(0, "rgba(108, 229, 240, 0.12)");
    coneGrad.addColorStop(0.55, "rgba(45, 179, 196, 0.045)");
    coneGrad.addColorStop(1, "rgba(45, 179, 196, 0)");

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(lx - 24, 60);
    ctx.lineTo(lx + 24, 60);
    ctx.lineTo(lx + 185, 590);
    ctx.lineTo(lx - 185, 590);
    ctx.closePath();
    ctx.fill();
  }

  // Soft turbine core ambient glow
  const cx = GAME_CONFIG.turbineCenterX;
  const cy = GAME_CONFIG.turbineCenterY;
  const coreGlow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 240);
  coreGlow.addColorStop(0, "rgba(45, 179, 196, 0.14)");
  coreGlow.addColorStop(0.5, "rgba(20, 89, 107, 0.06)");
  coreGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = coreGlow;
  ctx.fillRect(cx - 240, cy - 240, 480, 480);

  // Subtle amber warning pilot lights near platform edges
  const pulse = 0.65 + Math.sin(gameState.elapsedTime * 2.0) * 0.25;
  drawPointGlow(ctx, 418, 486, 26, `rgba(226, 162, 59, ${0.28 * pulse})`);
  drawPointGlow(ctx, 862, 486, 26, `rgba(226, 162, 59, ${0.28 * pulse})`);

  // Soft cyan accent glows around Phase 5 spool and bobbin assembly
  drawPointGlow(ctx, gameState.spool.x, gameState.spool.y, 70, "rgba(45, 179, 196, 0.12)");
  drawPointGlow(ctx, gameState.bobbin.x, gameState.bobbin.y, 95, "rgba(45, 179, 196, 0.1)");

  ctx.restore();
}

function drawPointGlow(ctx, x, y, radius, color) {
  const grad = ctx.createRadialGradient(x, y, 1, x, y, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/* --- 7.7 Atmospheric Background & Vignette ------------------------------ */

function drawAtmosphere(ctx) {
  const w = GAME_CONFIG.logicalWidth;
  const h = GAME_CONFIG.logicalHeight;
  const t = gameState.elapsedTime;

  // Floating suspended mist/dust motes
  for (let i = 0; i < gameState.motes.length; i++) {
    const m = gameState.motes[i];
    const mx = m.x + Math.sin(t * m.driftFreq + m.phase) * m.driftAmp;
    ctx.beginPath();
    ctx.arc(mx, m.y, m.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(159, 234, 242, ${m.alpha})`;
    ctx.fill();
  }

  // Soft depth haze near the waterline
  const mistGrad = ctx.createLinearGradient(0, GAME_CONFIG.waterLevelY - 75, 0, GAME_CONFIG.waterLevelY + 20);
  mistGrad.addColorStop(0, "rgba(12, 45, 62, 0)");
  mistGrad.addColorStop(0.75, "rgba(22, 82, 102, 0.14)");
  mistGrad.addColorStop(1, "rgba(12, 45, 62, 0)");
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, GAME_CONFIG.waterLevelY - 75, w, 95);

  // Subtle industrial vignette framing the screen
  const vignette = ctx.createRadialGradient(
    w * 0.5,
    h * 0.48,
    w * 0.28,
    w * 0.5,
    h * 0.5,
    w * 0.72
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(2, 6, 11, 0.62)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

/**
 * Draws lightweight drifting industrial mist layers within the logical
 * canvas boundaries while keeping HUD bands and player focus readable.
 */
function drawDriftingFog(ctx) {
  const cfg = GAME_CONFIG.fog;
  const fog = gameState.fog;
  if (!cfg.enabled || !fog.enabled || fog.opacity <= 0) {
    return;
  }

  const w = GAME_CONFIG.logicalWidth;
  const h = GAME_CONFIG.logicalHeight;
  const focus = getFogInteractionFocus();

  ctx.save();

  // Gentle vertical-feathered ambient industrial haze avoiding HUD top/bottom bands
  const veilAlpha = fog.opacity * 0.24;
  if (veilAlpha > 0.002) {
    const ambientVeil = ctx.createLinearGradient(0, cfg.topFadeY - 18, 0, cfg.bottomFadeY + 18);
    ambientVeil.addColorStop(0, "rgba(22, 54, 68, 0)");
    ambientVeil.addColorStop(0.22, `rgba(26, 62, 78, ${(veilAlpha * 0.75).toFixed(3)})`);
    ambientVeil.addColorStop(0.68, `rgba(34, 78, 96, ${veilAlpha.toFixed(3)})`);
    ambientVeil.addColorStop(1, "rgba(18, 46, 58, 0)");
    ctx.fillStyle = ambientVeil;
    ctx.fillRect(0, 0, w, h);
  }

  // Drifting elliptical mist plumes with seamless horizontal wraparound inside clip bounds
  for (let i = 0; i < fog.layers.length; i++) {
    const layer = fog.layers[i];
    const [r, g, b] = layer.tint;
    const offsets = [0];
    if (layer.x - layer.rx < 0) {
      offsets.push(w);
    }
    if (layer.x + layer.rx > w) {
      offsets.push(-w);
    }

    for (let j = 0; j < offsets.length; j++) {
      const drawX = layer.x + offsets[j];
      const focusDistance = Math.hypot(drawX - focus.x, layer.y - focus.y);
      const clearRadius = Math.max(1, cfg.interactionClearRadius);
      const clearProgress = Math.max(0, Math.min(1, (focusDistance - clearRadius) / clearRadius));
      const easedClearance = clearProgress * clearProgress * (3 - 2 * clearProgress);
      const focusClearance = 0.25 + 0.75 * easedClearance;

      const peakAlpha = Math.min(
        0.26,
        fog.opacity * layer.alphaWeight * 0.44 * focusClearance
      );
      if (peakAlpha <= 0.002) {
        continue;
      }

      ctx.save();
      ctx.translate(drawX, layer.y);
      ctx.scale(layer.rx, layer.ry);

      const plumeGrad = ctx.createRadialGradient(0, 0, 0.06, 0, 0, 1);
      plumeGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${peakAlpha.toFixed(3)})`);
      plumeGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${(peakAlpha * 0.48).toFixed(3)})`);
      plumeGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = plumeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

/* --- 8.8 Phase 3 Click Pulse & Custom Cursor ---------------------------- */

function drawClickPulses(ctx) {
  const pulses = gameState.interaction.clickPulses;
  if (pulses.length === 0) {
    return;
  }

  ctx.save();

  for (let i = 0; i < pulses.length; i++) {
    const pulse = pulses[i];
    const progress = Math.min(1, pulse.age / pulse.duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const alpha = 1 - progress;
    const radius = 6 + eased * pulse.maxRadius;

    // Expanding outer cyan shock ring
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(108, 229, 240, ${alpha * 0.85})`;
    ctx.lineWidth = 2.2 * (1 - progress * 0.5);
    ctx.stroke();

    // Subtle secondary inner pulse
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, radius * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(45, 179, 196, ${alpha * 0.25})`;
    ctx.fill();
  }

  ctx.restore();
}

function drawCustomCursor(ctx) {
  const interaction = gameState.interaction;
  if (!interaction.isInside) {
    return;
  }

  const x = interaction.mouseX;
  const y = interaction.mouseY;
  const pressed = interaction.isMouseDown;
  const outerRadius = pressed ? 13 : 16;
  const innerRadius = pressed ? 4.5 : 3.5;

  ctx.save();
  ctx.translate(x, y);

  // Subtle radial cyan glow behind the cursor
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
  glow.addColorStop(0, pressed ? "rgba(108, 229, 240, 0.36)" : "rgba(45, 179, 196, 0.24)");
  glow.addColorStop(1, "rgba(45, 179, 196, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();

  // Thin outer ring
  ctx.beginPath();
  ctx.arc(0, 0, outerRadius, 0, Math.PI * 2);
  ctx.strokeStyle = pressed ? "rgba(159, 243, 250, 0.92)" : "rgba(108, 229, 240, 0.72)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Crosshair-like tick lines
  const tickInner = innerRadius + 3;
  const tickOuter = outerRadius + 4;
  ctx.strokeStyle = "rgba(108, 229, 240, 0.85)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-tickOuter, 0);
  ctx.lineTo(-tickInner, 0);
  ctx.moveTo(tickInner, 0);
  ctx.lineTo(tickOuter, 0);
  ctx.moveTo(0, -tickOuter);
  ctx.lineTo(0, -tickInner);
  ctx.moveTo(0, tickInner);
  ctx.lineTo(0, tickOuter);
  ctx.stroke();

  // Small cyan center circle
  ctx.beginPath();
  ctx.arc(0, 0, innerRadius, 0, Math.PI * 2);
  ctx.fillStyle = pressed ? "#b4f8ff" : PALETTE.tealBright;
  ctx.fill();

  ctx.restore();
}

/* ==========================================================================
   9. HUD Display Synchronization
   ========================================================================== */

/**
 * Caches HUD DOM elements and populates initial placeholder values.
 */
function initHud() {
  hudElements.level = document.getElementById("hudLevel");
  hudElements.objective = document.getElementById("hudObjective");
  hudElements.objectiveProgress = document.getElementById("hudObjectiveProgress");
  hudElements.patternSequence = document.getElementById("hudPatternSequence");
  hudElements.scoreValue = document.getElementById("hudScore");
  hudElements.timer = document.getElementById("hudTimer");
  hudElements.tensionTrack = document.getElementById("hudTensionTrack");
  hudElements.tensionValue = document.getElementById("hudTensionValue");
  hudElements.tensionFill = document.getElementById("hudTensionFill");
  hudElements.tensionMarker = document.getElementById("hudTensionMarker");
  hudElements.fogTrack = document.getElementById("hudFogTrack");
  hudElements.fogValue = document.getElementById("hudFogValue");
  hudElements.fogFill = document.getElementById("hudFogFill");
  hudElements.spoolTrack = document.getElementById("hudSpoolTrack");
  hudElements.spoolValue = document.getElementById("hudSpoolValue");
  hudElements.spoolFill = document.getElementById("hudSpoolFill");
  hudElements.statusText = document.getElementById("hudStatusText");
  hudElements.statusLed = document.getElementById("hudStatusLed");
  hudElements.gameModal = document.getElementById("gameModal");
  hudElements.gameModalTitle = document.getElementById("gameModalTitle");
  hudElements.gameModalMessage = document.getElementById("gameModalMessage");
  hudElements.gameModalScore = document.getElementById("gameModalScore");
  hudElements.btnResume = document.getElementById("btnResume");
  hudElements.btnRetryLevel = document.getElementById("btnRetryLevel");
  hudElements.btnRestartCampaign = document.getElementById("btnRestartCampaign");
  hudElements.btnPlayAgain = document.getElementById("btnPlayAgain");

  syncHudDisplay();
}

/**
 * Updates the spool HUD text, bar width, and aria-valuenow only when changed.
 */
function updateSpoolHud() {
  const spool = gameState.spool;
  const displayRemaining = spool.isEmpty
    ? 0
    : spool.remainingThread < 1
      ? Math.ceil(spool.remainingThread)
      : Math.round(spool.remainingThread);

  if (
    hudElements.lastRenderedSpoolRemaining === displayRemaining &&
    hudElements.lastRenderedSpoolEmpty === spool.isEmpty
  ) {
    return;
  }

  hudElements.lastRenderedSpoolRemaining = displayRemaining;
  hudElements.lastRenderedSpoolEmpty = spool.isEmpty;

  const spoolRatio = spool.maxThread > 0
    ? Math.max(0, Math.min(1, spool.remainingThread / spool.maxThread))
    : 0;
  const spoolPct = spool.isEmpty ? 0 : Math.round(spoolRatio * 100);

  if (hudElements.spoolValue) {
    hudElements.spoolValue.textContent = spool.isEmpty
      ? `0 / ${spool.maxThread} m · EMPTY`
      : `${displayRemaining} / ${spool.maxThread} m (${spoolPct}%)`;
  }
  if (hudElements.spoolFill) {
    hudElements.spoolFill.style.width = `${spoolPct}%`;
  }
  if (hudElements.spoolTrack) {
    hudElements.spoolTrack.setAttribute("aria-valuenow", String(spoolPct));
  }
}

/**
 * Updates the tension HUD readout, bar width, marker position, and
 * aria-valuenow only when the displayed percentage or state changes.
 */
function updateTensionHud() {
  const percent = Math.max(0, Math.min(100, Math.round(gameState.hud.tensionPercent)));
  const label = gameState.hud.tensionLabel;

  if (
    hudElements.lastRenderedTensionPercent === percent &&
    hudElements.lastRenderedTensionLabel === label
  ) {
    return;
  }

  hudElements.lastRenderedTensionPercent = percent;
  hudElements.lastRenderedTensionLabel = label;

  if (hudElements.tensionValue) {
    hudElements.tensionValue.textContent = `${percent}% · ${label}`;
  }
  if (hudElements.tensionFill) {
    hudElements.tensionFill.style.width = `${percent}%`;
  }
  if (hudElements.tensionMarker) {
    hudElements.tensionMarker.style.left = `${percent}%`;
  }
  if (hudElements.tensionTrack) {
    hudElements.tensionTrack.setAttribute("aria-valuenow", String(percent));
  }
}

/**
 * Updates the HUD interaction status text and LED only when changed,
 * avoiding distracting DOM updates on every mousemove frame.
 */
function setInteractionStatus(message, ledTone) {
  const hud = gameState.hud;
  const nextLed = ledTone || "teal";

  if (hud.statusText === message && hud.statusLed === nextLed) {
    return;
  }

  hud.statusText = message;
  hud.statusLed = nextLed;

  if (hudElements.statusText) {
    hudElements.statusText.textContent = message;
  }

  if (hudElements.statusLed) {
    hudElements.statusLed.className = `status-led status-led--${nextLed}`;
  }
}

/**
 * Updates the fog visibility HUD readout, bar width, and aria-valuenow
 * only when the displayed percentage or label changes.
 */
function updateFogHud() {
  const fogPct = Math.max(0, Math.min(100, Math.round(gameState.hud.fogVisibilityPercent)));
  const label = gameState.hud.fogLabel;

  if (
    hudElements.lastRenderedFogPercent === fogPct &&
    hudElements.lastRenderedFogLabel === label
  ) {
    return;
  }

  hudElements.lastRenderedFogPercent = fogPct;
  hudElements.lastRenderedFogLabel = label;

  if (hudElements.fogValue) {
    hudElements.fogValue.textContent = `${fogPct}% · ${label}`;
  }
  if (hudElements.fogFill) {
    hudElements.fogFill.style.width = `${fogPct}%`;
  }
  if (hudElements.fogTrack) {
    hudElements.fogTrack.setAttribute("aria-valuenow", String(fogPct));
  }
}

/**
 * Updates HUD element text and bar widths from gameState.hud.
 */
function syncHudDisplay() {
  const hud = gameState.hud;

  if (hudElements.level) {
    hudElements.level.textContent = hud.levelText;
  }

  if (hudElements.objective) {
    hudElements.objective.textContent = hud.objectiveText;
  }

  updateObjectiveHud();

  if (hudElements.timer) {
    hudElements.timer.textContent = formatTimer(hud.timerSeconds);
  }

  hudElements.lastRenderedTensionPercent = null;
  hudElements.lastRenderedTensionLabel = null;
  updateTensionHud();

  hudElements.lastRenderedFogPercent = null;
  hudElements.lastRenderedFogLabel = null;
  updateFogHud();

  hudElements.lastRenderedSpoolRemaining = null;
  hudElements.lastRenderedSpoolEmpty = null;
  updateSpoolHud();

  if (hudElements.statusText) {
    hudElements.statusText.textContent = hud.statusText;
  }

  if (hudElements.statusLed) {
    hudElements.statusLed.className = `status-led status-led--${hud.statusLed}`;
  }

  updateScoreHud();
}

/**
 * Renders the bounded integer score in its HUD readout.
 */
function updateScoreHud() {
  if (!hudElements.scoreValue) {
    return;
  }
  const score = Number.isFinite(gameState.score.current)
    ? Math.max(GAME_CONFIG.scoring.minimumScore, Math.floor(gameState.score.current))
    : GAME_CONFIG.scoring.initialScore;
  hudElements.scoreValue.textContent = score.toLocaleString();
}

/**
 * Displays the configured seam sequence and its current progress in the HUD.
 */
function updateObjectiveHud() {
  const objective = gameState.objective;
  if (hudElements.objective) {
    hudElements.objective.textContent = objective.title || gameState.hud.objectiveText;
  }
  if (hudElements.patternSequence) {
    const labels = objective.requiredPattern.map((pointId) => {
      const point = gameState.bobbinPoints.find((candidate) => candidate.id === pointId);
      return String(point ? point.index + 1 : pointId).padStart(2, "0");
    });
    hudElements.patternSequence.textContent = `SEAM ${labels.join(" → ")}`;
    hudElements.patternSequence.setAttribute(
      "aria-label",
      `Required seam pattern: ${labels.join(", ")}`
    );
  }
  if (hudElements.objectiveProgress) {
    const completed = objective.completedPatternPositions.length;
    const total = objective.requiredPattern.length;
    let nextProgressText = "";
    if (objective.isComplete) {
      nextProgressText = `COMPLETE · ${total} / ${total}`;
    } else if (objective.lastAttempt === "incorrect" && objective.feedbackTimer > 0) {
      const expectedId = objective.remainingPositions[0];
      const expectedPoint = gameState.bobbinPoints.find((point) => point.id === expectedId);
      const expectedLabel = expectedPoint ? String(expectedPoint.index + 1).padStart(2, "0") : "--";
      nextProgressText = `MISSED · EXPECTED ${expectedLabel} · ${completed} / ${total}`;
    } else {
      const nextId = objective.remainingPositions[0];
      const nextPoint = gameState.bobbinPoints.find((point) => point.id === nextId);
      const nextLabel = nextPoint ? ` · NEXT ${String(nextPoint.index + 1).padStart(2, "0")}` : "";
      const correctLabel = objective.lastAttempt === "correct" ? "CORRECT · " : "";
      nextProgressText = `${correctLabel}${completed} / ${total}${nextLabel}`;
    }

    if (hudElements.lastRenderedObjectiveProgress !== nextProgressText) {
      hudElements.lastRenderedObjectiveProgress = nextProgressText;
      hudElements.objectiveProgress.textContent = nextProgressText;
    }
  }
}

/**
 * Formats seconds into MM:SS for the countdown timer display.
 * @param {number} totalSeconds
 * @returns {string}
 */
function formatTimer(totalSeconds) {
  const safeSeconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/* ==========================================================================
   10. Bootstrapping
   ========================================================================== */

window.addEventListener("DOMContentLoaded", initGame);
