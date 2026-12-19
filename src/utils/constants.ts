import type { StudyMode, TaskPriority } from "@/types/study";

export const STUDY_MODES: StudyMode[] = [
  "Deep focus",
  "Practice",
  "Revision",
  "Reading",
  "Note making",
  "Video lesson",
  "Flashcards",
  "Mock test",
  "Homework",
  "Research",
  "Coding & projects",
  "Group study",
  "Other study",
];

export const DEFAULT_SUBJECTS = [
  "Mathematics",
  "Science",
  "English",
  "History",
  "Geography",
  "Computer",
  "Marathi",
  "Hindi",
] as const;

export const SUBJECT_COLORS: Record<string, { cobalt: string; tint: string; badge: string }> = {
  Mathematics: { cobalt: "var(--wp-cobalt)", tint: "var(--wp-cobalt-soft)", badge: "var(--wp-cobalt-text)" },
  Science: { cobalt: "#0F8A6C", tint: "rgba(15, 138, 108, 0.12)", badge: "#0B6E56" },
  English: { cobalt: "#B4690E", tint: "rgba(180, 105, 14, 0.13)", badge: "#8F5209" },
  History: { cobalt: "#9E4F26", tint: "rgba(158, 79, 38, 0.12)", badge: "#7B3D1C" },
  Geography: { cobalt: "#1A738D", tint: "rgba(26, 115, 141, 0.12)", badge: "#135A6E" },
  Computer: { cobalt: "#3E4CC9", tint: "rgba(62, 76, 201, 0.12)", badge: "#2F3BA1" },
  Marathi: { cobalt: "#9A4A63", tint: "rgba(154, 74, 99, 0.12)", badge: "#78384D" },
  Hindi: { cobalt: "#7E6214", tint: "rgba(126, 98, 20, 0.12)", badge: "#634C0E" },
};

export const TASK_PRIORITIES: TaskPriority[] = ["High", "Medium", "Low"];

export const CONFIDENCE_LABELS: Record<number, string> = {
  1: "Need help",
  2: "Unsure",
  3: "Getting there",
  4: "Confident",
  5: "Very confident",
};

export const LOGO_EMBLEM_SRC = "/assets/aistudio/Study_Sprint_Logo_77aa9b6c.png";
export const LOGO_WORDMARK_SRC = "/assets/aistudio/Raw_Study_Sprint_text_logo__1___1__049b9ae1.png";
export const STORAGE_KEY = "studysprint.iaib.v1";

export const SUBJECT_STARTER_CHAPTERS: Record<string, string[]> = {
  Mathematics: ["Quadratic Equations", "Arithmetic Progression", "Linear Equations & Coordinate Geometry"],
  Science: ["Life Processes & Heredity", "Chemical Reactions & Equations", "Light, Optics & Electricity"],
  English: ["Reading Comprehension & Inference", "Analytical & Formal Writing", "Literature & Poetry Analysis"],
  History: ["Historiography & Sources", "Modern Heritage & Movements", "Contemporary Global Shifts"],
  Geography: ["Climate & Physiography", "Natural Resources & Drainage", "Maps & Population Patterns"],
  Computer: ["Algorithms & Problem Solving", "Data Structures & Logic", "Web Architecture & Databases"],
  Marathi: ["Gadya & Padya Comprehension", "Vyakaran & Vakya Rachana", "Upayojit Lekhan"],
  Hindi: ["Pathya Pustak & Kavita", "Vyakaran & Muhavare", "Rachanatmak Lekhan"],
};
