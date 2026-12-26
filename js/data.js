// ===== GymFlow – Übungsdatenbank & Plan-Vorlagen =====

const MUSCLE_GROUPS = [
  "Brust", "Rücken", "Beine", "Po", "Schultern", "Bizeps", "Trizeps", "Bauch"
];

// Eingebaute Übungen. id niemals ändern – Verlauf & Pläne referenzieren sie.
const BUILTIN_EXERCISES = [
  // Brust
  { id: "bankdruecken",        name: "Bankdrücken",              muscle: "Brust",     equipment: "Langhantel" },
  { id: "kh-bankdruecken",     name: "Kurzhantel-Bankdrücken",   muscle: "Brust",     equipment: "Kurzhantel" },
  { id: "schraegbank",         name: "Schrägbankdrücken",        muscle: "Brust",     equipment: "Langhantel" },
  { id: "fliegende",           name: "Fliegende (Butterfly)",    muscle: "Brust",     equipment: "Maschine" },
  { id: "kabel-crossover",     name: "Kabelzug Crossover",       muscle: "Brust",     equipment: "Kabelzug" },
  { id: "liegestuetze",        name: "Liegestütze",              muscle: "Brust",     equipment: "Körpergewicht" },
  { id: "dips",                name: "Dips",                     muscle: "Brust",     equipment: "Körpergewicht" },
  // Rücken
  { id: "klimmzuege",          name: "Klimmzüge",                muscle: "Rücken",    equipment: "Körpergewicht" },
  { id: "latzug",              name: "Latzug",                   muscle: "Rücken",    equipment: "Kabelzug" },
  { id: "rudern-lh",           name: "Langhantel-Rudern",        muscle: "Rücken",    equipment: "Langhantel" },
  { id: "rudern-kabel",        name: "Rudern am Kabel",          muscle: "Rücken",    equipment: "Kabelzug" },
  { id: "rudern-kh",           name: "Einarmiges KH-Rudern",     muscle: "Rücken",    equipment: "Kurzhantel" },
  { id: "kreuzheben",          name: "Kreuzheben",               muscle: "Rücken",    equipment: "Langhantel" },
  { id: "hyperextensions",     name: "Hyperextensions",          muscle: "Rücken",    equipment: "Körpergewicht" },
  // Beine
  { id: "kniebeugen",          name: "Kniebeugen",               muscle: "Beine",     equipment: "Langhantel" },
  { id: "beinpresse",          name: "Beinpresse",               muscle: "Beine",     equipment: "Maschine" },
  { id: "ausfallschritte",     name: "Ausfallschritte",          muscle: "Beine",     equipment: "Kurzhantel" },
  { id: "beinstrecker",        name: "Beinstrecker",             muscle: "Beine",     equipment: "Maschine" },
  { id: "beinbeuger",          name: "Beinbeuger",               muscle: "Beine",     equipment: "Maschine" },
  { id: "abduktoren",          name: "Abduktoren",               muscle: "Beine",     equipment: "Maschine" },
  { id: "adduktoren",          name: "Adduktoren",               muscle: "Beine",     equipment: "Maschine" },
  { id: "wadenheben",          name: "Wadenheben",               muscle: "Beine",     equipment: "Maschine" },
  // Po
  { id: "hip-thrust",          name: "Hip Thrust",               muscle: "Po",        equipment: "Langhantel" },
  { id: "rdl",                 name: "Rumänisches Kreuzheben",   muscle: "Po",        equipment: "Langhantel" },
  { id: "kickbacks",           name: "Kickbacks am Kabel",       muscle: "Po",        equipment: "Kabelzug" },
  // Schultern
  { id: "schulterdruecken",    name: "Schulterdrücken",          muscle: "Schultern", equipment: "Langhantel" },
  { id: "kh-schulterdruecken", name: "KH-Schulterdrücken",       muscle: "Schultern", equipment: "Kurzhantel" },
  { id: "seitheben",           name: "Seitheben",                muscle: "Schultern", equipment: "Kurzhantel" },
  { id: "reverse-flys",        name: "Reverse Flys",             muscle: "Schultern", equipment: "Kurzhantel" },
  { id: "facepulls",           name: "Face Pulls",               muscle: "Schultern", equipment: "Kabelzug" },
  // Bizeps
  { id: "bizeps-lh",           name: "Langhantel-Curls",         muscle: "Bizeps",    equipment: "Langhantel" },
  { id: "bizeps-kh",           name: "Kurzhantel-Curls",         muscle: "Bizeps",    equipment: "Kurzhantel" },
  { id: "hammer-curls",        name: "Hammer-Curls",             muscle: "Bizeps",    equipment: "Kurzhantel" },
  { id: "bizeps-kabel",        name: "Curls am Kabel",           muscle: "Bizeps",    equipment: "Kabelzug" },
  // Trizeps
  { id: "trizeps-drücken",     name: "Trizepsdrücken am Kabel",  muscle: "Trizeps",   equipment: "Kabelzug" },
  { id: "french-press",        name: "French Press",             muscle: "Trizeps",   equipment: "Langhantel" },
  { id: "enges-bankdruecken",  name: "Enges Bankdrücken",        muscle: "Trizeps",   equipment: "Langhantel" },
  { id: "overhead-trizeps",    name: "Overhead-Trizepsstrecken", muscle: "Trizeps",   equipment: "Kurzhantel" },
  // Bauch
  { id: "crunches",            name: "Crunches",                 muscle: "Bauch",     equipment: "Körpergewicht" },
  { id: "plank",               name: "Plank",                    muscle: "Bauch",     equipment: "Körpergewicht" },
  { id: "beinheben",           name: "Beinheben hängend",        muscle: "Bauch",     equipment: "Körpergewicht" },
  { id: "russian-twist",       name: "Russian Twist",            muscle: "Bauch",     equipment: "Körpergewicht" },
  { id: "cable-crunch",        name: "Kabel-Crunch",             muscle: "Bauch",     equipment: "Kabelzug" },
];

// Fertige Plan-Vorlagen. items: [exerciseId, Sätze, Wdh.]
const BUILTIN_PLANS = [
  {
    id: "plan-ganzkoerper",
    name: "Ganzkörper (Einsteiger)",
    builtin: true,
    items: [
      ["kniebeugen", 3, 10], ["bankdruecken", 3, 10], ["rudern-kabel", 3, 12],
      ["schulterdruecken", 3, 10], ["latzug", 3, 12], ["plank", 3, 1],
    ],
  },
  {
    id: "plan-push",
    name: "Push (Brust, Schulter, Trizeps)",
    builtin: true,
    items: [
      ["bankdruecken", 4, 8], ["schraegbank", 3, 10], ["schulterdruecken", 3, 10],
      ["seitheben", 3, 15], ["trizeps-drücken", 3, 12], ["dips", 3, 10],
    ],
  },
  {
    id: "plan-pull",
    name: "Pull (Rücken, Bizeps)",
    builtin: true,
    items: [
      ["kreuzheben", 3, 6], ["klimmzuege", 4, 8], ["rudern-lh", 3, 10],
      ["latzug", 3, 12], ["facepulls", 3, 15], ["bizeps-kh", 3, 12],
    ],
  },
  {
    id: "plan-legs",
    name: "Leg Day (Beine, Po)",
    builtin: true,
    items: [
      ["kniebeugen", 4, 8], ["beinpresse", 3, 12], ["rdl", 3, 10],
      ["beinbeuger", 3, 12], ["hip-thrust", 3, 10], ["abduktoren", 3, 15],
      ["adduktoren", 3, 15], ["wadenheben", 4, 15],
    ],
  },
  {
    id: "plan-oberkoerper",
    name: "Oberkörper",
    builtin: true,
    items: [
      ["bankdruecken", 3, 8], ["rudern-lh", 3, 10], ["schulterdruecken", 3, 10],
      ["latzug", 3, 12], ["bizeps-kh", 3, 12], ["trizeps-drücken", 3, 12],
    ],
  },
];
