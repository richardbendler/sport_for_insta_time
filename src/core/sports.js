import { BRAIN_MATH_SPORT_ID, BRAIN_MATH_SPORT_TEMPLATE, DEFAULT_CATEGORY_NAMES_BY_LANG, DEFAULT_DIFFICULTY, DEFAULT_ICON, DEFAULT_INCREMENTAL_TIME_FACTOR, SICK_MODE_SPORT_ID, SICK_MODE_SPORT_TEMPLATE } from "./config";

export const PRESET_KEYS = {};

export const STANDARD_SPORT_TRANSLATIONS = {
  pushups: {
    de: "Liegestütze",
    en: "Push-Ups",
    es: "Flexiones",
    fr: "Pompes",
  },
  situps: {
    de: "Situps",
    en: "Situps",
    es: "Abdominales",
    fr: "Abdos",
  },
  pullups: {
    de: "Klimmzüge",
    en: "Pull-Ups",
    es: "Dominadas",
    fr: "Tractions",
  },
};

export const RAW_STANDARD_SPORTS = [
  {
    id: "jogging",
    labels: {
      de: "Joggen",
      en: "Jogging",
      es: "Trotar",
      fr: "Jogging",
    },
    aliases: ["Laufen", "Dauerlauf", "Running"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: [
      "Beine (Quadrizeps, Beinbeuger, Waden)",
      "Gesäß",
      "Core",
      "Herz-Kreislauf",
    ],
  },
  {
    id: "treadmill_running",
    labels: {
      de: "Laufband",
      en: "Treadmill Running",
      es: "Cinta de correr",
      fr: "Tapis de course",
    },
    aliases: ["Indoor Laufen"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Kardio",
    muscleGroups: ["Beine", "Gesäß", "Core", "Herz-Kreislauf"],
  },
  {
    id: "treadmill_walking",
    labels: {
      de: "Laufband (Gehen)",
      en: "Walking (Treadmill)",
      es: "Caminar (cinta)",
      fr: "Marche (tapis)",
    },
    aliases: ["Walking", "Power Walking"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 90,
    useRawDifficulty: true,
    category: "Kardio",
    muscleGroups: ["Beine", "Gesäß", "Core", "Herz-Kreislauf"],
  },
  {
    id: "walking",
    labels: {
      de: "Gehen",
      en: "Walking",
      es: "Caminar",
      fr: "Marche",
    },
    aliases: ["Walk", "Walking", "Gehen", "Spazieren"],
    icon: "🚶",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 90,
    useRawDifficulty: true,
    category: "Kardio",
    muscleGroups: ["Beine", "Gesäß", "Core", "Herz-Kreislauf"],
  },
  {
    id: "cycling",
    labels: {
      de: "Radfahren",
      en: "Cycling",
      es: "Ciclismo",
      fr: "Cyclisme",
    },
    aliases: [
      "Cycling",
      "Bike",
      "Biking",
      "Radfahren",
      "Radeln",
      "Fahrrad fahren",
      "Fahrradfahren",
      "Radtour",
      "Radrennen",
      "Mountainbiken",
      "MTB",
      "Rennradfahren",
      "Velo",
      "Velofahren",
      "Bicicleta",
      "Ciclismo",
      "Ciclismo de ruta",
      "Bicicleta de carretera",
      "Ciclismo de montaña",
      "Bicicleta de montaña",
      "Outdoor cycling",
      "Outdoor bike",
      "Cyclisme",
      "Vélo",
      "Vélo de route",
      "Vélo tout-terrain",
      "Vélo de montagne",
      "VTT",
    ],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: ["Quadrizeps", "Gesäß", "Waden", "Herz-Kreislauf"],
  },
  {
    id: "stationary_bike",
    labels: {
      de: "Fahrradergometer",
      en: "Stationary Bike",
      es: "Bicicleta estática",
      fr: "Vélo d'appartement",
    },
    aliases: [
      "Stationary Bike",
      "Stationary Bicycle",
      "Indoor cycling",
      "Indoor bike",
      "Indoor bicycle",
      "Spinning",
      "Spinningbike",
      "Spin Bike",
      "Cycling trainer",
      "Bike trainer",
      "Heimtrainer",
      "Fahrradergometer",
      "Ergometer",
      "Radtrainer",
      "Radtraining",
      "Bicicleta estacionaria",
      "Bicicleta estática",
      "Bicicleta fija",
      "Bicicleta de interior",
      "Bicicleta de sala",
      "Bicicleta indoor",
      "Bicicleta spinning",
      "Vélo d'appartement",
      "Vélo stationnaire",
      "Vélo indoor",
    ],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Kardio",
    muscleGroups: ["Beine", "Gesäß", "Herz-Kreislauf"],
  },
  {
    id: "elliptical_trainer",
    labels: {
      de: "Crosstrainer",
      en: "Elliptical Trainer",
      es: "Elíptica",
      fr: "Vélo elliptique",
    },
    aliases: ["Ellipsentrainer"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: ["Beine", "Arme", "Schultern", "Core", "Herz-Kreislauf"],
  },
  {
    id: "rowing_machine",
    labels: {
      de: "Rudergerät",
      en: "Rowing Machine",
      es: "Máquina de remo",
      fr: "Rameur",
    },
    aliases: ["Indoor Rudern", "Ergometer Rudern"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Kardio",
    muscleGroups: [
      "Rücken",
      "Beine",
      "Gesäß",
      "Arme",
      "Core",
      "Herz-Kreislauf",
    ],
  },
  {
    id: "jump_rope",
    labels: {
      de: "Seilspringen",
      en: "Jump Rope",
      es: "Saltar la cuerda",
      fr: "Corde à sauter",
    },
    aliases: ["Jump Rope"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: ["Waden", "Beine", "Schultern", "Herz-Kreislauf"],
  },
  {
    id: "stair_climber",
    labels: {
      de: "Stairmaster / Treppensteiger",
      en: "Stair Climber",
      es: "Escaladora",
      fr: "Stepper escalier",
    },
    aliases: ["Stepper (Gerät)", "Stair Climber"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Kardio",
    muscleGroups: ["Quadrizeps", "Gesäß", "Waden", "Herz-Kreislauf"],
  },
  {
    id: "chest_press_machine",
    labels: {
      de: "Brustpresse",
      en: "Chest Press",
      es: "Press de pecho",
      fr: "Presse pectorale",
    },
    aliases: ["Chest Press", "Maschinen-Bankdrücken"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Geräte & Maschinen",
    muscleGroups: ["Brust", "Trizeps", "Schultern"],
  },
  {
    id: "pec_deck",
    labels: {
      de: "Butterfly",
      en: "Pec Deck / Machine Fly",
      es: "Peck deck / Aperturas en máquina",
      fr: "Pec deck / Écarté à la machine",
    },
    aliases: ["Pec Deck", "Brust-Fly Maschine", "Machine Fly", "Brustfliegen", "Butterfly Maschine", "Butterfly", "Fliegende", "Pec Deck Machine Fly"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Brust", "vordere Schulter"],
  },
  {
    id: "reverse_pec_deck",
    labels: {
      de: "Reverse Butterfly",
      en: "Reverse Pec Deck / Rear Delt Machine",
      es: "Aperturas inversas en máquina",
      fr: "Oiseau inversé machine",
    },
    aliases: ["Rear Delt Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["hintere Schulter", "oberer Rücken"],
  },
  {
    id: "leg_extension",
    labels: {
      de: "Beinstrecker",
      en: "Leg Extension",
      es: "Extensión de piernas",
      fr: "Extension des jambes",
    },
    aliases: ["Leg Extension"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Quadrizeps"],
  },
  {
    id: "leg_curl",
    labels: {
      de: "Beinbeuger",
      en: "Leg Curl",
      es: "Curl femoral",
      fr: "Leg curl",
    },
    aliases: ["Leg Curl"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Beinbeuger"],
  },
  {
    id: "ab_crunch_machine",
    labels: {
      de: "Bauchmaschine",
      en: "Ab Crunch Machine",
      es: "Máquina de abdominales",
      fr: "Machine à abdominaux",
    },
    aliases: ["Ab Crunch Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Bauch / Core"],
  },
  {
    id: "back_extension_machine",
    labels: {
      de: "Rückenstrecker-Maschine",
      en: "Back Extension Machine",
      es: "Máquina de extensión lumbar",
      fr: "Machine d'extension lombaire",
    },
    aliases: ["Back Extension Machine", "Rückenstrecker", "Rückenstrecker Maschine", "Hyperextension Maschine", "Rückenstrecken Maschine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Rückenstrecker", "Gesäß (sekundär)"],
  },
  {
    id: "biceps_curl_machine",
    labels: {
      de: "Bizepsmaschine",
      en: "Biceps Curl Machine",
      es: "Máquina de curl de bíceps",
      fr: "Machine curl biceps",
    },
    aliases: ["Biceps Curl Machine", "Preacher Curl Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Bizeps", "Unterarme (sekundär)"],
  },
  {
    id: "triceps_extension_machine",
    labels: {
      de: "Trizepsmaschine",
      en: "Triceps Extension Machine",
      es: "Máquina de tríceps",
      fr: "Machine triceps",
    },
    aliases: ["Triceps Extension Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Trizeps"],
  },
  {
    id: "cable_machine",
    labels: {
      de: "Kabelzug (Station)",
      en: "Cable Machine",
      es: "Máquina de poleas",
      fr: "Poulie",
    },
    aliases: ["Seilzug", "Cable Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["variabel (je nach Übung)"],
  },
  {
    id: "lat_pulldown",
    labels: {
      de: "Latzug",
      en: "Lat Pulldown",
      es: "Jalón al pecho",
      fr: "Tirage vertical",
    },
    aliases: ["Lat Pulldown"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Geräte & Maschinen",
    muscleGroups: ["Rücken (Lat)", "Bizeps", "hintere Schulter"],
  },
  {
    id: "seated_row_machine",
    labels: {
      de: "Rudermaschine (sitzend)",
      en: "Seated Row",
      es: "Remo sentado (máquina)",
      fr: "Tirage horizontal (machine)",
    },
    aliases: ["Seated Row Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Geräte & Maschinen",
    muscleGroups: ["Rücken", "Bizeps", "hintere Schulter"],
  },
  {
    id: "shoulder_press_machine",
    labels: {
      de: "Schulterpresse (Maschine)",
      en: "Shoulder Press Machine",
      es: "Press de hombros (máquina)",
      fr: "Développé épaules (machine)",
    },
    aliases: ["Machine Shoulder Press"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Geräte & Maschinen",
    muscleGroups: ["Schultern", "Trizeps"],
  },
  {
    id: "leg_press",
    labels: {
      de: "Beinpresse",
      en: "Leg Press",
      es: "Prensa de piernas",
      fr: "Presse à cuisses",
    },
    aliases: ["Leg Press"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Geräte & Maschinen",
    muscleGroups: ["Quadrizeps", "Gesäß", "Beinbeuger (sekundär)"],
  },
  {
    id: "calf_raise_machine",
    labels: {
      de: "Wadenmaschine",
      en: "Calf Raise Machine",
      es: "Máquina de gemelos",
      fr: "Machine à mollets",
    },
    aliases: ["Calf Raise Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: ["Waden"],
  },
  {
    id: "hip_abductor_adductor_machine",
    labels: {
      de: "Ab-/Adduktorenmaschine",
      en: "Hip Abductor/Adductor Machine",
      es: "Máquina abductores/aductores",
      fr: "Machine abducteurs/adducteurs",
    },
    aliases: ["Hip Abductor/Adductor Machine"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Geräte & Maschinen",
    muscleGroups: [
      "Abduktoren (Gesäß/seitliche Hüfte)",
      "Adduktoren (innere Oberschenkel)",
    ],
  },
  {
    id: "biceps_curl",
    labels: {
      de: "Bizepscurls",
      en: "Biceps Curl",
      es: "Curl de bíceps",
      fr: "Curl biceps",
    },
    aliases: ["Curl", "Kurzhantelcurls", "Langhantelcurls"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Freihanteln",
    muscleGroups: ["Bizeps", "Unterarme (sekundär)"],
  },
  {
    id: "triceps_extension_overhead",
    labels: {
      de: "Trizepsdrücken (über Kopf / Strecken)",
      en: "Triceps Extension",
      es: "Extensión de tríceps",
      fr: "Extension triceps",
    },
    aliases: ["Triceps Extension", "French Press"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Freihanteln",
    muscleGroups: ["Trizeps"],
  },
  {
    id: "lateral_raise",
    labels: {
      de: "Seitheben",
      en: "Lateral Raise",
      es: "Elevaciones laterales",
      fr: "Élévations latérales",
    },
    aliases: ["Lateral Raises", "Seitenheben", "Schulter Seitheben", "Schulterseitenheben", "Seitheben", "Seitliches Schulterheben"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Freihanteln",
    muscleGroups: ["seitliche Schulter"],
  },
  {
    id: "barbell_row",
    labels: {
      de: "Rudern (Kurzhantel/Langhantel)",
      en: "Row (Dumbbell/Barbell)",
      es: "Remo (mancuerna/barra)",
      fr: "Rowing (haltère/barre)",
    },
    aliases: ["Row", "Bent-Over Row", "Rudern", "Rudern Hanteln", "Hanteln Rudern", "Bent Over Row", "Barbell Row", "Dumbbell Row"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Freihanteln",
    muscleGroups: ["Rücken", "Bizeps", "hintere Schulter"],
  },
  {
    id: "bodyweight_squat",
    labels: {
      de: "Kniebeuge",
      en: "Bodyweight Squat",
      es: "Sentadilla (peso corporal)",
      fr: "Squat (poids du corps)",
    },
    aliases: ["Squat", "Air Squat", "Bodyweight Squat"],
    icon: "???",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Quadrizeps", "Gesäß", "Core"],
  },
  {
    id: "squat",
    labels: {
      de: "Kniebeuge mit Gewicht",
      en: "Weighted Squat",
      es: "Sentadilla con peso",
      fr: "Squat avec poids",
    },
    aliases: ["Squat", "Weighted Squat", "Barbell Squat"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 6,
    category: "Freihanteln",
    muscleGroups: ["Quadrizeps", "Gesäß", "Core"],
  },
  {
    id: "deadlift",
    labels: {
      de: "Kreuzheben",
      en: "Deadlift",
      es: "Peso muerto",
      fr: "Soulevé de terre",
    },
    aliases: ["Deadlift"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 6,
    category: "Freihanteln",
    muscleGroups: ["Rückenstrecker", "Gesäß", "Beinbeuger", "Core"],
  },
  {
    id: "bench_press",
    labels: {
      de: "Bankdrücken",
      en: "Bench Press",
      es: "Press de banca",
      fr: "Développé couché",
    },
    aliases: ["Bench Press", "Brustpresse"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Freihanteln",
    muscleGroups: ["Brust", "Trizeps", "Schultern"],
  },
  {
    id: "overhead_press",
    labels: {
      de: "Schulterdrücken",
      en: "Overhead Press",
      es: "Press militar",
      fr: "Développé militaire",
    },
    aliases: ["Overhead Press", "Military Press"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Freihanteln",
    muscleGroups: ["Schultern", "Trizeps", "Core"],
  },
  {
    id: "pushups",
    labels: {
      de: "Liegestütze",
      en: "Push-Ups",
      es: "Flexiones",
      fr: "Pompes",
    },
    aliases: ["Push-Ups"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Brust", "Schultern", "Trizeps", "Core"],
  },
  {
    id: "situps",
    labels: {
      de: "Situps",
      en: "Situps",
      es: "Abdominales",
      fr: "Abdos",
    },
    aliases: ["Sit-Ups", "Sit Ups", "Sit-Up", "Situp", "Crunches", "Bauchpresse", "Crunch", "Bauchmuskeltraining"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Eigengewicht",
    muscleGroups: ["Core", "Hüftbeuger"],
  },
  {
    id: "pullups",
    labels: {
      de: "Klimmzüge",
      en: "Pull-Ups",
      es: "Dominadas",
      fr: "Tractions",
    },
    aliases: ["Pull-Ups", "Chin-Ups", "Klimmzüge", "Pull Up", "Pullup", "Chinup", "Chin Up"],
    icon: "???",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Eigengewicht",
    muscleGroups: ["Rücken", "Bizeps", "Schultern"],
  },
  {
    id: "dips",
    labels: {
      de: "Dips",
      en: "Dips",
      es: "Fondos",
      fr: "Dips",
    },
    aliases: ["Trizeps-Dips", "Trizeps Dips", "Tricep Dips", "Triceps Dips", "Bench Dips"],
    icon: "???",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Eigengewicht",
    muscleGroups: ["Trizeps", "Brust", "Schultern"],
  },
  {
    id: "plank",
    labels: {
      de: "Plank",
      en: "Plank",
      es: "Plancha",
      fr: "Gainage",
    },
    aliases: ["Unterarmstütz"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    incrementalTimeEnabled: true,
    incrementalTimeFactor: DEFAULT_INCREMENTAL_TIME_FACTOR,
    difficultyLevel: 3,
    category: "Eigengewicht",
    muscleGroups: ["Core", "Rückenstrecker"],
  },
  {
    id: "hyperextensions",
    labels: {
      de: "Hyperextensions (ohne Maschine möglich)",
      en: "Back Extensions",
      es: "Extensiones lumbares",
      fr: "Extensions lombaires",
    },
    aliases: ["Rückenstrecken", "Back Extensions"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Eigengewicht",
    muscleGroups: ["Rückenstrecker", "Gesäß", "Beinbeuger (sekundär)"],
  },
  {
    id: "hanging_leg_raises",
    labels: {
      de: "Hanging Leg Raises",
      en: "Hanging Leg Raises",
      es: "Elevaciones de piernas colgado",
      fr: "Relevés de jambes suspendu",
    },
    aliases: ["Beinheben hängend"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Core", "Hüftbeuger"],
  },
  {
    id: "swimming",
    labels: {
      de: "Schwimmen",
      en: "Swimming",
      es: "Natación",
      fr: "Natation",
    },
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Weitere Sportarten",
    muscleGroups: ["Ganzkörper", "Herz-Kreislauf"],
  },
  {
    id: "yoga",
    labels: {
      de: "Yoga",
      en: "Yoga",
      es: "Yoga",
      fr: "Yoga",
    },
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Weitere Sportarten",
    muscleGroups: ["Core", "Beweglichkeit", "Stabilisierung"],
  },
  {
    id: "pilates",
    labels: {
      de: "Pilates",
      en: "Pilates",
      es: "Pilates",
      fr: "Pilates",
    },
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Weitere Sportarten",
    muscleGroups: ["Core", "Rücken", "Hüfte"],
  },
  {
    id: "hiit",
    labels: {
      de: "HIIT",
      en: "HIIT",
      es: "Entrenamiento HIIT",
      fr: "HIIT",
    },
    aliases: ["Intervalltraining"],
    icon: "?",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 6,
    category: "Weitere Sportarten",
    muscleGroups: ["Ganzkörper", "Herz-Kreislauf"],
  },
  {
    id: "hiking",
    labels: {
      de: "Wandern",
      en: "Hiking",
      es: "Senderismo",
      fr: "Randonnée",
    },
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Weitere Sportarten",
    muscleGroups: ["Beine", "Gesäß", "Herz-Kreislauf"],
  },
  {
    id: "incline_bench_press",
    labels: {
      de: "Schrägbankdrücken",
      en: "Incline Bench Press",
      es: "Press de banca inclinado",
      fr: "Développé incliné",
    },
    aliases: ["Incline Press", "Schrägbank", "Schrägbankdrücken", "Incline Bankdrücken", "Upper Chest Press"],
    icon: "???",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 5,
    category: "Freihanteln",
    muscleGroups: ["obere Brust", "Schultern", "Trizeps"],
  },
  {
    id: "rear_delt_fly",
    labels: {
      de: "Seitenheben gebeugt",
      en: "Rear Delt Fly",
      es: "Pájaro / Elevaciones posteriores",
      fr: "Oiseau / Écarté arrière",
    },
    aliases: ["Seitenheben gebeugt", "Bent-over Lateral Raise", "Rear Delt Raise", "Hintere Schulter Seitheben", "Reverse Fly", "Reverse Dumbbell Fly", "Hinteres Seitheben", "Hintere Schulter"],
    icon: "??",
    type: "reps",
    weightExercise: true,
    defaultRateMinutes: 1,
    difficultyLevel: 3,
    category: "Freihanteln",
    muscleGroups: ["hintere Schulter", "oberer Rücken"],
  },
  {
    id: "inverted_row",
    labels: {
      de: "Reverse Pullup",
      en: "Inverted Row",
      es: "Remo invertido",
      fr: "Tirage horizontal",
    },
    aliases: ["Reverse Pullup", "Reverse Pull-Up", "Australian Pull-Up", "Inverted Row", "Horizontal Pull-Up", "Body Row", "Unterstützter Klimmzug"],
    icon: "???",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Rücken", "Bizeps", "hintere Schulter"],
  },
  {
    id: "bouldering",
    labels: {
      de: "Bouldern",
      en: "Bouldering",
      es: "Escalada de bloques",
      fr: "Bloc / Escalade bloc",
    },
    aliases: ["Bouldering", "Klettern", "Indoor Klettern", "Kletterhalle", "Rock Climbing", "Klettern (Indoor)"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 6,
    category: "Weitere Sportarten",
    muscleGroups: ["Unterarme", "Rücken", "Schultern", "Core", "Beine"],
  },
  {
    id: "dead_hang",
    labels: {
      de: "Aktives Hängen",
      en: "Active / Dead Hang",
      es: "Colgado activo",
      fr: "Suspension active",
    },
    aliases: ["Aktives Hängen", "Dead Hang", "Passives Hängen", "Hängen", "Bar Hang", "Hängetraining", "Active Hang", "Scapular Hang"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    incrementalTimeEnabled: true,
    incrementalTimeFactor: 0.5,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Unterarme", "Schultern", "Rücken (Lat)", "Core"],
  },
  {
    id: "physiotherapy",
    labels: {
      de: "Physiotherapie",
      en: "Physiotherapy",
      es: "Fisioterapia",
      fr: "Kinésithérapie",
    },
    aliases: ["Physio", "Physiotherapie", "Rehab", "Rehabilitation", "PT", "Physical Therapy", "Krankengymnastik"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 100,
    useRawDifficulty: true,
    category: "Weitere Sportarten",
    muscleGroups: ["variabel"],
  },
  {
    id: "plank_shoulder_taps",
    labels: {
      de: "Plank Shoulder Taps",
      en: "Plank Shoulder Taps",
      es: "Plancha con toques de hombro",
      fr: "Gainage avec touches d'épaule",
    },
    aliases: ["Shoulder Taps", "Schulter Taps", "Schulter-Taps im Plank", "Plank Taps", "Shoulder Tap Plank"],
    icon: "??",
    type: "reps",
    defaultRateMinutes: 1,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["Core", "Schultern", "Stabilisierung"],
  },
  {
    id: "side_plank",
    labels: {
      de: "Seitstütz",
      en: "Side Plank",
      es: "Plancha lateral",
      fr: "Gainage latéral",
    },
    aliases: ["Side Plank", "Seitlicher Plank", "Seitstütz", "Lateral Plank", "Seitplank"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    incrementalTimeEnabled: true,
    incrementalTimeFactor: 0.5,
    difficultyLevel: 4,
    category: "Eigengewicht",
    muscleGroups: ["seitlicher Core", "Hüfte", "Schultern"],
  },
  {
    id: "sick_day",
    labels: {
      de: "Krank sein",
      en: "Sick Day",
      es: "Día de enfermedad",
      fr: "Journée maladie",
    },
    aliases: ["Krank", "Krank zu Hause", "Krankheit", "Illness", "Sick", "Erkrankt", "Zu Hause krank"],
    icon: "??",
    type: "time",
    defaultRateMinutes: 1,
    difficultyLevel: 100,
    useRawDifficulty: true,
    category: "Weitere Sportarten",
    muscleGroups: [],
  },
];

export const TEMPLATE_ICON_KEYWORDS = [
  {
    icon: "🏋️",
    keywords: [
      "bench",
      "press",
      "squat",
      "deadlift",
      "row",
      "curl",
      "dip",
      "fly",
      "extension",
      "shrug",
      "tricep",
      "bicep",
      "good morning",
      "pressdown",
      "kickback",
      "pull",
    ],
  },
  {
    icon: "🤸",
    keywords: [
      "push-up",
      "push up",
      "jump",
      "burpee",
      "clap",
      "pike",
      "planche",
      "force",
      "plyo",
      "skater",
      "bear",
      "crab",
      "craw",
      "wheel",
    ],
  },
  {
    icon: "🏃",
    keywords: [
      "run",
      "sprint",
      "jog",
      "hill",
      "treadmill",
      "cycling",
      "bike",
      "row",
      "assault",
      "climb",
      "stair",
      "rope",
      "agility",
      "shuttle",
      "cone",
      "interval",
      "sled",
    ],
  },
  {
    icon: "🧘",
    keywords: [
      "plank",
      "yoga",
      "pilates",
      "stretch",
      "pose",
      "thread",
      "boat",
      "sun",
      "cat",
      "cow",
      "hollow",
      "dragon",
    ],
  },
  {
    icon: "🚴",
    keywords: ["cycle", "bike", "stationary", "assault", "spin"],
  },
  {
    icon: "⚡",
    keywords: ["agility", "speed", "explosive", "power"],
  },
  {
    icon: "🏊",
    keywords: ["swim", "water", "stroke"],
  },
  {
    icon: "🥊",
    keywords: ["battle rope", "boxing", "punch", "slug", "slam"],
  },
];

export const isPlaceholderIcon = (icon) =>
  !icon || icon.includes("?") || icon === DEFAULT_ICON;

export const deriveTemplateIcon = (entry) => {
  if (!isPlaceholderIcon(entry.icon)) {
    return entry.icon;
  }
  const candidate = (entry.labels?.en || entry.id || "")
    .toLowerCase()
    .replace(/\s+/g, " ");
  for (const { icon, keywords } of TEMPLATE_ICON_KEYWORDS) {
    if (keywords.some((keyword) => candidate.includes(keyword))) {
      return icon;
    }
  }
  return DEFAULT_ICON;
};

export const mergeTranslatedLabels = (entry) => {
  const translations = STANDARD_SPORT_TRANSLATIONS[entry.id] || {};
  return {
    ...entry.labels,
    ...translations,
  };
};

export const LEGACY_DIFFICULTY_MIN = 1;

export const LEGACY_DIFFICULTY_MAX = 10;

export const LEGACY_DIFFICULTY_MIN_SCALE = 400;

export const LEGACY_DIFFICULTY_MAX_SCALE = 600;

export const mapLegacyDifficultyToNewScale = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_DIFFICULTY;
  }
  const clamped = Math.max(
    LEGACY_DIFFICULTY_MIN,
    Math.min(LEGACY_DIFFICULTY_MAX, parsed)
  );
  if (LEGACY_DIFFICULTY_MAX === LEGACY_DIFFICULTY_MIN) {
    return LEGACY_DIFFICULTY_MIN_SCALE;
  }
  const ratio =
    (clamped - LEGACY_DIFFICULTY_MIN) /
    (LEGACY_DIFFICULTY_MAX - LEGACY_DIFFICULTY_MIN);
  const scaled =
    LEGACY_DIFFICULTY_MIN_SCALE +
    ratio * (LEGACY_DIFFICULTY_MAX_SCALE - LEGACY_DIFFICULTY_MIN_SCALE);
  return Math.round(scaled);
};

export const normalizeAliasList = (aliases) => {
  const seen = new Set();
  const normalized = [];
  const addAlias = (value) => {
    if (!value || typeof value !== "string") {
      return;
    }
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) {
      return;
    }
    seen.add(trimmed);
    normalized.push(trimmed);
  };
  (Array.isArray(aliases) ? aliases : []).forEach(addAlias);
  return normalized;
};

export const SPORT_ID_MIGRATIONS = {
  running_outdoor: "jogging",
};

export const LEGACY_JOGGING_NAMES = new Set([
  "Jogging / Running",
  "Jogging",
  "Running",
  "Joggen",
  "Trotar / Correr",
  "Correr",
  "Jogging / Course à pied",
  "Course à pied",
]);

export const migrateSportsList = (sportsList = []) => {
  let changed = false;
  const byId = new Map();
  const migrated = [];

  sportsList.forEach((sport) => {
    if (!sport || !sport.id) {
      return;
    }
    const mappedId = SPORT_ID_MIGRATIONS[sport.id] || sport.id;
    let next = mappedId === sport.id ? { ...sport } : { ...sport, id: mappedId };
    if (mappedId !== sport.id) {
      changed = true;
    }

    if (mappedId === "jogging") {
      const name = typeof next.name === "string" ? next.name.trim() : "";
      if (name && LEGACY_JOGGING_NAMES.has(name) && name !== "Jogging") {
        next = { ...next, name: "Jogging" };
        changed = true;
      }
      const aliases = normalizeAliasList(next.aliases || []);
      if (!aliases.includes("Running")) {
        aliases.push("Running");
        next = { ...next, aliases };
        changed = true;
      } else if (aliases.length !== (next.aliases || []).length) {
        next = { ...next, aliases };
        changed = true;
      }
    }

    if (byId.has(mappedId)) {
      const existing = byId.get(mappedId);
      const mergedAliases = normalizeAliasList([
        ...(existing.aliases || []),
        ...(next.aliases || []),
      ]);
      if (mergedAliases.length !== (existing.aliases || []).length) {
        existing.aliases = mergedAliases;
        changed = true;
      }
      if (!existing.name && next.name) {
        existing.name = next.name;
        changed = true;
      }
      return;
    }

    byId.set(mappedId, next);
    migrated.push(next);
  });

  return { list: migrated, changed };
};

export const buildStandardSportAliases = (sport) => {
  const combined = [];
  if (Array.isArray(sport.aliases)) {
    combined.push(...sport.aliases);
  }
  Object.values(sport.labels || {}).forEach((label) => combined.push(label));
  if (typeof sport.name === "string") {
    combined.push(sport.name);
  }
  if (typeof sport.id === "string") {
    combined.push(sport.id.replace(/_/g, " "));
  }
  return normalizeAliasList(combined);
};

export const STANDARD_SPORTS = RAW_STANDARD_SPORTS.map((sport) => {
  const labels = mergeTranslatedLabels(sport);
  const rawDifficulty = Number(sport.difficultyLevel);
  return {
    ...sport,
    difficultyLevel: sport.useRawDifficulty
      ? Number.isFinite(rawDifficulty)
        ? rawDifficulty
        : DEFAULT_DIFFICULTY
      : mapLegacyDifficultyToNewScale(sport.difficultyLevel),
    icon: deriveTemplateIcon(sport),
    labels,
    aliases: buildStandardSportAliases({ ...sport, labels }),
  };
});

export const STANDARD_SPORT_IDS = new Set(STANDARD_SPORTS.map((sport) => sport.id));

export const getStandardSportLabel = (entry, language) =>
  entry.labels?.[language] || entry.labels?.en || entry.id;

export const STANDARD_SPORT_BY_ID = new Map(
  STANDARD_SPORTS.map((sport) => [sport.id, sport])
);

// Maps every standard sport to the default category bucket ("strength" ->
// Kraft, "endurance" -> Ausdauer) it should be auto-assigned to.

export const STANDARD_SPORT_TRAINING_TYPE = {
  jogging: "endurance",
  treadmill_running: "endurance",
  treadmill_walking: "endurance",
  walking: "endurance",
  cycling: "endurance",
  stationary_bike: "endurance",
  elliptical_trainer: "endurance",
  rowing_machine: "endurance",
  jump_rope: "endurance",
  stair_climber: "endurance",
  chest_press_machine: "strength",
  pec_deck: "strength",
  reverse_pec_deck: "strength",
  leg_extension: "strength",
  leg_curl: "strength",
  ab_crunch_machine: "strength",
  back_extension_machine: "strength",
  biceps_curl_machine: "strength",
  triceps_extension_machine: "strength",
  cable_machine: "strength",
  lat_pulldown: "strength",
  seated_row_machine: "strength",
  shoulder_press_machine: "strength",
  leg_press: "strength",
  calf_raise_machine: "strength",
  hip_abductor_adductor_machine: "strength",
  biceps_curl: "strength",
  triceps_extension_overhead: "strength",
  lateral_raise: "strength",
  barbell_row: "strength",
  bodyweight_squat: "strength",
  squat: "strength",
  deadlift: "strength",
  bench_press: "strength",
  overhead_press: "strength",
  pushups: "strength",
  situps: "strength",
  pullups: "strength",
  dips: "strength",
  plank: "strength",
  hyperextensions: "strength",
  hanging_leg_raises: "strength",
  swimming: "endurance",
  yoga: "endurance",
  pilates: "strength",
  hiit: "endurance",
  hiking: "endurance",
  incline_bench_press: "strength",
  rear_delt_fly: "strength",
  inverted_row: "strength",
  bouldering: "strength",
  dead_hang: "strength",
  physiotherapy: "endurance",
  plank_shoulder_taps: "strength",
  side_plank: "strength",
  sick_day: "endurance",
};

export const trainingTypeForSport = (sport) => {
  const template = resolveStandardSportTemplate(sport);
  if (!template) {
    return null;
  }
  return STANDARD_SPORT_TRAINING_TYPE[template.id] || null;
};

// Matches a category's (possibly renamed-by-language) name against the known
// default "Kraft"/"Ausdauer" style names across all supported languages, so
// standard sports can be auto-filed even if the category was seeded in a
// different app language than the one currently active.

export let defaultCategoryKindByNameCache = null;

export const getDefaultCategoryKindByName = () => {
  if (!defaultCategoryKindByNameCache) {
    defaultCategoryKindByNameCache = new Map();
    Object.values(DEFAULT_CATEGORY_NAMES_BY_LANG).forEach(
      ([strengthName, enduranceName]) => {
        defaultCategoryKindByNameCache.set(
          strengthName.toLowerCase(),
          "strength"
        );
        defaultCategoryKindByNameCache.set(
          enduranceName.toLowerCase(),
          "endurance"
        );
      }
    );
  }
  return defaultCategoryKindByNameCache;
};

export const findDefaultCategoryIdForKind = (categoriesList, kind) => {
  const kindByName = getDefaultCategoryKindByName();
  const match = (categoriesList || []).find((category) => {
    const name = String(category?.name || "").trim().toLowerCase();
    return kindByName.get(name) === kind;
  });
  return match ? match.id : null;
};

export const assignDefaultCategoriesToSports = (sportsList, categoriesList) => {
  let changed = false;
  const list = (sportsList || []).map((sport) => {
    if (!sport || isSystemSportId(sport.id)) {
      return sport;
    }
    const hasValidCategory =
      sport.categoryId &&
      (categoriesList || []).some(
        (category) => category.id === sport.categoryId
      );
    if (hasValidCategory) {
      return sport;
    }
    const kind = trainingTypeForSport(sport);
    if (!kind) {
      return sport;
    }
    const categoryId = findDefaultCategoryIdForKind(categoriesList, kind);
    if (!categoryId || categoryId === sport.categoryId) {
      return sport;
    }
    changed = true;
    return { ...sport, categoryId };
  });
  return { list: changed ? list : sportsList, changed };
};

export const normalizeTextForSearch = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export const stripNonAlphanumeric = (value) => value.replace(/[^a-z0-9]+/g, "");

export const levenshteinDistance = (a, b) => {
  if (a === b) {
    return 0;
  }
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + cost
      );
    }
    previous = current;
  }
  return previous[b.length];
};

export const areSportNamesSimilar = (first, second) => {
  const a = stripNonAlphanumeric(normalizeTextForSearch(first));
  const b = stripNonAlphanumeric(normalizeTextForSearch(second));
  if (!a || !b) {
    return false;
  }
  if (a === b) {
    return true;
  }
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  if (shorter.length >= 4 && longer.includes(shorter)) {
    return true;
  }
  const allowedDistance = shorter.length >= 8 ? 2 : shorter.length >= 4 ? 1 : 0;
  return (
    allowedDistance > 0 &&
    Math.abs(a.length - b.length) <= allowedDistance &&
    levenshteinDistance(a, b) <= allowedDistance
  );
};

export const STANDARD_SPORT_LABEL_MAP = (() => {
  const map = new Map();
  STANDARD_SPORTS.forEach((sport) => {
    const add = (text) => {
      if (!text || typeof text !== "string") return;
      const key = normalizeTextForSearch(text);
      if (key && !map.has(key)) {
        map.set(key, sport.id);
      }
    };
    Object.values(sport.labels || {}).forEach(add);
    (sport.aliases || []).forEach(add);
  });
  return map;
})();

export const splitSearchTokens = (value) =>
  (value || "").split(/\s+/).filter((token) => token.length > 0);

export const getLabelRoot = (label) => {
  if (!label || typeof label !== "string") {
    return "";
  }
  const tokens = label
    .split(/[\s-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
  return tokens[0] || "";
};

export const getLabelCandidates = (entry, language = "en") => {
  const labels = entry.labels || {};
  const seen = new Set();
  const candidates = [];
  const addLabel = (text) => {
    if (!text || typeof text !== "string") {
      return;
    }
    const trimmed = text.trim();
    if (!trimmed || seen.has(trimmed)) {
      return;
    }
    seen.add(trimmed);
    candidates.push(trimmed);
  };
  const addAliases = (list) => {
    if (!Array.isArray(list)) {
      return;
    }
    list.forEach(addLabel);
  };
  addLabel(labels?.[language]);
  addLabel(labels?.en);
  Object.values(labels || {}).forEach(addLabel);
  addAliases(entry.aliases);
  addLabel(entry.name);
  addLabel(entry.id);
  const stdSportId =
    typeof entry.standardSportId === "string" && entry.standardSportId
      ? entry.standardSportId
      : typeof entry.id === "string" && STANDARD_SPORT_BY_ID.has(entry.id)
      ? entry.id
      : null;
  if (stdSportId) {
    const stdSport = STANDARD_SPORT_BY_ID.get(stdSportId);
    if (stdSport) {
      const stdLabels = stdSport.labels || {};
      addLabel(stdLabels?.[language]);
      addLabel(stdLabels?.en);
      Object.values(stdLabels).forEach(addLabel);
      addAliases(stdSport.aliases);
    }
  }
  return candidates;
};

export const matchLabelScore = (
  normalizedLabel,
  compactLabel,
  searchLower,
  searchCompact
) => {
  if (!searchLower && !searchCompact) {
    return { score: 0, index: 0, candidate: normalizedLabel };
  }
  if (searchLower) {
    if (normalizedLabel.startsWith(searchLower)) {
      return { score: 0, index: 0, candidate: normalizedLabel };
    }
    const normalizedIndex = normalizedLabel.indexOf(searchLower);
    if (normalizedIndex !== -1) {
      return {
        score: 2,
        index: normalizedIndex,
        candidate: normalizedLabel,
      };
    }
  }
  if (searchCompact) {
    if (compactLabel.startsWith(searchCompact)) {
      return { score: 1, index: 0, candidate: normalizedLabel };
    }
    const compactIndex = compactLabel.indexOf(searchCompact);
    if (compactIndex !== -1) {
      return {
        score: 3,
        index: compactIndex,
        candidate: normalizedLabel,
      };
    }
  }
  return null;
};

export const getSportMatchScore = (
  entry,
  searchLower,
  searchCompact,
  language = "en"
) => {
  const candidates = getLabelCandidates(entry, language);
  let bestMatch = null;
  for (const candidate of candidates) {
    const normalizedLabel = normalizeTextForSearch(candidate);
    const compactLabel = stripNonAlphanumeric(normalizedLabel);
    const match = matchLabelScore(
      normalizedLabel,
      compactLabel,
      searchLower,
      searchCompact
    );
    if (match === null) {
      continue;
    }
    if (
      !bestMatch ||
      match.score < bestMatch.score ||
      (match.score === bestMatch.score && match.index < bestMatch.index)
    ) {
      // Für die Anzeige die Originalschreibweise behalten (mit Umlauten und Großbuchstaben)
      bestMatch = { ...match, candidate };
      if (match.score === 0 && match.index === 0) {
        break;
      }
    }
  }
  return bestMatch;
};

export const scoreAndSortSportsBySearch = (sportsList, searchLower, language = "en") => {
  if (!searchLower) {
    return sportsList;
  }
  const searchCompact = stripNonAlphanumeric(searchLower);
  const scored = sportsList
    .map((sport) => ({
      sport,
      match: getSportMatchScore(sport, searchLower, searchCompact, language),
    }))
    .filter((item) => item.match)
    .sort((a, b) => {
      const scoreDiff = a.match.score - b.match.score;
      if (scoreDiff !== 0) {
        return scoreDiff;
      }
      const indexDiff = a.match.index - b.match.index;
      if (indexDiff !== 0) {
        return indexDiff;
      }
      const distanceA =
        Math.abs((a.match.candidate?.length || 0) - searchLower.length);
      const distanceB =
        Math.abs((b.match.candidate?.length || 0) - searchLower.length);
      if (distanceA !== distanceB) {
        return distanceA - distanceB;
      }
      const nameA = String(a.sport.name || a.sport.id || "");
      const nameB = String(b.sport.name || b.sport.id || "");
      return nameA.localeCompare(nameB);
    })
    .map(({ sport }) => sport);
  return scored;
};

export const createDefaultPresetSports = () => [];

export const PRESET_IDS_TO_REMOVE = new Set(["pullups", "pushups_alt"]);

export const pruneNonPushupPresets = (sportsList) =>
  sportsList.filter((sport) => !PRESET_IDS_TO_REMOVE.has(sport.id));

export const ensurePushupPreset = (sportsList) => {
  if (sportsList.some((sport) => sport.id === "pushups")) {
    return sportsList;
  }
  const pushupPreset = createDefaultPresetSports().find(
    (sport) => sport.id === "pushups"
  );
  return pushupPreset ? [pushupPreset, ...sportsList] : sportsList;
};

export const ensureSickSport = (sportsList) => {
  let nextSports = sportsList;
  if (!nextSports.some((sport) => sport.id === SICK_MODE_SPORT_ID)) {
    nextSports = [...nextSports, { ...SICK_MODE_SPORT_TEMPLATE }];
  }
  if (!nextSports.some((sport) => sport.id === BRAIN_MATH_SPORT_ID)) {
    nextSports = [...nextSports, { ...BRAIN_MATH_SPORT_TEMPLATE }];
  }
  return nextSports;
};

export const isSystemSportId = (sportId) =>
  sportId === SICK_MODE_SPORT_ID || sportId === BRAIN_MATH_SPORT_ID;

export const isSystemSport = (sport) => !!sport && isSystemSportId(sport.id);

export const SPORT_COLOR_POOL = [
  "#f97316",
  "#fb923c",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#38bdf8",
  "#60a5fa",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#d946ef",
  "#ec4899",
  "#f472b6",
  "#f43f5e",
  "#ef4444",
];

export const ensureSportColorLinks = (sportsList = [], existing = {}) => {
  const safeExisting =
    existing && typeof existing === "object" ? existing : {};
  const next = {};
  let changed = false;
  const validIds = new Set(sportsList.map((sport) => sport.id));

  sportsList.forEach((sport) => {
    const current = safeExisting[sport.id];
    const isValid =
      Number.isInteger(current) &&
      current >= 0 &&
      current < SPORT_COLOR_POOL.length;
    const colorId = isValid
      ? current
      : Math.floor(Math.random() * SPORT_COLOR_POOL.length);
    if (!isValid) {
      changed = true;
    }
    next[sport.id] = colorId;
  });

  if (!changed) {
    Object.keys(safeExisting).forEach((sportId) => {
      if (!validIds.has(sportId)) {
        changed = true;
      }
    });
  }

  return { map: next, changed };
};

export const addWordBreaks = (label = "") =>
  String(label)
    .split(" ")
    .map((word) =>
      word.length > 12 ? word.split("").join("\u200b") : word
    )
    .join(" ");

export const formatFactorValue = (value) => {
  if (!Number.isFinite(value)) {
    return "-";
  }
  const fixed = Number(value).toFixed(4);
  return fixed.replace(/\.?0+$/, "");
};

export const resolveStandardSportTemplate = (sport) => {
  if (!sport) {
    return null;
  }
  const standardSportId =
    typeof sport.standardSportId === "string" && sport.standardSportId
      ? sport.standardSportId
      : typeof sport.id === "string" && STANDARD_SPORT_BY_ID.has(sport.id)
      ? sport.id
      : null;
  return standardSportId ? STANDARD_SPORT_BY_ID.get(standardSportId) : null;
};
