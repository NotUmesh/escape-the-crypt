import { assetExists } from './asset-exists';
import { deskTopFiles, finalDoorFiles, roomFiles } from './art-files';
import type { RoomArtSetName } from './art-files';
import { parseDeskTopScene, parseFinalDoorScene, parseRoomArtScene } from './scene-parsers';
import type { DeskTopScene, FinalDoorScene, RoomArtScene } from './scene-parsers';

type ArtSetScenes = {
  'desk-top': DeskTopScene;
  'final-door': FinalDoorScene;
} & Record<RoomArtSetName, RoomArtScene>;

export type ArtSetName = keyof ArtSetScenes;
export type ArtSetScene<Name extends ArtSetName> = ArtSetScenes[Name];

async function readScene(url: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { mode: 'same-origin', redirect: 'error' });
  } catch {
    return null;
  }
  const mime = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (!response.ok || mime !== 'application/json') return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function cachedLoader<T>(
  name: ArtSetName,
  parse: (raw: unknown) => T | null,
  requiredFiles: (scene: T) => readonly string[],
): () => Promise<T | null> {
  const root = `/art/${name}`;
  let pending: Promise<T | null> | undefined;
  async function load(): Promise<T | null> {
    const scene = parse(await readScene(`${root}/scene.json`));
    if (scene === null) return null;
    const files = await Promise.all(requiredFiles(scene).map((file) => assetExists(`${root}/${file}`)));
    return files.every(Boolean) ? scene : null;
  }
  return () => (pending ??= load());
}

function roomLoader(name: RoomArtSetName): () => Promise<RoomArtScene | null> {
  return cachedLoader(name, (raw) => {
    const scene = parseRoomArtScene(raw);
    return scene?.room === name.slice('rooms/'.length) ? scene : null;
  }, roomFiles);
}

const loadDesk = cachedLoader('desk-top', parseDeskTopScene, deskTopFiles);
let deskWithOpenStates: Promise<DeskTopScene | null> | undefined;
let loadedDesk: DeskTopScene | null = null;
export const getLoadedDesk = (): DeskTopScene | null => loadedDesk;

async function loadDeskOpenStates(): Promise<DeskTopScene | null> {
  const scene = await loadDesk();
  if (scene === null) return null;
  const { bookPages, letterPage, sampleScrolls, ...desktop } = scene.desktop;
  const exists = (name: string): Promise<boolean> => assetExists(`/art/desk-top/desktop/${name}.webp`);
  const [book, letter, chest, scroll] = await Promise.all([
    bookPages !== undefined && exists('book-open'),
    letterPage !== undefined && exists('letter-open'),
    sampleScrolls !== undefined && exists('chest-open'),
    sampleScrolls !== undefined && exists('scroll-sample'),
  ]);
  loadedDesk = { ...scene, desktop: {
    ...desktop,
    ...(book ? { bookPages } : {}),
    ...(letter ? { letterPage } : {}),
    ...(chest && scroll ? { sampleScrolls } : {}),
  } };
  return loadedDesk;
}

const loaders: { [Name in ArtSetName]: () => Promise<ArtSetScene<Name> | null> } = {
  'desk-top': () => (deskWithOpenStates ??= loadDeskOpenStates()),
  'final-door': cachedLoader('final-door', parseFinalDoorScene, finalDoorFiles),
  'rooms/burial-chamber': roomLoader('rooms/burial-chamber'),
  'rooms/library-of-bones': roomLoader('rooms/library-of-bones'),
  'rooms/sunken-chapel': roomLoader('rooms/sunken-chapel'),
  'rooms/crypt-hall': roomLoader('rooms/crypt-hall'),
};

/** Once per set and page session, validate metadata and every required asset. */
export function loadArtSet<Name extends ArtSetName>(name: Name): Promise<ArtSetScene<Name> | null> {
  return loaders[name]();
}
