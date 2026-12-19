export const INTRO_ASSETS = {
  wing1: "/assets/intro/wing-1.png",
  wing2: "/assets/intro/wing-2.png",
  wing3: "/assets/intro/wing-3.png",
  wing4: "/assets/intro/wing-4.png",
  wing5: "/assets/intro/wing-5.png",
  nib: "/assets/intro/nib.png",
  cap: "/assets/intro/cap.png",
  sprint: "/assets/intro/sprint.png",
  finalLogo: "/assets/intro/final-logo.png",
  introAudio: "/assets/aistudio/StudySprintIntroFinal_621d1570.mp3",
} as const;

export const INTRO_WINGS = [
  INTRO_ASSETS.wing1,
  INTRO_ASSETS.wing2,
  INTRO_ASSETS.wing3,
  INTRO_ASSETS.wing4,
  INTRO_ASSETS.wing5,
] as const;

export const ALL_INTRO_LAYER_URLS = [
  INTRO_ASSETS.nib,
  ...INTRO_WINGS,
  INTRO_ASSETS.cap,
  INTRO_ASSETS.sprint,
  INTRO_ASSETS.finalLogo,
] as const;
