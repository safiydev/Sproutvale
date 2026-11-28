import { CropKind, Direction, NPCAppearance, ObjectType, TileType } from './types';

export const TILE_SIZE = 16;

// Footprints in tiles (width x height) and collision flags for objects
export interface ObjectMeta {
  w: number;
  h: number;
  solid: boolean;
  solidOffsetY?: number; // top tiles walkable (canopy/roof overhang)
  interactable: boolean;
  defaultLabel: string;
  emitsLight?: boolean;
}

export const OBJECT_META: Record<ObjectType, ObjectMeta> = {
  farmhouse: { w: 5, h: 4, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Farmhouse', emitsLight: true },
  bakery: { w: 5, h: 4, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Hearthstone Bakery', emitsLight: true },
  greenhouse: { w: 5, h: 4, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Clover Greenhouse', emitsLight: true },
  library: { w: 5, h: 4, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Village Archive', emitsLight: true },
  windmill: { w: 4, h: 5, solid: true, solidOffsetY: 2, interactable: true, defaultLabel: 'Whispering Windmill', emitsLight: true },
  workshop: { w: 4, h: 3, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Carpenter Workshop', emitsLight: true },
  market_stall: { w: 3, h: 2, solid: true, solidOffsetY: 0, interactable: true, defaultLabel: 'Market Stall' },
  oak_tree: { w: 2, h: 3, solid: true, solidOffsetY: 2, interactable: false, defaultLabel: 'Oak Tree' },
  apple_tree: { w: 2, h: 3, solid: true, solidOffsetY: 2, interactable: true, defaultLabel: 'Apple Tree' },
  pine_tree: { w: 2, h: 3, solid: true, solidOffsetY: 2, interactable: false, defaultLabel: 'Pine Tree' },
  berry_bush: { w: 1, h: 1, solid: true, interactable: true, defaultLabel: 'Wild Berry Bush' },
  flower_bed: { w: 2, h: 1, solid: false, interactable: true, defaultLabel: 'Flower Bed' },
  shipping_bin: { w: 2, h: 1, solid: true, interactable: true, defaultLabel: 'Shipping Bin' },
  well: { w: 2, h: 2, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Stone Well' },
  fountain: { w: 3, h: 3, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Wishing Fountain' },
  campfire: { w: 1, h: 1, solid: true, interactable: true, defaultLabel: 'Campfire', emitsLight: true },
  lantern: { w: 1, h: 2, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Lantern Post', emitsLight: true },
  mailbox: { w: 1, h: 1, solid: true, interactable: true, defaultLabel: 'Mailbox' },
  bulletin_board: { w: 2, h: 2, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Village Notice Board' },
  bench: { w: 2, h: 1, solid: true, interactable: true, defaultLabel: 'Wooden Bench' },
  cafe_table: { w: 2, h: 1, solid: true, interactable: true, defaultLabel: 'Café Table' },
  fence_h: { w: 1, h: 1, solid: true, interactable: false, defaultLabel: 'Wood Fence' },
  fence_v: { w: 1, h: 1, solid: true, interactable: false, defaultLabel: 'Wood Fence' },
  fence_post: { w: 1, h: 1, solid: true, interactable: false, defaultLabel: 'Fence Post' },
  hay_bale: { w: 1, h: 1, solid: true, interactable: false, defaultLabel: 'Hay Bale' },
  rock: { w: 1, h: 1, solid: true, interactable: false, defaultLabel: 'Mossy Rock' },
  stump: { w: 1, h: 1, solid: true, interactable: true, defaultLabel: 'Tree Stump' },
  mushroom_ring: { w: 2, h: 2, solid: false, interactable: true, defaultLabel: 'Fairy Ring' },
  boat: { w: 2, h: 1, solid: false, interactable: true, defaultLabel: 'Rowboat' },
  pier_post: { w: 1, h: 1, solid: true, interactable: false, defaultLabel: 'Pier Post' },
  shrine: { w: 2, h: 2, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Forest Shrine', emitsLight: true },
  bookshelf: { w: 2, h: 2, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Outdoor Bookcase' },
  oven: { w: 2, h: 2, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Bread Oven', emitsLight: true },
  anvil: { w: 1, h: 1, solid: true, interactable: true, defaultLabel: 'Craft Anvil' },
  signpost: { w: 1, h: 1, solid: true, interactable: true, defaultLabel: 'Signpost' },
  scarecrow: { w: 1, h: 2, solid: true, solidOffsetY: 1, interactable: true, defaultLabel: 'Scarecrow' },
  lily_pad: { w: 1, h: 1, solid: false, interactable: false, defaultLabel: 'Lily Pad' },
  chest: { w: 1, h: 1, solid: true, interactable: true, defaultLabel: 'Supply Chest' },
};

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

// Sprout Lands-faithful warm pastoral palette
export const SPROUT_PALETTE = {
  grassBase: '#8cc468',
  grassMid: '#7cb559',
  grassLight: '#a0d479',
  grassDark: '#649a46',
  dirtBase: '#e4c38c',
  dirtMid: '#d5b075',
  dirtEdge: '#bc9358',
  dirtLight: '#eed6a7',
  soilDry: '#a8724b',
  soilDryDark: '#8b5a38',
  soilWet: '#73482d',
  soilWetDark: '#5b3620',
  waterBase: '#69bddb',
  waterDeep: '#56aac9',
  waterFoam: '#c5f0fc',
  waterLight: '#87d2ea',
  cobbleBase: '#c8bfb0',
  cobbleLight: '#ded7ca',
  cobbleDark: '#9e9485',
  sandBase: '#f1dca7',
  sandDark: '#dec282',
  woodLight: '#d89f6b',
  woodBase: '#b87c4b',
  woodDark: '#8e5a34',
  woodOutline: '#56331e',
  roofRed: '#c8684f',
  roofRedLight: '#de8065',
  roofRedDark: '#9c4835',
  roofSage: '#689d79',
  roofSageLight: '#82b693',
  roofSageDark: '#4a7a5a',
  roofSlate: '#677a96',
  roofSlateLight: '#8295b0',
  roofSlateDark: '#4b5b73',
  creamWall: '#f7edd9',
  creamShadow: '#e1d1b3',
  windowDark: '#4d657c',
  windowGlow: '#ffda78',
  outline: '#3e291d',
};

export class SproutSpriteAtlas {
  private tiles = new Map<string, HTMLCanvasElement>();
  private objects = new Map<string, HTMLCanvasElement>();
  private crops = new Map<string, HTMLCanvasElement>();
  private customSheets = new Map<string, HTMLImageElement>();

  constructor() {
    this.buildAllTiles();
    this.buildAllCrops();
    this.buildAllObjects();
  }

  // Load & slice real Cup Nooble Sprout Lands PNG sheets live into the atlas!
  registerCustomSheet(slot: string, img: HTMLImageElement) {
    this.customSheets.set(slot, img);
    this.applySproutSheetToAtlas(slot, img);
  }

  clearCustomSheets() {
    this.customSheets.clear();
    this.buildAllTiles();
    this.buildAllCrops();
    this.buildAllObjects();
  }

  getCustomSheet(slot: string): HTMLImageElement | undefined {
    return this.customSheets.get(slot);
  }

  listCustomSheets(): string[] {
    return Array.from(this.customSheets.keys());
  }

  private sliceSprite(
    img: HTMLImageElement,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dw = sw,
    dh = sh,
    offsetX = 0,
    offsetY = 0
  ): HTMLCanvasElement {
    const [c, ctx] = makeCanvas(dw, dh);
    if (sx < img.width && sy < img.height) {
      const clampedW = Math.min(sw, img.width - sx);
      const clampedH = Math.min(sh, img.height - sy);
      ctx.drawImage(img, sx, sy, clampedW, clampedH, offsetX, offsetY, clampedW, clampedH);
    }
    return c;
  }

  private applySproutSheetToAtlas(slot: string, img: HTMLImageElement) {
    if (slot === 'grass') {
      // Cup Nooble Grass.png: center 16x16 meadow tile at (16, 16), plus grass tufts/flowers in rows 5..6
      const baseX = img.width >= 48 ? 16 : 0;
      const baseY = img.height >= 48 ? 16 : 0;
      for (let v = 0; v < 4; v++) {
        const base = this.sliceSprite(img, baseX, baseY, 16, 16);
        this.tiles.set(`grass_${v}`, base);
        this.tiles.set(`grass_lush_${v}`, base);

        // Composite decorative tufts/flowers from lower rows if full Grass.png sheet
        const [fl, ctx] = makeCanvas(16, 16);
        ctx.drawImage(base, 0, 0);
        if (img.height >= 112 && img.width >= 96) {
          const decoX = (v % 4) * 16;
          ctx.drawImage(img, decoX, 80, 16, 16, 0, 0, 16, 16);
        }
        this.tiles.set(`grass_flowers_${v}`, fl);
      }
    } else if (slot === 'water') {
      // Cup Nooble Water.png: 4 animated 16x16 horizontal frames (64x16)
      const frames = Math.max(1, Math.min(4, Math.floor(img.width / 16)));
      for (let f = 0; f < 3; f++) {
        this.tiles.set(`water_${f}`, this.sliceSprite(img, (f % frames) * 16, 0, 16, 16));
      }
    } else if (slot === 'tilled_dirt') {
      const sx = img.width >= 48 ? 16 : 0;
      const sy = img.height >= 48 ? 16 : 0;
      const dry = this.sliceSprite(img, sx, sy, 16, 16);
      const [wet, wctx] = makeCanvas(16, 16);
      wctx.drawImage(dry, 0, 0);
      wctx.fillStyle = 'rgba(42, 22, 10, 0.34)';
      wctx.fillRect(0, 0, 16, 16);
      for (let v = 0; v < 4; v++) {
        this.tiles.set(`soil_tilled_${v}`, dry);
        this.tiles.set(`soil_watered_${v}`, wet);
      }
    } else if (slot === 'paths') {
      const sx = img.width >= 48 ? 16 : 0;
      const sy = img.height >= 48 ? 16 : 0;
      const tile = this.sliceSprite(img, sx, sy, 16, 16);
      for (let v = 0; v < 4; v++) {
        this.tiles.set(`dirt_path_${v}`, tile);
      }
    } else if (slot === 'bridge') {
      const sx = img.width >= 32 ? 16 : 0;
      const tile = this.sliceSprite(img, sx, 0, 16, 16);
      for (let v = 0; v < 4; v++) {
        this.tiles.set(`bridge_${v}`, tile);
      }
    } else if (slot === 'fences') {
      this.objects.set('fence_post', this.sliceSprite(img, 0, 0, 16, 16));
      this.objects.set('fence_v', this.sliceSprite(img, 0, img.height >= 32 ? 16 : 0, 16, 16));
      this.objects.set(
        'fence_h',
        this.sliceSprite(img, img.width >= 32 ? 16 : 0, img.height >= 64 ? 48 : 0, 16, 16)
      );
    } else if (slot === 'plants') {
      // Cup Nooble Basic Plants.png: 6 cols x 2 rows of 16x16 crop stages
      // Row 0 = Wheat (cols 1..5), Row 1 = Tomato/Berry (cols 1..5)
      const cols = Math.floor(img.width / 16);
      const rows = Math.floor(img.height / 16);
      const colForStage = (s: number) => Math.min(Math.max(0, cols - 1), cols >= 6 ? s + 1 : s);
      for (let stage = 0; stage <= 4; stage++) {
        const cx = colForStage(stage) * 16;
        const wheatSprite = this.sliceSprite(img, cx, 0, 16, 16, 16, 20, 0, 4);
        const berryRow = rows >= 2 ? 16 : 0;
        const berrySprite = this.sliceSprite(img, cx, berryRow, 16, 16, 16, 20, 0, 4);
        this.crops.set(`wheat_${stage}`, wheatSprite);
        this.crops.set(`strawberry_${stage}`, berrySprite);
        this.crops.set(`turnip_${stage}`, berrySprite);
      }
    } else if (slot === 'biome_things') {
      // Cup Nooble Basic Grass Biom things.png: round trees, bushes, rocks, stumps
      if (img.width >= 64 && img.height >= 32) {
        // Oak tree (16, 0, 32, 32) centered inside 32x48 canvas
        this.objects.set('oak_tree', this.sliceSprite(img, 16, 0, 32, 32, 32, 48, 0, 14));
      }
      if (img.width >= 80 && img.height >= 32) {
        this.objects.set('apple_tree', this.sliceSprite(img, 48, 0, 32, 32, 32, 48, 0, 14));
      }
      if (img.width >= 32 && img.height >= 64) {
        this.objects.set('berry_bush', this.sliceSprite(img, 16, 48, 16, 16));
      }
      if (img.width >= 80 && img.height >= 48) {
        this.objects.set('stump', this.sliceSprite(img, 64, 32, 16, 16));
      }
      if (img.width >= 128 && img.height >= 32) {
        this.objects.set('rock', this.sliceSprite(img, 112, 16, 16, 16));
      }
    }
  }

  getTile(tile: TileType, variant = 0, animFrame = 0): HTMLCanvasElement {
    if (tile === 'water') {
      return this.tiles.get(`water_${animFrame % 3}`)!;
    }
    const v = Math.abs(variant) % 4;
    return this.tiles.get(`${tile}_${v}`) || this.tiles.get(`${tile}_0`) || this.tiles.get('grass_0')!;
  }

  getObject(type: ObjectType, lit = false): HTMLCanvasElement {
    if (lit && this.objects.has(`${type}_lit`)) {
      return this.objects.get(`${type}_lit`)!;
    }
    return this.objects.get(type)!;
  }

  getCrop(kind: CropKind, stage: number): HTMLCanvasElement {
    const s = Math.max(0, Math.min(4, stage));
    return this.crops.get(`${kind}_${s}`)!;
  }

  private buildAllTiles() {
    // 4 Grass variants
    for (let v = 0; v < 4; v++) {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 0, 0, 16, 16, SPROUT_PALETTE.grassBase);
      // SubtleSprout Lands grass blades & tonal dither
      const bladePositions = [
        [2, 3], [11, 5], [6, 12], [13, 13],
      ];
      bladePositions.forEach(([bx, by], idx) => {
        const ox = (bx + v * 3) % 14;
        const oy = (by + v * 5) % 14;
        px(ctx, ox, oy, 1, 2, idx % 2 === 0 ? SPROUT_PALETTE.grassLight : SPROUT_PALETTE.grassMid);
        if ((idx + v) % 3 === 0) {
          px(ctx, ox + 1, oy + 1, 1, 1, SPROUT_PALETTE.grassDark);
        }
      });
      this.tiles.set(`grass_${v}`, c);

      // Lush grass
      const [cl, ctxl] = makeCanvas(16, 16);
      px(ctxl, 0, 0, 16, 16, SPROUT_PALETTE.grassMid);
      px(ctxl, (v * 4 + 2) % 12, (v * 3 + 2) % 12, 2, 1, SPROUT_PALETTE.grassLight);
      px(ctxl, (v * 5 + 7) % 12, (v * 2 + 9) % 12, 2, 2, SPROUT_PALETTE.grassDark);
      px(ctxl, (v * 3 + 1) % 13, (v * 7 + 5) % 13, 1, 2, SPROUT_PALETTE.grassLight);
      this.tiles.set(`grass_lush_${v}`, cl);

      // Wildflower grass
      const [cf, ctxf] = makeCanvas(16, 16);
      ctxf.drawImage(c, 0, 0);
      const colors = ['#fff5d6', '#ffd166', '#f79cb0', '#a9d8ff'];
      const fCol = colors[v % colors.length];
      const fx = 3 + ((v * 5) % 8);
      const fy = 3 + ((v * 3) % 8);
      px(ctxf, fx, fy + 2, 1, 2, SPROUT_PALETTE.grassDark);
      px(ctxf, fx - 1, fy, 3, 1, fCol);
      px(ctxf, fx, fy - 1, 1, 3, fCol);
      px(ctxf, fx, fy, 1, 1, '#f4b43a');
      if (v % 2 === 0) {
        const fx2 = (fx + 7) % 12 + 2;
        const fy2 = (fy + 6) % 12 + 2;
        px(ctxf, fx2, fy2, 2, 2, colors[(v + 2) % colors.length]);
        px(ctxf, fx2, fy2, 1, 1, '#ffe484');
      }
      this.tiles.set(`grass_flowers_${v}`, cf);

      // Dirt path
      const [cd, ctxd] = makeCanvas(16, 16);
      px(ctxd, 0, 0, 16, 16, SPROUT_PALETTE.dirtBase);
      px(ctxd, (v * 5 + 2) % 13, (v * 3 + 3) % 13, 2, 1, SPROUT_PALETTE.dirtMid);
      px(ctxd, (v * 3 + 9) % 13, (v * 7 + 8) % 13, 2, 1, SPROUT_PALETTE.dirtLight);
      px(ctxd, (v * 7 + 4) % 13, (v * 5 + 11) % 13, 1, 1, SPROUT_PALETTE.dirtEdge);
      this.tiles.set(`dirt_path_${v}`, cd);

      // Cobble plaza
      const [cc, ctxc] = makeCanvas(16, 16);
      px(ctxc, 0, 0, 16, 16, SPROUT_PALETTE.cobbleDark);
      const stones = [
        [1, 1, 6, 6],
        [8, 1, 7, 5],
        [1, 8, 5, 7],
        [7, 7, 8, 8],
      ];
      stones.forEach(([sx, sy, sw, sh], i) => {
        px(ctxc, sx, sy, sw, sh, (i + v) % 3 === 0 ? SPROUT_PALETTE.cobbleLight : SPROUT_PALETTE.cobbleBase);
        px(ctxc, sx, sy, sw, 1, '#ece6db');
      });
      this.tiles.set(`cobble_${v}`, cc);

      // Sand
      const [cs, ctxs] = makeCanvas(16, 16);
      px(ctxs, 0, 0, 16, 16, SPROUT_PALETTE.sandBase);
      px(ctxs, (v * 4 + 3) % 13, (v * 6 + 2) % 13, 2, 1, SPROUT_PALETTE.sandDark);
      px(ctxs, (v * 7 + 8) % 13, (v * 3 + 10) % 13, 1, 1, '#fff2cc');
      this.tiles.set(`sand_${v}`, cs);

      // Bridge / Wooden Dock
      const [cb, ctxb] = makeCanvas(16, 16);
      px(ctxb, 0, 0, 16, 16, SPROUT_PALETTE.woodBase);
      for (let py = 0; py < 16; py += 4) {
        px(ctxb, 0, py, 16, 1, SPROUT_PALETTE.woodLight);
        px(ctxb, 0, py + 3, 16, 1, SPROUT_PALETTE.woodDark);
      }
      px(ctxb, 1, 0, 1, 16, SPROUT_PALETTE.woodOutline);
      px(ctxb, 14, 0, 1, 16, SPROUT_PALETTE.woodOutline);
      this.tiles.set(`bridge_${v}`, cb);

      // Wood floor
      const [cw, ctxw] = makeCanvas(16, 16);
      px(ctxw, 0, 0, 16, 16, '#cfa06e');
      for (let py = 0; py < 16; py += 4) {
        px(ctxw, 0, py + 3, 16, 1, '#ad7b4d');
      }
      px(ctxw, (v * 4 + 5) % 14, 0, 1, 4, '#ad7b4d');
      px(ctxw, (v * 4 + 10) % 14, 8, 1, 4, '#ad7b4d');
      this.tiles.set(`wood_floor_${v}`, cw);

      // Stone floor
      const [cst, ctxst] = makeCanvas(16, 16);
      px(ctxst, 0, 0, 16, 16, '#b8b2a6');
      px(ctxst, 1, 1, 14, 14, '#ccc6ba');
      px(ctxst, 1, 1, 14, 1, '#e1dcd1');
      px(ctxst, 0, 8, 16, 1, '#9d968a');
      px(ctxst, 8, 0, 1, 8, '#9d968a');
      this.tiles.set(`stone_floor_${v}`, cst);

      // Tilled soil (dry)
      const [ct, ctxt] = makeCanvas(16, 16);
      px(ctxt, 0, 0, 16, 16, SPROUT_PALETTE.grassBase);
      px(ctxt, 1, 1, 14, 14, SPROUT_PALETTE.soilDry);
      px(ctxt, 2, 2, 12, 12, SPROUT_PALETTE.soilDryDark);
      for (let ry = 3; ry <= 12; ry += 3) {
        px(ctxt, 2, ry, 12, 1, SPROUT_PALETTE.soilDry);
        px(ctxt, 3, ry + 1, 10, 1, '#bd875f');
      }
      this.tiles.set(`soil_tilled_${v}`, ct);

      // Tilled soil (watered)
      const [ctw, ctxtw] = makeCanvas(16, 16);
      px(ctxtw, 0, 0, 16, 16, SPROUT_PALETTE.grassBase);
      px(ctxtw, 1, 1, 14, 14, SPROUT_PALETTE.soilWet);
      px(ctxtw, 2, 2, 12, 12, SPROUT_PALETTE.soilWetDark);
      for (let ry = 3; ry <= 12; ry += 3) {
        px(ctxtw, 2, ry, 12, 1, SPROUT_PALETTE.soilWet);
        px(ctxtw, 3, ry + 1, 10, 1, '#825335');
      }
      this.tiles.set(`soil_watered_${v}`, ctw);
    }

    // 3 Animated water frames
    for (let f = 0; f < 3; f++) {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 0, 0, 16, 16, SPROUT_PALETTE.waterBase);
      px(ctx, 0, (f * 5) % 16, 16, 2, SPROUT_PALETTE.waterDeep);
      // Soft sparkling wave crests
      const wx1 = (2 + f * 3) % 11;
      const wx2 = (9 + f * 2) % 11;
      px(ctx, wx1, 4, 4, 1, SPROUT_PALETTE.waterLight);
      px(ctx, wx1 + 1, 4, 2, 1, SPROUT_PALETTE.waterFoam);
      px(ctx, wx2, 11, 4, 1, SPROUT_PALETTE.waterLight);
      px(ctx, wx2 + 1, 11, 1, 1, SPROUT_PALETTE.waterFoam);
      this.tiles.set(`water_${f}`, c);
    }
  }

  private buildAllCrops() {
    const kinds: Array<{
      kind: CropKind;
      fruit: string;
      highlight: string;
      leaf: string;
    }> = [
      { kind: 'turnip', fruit: '#f5eef8', highlight: '#c98be0', leaf: '#5ca847' },
      { kind: 'strawberry', fruit: '#e64c5a', highlight: '#ff8e99', leaf: '#4d963e' },
      { kind: 'wheat', fruit: '#ecc558', highlight: '#fff0a6', leaf: '#7db54d' },
      { kind: 'sunflower', fruit: '#f8be34', highlight: '#704324', leaf: '#539c44' },
      { kind: 'pumpkin', fruit: '#ea7c30', highlight: '#ffa85c', leaf: '#4d8f3b' },
    ];

    for (const cfg of kinds) {
      for (let stage = 0; stage <= 4; stage++) {
        const [c, ctx] = makeCanvas(16, 20);
        if (stage === 0) {
          // Seeds in soil
          px(ctx, 5, 14, 2, 1, '#e6d099');
          px(ctx, 9, 13, 2, 1, '#d8be80');
          px(ctx, 7, 16, 2, 1, '#e6d099');
        } else if (stage === 1) {
          // Tiny Sprout Lands two-leaf sprout
          px(ctx, 7, 13, 2, 3, '#4e8a3b');
          px(ctx, 5, 11, 3, 2, '#7ec458');
          px(ctx, 8, 11, 3, 2, '#99db6e');
        } else if (stage === 2) {
          // Leafy young plant
          px(ctx, 6, 12, 4, 4, '#3e7731');
          px(ctx, 4, 9, 8, 4, cfg.leaf);
          px(ctx, 5, 8, 6, 2, '#8ed367');
        } else if (stage === 3) {
          // Budding plant
          px(ctx, 5, 10, 6, 6, '#396d2d');
          px(ctx, 3, 7, 10, 5, cfg.leaf);
          px(ctx, 5, 6, 6, 2, '#8ed367');
          px(ctx, 6, 9, 2, 2, cfg.fruit);
          px(ctx, 9, 8, 2, 2, cfg.fruit);
        } else {
          // Stage 4: Full harvestable lush crop!
          if (cfg.kind === 'sunflower') {
            px(ctx, 7, 8, 2, 9, '#488837');
            px(ctx, 4, 12, 3, 2, cfg.leaf);
            px(ctx, 9, 11, 3, 2, cfg.leaf);
            px(ctx, 3, 2, 10, 8, cfg.fruit);
            px(ctx, 4, 1, 8, 10, '#ffd859');
            px(ctx, 5, 3, 6, 6, cfg.highlight);
            px(ctx, 6, 4, 2, 2, '#8f5a34');
          } else if (cfg.kind === 'wheat') {
            for (let gx = 3; gx <= 11; gx += 4) {
              px(ctx, gx, 6, 2, 11, '#c89b38');
              px(ctx, gx - 1, 3, 4, 6, cfg.fruit);
              px(ctx, gx, 2, 2, 3, cfg.highlight);
            }
          } else if (cfg.kind === 'pumpkin') {
            px(ctx, 3, 8, 10, 8, '#3f7632');
            px(ctx, 3, 9, 10, 8, '#c75d1c');
            px(ctx, 4, 8, 8, 8, cfg.fruit);
            px(ctx, 6, 8, 4, 7, cfg.highlight);
            px(ctx, 7, 6, 2, 3, '#4c8539');
          } else if (cfg.kind === 'turnip') {
            px(ctx, 4, 4, 8, 5, cfg.leaf);
            px(ctx, 6, 2, 4, 4, '#8ed367');
            px(ctx, 4, 9, 8, 7, cfg.highlight);
            px(ctx, 5, 11, 6, 6, cfg.fruit);
            px(ctx, 6, 12, 2, 2, '#ffffff');
          } else {
            // Strawberry bush
            px(ctx, 2, 6, 12, 9, '#396d2d');
            px(ctx, 3, 5, 10, 8, cfg.leaf);
            px(ctx, 4, 9, 3, 4, cfg.fruit);
            px(ctx, 9, 8, 3, 4, cfg.fruit);
            px(ctx, 7, 11, 3, 4, cfg.fruit);
            px(ctx, 5, 10, 1, 1, cfg.highlight);
            px(ctx, 10, 9, 1, 1, cfg.highlight);
          }
        }
        this.crops.set(`${cfg.kind}_${stage}`, c);
      }
    }
  }

  private drawBuilding(
    wTiles: number,
    hTiles: number,
    roofMain: string,
    roofLight: string,
    roofDark: string,
    wallColor: string,
    lit: boolean,
    style: 'farmhouse' | 'bakery' | 'greenhouse' | 'library' | 'workshop'
  ): HTMLCanvasElement {
    const W = wTiles * 16;
    const H = hTiles * 16;
    const [c, ctx] = makeCanvas(W, H);

    // Ground shadow
    px(ctx, 4, H - 6, W - 8, 6, 'rgba(36, 28, 18, 0.22)');

    const wallTop = Math.floor(H * 0.44);
    const wallH = H - wallTop - 4;

    // Chimney
    if (style === 'farmhouse' || style === 'bakery' || style === 'workshop') {
      px(ctx, W - 18, 4, 9, 18, '#8d5b4c');
      px(ctx, W - 19, 3, 11, 3, '#a87260');
      px(ctx, W - 17, 5, 7, 2, '#5a362c');
    }

    // Walls
    px(ctx, 6, wallTop, W - 12, wallH, SPROUT_PALETTE.woodOutline);
    px(ctx, 8, wallTop + 1, W - 16, wallH - 2, wallColor);
    // Stone foundation
    px(ctx, 8, H - 10, W - 16, 5, '#b6aa98');
    px(ctx, 8, H - 6, W - 16, 2, '#8b8070');

    // Timber framing posts
    px(ctx, 8, wallTop + 1, 3, wallH - 7, SPROUT_PALETTE.woodDark);
    px(ctx, W - 11, wallTop + 1, 3, wallH - 7, SPROUT_PALETTE.woodDark);

    // Pitched shingled roof
    const roofH = wallTop + 4;
    for (let row = 0; row < roofH; row++) {
      const inset = Math.max(0, Math.floor((roofH - row) * 0.42));
      const rx = 2 + inset;
      const rw = W - 4 - inset * 2;
      let col = roofMain;
      if (row < 3 || row % 5 === 0) col = roofLight;
      else if (row % 5 === 4 || row > roofH - 4) col = roofDark;
      px(ctx, rx, row + 2, rw, 1, col);
      // Roof outline pixels
      px(ctx, rx, row + 2, 1, 1, SPROUT_PALETTE.woodOutline);
      px(ctx, rx + rw - 1, row + 2, 1, 1, SPROUT_PALETTE.woodOutline);
    }
    // Roof ridge beam
    px(ctx, Math.floor(W * 0.24), 2, Math.floor(W * 0.52), 3, roofDark);

    // Greenhouse glass panes
    if (style === 'greenhouse') {
      for (let gx = 14; gx < W - 16; gx += 12) {
        px(ctx, gx, 12, 8, 16, '#aee4ee');
        px(ctx, gx + 1, 13, 2, 10, '#e3fbff');
      }
    }

    // Door
    const doorX = Math.floor(W / 2) - 7;
    const doorY = H - 22;
    px(ctx, doorX - 1, doorY - 1, 16, 19, SPROUT_PALETTE.woodOutline);
    px(ctx, doorX, doorY, 14, 18, SPROUT_PALETTE.woodBase);
    px(ctx, doorX + 2, doorY + 2, 10, 6, SPROUT_PALETTE.woodLight);
    px(ctx, doorX + 10, doorY + 10, 2, 2, '#f5d26a');

    // Bakery awning
    if (style === 'bakery') {
      for (let ax = 12; ax < W - 12; ax += 6) {
        px(ctx, ax, wallTop + 3, 3, 6, '#e2675a');
        px(ctx, ax + 3, wallTop + 3, 3, 6, '#fff4df');
      }
    }

    // Windows
    const winCol = lit ? SPROUT_PALETTE.windowGlow : SPROUT_PALETTE.windowDark;
    const winShine = lit ? '#fff9d6' : '#8fb7d1';
    const winXs = wTiles >= 5 ? [14, W - 26] : [12];
    for (const wx of winXs) {
      const wy = wallTop + 10;
      px(ctx, wx - 1, wy - 1, 12, 12, SPROUT_PALETTE.woodOutline);
      px(ctx, wx, wy, 10, 10, winCol);
      px(ctx, wx + 1, wy + 1, 3, 3, winShine);
      px(ctx, wx + 4, wy, 2, 10, SPROUT_PALETTE.woodBase);
      px(ctx, wx, wy + 4, 10, 2, SPROUT_PALETTE.woodBase);
      // Flower box under window
      px(ctx, wx - 1, wy + 10, 12, 3, SPROUT_PALETTE.woodDark);
      px(ctx, wx + 1, wy + 9, 2, 2, '#ff8aa1');
      px(ctx, wx + 5, wy + 9, 2, 2, '#ffd86b');
      px(ctx, wx + 8, wy + 9, 2, 2, '#7bc45c');
    }

    // Library roof sign book emblem
    if (style === 'library') {
      px(ctx, Math.floor(W / 2) - 6, wallTop - 3, 12, 7, '#f8e9c8');
      px(ctx, Math.floor(W / 2) - 5, wallTop - 2, 4, 5, '#4b7ca6');
      px(ctx, Math.floor(W / 2) + 1, wallTop - 2, 4, 5, '#4b7ca6');
    }

    return c;
  }

  private drawTree(type: 'oak' | 'apple' | 'pine'): HTMLCanvasElement {
    const [c, ctx] = makeCanvas(32, 48);
    // Soft ground shadow
    px(ctx, 6, 40, 20, 6, 'rgba(34, 46, 26, 0.24)');

    if (type === 'pine') {
      px(ctx, 13, 34, 6, 10, SPROUT_PALETTE.woodDark);
      px(ctx, 14, 34, 2, 10, SPROUT_PALETTE.woodBase);
      const tiers = [
        { y: 24, w: 26, h: 12 },
        { y: 14, w: 20, h: 12 },
        { y: 4, w: 12, h: 12 },
      ];
      tiers.forEach((t) => {
        for (let r = 0; r < t.h; r++) {
          const rw = Math.max(2, Math.floor((t.w * (r + 2)) / t.h));
          const rx = Math.floor(16 - rw / 2);
          px(ctx, rx, t.y + r, rw, 1, r < 3 ? '#5a9961' : r > t.h - 3 ? '#2f5d3e' : '#3f7b4c');
        }
      });
      return c;
    }

    // Trunk
    px(ctx, 12, 30, 8, 13, SPROUT_PALETTE.woodOutline);
    px(ctx, 13, 30, 6, 12, SPROUT_PALETTE.woodBase);
    px(ctx, 14, 31, 2, 10, SPROUT_PALETTE.woodLight);

    // Sprout Lands rounded fluffy canopy
    const blobs = [
      [16, 18, 13, '#3f7634'],
      [16, 16, 12, '#5aa049'],
      [11, 14, 8, '#72ba59'],
      [20, 15, 7, '#64ac4f'],
      [15, 11, 8, '#89ce68'],
      [13, 9, 4, '#a6e27d'],
    ] as const;

    for (const [cx, cy, r, col] of blobs) {
      ctx.fillStyle = col;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r) {
            ctx.fillRect(cx + dx, cy + dy, 1, 1);
          }
        }
      }
    }

    if (type === 'apple') {
      const apples = [
        [9, 17], [21, 14], [15, 22], [11, 11], [20, 20],
      ];
      for (const [ax, ay] of apples) {
        px(ctx, ax, ay, 3, 3, '#d94848');
        px(ctx, ax, ay, 1, 1, '#ff9c9c');
      }
    }

    return c;
  }

  private buildAllObjects() {
    // Buildings (day & lit dusk variants)
    for (const lit of [false, true]) {
      const sfx = lit ? '_lit' : '';
      this.objects.set(`farmhouse${sfx}`, this.drawBuilding(5, 4, SPROUT_PALETTE.roofRed, SPROUT_PALETTE.roofRedLight, SPROUT_PALETTE.roofRedDark, SPROUT_PALETTE.creamWall, lit, 'farmhouse'));
      this.objects.set(`bakery${sfx}`, this.drawBuilding(5, 4, '#c77c4e', '#df9462', '#995932', '#fcf2dd', lit, 'bakery'));
      this.objects.set(`greenhouse${sfx}`, this.drawBuilding(5, 4, SPROUT_PALETTE.roofSage, SPROUT_PALETTE.roofSageLight, SPROUT_PALETTE.roofSageDark, '#e7f5ee', lit, 'greenhouse'));
      this.objects.set(`library${sfx}`, this.drawBuilding(5, 4, SPROUT_PALETTE.roofSlate, SPROUT_PALETTE.roofSlateLight, SPROUT_PALETTE.roofSlateDark, '#efe7d6', lit, 'library'));
      this.objects.set(`workshop${sfx}`, this.drawBuilding(4, 3, '#9a6845', '#b57e58', '#744b2f', '#ebd7b5', lit, 'workshop'));

      // Windmill base tower (blades rendered rotating live in GameEngine!)
      const [wm, wctx] = makeCanvas(64, 80);
      px(wctx, 10, 72, 44, 7, 'rgba(34,28,18,0.24)');
      // Tapered stone & wood tower
      for (let y = 18; y < 74; y++) {
        const t = (y - 18) / 56;
        const hw = Math.floor(13 + t * 11);
        px(wctx, 32 - hw - 1, y, hw * 2 + 2, 1, SPROUT_PALETTE.woodOutline);
        px(wctx, 32 - hw, y, hw * 2, 1, y > 58 ? '#c7beaf' : '#f4e7cf');
        if (y % 9 === 0) px(wctx, 32 - hw + 1, y, hw * 2 - 2, 1, '#d8c5a5');
      }
      // Conical roof
      for (let y = 4; y < 20; y++) {
        const hw = Math.floor(((y - 4) / 16) * 16) + 2;
        px(wctx, 32 - hw, y, hw * 2, 1, y % 3 === 0 ? SPROUT_PALETTE.roofRedLight : SPROUT_PALETTE.roofRed);
      }
      // Door & window
      px(wctx, 26, 58, 12, 16, SPROUT_PALETTE.woodDark);
      px(wctx, 28, 60, 8, 14, SPROUT_PALETTE.woodBase);
      px(wctx, 28, 36, 8, 8, lit ? SPROUT_PALETTE.windowGlow : SPROUT_PALETTE.windowDark);
      this.objects.set(`windmill${sfx}`, wm);
    }

    // Trees
    this.objects.set('oak_tree', this.drawTree('oak'));
    this.objects.set('apple_tree', this.drawTree('apple'));
    this.objects.set('pine_tree', this.drawTree('pine'));

    // Market stall (3x2)
    {
      const [c, ctx] = makeCanvas(48, 32);
      px(ctx, 2, 26, 44, 5, 'rgba(34,28,18,0.2)');
      // Posts
      px(ctx, 4, 8, 3, 20, SPROUT_PALETTE.woodDark);
      px(ctx, 41, 8, 3, 20, SPROUT_PALETTE.woodDark);
      // Striped awning
      for (let x = 2; x < 46; x += 6) {
        px(ctx, x, 2, 3, 10, '#d95f52');
        px(ctx, x + 3, 2, 3, 10, '#fbf1dc');
      }
      px(ctx, 2, 11, 44, 2, '#9e3e34');
      // Counter & fresh goods
      px(ctx, 4, 18, 40, 10, SPROUT_PALETTE.woodBase);
      px(ctx, 4, 18, 40, 2, SPROUT_PALETTE.woodLight);
      px(ctx, 8, 14, 8, 5, '#e85a5a'); // apples
      px(ctx, 19, 14, 9, 5, '#f2c14e'); // bread/corn
      px(ctx, 31, 14, 9, 5, '#78be5a'); // greens
      this.objects.set('market_stall', c);
    }

    // Berry bush
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 2, 12, 12, 3, 'rgba(34,46,26,0.22)');
      px(ctx, 2, 5, 12, 8, '#3d7434');
      px(ctx, 3, 3, 10, 8, '#5ca34a');
      px(ctx, 4, 4, 6, 4, '#7ac45d');
      px(ctx, 4, 8, 2, 2, '#e85272');
      px(ctx, 10, 6, 2, 2, '#e85272');
      px(ctx, 8, 10, 2, 2, '#ff7a97');
      this.objects.set('berry_bush', c);
    }

    // Flower bed (2x1)
    {
      const [c, ctx] = makeCanvas(32, 16);
      px(ctx, 1, 4, 30, 10, SPROUT_PALETTE.woodDark);
      px(ctx, 2, 5, 28, 8, SPROUT_PALETTE.soilDry);
      const fls = ['#ff859d', '#ffe066', '#9cd4ff', '#ffffff', '#ff9b54'];
      for (let i = 0; i < 6; i++) {
        px(ctx, 4 + i * 4, 7, 3, 4, '#569c44');
        px(ctx, 4 + i * 4, 5 + (i % 2), 3, 3, fls[i % fls.length]);
      }
      this.objects.set('flower_bed', c);
    }

    // Shipping bin (2x1)
    {
      const [c, ctx] = makeCanvas(32, 16);
      px(ctx, 2, 12, 28, 4, 'rgba(34,28,18,0.25)');
      px(ctx, 3, 2, 26, 12, SPROUT_PALETTE.woodOutline);
      px(ctx, 4, 3, 24, 10, SPROUT_PALETTE.woodBase);
      px(ctx, 4, 3, 24, 4, SPROUT_PALETTE.woodLight);
      px(ctx, 13, 6, 6, 3, '#e8c456'); // brass latch
      this.objects.set('shipping_bin', c);
    }

    // Well (2x2)
    {
      const [c, ctx] = makeCanvas(32, 32);
      px(ctx, 4, 26, 24, 5, 'rgba(34,28,18,0.22)');
      px(ctx, 6, 16, 20, 12, '#8b857b');
      px(ctx, 8, 18, 16, 8, '#b5afa3');
      px(ctx, 10, 18, 12, 4, SPROUT_PALETTE.waterDeep);
      px(ctx, 7, 6, 2, 14, SPROUT_PALETTE.woodDark);
      px(ctx, 23, 6, 2, 14, SPROUT_PALETTE.woodDark);
      px(ctx, 4, 2, 24, 7, SPROUT_PALETTE.roofRed);
      px(ctx, 6, 1, 20, 3, SPROUT_PALETTE.roofRedLight);
      this.objects.set('well', c);
    }

    // Wishing Fountain (3x3)
    {
      const [c, ctx] = makeCanvas(48, 48);
      px(ctx, 5, 38, 38, 8, 'rgba(34,28,18,0.2)');
      px(ctx, 6, 22, 36, 18, '#9d978c');
      px(ctx, 8, 24, 32, 14, '#d3cdc1');
      px(ctx, 11, 26, 26, 10, SPROUT_PALETTE.waterBase);
      px(ctx, 14, 28, 20, 6, SPROUT_PALETTE.waterLight);
      // Center stone pedestal
      px(ctx, 20, 12, 8, 18, '#b5afa3');
      px(ctx, 16, 10, 16, 4, '#e3ded4');
      px(ctx, 22, 6, 4, 6, SPROUT_PALETTE.waterFoam);
      this.objects.set('fountain', c);
    }

    // Campfire (unlit & lit)
    for (const lit of [false, true]) {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 3, 10, 10, 4, '#7d7770');
      px(ctx, 4, 8, 8, 4, SPROUT_PALETTE.woodDark);
      px(ctx, 5, 9, 6, 2, SPROUT_PALETTE.woodBase);
      if (lit) {
        px(ctx, 5, 4, 6, 6, '#f47b2c');
        px(ctx, 6, 2, 4, 6, '#ffc845');
        px(ctx, 7, 5, 2, 3, '#fff6c4');
      }
      this.objects.set(lit ? 'campfire_lit' : 'campfire', c);
    }

    // Lantern Post (1x2, unlit & lit)
    for (const lit of [false, true]) {
      const [c, ctx] = makeCanvas(16, 32);
      px(ctx, 5, 27, 6, 3, 'rgba(34,28,18,0.22)');
      px(ctx, 7, 8, 2, 20, '#4a3d36');
      px(ctx, 5, 6, 6, 2, '#3b302a');
      px(ctx, 5, 8, 6, 6, lit ? '#ffdf78' : '#7b8c99');
      if (lit) px(ctx, 6, 9, 4, 4, '#fff8d4');
      px(ctx, 5, 14, 6, 1, '#3b302a');
      this.objects.set(lit ? 'lantern_lit' : 'lantern', c);
    }

    // Mailbox
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 7, 7, 2, 8, SPROUT_PALETTE.woodDark);
      px(ctx, 4, 3, 8, 5, '#5b82a8');
      px(ctx, 5, 4, 6, 3, '#7ca4cb');
      px(ctx, 11, 2, 2, 4, '#e2584d');
      this.objects.set('mailbox', c);
    }

    // Bulletin board (2x2)
    {
      const [c, ctx] = makeCanvas(32, 32);
      px(ctx, 5, 14, 3, 15, SPROUT_PALETTE.woodDark);
      px(ctx, 24, 14, 3, 15, SPROUT_PALETTE.woodDark);
      px(ctx, 3, 4, 26, 16, SPROUT_PALETTE.woodOutline);
      px(ctx, 4, 5, 24, 14, '#c7935f');
      px(ctx, 6, 7, 6, 6, '#fff8e5');
      px(ctx, 14, 7, 6, 5, '#fde6a6');
      px(ctx, 21, 9, 5, 6, '#e2f2d5');
      px(ctx, 8, 6, 2, 2, '#d84f48');
      this.objects.set('bulletin_board', c);
    }

    // Bench (2x1)
    {
      const [c, ctx] = makeCanvas(32, 16);
      px(ctx, 3, 11, 26, 4, 'rgba(34,28,18,0.18)');
      px(ctx, 3, 4, 26, 4, SPROUT_PALETTE.woodLight);
      px(ctx, 3, 8, 26, 3, SPROUT_PALETTE.woodBase);
      px(ctx, 5, 10, 3, 4, SPROUT_PALETTE.woodDark);
      px(ctx, 24, 10, 3, 4, SPROUT_PALETTE.woodDark);
      this.objects.set('bench', c);
    }

    // Cafe table (2x1)
    {
      const [c, ctx] = makeCanvas(32, 16);
      px(ctx, 6, 4, 20, 8, '#fbf4e3');
      px(ctx, 7, 5, 18, 6, '#e36e5b');
      px(ctx, 11, 6, 10, 4, '#fff8eb');
      px(ctx, 14, 7, 3, 2, '#7d4d2f'); // coffee cup
      px(ctx, 14, 12, 4, 3, SPROUT_PALETTE.woodDark);
      this.objects.set('cafe_table', c);
    }

    // Fences
    {
      const [fh, ctxh] = makeCanvas(16, 16);
      px(ctxh, 0, 6, 16, 2, SPROUT_PALETTE.woodLight);
      px(ctxh, 0, 10, 16, 2, SPROUT_PALETTE.woodBase);
      px(ctxh, 2, 4, 3, 11, SPROUT_PALETTE.woodDark);
      px(ctxh, 11, 4, 3, 11, SPROUT_PALETTE.woodDark);
      this.objects.set('fence_h', fh);

      const [fv, ctxv] = makeCanvas(16, 16);
      px(ctxv, 6, 0, 4, 16, SPROUT_PALETTE.woodBase);
      px(ctxv, 7, 0, 2, 16, SPROUT_PALETTE.woodLight);
      px(ctxv, 5, 3, 6, 3, SPROUT_PALETTE.woodDark);
      px(ctxv, 5, 11, 6, 3, SPROUT_PALETTE.woodDark);
      this.objects.set('fence_v', fv);

      const [fp, ctxp] = makeCanvas(16, 16);
      px(ctxp, 5, 4, 6, 11, SPROUT_PALETTE.woodDark);
      px(ctxp, 6, 4, 4, 9, SPROUT_PALETTE.woodLight);
      this.objects.set('fence_post', fp);
    }

    // Hay bale
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 2, 5, 12, 9, '#d6a43c');
      px(ctx, 3, 4, 10, 8, '#f0c756');
      px(ctx, 5, 5, 1, 8, '#a66832');
      px(ctx, 10, 5, 1, 8, '#a66832');
      this.objects.set('hay_bale', c);
    }

    // Rock
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 2, 7, 12, 7, '#7d7a74');
      px(ctx, 3, 5, 10, 7, '#a5a198');
      px(ctx, 4, 6, 5, 3, '#c7c3b9');
      px(ctx, 9, 5, 3, 2, '#6ca34f'); // moss
      this.objects.set('rock', c);
    }

    // Stump
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 3, 6, 10, 8, SPROUT_PALETTE.woodDark);
      px(ctx, 4, 5, 8, 4, '#e7c696');
      px(ctx, 6, 6, 4, 2, '#c59862');
      this.objects.set('stump', c);
    }

    // Mushroom ring (2x2)
    {
      const [c, ctx] = makeCanvas(32, 32);
      const pts = [
        [14, 4], [24, 10], [22, 22], [10, 24], [4, 14],
      ];
      for (const [mx, my] of pts) {
        px(ctx, mx + 1, my + 2, 2, 3, '#f7edd9');
        px(ctx, mx, my, 4, 3, '#d9534f');
        px(ctx, mx + 1, my, 1, 1, '#ffffff');
      }
      this.objects.set('mushroom_ring', c);
    }

    // Boat (2x1)
    {
      const [c, ctx] = makeCanvas(32, 16);
      px(ctx, 2, 5, 28, 8, SPROUT_PALETTE.woodDark);
      px(ctx, 4, 6, 24, 6, SPROUT_PALETTE.woodBase);
      px(ctx, 8, 7, 16, 4, '#7a4d2c');
      px(ctx, 14, 6, 3, 6, SPROUT_PALETTE.woodLight);
      this.objects.set('boat', c);
    }

    // Pier post
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 5, 3, 6, 12, SPROUT_PALETTE.woodDark);
      px(ctx, 6, 3, 4, 4, SPROUT_PALETTE.woodLight);
      px(ctx, 5, 8, 6, 2, '#d8c39e'); // coiled rope
      this.objects.set('pier_post', c);
    }

    // Forest Shrine (2x2)
    for (const lit of [false, true]) {
      const [c, ctx] = makeCanvas(32, 32);
      px(ctx, 6, 24, 20, 6, '#87837a');
      px(ctx, 9, 10, 14, 15, '#b6b1a5');
      px(ctx, 5, 6, 22, 5, '#6a8f5e');
      px(ctx, 13, 14, 6, 7, lit ? '#9ff0ff' : '#5b727d');
      this.objects.set(lit ? 'shrine_lit' : 'shrine', c);
    }

    // Outdoor bookshelf (2x2)
    {
      const [c, ctx] = makeCanvas(32, 32);
      px(ctx, 4, 6, 24, 22, SPROUT_PALETTE.woodDark);
      px(ctx, 6, 8, 20, 18, '#5a3925');
      const bcols = ['#d8574c', '#5386b0', '#e6b84c', '#69a659', '#9d68a8'];
      for (let row = 0; row < 3; row++) {
        for (let b = 0; b < 5; b++) {
          px(ctx, 7 + b * 4, 9 + row * 6, 3, 5, bcols[(b + row * 2) % bcols.length]);
        }
      }
      this.objects.set('bookshelf', c);
    }

    // Bread oven (2x2)
    for (const lit of [false, true]) {
      const [c, ctx] = makeCanvas(32, 32);
      px(ctx, 4, 16, 24, 14, '#a86b52');
      px(ctx, 6, 8, 20, 12, '#c88367');
      px(ctx, 11, 16, 10, 9, lit ? '#ff9d3b' : '#3d2a23');
      if (lit) px(ctx, 13, 19, 6, 5, '#ffe680');
      this.objects.set(lit ? 'oven_lit' : 'oven', c);
    }

    // Anvil
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 2, 6, 12, 4, '#596069');
      px(ctx, 5, 10, 6, 4, '#41464d');
      px(ctx, 3, 6, 10, 1, '#87919e');
      this.objects.set('anvil', c);
    }

    // Signpost
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 7, 8, 2, 7, SPROUT_PALETTE.woodDark);
      px(ctx, 2, 3, 12, 6, SPROUT_PALETTE.woodLight);
      px(ctx, 3, 4, 10, 1, SPROUT_PALETTE.woodDark);
      px(ctx, 3, 6, 8, 1, SPROUT_PALETTE.woodDark);
      this.objects.set('signpost', c);
    }

    // Scarecrow (1x2)
    {
      const [c, ctx] = makeCanvas(16, 32);
      px(ctx, 7, 10, 2, 20, SPROUT_PALETTE.woodDark);
      px(ctx, 2, 13, 12, 2, SPROUT_PALETTE.woodBase);
      px(ctx, 5, 12, 6, 9, '#5e88b5');
      px(ctx, 5, 5, 6, 6, '#e8c488');
      px(ctx, 3, 3, 10, 3, '#c89240');
      this.objects.set('scarecrow', c);
    }

    // Lily pad
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 3, 5, 10, 7, '#589c4c');
      px(ctx, 5, 4, 6, 8, '#73ba62');
      px(ctx, 10, 7, 3, 2, SPROUT_PALETTE.waterBase); // notch
      px(ctx, 6, 6, 3, 3, '#ff9fb8'); // lotus flower
      this.objects.set('lily_pad', c);
    }

    // Chest
    {
      const [c, ctx] = makeCanvas(16, 16);
      px(ctx, 2, 5, 12, 9, SPROUT_PALETTE.woodOutline);
      px(ctx, 3, 6, 10, 7, SPROUT_PALETTE.woodBase);
      px(ctx, 3, 6, 10, 3, SPROUT_PALETTE.woodLight);
      px(ctx, 7, 8, 2, 3, '#f3ca52');
      this.objects.set('chest', c);
    }
  }

  // Draw cute Sprout Lands chibi top-down character directly onto canvas
  drawCharacter(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    appearance: NPCAppearance,
    dir: Direction,
    walkFrame: number,
    swingProgress = 0
  ) {
    // If real Cup Nooble Basic Charakter Spritesheet.png is loaded, slice & render its 4x4 grid live!
    const charSheet = this.customSheets.get('character');
    if (charSheet && charSheet.width >= 64 && charSheet.height >= 64) {
      const fw = Math.floor(charSheet.width / 4);
      const fh = Math.floor(charSheet.height / 4);
      const row = dir === 'down' ? 0 : dir === 'up' ? 1 : dir === 'left' ? 2 : 3;
      const col = walkFrame > 0.05 ? Math.floor(walkFrame * 2) % 4 : 0;
      const drawW = 36;
      const drawH = Math.round((fh / fw) * drawW);
      ctx.fillStyle = 'rgba(34, 26, 18, 0.25)';
      ctx.fillRect(Math.round(x - 5), Math.round(y - 2), 10, 3);
      ctx.drawImage(
        charSheet,
        col * fw,
        row * fh,
        fw,
        fh,
        Math.round(x - drawW / 2),
        Math.round(y - drawH * 0.72),
        drawW,
        drawH
      );
      return;
    }

    const bob = Math.sin(walkFrame * Math.PI) * 1.2;
    const step = Math.round(Math.sin(walkFrame * Math.PI) * 1.5);
    const ox = Math.round(x - 8);
    const oy = Math.round(y - 18 - Math.abs(bob));

    // Contact shadow
    ctx.fillStyle = 'rgba(34, 26, 18, 0.28)';
    ctx.fillRect(Math.round(x - 5), Math.round(y - 2), 10, 3);

    // Legs / feet
    px(ctx, ox + 5, oy + 15 + (step > 0 ? -1 : 0), 2, 3, appearance.pants);
    px(ctx, ox + 9, oy + 15 + (step < 0 ? -1 : 0), 2, 3, appearance.pants);

    // Torso / shirt
    px(ctx, ox + 4, oy + 10, 8, 6, SPROUT_PALETTE.outline);
    px(ctx, ox + 5, oy + 10, 6, 5, appearance.shirt);
    if (appearance.accent) {
      px(ctx, ox + 6, oy + 11, 4, 3, appearance.accent);
    }

    // Arms
    const armOffset = swingProgress > 0 ? -3 : 0;
    px(ctx, ox + 3, oy + 10 + armOffset, 2, 4, appearance.skin);
    px(ctx, ox + 11, oy + 10 + armOffset, 2, 4, appearance.skin);

    // Chibi Head (round & expressive Sprout Lands proportions)
    px(ctx, ox + 3, oy + 2, 10, 9, SPROUT_PALETTE.outline);
    px(ctx, ox + 4, oy + 3, 8, 7, appearance.skin);

    // Hair
    px(ctx, ox + 3, oy + 2, 10, 3, appearance.hair);
    if (dir === 'up') {
      px(ctx, ox + 4, oy + 4, 8, 5, appearance.hair);
    } else if (dir === 'left') {
      px(ctx, ox + 8, oy + 4, 4, 5, appearance.hair);
      px(ctx, ox + 5, oy + 6, 1, 2, '#2d1c15'); // eye
    } else if (dir === 'right') {
      px(ctx, ox + 4, oy + 4, 4, 5, appearance.hair);
      px(ctx, ox + 10, oy + 6, 1, 2, '#2d1c15'); // eye
    } else {
      // Front face: cute eyes + rosy cheeks
      px(ctx, ox + 4, oy + 4, 1, 3, appearance.hair);
      px(ctx, ox + 11, oy + 4, 1, 3, appearance.hair);
      px(ctx, ox + 5, oy + 6, 1, 2, '#2d1c15');
      px(ctx, ox + 10, oy + 6, 1, 2, '#2d1c15');
      px(ctx, ox + 4, oy + 8, 1, 1, '#f2a19b');
      px(ctx, ox + 11, oy + 8, 1, 1, '#f2a19b');
    }

    // Optional hat (e.g., straw farmer hat, baker cap, sun hat)
    if (appearance.hat) {
      px(ctx, ox + 2, oy + 1, 12, 2, appearance.hat);
      px(ctx, ox + 4, oy - 1, 8, 2, appearance.hat);
    }

    // Tool swing arc
    if (swingProgress > 0) {
      const tx = dir === 'left' ? ox - 5 : dir === 'right' ? ox + 13 : ox + 11;
      const ty = dir === 'up' ? oy + 2 : oy + 11;
      px(ctx, tx, ty, 5, 2, '#d8c29d');
      px(ctx, tx + 3, ty - 1, 3, 3, '#8fb8d1');
    }
  }

  // Draw Sprout Lands cozy animals (Cow, Chicken, Duck)
  drawAnimal(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: 'cow' | 'chicken' | 'duck',
    facingLeft: boolean,
    animPhase: number
  ) {
    // If real Cup Nooble Free Cow Sprites.png or Free Chicken Sprites.png are loaded, render them live!
    if (kind === 'cow') {
      const cowSheet = this.customSheets.get('cow');
      if (cowSheet && cowSheet.width >= 48 && cowSheet.height >= 32) {
        const fw = Math.floor(cowSheet.width / 3);
        const fh = Math.floor(cowSheet.height / 2);
        const col = Math.floor(animPhase) % 2;
        const row = 1; // walking / active row
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        if (facingLeft) ctx.scale(-1, 1);
        ctx.drawImage(cowSheet, col * fw, row * fh, fw, fh, -16, -24, 32, 32);
        ctx.restore();
        return;
      }
    } else if (kind === 'chicken') {
      const henSheet = this.customSheets.get('chicken');
      if (henSheet && henSheet.width >= 32 && henSheet.height >= 16) {
        const fw = Math.floor(henSheet.width / 4);
        const fh = Math.floor(henSheet.height / 2);
        const col = Math.floor(animPhase) % 4;
        const row = 1;
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        if (facingLeft) ctx.scale(-1, 1);
        ctx.drawImage(henSheet, col * fw, row * fh, fw, fh, -8, -14, 16, 16);
        ctx.restore();
        return;
      }
    }

    const hop = Math.abs(Math.sin(animPhase)) * 1.2;
    const cx = Math.round(x);
    const cy = Math.round(y - hop);

    ctx.fillStyle = 'rgba(34, 26, 18, 0.22)';
    ctx.fillRect(cx - 5, Math.round(y - 1), kind === 'cow' ? 12 : 8, 3);

    if (kind === 'cow') {
      const ox = cx - 8;
      const oy = cy - 12;
      // Legs
      px(ctx, ox + 3, oy + 9, 2, 3, '#4c382c');
      px(ctx, ox + 11, oy + 9, 2, 3, '#4c382c');
      // Plump body
      px(ctx, ox + 2, oy + 3, 12, 7, SPROUT_PALETTE.outline);
      px(ctx, ox + 3, oy + 4, 10, 5, '#fdfaf3');
      // Cow spots
      px(ctx, ox + 5, oy + 4, 3, 3, '#7b553b');
      px(ctx, ox + 9, oy + 6, 3, 2, '#7b553b');
      // Head
      const hx = facingLeft ? ox : ox + 10;
      px(ctx, hx, oy + 2, 6, 6, '#fdfaf3');
      px(ctx, hx + 1, oy + 1, 1, 2, '#d8b78f'); // horn
      px(ctx, hx + 4, oy + 1, 1, 2, '#d8b78f');
      px(ctx, hx + 1, oy + 5, 4, 2, '#f4b0b8'); // pink snout
      px(ctx, hx + 2, oy + 3, 1, 1, '#2b1d17');
    } else if (kind === 'chicken') {
      const ox = cx - 4;
      const oy = cy - 8;
      px(ctx, ox + 1, oy + 2, 6, 5, '#fffcf2');
      px(ctx, ox + 2, oy + 1, 4, 5, '#ffffff');
      px(ctx, ox + 3, oy, 2, 2, '#e3554b'); // red comb
      px(ctx, facingLeft ? ox : ox + 6, oy + 3, 2, 1, '#f2a93b'); // beak
      px(ctx, facingLeft ? ox + 2 : ox + 5, oy + 2, 1, 1, '#2b1d17');
      px(ctx, ox + 2, oy + 7, 1, 2, '#e39a32');
      px(ctx, ox + 5, oy + 7, 1, 2, '#e39a32');
    } else {
      // Duck floating on lake
      const ox = cx - 5;
      const oy = cy - 7;
      px(ctx, ox + 1, oy + 3, 8, 4, '#f7f3e4');
      px(ctx, facingLeft ? ox + 1 : ox + 6, oy + 1, 3, 3, '#4c945c');
      px(ctx, facingLeft ? ox - 1 : ox + 9, oy + 2, 2, 1, '#f4a938');
      px(ctx, ox + 1, oy + 6, 8, 1, SPROUT_PALETTE.waterFoam);
    }
  }
}
