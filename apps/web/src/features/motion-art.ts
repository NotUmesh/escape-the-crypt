// Vite lists the optional files shipped in public/art/motion. Standalone test builds have none.
declare const __MOTION_FILES__: readonly string[];

const files = typeof __MOTION_FILES__ === 'undefined' ? [] : __MOTION_FILES__;

export function motionSources(clip: string): readonly string[] {
  return files.filter((file) => file.startsWith(`${clip}.`));
}

export function hasMotionPoster(clip: string): boolean {
  return files.includes(`${clip}-poster.webp`);
}
