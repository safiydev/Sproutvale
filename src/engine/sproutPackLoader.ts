// Official Cup Nooble "Sprout Lands - Sprites - Basic pack" slot matcher & GitHub / Local Folder importer

export type SproutPackSlot =
  | 'grass'
  | 'water'
  | 'tilled_dirt'
  | 'paths'
  | 'bridge'
  | 'fences'
  | 'plants'
  | 'biome_things'
  | 'character'
  | 'cow'
  | 'chicken'
  | 'wooden_house';

export interface SproutSlotInfo {
  slot: SproutPackSlot;
  label: string;
  expectedFile: string;
}

export const SPROUT_PACK_SLOTS: SproutSlotInfo[] = [
  { slot: 'grass', label: 'Grass Tileset', expectedFile: 'Tilesets/Grass.png' },
  { slot: 'water', label: 'Water Animation', expectedFile: 'Tilesets/Water.png' },
  { slot: 'tilled_dirt', label: 'Tilled Dirt', expectedFile: 'Tilesets/Tilled Dirt.png' },
  { slot: 'paths', label: 'Dirt Paths / Hills', expectedFile: 'Tilesets/Hills.png' },
  { slot: 'bridge', label: 'Wood Bridge', expectedFile: 'Objects/Wood Bridge.png' },
  { slot: 'fences', label: 'Wooden Fences', expectedFile: 'Tilesets/Fences.png' },
  { slot: 'plants', label: 'Crops & Plants', expectedFile: 'Objects/Basic Plants.png' },
  { slot: 'biome_things', label: 'Trees, Bushes & Props', expectedFile: 'Objects/Basic Grass Biom things.png' },
  { slot: 'character', label: 'Character Spritesheet', expectedFile: 'Characters/Basic Charakter Spritesheet.png' },
  { slot: 'cow', label: 'Cow Sprites', expectedFile: 'Characters/Free Cow Sprites.png' },
  { slot: 'chicken', label: 'Chicken Sprites', expectedFile: 'Characters/Free Chicken Sprites.png' },
  { slot: 'wooden_house', label: 'Wooden House Tiles', expectedFile: 'Tilesets/Wooden House.png' },
];

export function matchSproutFilenameToSlot(filename: string): SproutPackSlot | null {
  const f = filename.toLowerCase().replace(/\\/g, '/').split('/').pop() || '';
  if (!f.endsWith('.png')) return null;

  if (f === 'grass.png' || (f.includes('grass') && !f.includes('biom') && !f.includes('thing'))) return 'grass';
  if (f === 'water.png' || f.startsWith('water')) return 'water';
  if (f.includes('tilled') && f.includes('dirt')) return 'tilled_dirt';
  if (f.includes('bridge')) return 'bridge';
  if (f.includes('fence')) return 'fences';
  if (f.includes('plant')) return 'plants';
  if (f.includes('biom') || f.includes('grass_biom') || f.includes('trees')) return 'biome_things';
  if ((f.includes('charakter') || f.includes('character')) && f.includes('sprite') && !f.includes('action')) {
    return 'character';
  }
  if (f.includes('cow')) return 'cow';
  if (f.includes('chicken')) return 'chicken';
  if (f.includes('wooden') && f.includes('house')) return 'wooden_house';
  if (f.includes('path') || f === 'hills.png') return 'paths';
  return null;
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to decode ${file.name}`));
    };
    img.src = url;
  });
}

export interface PackImportResult {
  loadedSlots: SproutPackSlot[];
  errors: string[];
}

/**
 * Import Cup Nooble's Sprout Lands PNG sheets directly from a public GitHub repository URL.
 * Supports:
 *   - https://github.com/<owner>/<repo>
 *   - https://github.com/<owner>/<repo>/tree/<branch>/<optional/subpath>
 *   - https://raw.githubusercontent.com/<owner>/<repo>/<branch>/<subpath>
 */
export async function importSproutPackFromGitHub(
  rawInput: string,
  onSheetLoaded: (slot: SproutPackSlot, img: HTMLImageElement, fileName: string) => void
): Promise<PackImportResult> {
  const input = rawInput.trim().replace(/\/+$/, '');
  const loadedSlots: SproutPackSlot[] = [];
  const errors: string[] = [];

  if (!input) {
    return { loadedSlots, errors: ['Please enter a GitHub repository or folder URL.'] };
  }

  // Case 1: Standard github.com URL -> use GitHub Git Trees API to discover all Sprout Lands PNGs recursively
  const ghMatch = input.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)(?:\/tree\/([^/]+)(?:\/(.*))?)?$/i);
  if (ghMatch) {
    const [, owner, rawRepo, explicitBranch, subPathRaw] = ghMatch;
    const repo = rawRepo.replace(/\.git$/, '');
    const subPath = (subPathRaw ? decodeURIComponent(subPathRaw) : '').replace(/^\/+|\/+$/g, '');

    try {
      let branch = explicitBranch;
      if (!branch) {
        const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
        if (!repoRes.ok) {
          return {
            loadedSlots,
            errors: [`GitHub repository not accessible (${repoRes.status}). Ensure it is public.`],
          };
        }
        const repoMeta = await repoRes.json();
        branch = repoMeta.default_branch || 'main';
      }

      const treeRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`
      );
      if (!treeRes.ok) {
        return {
          loadedSlots,
          errors: [`Could not list files on branch "${branch}" (${treeRes.status}).`],
        };
      }

      const treeData = (await treeRes.json()) as { tree?: Array<{ path: string; type: string }> };
      const entries = (treeData.tree || []).filter((item) => {
        if (item.type !== 'blob' || !item.path.toLowerCase().endsWith('.png')) return false;
        if (subPath && !item.path.toLowerCase().startsWith(subPath.toLowerCase())) return false;
        return true;
      });

      const foundBySlot = new Map<SproutPackSlot, string>();
      for (const item of entries) {
        const slot = matchSproutFilenameToSlot(item.path);
        if (slot && !foundBySlot.has(slot)) {
          foundBySlot.set(slot, item.path);
        }
      }

      if (foundBySlot.size === 0) {
        return {
          loadedSlots,
          errors: [
            'No Sprout Lands PNG sheets found in that GitHub path (looked for Grass.png, Water.png, Basic Charakter Spritesheet.png, etc.).',
          ],
        };
      }

      await Promise.all(
        Array.from(foundBySlot.entries()).map(async ([slot, filePath]) => {
          const encodedPath = filePath
            .split('/')
            .map((seg) => encodeURIComponent(seg))
            .join('/');
          const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch!)}/${encodedPath}`;
          try {
            const img = await loadImageFromUrl(rawUrl);
            onSheetLoaded(slot, img, filePath.split('/').pop() || filePath);
            loadedSlots.push(slot);
          } catch {
            errors.push(`Failed loading ${filePath}`);
          }
        })
      );

      return { loadedSlots, errors };
    } catch (err) {
      return {
        loadedSlots,
        errors: [err instanceof Error ? err.message : 'Network error fetching from GitHub.'],
      };
    }
  }

  // Case 2: Direct raw.githubusercontent.com base folder URL
  if (input.includes('raw.githubusercontent.com')) {
    await Promise.all(
      SPROUT_PACK_SLOTS.map(async (info) => {
        const candidates = [
          `${input}/${info.expectedFile.split('/').map(encodeURIComponent).join('/')}`,
          `${input}/${encodeURIComponent(info.expectedFile.split('/').pop() || '')}`,
        ];
        for (const url of candidates) {
          try {
            const img = await loadImageFromUrl(url);
            onSheetLoaded(info.slot, img, info.expectedFile);
            loadedSlots.push(info.slot);
            return;
          } catch {
            // Try next candidate path
          }
        }
      })
    );
    if (loadedSlots.length === 0) {
      errors.push('Could not load Sprout Lands PNGs from that raw URL.');
    }
    return { loadedSlots, errors };
  }

  return {
    loadedSlots,
    errors: ['Enter a valid https://github.com/user/repo or https://raw.githubusercontent.com/... URL.'],
  };
}
