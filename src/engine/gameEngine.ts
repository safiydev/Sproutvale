import { audioEngine } from './audio';
import { ActiveDialogueSession, DialogueContextVars, resolveDialogueNode } from './dialogueEngine';
import { WorldEventBus } from './eventBus';
import { DEFAULT_LLM_CONFIG, requestNPCReply } from './llmBridge';
import { findPath } from './pathfinding';
import { OBJECT_META, SPROUT_PALETTE, SproutSpriteAtlas, TILE_SIZE } from './spriteAtlas';
import {
  AnimalDef,
  CropInstance,
  CropKind,
  DialogueAction,
  Direction,
  GameScreenState,
  HUDStateSnapshot,
  InventoryItem,
  LLMProviderConfig,
  NPCRuntimeState,
  ObjectType,
  PlayerState,
  StudioPaintTool,
  TileType,
  ToolId,
  VisualScriptGraph,
  WeatherKind,
  WorldDocument,
  WorldObjectDef,
} from './types';
import { VisualScriptRunner } from './visualScriptRunner';
import { compileWorldTerrain, createDefaultWorldDocument } from './worldBlueprint';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'pixel' | 'heart' | 'smoke' | 'sparkle' | 'petal';
}

interface AnimalRuntime {
  def: AnimalDef;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facingLeft: boolean;
  waitTimer: number;
  animPhase: number;
  petCooldown: number;
}

const ITEM_CATALOG: Record<string, { name: string; sellValue: number; category: InventoryItem['category'] }> = {
  turnip_seed: { name: 'Turnip Seeds', sellValue: 3, category: 'seed' },
  strawberry_seed: { name: 'Strawberry Seeds', sellValue: 6, category: 'seed' },
  wheat_seed: { name: 'Wheat Seeds', sellValue: 4, category: 'seed' },
  sunflower_seed: { name: 'Sunflower Seeds', sellValue: 5, category: 'seed' },
  pumpkin_seed: { name: 'Pumpkin Seeds', sellValue: 7, category: 'seed' },
  turnip: { name: 'Fresh Turnip', sellValue: 18, category: 'crop' },
  strawberry: { name: 'Sweet Strawberry', sellValue: 32, category: 'crop' },
  wheat: { name: 'Golden Wheat', sellValue: 22, category: 'crop' },
  sunflower: { name: 'Sunburst Flower', sellValue: 28, category: 'crop' },
  pumpkin: { name: 'Autumn Pumpkin', sellValue: 42, category: 'crop' },
  apple: { name: 'Orchard Apple', sellValue: 14, category: 'forage' },
  wild_berry: { name: 'Wild Berries', sellValue: 12, category: 'forage' },
  farm_egg: { name: 'Speckled Egg', sellValue: 16, category: 'animal' },
  fresh_milk: { name: 'Creamy Milk', sellValue: 24, category: 'animal' },
  honey_loaf: { name: 'Honey Loaf', sellValue: 20, category: 'gift' },
  lantern_kit: { name: 'Cedar Lantern', sellValue: 15, category: 'gift' },
};

const CROP_TO_SEED: Record<CropKind, string> = {
  turnip: 'turnip_seed',
  strawberry: 'strawberry_seed',
  wheat: 'wheat_seed',
  sunflower: 'sunflower_seed',
  pumpkin: 'pumpkin_seed',
};

const PLAYER_APPEARANCE = {
  skin: '#f6d2b0',
  hair: '#694029',
  shirt: '#548ec2',
  pants: '#3f5878',
  hat: '#e8c474',
  accent: '#d96952',
};

export interface EngineCallbacks {
  onHUDUpdate: (snapshot: HUDStateSnapshot) => void;
  onToast: (message: string) => void;
  onDialogueChange: (session: ActiveDialogueSession | null) => void;
  onWorldMutated: (doc: WorldDocument) => void;
  onScriptTrace?: (graphId: string, nodeId: string) => void;
}

export class SproutvaleEngine {
  public doc: WorldDocument;
  public bus: WorldEventBus;
  public atlas: SproutSpriteAtlas;
  public scriptRunner: VisualScriptRunner;
  public llmConfig: LLMProviderConfig = { ...DEFAULT_LLM_CONFIG };

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  private tiles: TileType[][] = [];
  private crops = new Map<string, CropInstance>();
  private npcs: NPCRuntimeState[] = [];
  private animals: AnimalRuntime[] = [];
  private particles: Particle[] = [];
  private weatherDrops: Array<{ x: number; y: number; speed: number }> = [];
  private fireflies: Array<{ x: number; y: number; phase: number }> = [];

  public player: PlayerState;
  private screenState: GameScreenState = 'TITLE_MENU';
  private day = 1;
  private gameMinutes = 8 * 60 + 15; // 08:15 AM bright spring morning
  private weather: WeatherKind = 'sunny';
  private zoom = 3;

  // Camera state
  private camX = 19 * TILE_SIZE;
  private camY = 30 * TILE_SIZE;
  private titlePanTime = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private worldTimeSec = 0;
  private lastHourEmitted = 8;

  // Input state
  private heldKeys = new Set<string>();
  private mouseWorldTile: { x: number; y: number } | null = null;
  private isPaintingDrag = false;
  private paintTool: StudioPaintTool = {
    active: false,
    mode: 'terrain',
    tile: 'dirt_path',
    objectType: 'oak_tree',
    brushSize: 1,
  };

  // Dialogue state
  private activeDialogue: ActiveDialogueSession | null = null;
  private npcChatCooldown = 0;
  private hudSyncAccum = 0;
  private callbacks: EngineCallbacks;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.bus = new WorldEventBus();
    this.atlas = new SproutSpriteAtlas();
    this.doc = createDefaultWorldDocument();

    this.player = {
      name: 'Rowan',
      x: 19,
      y: 30,
      dir: 'down',
      walkFrame: 0,
      gold: 85,
      energy: 100,
      maxEnergy: 100,
      selectedTool: 'hand',
      selectedSeed: 'turnip',
      waterLevel: 10,
      swingTimer: 0,
      inventory: [
        { id: 'turnip_seed', name: 'Turnip Seeds', count: 8, sellValue: 3, category: 'seed' },
        { id: 'strawberry_seed', name: 'Strawberry Seeds', count: 5, sellValue: 6, category: 'seed' },
        { id: 'sunflower_seed', name: 'Sunflower Seeds', count: 4, sellValue: 5, category: 'seed' },
        { id: 'wheat_seed', name: 'Wheat Seeds', count: 6, sellValue: 4, category: 'seed' },
        { id: 'lantern_kit', name: 'Cedar Lantern', count: 3, sellValue: 15, category: 'gift' },
      ],
      flags: {},
    };

    // Pre-allocate pooled particles
    for (let i = 0; i < 180; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 2,
        color: '#fff',
        kind: 'pixel',
      });
    }

    for (let i = 0; i < 90; i++) {
      this.weatherDrops.push({
        x: Math.random() * 1600,
        y: Math.random() * 900,
        speed: 220 + Math.random() * 140,
      });
    }

    for (let i = 0; i < 42; i++) {
      this.fireflies.push({
        x: Math.random() * 96 * TILE_SIZE,
        y: Math.random() * 72 * TILE_SIZE,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.bus.setTimeProvider(() => this.formatTime());

    this.scriptRunner = new VisualScriptRunner(this.bus, {
      getGold: () => this.player.gold,
      addGold: (amount) => {
        this.player.gold = Math.max(0, this.player.gold + amount);
        if (amount > 0) audioEngine.playCoin();
        this.pushHUD();
      },
      giveItem: (id, count) => this.addInventoryItem(id, count),
      getWeather: () => this.weather,
      setWeather: (w) => {
        this.weather = w;
        this.bus.emit('world:weather_changed', 'engine', { weather: w });
        this.pushHUD();
      },
      getHour: () => Math.floor(this.gameMinutes / 60),
      getFlag: (k) => this.player.flags[k],
      showToast: (m) => {
        audioEngine.playScriptTrigger();
        this.callbacks.onToast(m);
      },
      npcSay: (npcId, text) => {
        const npc = this.npcs.find((n) => n.def.id === npcId);
        if (npc) {
          npc.speechBubble = text;
          npc.speechTimer = 6;
          audioEngine.playVoiceBlip(npc.def.voicePitch);
          this.bus.emit('npc:spoke', npcId, { text });
        }
      },
      npcMove: (npcId, x, y) => {
        const npc = this.npcs.find((n) => n.def.id === npcId);
        if (npc) {
          npc.path = findPath(npc.x, npc.y, x, y, this.doc.meta.width, this.doc.meta.height, (tx, ty) =>
            this.isTileWalkable(tx, ty)
          );
          npc.currentActivity = `Heading to (${x}, ${y})`;
        }
      },
      toggleLights: (lit) => {
        for (const obj of this.doc.objects) {
          if (OBJECT_META[obj.type]?.emitsLight) {
            obj.lit = lit;
          }
        }
      },
      triggerLLMHook: (npcId, prompt) => {
        const npc = this.npcs.find((n) => n.def.id === npcId);
        if (!npc) return;
        this.bus.emit('llm:hook_invoked', npcId, { prompt });
        requestNPCReply(this.llmConfig, this.buildNPCContext(npc, prompt)).then((res) => {
          npc.speechBubble = res.reply.slice(0, 90);
          npc.speechTimer = 7;
          if (res.memoryToStore) npc.memories.push(res.memoryToStore);
          this.bus.emit('llm:hook_responded', npcId, { reply: res.reply, provider: res.providerUsed });
        });
      },
    });

    this.scriptRunner.setTraceListener((graphId, nodeId) => {
      this.callbacks.onScriptTrace?.(graphId, nodeId);
    });

    this.loadWorldDocument(this.doc, false);
  }

  public mount(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (this.ctx) {
      this.ctx.imageSmoothingEnabled = false;
    }
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    canvas.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });

    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
    this.pushHUD();
  }

  public unmount() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    if (this.canvas) {
      this.canvas.removeEventListener('mousedown', this.handleMouseDown);
      this.canvas.removeEventListener('mousemove', this.handleMouseMove);
      this.canvas.removeEventListener('wheel', this.handleWheel);
    }
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.scriptRunner.dispose();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null) {
    this.minimapCanvas = canvas;
    if (canvas) this.renderMinimap();
  }

  public setScreenState(state: GameScreenState) {
    this.screenState = state;
    if (state !== 'PLAYING') {
      this.heldKeys.clear();
    }
  }

  public setPaintTool(tool: StudioPaintTool) {
    this.paintTool = { ...tool };
  }

  public setLLMConfig(cfg: LLMProviderConfig) {
    this.llmConfig = { ...cfg };
  }

  public setWeather(weather: WeatherKind) {
    this.weather = weather;
    this.bus.emit('world:weather_changed', 'studio', { weather });
    this.pushHUD();
  }

  public setTimeHour(hour: number) {
    const clamped = Math.max(6, Math.min(23, Math.floor(hour)));
    this.gameMinutes = clamped * 60;
    this.lastHourEmitted = clamped;
    this.bus.emit('world:hour_changed', 'studio', { hour: clamped, day: this.day });
    this.updateNPCSchedules(clamped);
    this.pushHUD();
  }

  public selectTool(tool: ToolId) {
    this.player.selectedTool = tool;
    audioEngine.playToggle();
    this.pushHUD();
  }

  public selectSeed(kind: CropKind) {
    this.player.selectedSeed = kind;
    this.player.selectedTool = 'seeds';
    audioEngine.playToggle();
    this.pushHUD();
  }

  public teleportPlayer(x: number, y: number) {
    this.player.x = Math.max(2, Math.min(this.doc.meta.width - 3, x));
    this.player.y = Math.max(2, Math.min(this.doc.meta.height - 3, y));
    this.camX = this.player.x * TILE_SIZE;
    this.camY = this.player.y * TILE_SIZE;
    this.pushHUD();
  }

  public updateVisualScripts(scripts: VisualScriptGraph[]) {
    this.doc.scripts = scripts;
    this.scriptRunner.setGraphs(scripts);
    this.callbacks.onWorldMutated({ ...this.doc });
  }

  public loadWorldDocument(newDoc: WorldDocument, notify = true) {
    this.doc = JSON.parse(JSON.stringify(newDoc));
    const { tiles, crops } = compileWorldTerrain(this.doc);
    this.tiles = tiles;
    this.crops = crops;

    this.npcs = this.doc.npcs.map((def) => ({
      def,
      x: def.homeX,
      y: def.homeY,
      dir: 'down',
      walkFrame: 0,
      path: [],
      currentActivity: def.schedule[0]?.activity || 'Relaxing in the valley',
      mood: 'content',
      energy: 90,
      social: 75,
      affinity: 2,
      memories: [...(def.initialMemories || [])],
      speechBubble: null,
      speechTimer: 0,
      idleTimer: Math.random() * 4,
      lastScheduleHour: -1,
      interactingWithId: null,
    }));

    this.animals = (this.doc.animals || []).map((def) => ({
      def,
      x: def.x,
      y: def.y,
      targetX: def.x,
      targetY: def.y,
      facingLeft: false,
      waitTimer: 1 + Math.random() * 3,
      animPhase: Math.random() * 6,
      petCooldown: 0,
    }));

    this.scriptRunner.setGraphs(this.doc.scripts || []);
    this.updateNPCSchedules(Math.floor(this.gameMinutes / 60));
    this.bus.emit('world:loaded', 'engine', {
      name: this.doc.meta.name,
      objects: this.doc.objects.length,
      npcs: this.npcs.length,
    });
    if (notify) {
      this.callbacks.onWorldMutated({ ...this.doc });
      this.callbacks.onToast(`Loaded world "${this.doc.meta.name}" (${this.doc.meta.width}x${this.doc.meta.height})`);
    }
    this.pushHUD();
  }

  public applyAIPatch(patch: Partial<WorldDocument>): { ok: boolean; summary: string } {
    try {
      const next: WorldDocument = JSON.parse(JSON.stringify(this.doc));
      if (patch.meta) next.meta = { ...next.meta, ...patch.meta };
      if (Array.isArray(patch.terrainOps)) next.terrainOps = [...next.terrainOps, ...patch.terrainOps];
      if (patch.tileOverrides) next.tileOverrides = { ...next.tileOverrides, ...patch.tileOverrides };
      if (Array.isArray(patch.objects)) {
        const byId = new Map(next.objects.map((o) => [o.id, o]));
        for (const o of patch.objects) byId.set(o.id, o);
        next.objects = Array.from(byId.values());
      }
      if (Array.isArray(patch.npcs)) {
        const byId = new Map(next.npcs.map((n) => [n.id, n]));
        for (const n of patch.npcs) byId.set(n.id, n);
        next.npcs = Array.from(byId.values());
      }
      if (patch.dialogues) next.dialogues = { ...next.dialogues, ...patch.dialogues };
      if (Array.isArray(patch.scripts)) {
        const byId = new Map(next.scripts.map((s) => [s.id, s]));
        for (const s of patch.scripts) byId.set(s.id, s);
        next.scripts = Array.from(byId.values());
      }
      this.loadWorldDocument(next, true);
      return { ok: true, summary: 'Applied patch seamlessly to live world.' };
    } catch (err) {
      return { ok: false, summary: err instanceof Error ? err.message : 'Invalid JSON patch.' };
    }
  }

  public getNPCs(): NPCRuntimeState[] {
    return this.npcs;
  }

  public getDialogueVars(npc: NPCRuntimeState | null): DialogueContextVars {
    return {
      player: this.player,
      npc,
      timeFormatted: this.formatTime(),
      hour: Math.floor(this.gameMinutes / 60),
      day: this.day,
      weather: this.weather,
      districtName: this.getDistrictAt(this.player.x, this.player.y).name,
    };
  }

  public openNPCDialogue(npcId: string) {
    const npc = this.npcs.find((n) => n.def.id === npcId);
    if (!npc) return;
    const graph = this.doc.dialogues[npc.def.dialogueGraphId];
    this.bus.emit('npc:talked', 'player', { npcId: npc.def.id, npcName: npc.def.name });
    audioEngine.playVoiceBlip(npc.def.voicePitch);

    // Face the player
    const dx = this.player.x - npc.x;
    const dy = this.player.y - npc.y;
    if (Math.abs(dx) > Math.abs(dy)) npc.dir = dx < 0 ? 'left' : 'right';
    else npc.dir = dy < 0 ? 'up' : 'down';

    if (graph) {
      const session = resolveDialogueNode(graph, graph.entryNodeId, this.getDialogueVars(npc));
      this.activeDialogue = session;
      this.callbacks.onDialogueChange(session ? { ...session } : null);
    } else {
      // Direct open AI chat if no dialogue tree assigned
      const session: ActiveDialogueSession = {
        graphId: 'direct_ai',
        npcId: npc.def.id,
        speakerName: npc.def.name,
        speakerRole: npc.def.role,
        currentNodeId: 'direct',
        renderedText: `Hi ${this.player.name}! I'm ${npc.currentActivity.toLowerCase()}. What's on your mind?`,
        emotion: 'warm',
        choices: [],
        llmChatOpen: true,
        chatHistory: [],
      };
      this.activeDialogue = session;
      this.callbacks.onDialogueChange({ ...session });
    }
  }

  public selectDialogueChoice(choiceId: string) {
    if (!this.activeDialogue) return;
    const choice = this.activeDialogue.choices.find((c) => c.id === choiceId);
    if (!choice) return;

    const npc = this.npcs.find((n) => n.def.id === this.activeDialogue?.npcId) || null;
    let openedLLM = false;

    if (choice.actions) {
      for (const act of choice.actions) {
        if (act.type === 'open_llm_chat') {
          openedLLM = true;
        } else {
          this.executeDialogueAction(act, npc);
        }
      }
    }

    if (openedLLM && this.activeDialogue) {
      this.activeDialogue = {
        ...this.activeDialogue,
        llmChatOpen: true,
        choices: [],
      };
      this.callbacks.onDialogueChange({ ...this.activeDialogue });
      return;
    }

    if (!choice.nextNodeId) {
      this.closeDialogue();
      return;
    }

    const graph = this.doc.dialogues[this.activeDialogue.graphId];
    if (!graph) {
      this.closeDialogue();
      return;
    }
    const next = resolveDialogueNode(graph, choice.nextNodeId, this.getDialogueVars(npc));
    if (next) {
      if (npc) audioEngine.playVoiceBlip(npc.def.voicePitch);
      this.activeDialogue = next;
      this.callbacks.onDialogueChange({ ...next });
    } else {
      this.closeDialogue();
    }
  }

  public async sendPlayerChatToNPC(message: string): Promise<string> {
    if (!this.activeDialogue || !this.activeDialogue.npcId) return '';
    const npc = this.npcs.find((n) => n.def.id === this.activeDialogue?.npcId);
    if (!npc) return '';

    const clean = message.trim();
    if (!clean) return '';

    const updatedHistory = [...this.activeDialogue.chatHistory, { role: 'player' as const, text: clean }];
    this.activeDialogue = { ...this.activeDialogue, chatHistory: updatedHistory };
    this.callbacks.onDialogueChange({ ...this.activeDialogue });

    this.bus.emit('dialogue:player_message', 'player', { npcId: npc.def.id, message: clean });

    const result = await requestNPCReply(this.llmConfig, this.buildNPCContext(npc, clean, updatedHistory));

    if (result.memoryToStore) {
      npc.memories.push(result.memoryToStore);
      if (npc.memories.length > 16) npc.memories.shift();
    }

    // Apply any world actions returned by the LLM / local engine!
    if (this.llmConfig.enableWorldActions) {
      for (const act of result.actions) {
        if (act.type === 'give_item' && act.key) {
          this.addInventoryItem(act.key, Number(act.value ?? 1));
          this.callbacks.onToast(`${npc.def.name} gave you ${ITEM_CATALOG[act.key]?.name || act.key}!`);
        } else if (act.type === 'add_gold') {
          this.player.gold = Math.max(0, this.player.gold + Number(act.value ?? 0));
          audioEngine.playCoin();
        } else if (act.type === 'change_affinity') {
          npc.affinity = Math.max(0, Math.min(10, npc.affinity + Number(act.value ?? 1)));
          this.spawnHeartBurst(npc.x * TILE_SIZE, npc.y * TILE_SIZE - 12);
        } else if (act.type === 'move_to' && act.x !== undefined && act.y !== undefined) {
          npc.path = findPath(npc.x, npc.y, act.x, act.y, this.doc.meta.width, this.doc.meta.height, (tx, ty) =>
            this.isTileWalkable(tx, ty)
          );
        } else if (act.type === 'set_mood' && act.key) {
          npc.mood = act.key as NPCRuntimeState['mood'];
        } else if (act.type === 'emit_event' && act.key) {
          this.bus.emit(act.key, npc.def.id, { fromLLM: true });
        }
      }
    }

    audioEngine.playVoiceBlip(npc.def.voicePitch);
    npc.speechBubble = result.reply.slice(0, 72);
    npc.speechTimer = 6;
    this.bus.emit('npc:spoke', npc.def.id, {
      text: result.reply,
      provider: result.providerUsed,
    });

    if (this.activeDialogue && this.activeDialogue.npcId === npc.def.id) {
      this.activeDialogue = {
        ...this.activeDialogue,
        renderedText: result.reply,
        emotion: result.emotion,
        chatHistory: [...updatedHistory, { role: 'npc', text: result.reply }],
      };
      this.callbacks.onDialogueChange({ ...this.activeDialogue });
    }
    this.pushHUD();
    return result.rawPromptPreview;
  }

  public giftItemToActiveNPC(itemId: string) {
    if (!this.activeDialogue?.npcId) return;
    const npc = this.npcs.find((n) => n.def.id === this.activeDialogue?.npcId);
    if (!npc) return;
    const item = this.player.inventory.find((i) => i.id === itemId && i.count > 0);
    if (!item) return;

    item.count -= 1;
    if (item.count <= 0) {
      this.player.inventory = this.player.inventory.filter((i) => i.count > 0);
    }

    const isFav = npc.def.favoriteItem === itemId;
    const gain = isFav ? 2 : 1;
    npc.affinity = Math.min(10, npc.affinity + gain);
    npc.mood = 'joyful';
    npc.memories.push(`Received ${item.name} as a gift from ${this.player.name}.`);
    this.spawnHeartBurst(npc.x * TILE_SIZE, npc.y * TILE_SIZE - 14);
    audioEngine.playHarvest();

    const reply = isFav
      ? `Wait — is that ${item.name}?! That's my absolute favorite in all of Sproutvale! Thank you so much, ${this.player.name}!`
      : `Oh, how thoughtful! Thank you for the ${item.name}, ${this.player.name}. I'll treasure it!`;

    this.activeDialogue = {
      ...this.activeDialogue,
      renderedText: reply,
      emotion: 'excited',
      chatHistory: [...this.activeDialogue.chatHistory, { role: 'npc', text: reply }],
    };
    this.callbacks.onDialogueChange({ ...this.activeDialogue });
    this.bus.emit('npc:gifted', 'player', { npcId: npc.def.id, itemId, isFavorite: isFav });
    this.pushHUD();
  }

  public closeDialogue() {
    this.activeDialogue = null;
    this.callbacks.onDialogueChange(null);
  }

  private buildNPCContext(
    npc: NPCRuntimeState,
    playerMessage: string,
    recentHistory: Array<{ role: 'player' | 'npc'; text: string }> = []
  ) {
    const nearbyObjects = this.doc.objects
      .filter((o) => Math.hypot(o.x - npc.x, o.y - npc.y) <= 9)
      .slice(0, 6);
    const nearbyNPCs = this.npcs
      .filter((other) => other.def.id !== npc.def.id && Math.hypot(other.x - npc.x, other.y - npc.y) <= 10)
      .map((other) => other.def.name);

    return {
      npc,
      player: this.player,
      playerMessage,
      timeFormatted: this.formatTime(),
      day: this.day,
      weather: this.weather,
      districtName: this.getDistrictAt(npc.x, npc.y).name,
      nearbyObjects,
      nearbyNPCs,
      recentHistory: recentHistory.slice(-6),
    };
  }

  private executeDialogueAction(act: DialogueAction, npc: NPCRuntimeState | null) {
    switch (act.type) {
      case 'add_gold':
        this.player.gold = Math.max(0, this.player.gold + Number(act.value ?? 0));
        audioEngine.playCoin();
        break;
      case 'give_item':
        if (act.key) this.addInventoryItem(act.key, Number(act.value ?? 1));
        break;
      case 'change_affinity':
        if (npc) {
          npc.affinity = Math.max(0, Math.min(10, npc.affinity + Number(act.value ?? 1)));
          this.spawnHeartBurst(npc.x * TILE_SIZE, npc.y * TILE_SIZE - 12);
        }
        break;
      case 'set_flag':
        if (act.key) this.player.flags[act.key] = act.value ?? true;
        break;
      case 'add_memory':
        if (npc && typeof act.value === 'string') {
          npc.memories.push(act.value.replaceAll('{{playerName}}', this.player.name));
        }
        break;
      case 'emit_event':
        if (act.eventType) this.bus.emit(act.eventType, 'dialogue', act.payload || {});
        break;
      case 'npc_move_to':
        if (npc && act.x !== undefined && act.y !== undefined) {
          npc.path = findPath(npc.x, npc.y, act.x, act.y, this.doc.meta.width, this.doc.meta.height, (tx, ty) =>
            this.isTileWalkable(tx, ty)
          );
        }
        break;
    }
    this.pushHUD();
  }

  private addInventoryItem(id: string, count: number) {
    const meta = ITEM_CATALOG[id] || { name: id, sellValue: 10, category: 'forage' as const };
    const existing = this.player.inventory.find((i) => i.id === id);
    if (existing) {
      existing.count += count;
    } else {
      this.player.inventory.push({
        id,
        name: meta.name,
        count,
        sellValue: meta.sellValue,
        category: meta.category,
      });
    }
    this.pushHUD();
  }

  // === INPUT HANDLING ===
  private handleResize = () => {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
    }
  };

  private handleBlur = () => {
    this.heldKeys.clear();
    this.isPaintingDrag = false;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (this.screenState !== 'PLAYING' || this.activeDialogue) return;

    const wasHeld = this.heldKeys.has(code);
    this.heldKeys.add(code);

    if (!wasHeld) {
      if (code === 'KeyE' || code === 'Space') {
        e.preventDefault();
        this.performPrimaryAction();
      } else if (code === 'Digit1') this.selectTool('hand');
      else if (code === 'Digit2') this.selectTool('hoe');
      else if (code === 'Digit3') this.selectTool('watering_can');
      else if (code === 'Digit4') this.selectTool('seeds');
      else if (code === 'Digit5') this.selectTool('basket');
      else if (code === 'Digit6') this.selectTool('lantern');
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.screenState !== 'PLAYING' || this.activeDialogue) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.25 : 0.25;
    this.zoom = Math.max(2, Math.min(4.25, this.zoom + delta));
  };

  private screenToWorldTile(clientX: number, clientY: number): { x: number; y: number } {
    if (!this.canvas) return { x: 0, y: 0 };
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const worldPxX = (sx - rect.width / 2) / this.zoom + this.camX;
    const worldPxY = (sy - rect.height / 2) / this.zoom + this.camY;
    return {
      x: Math.floor(worldPxX / TILE_SIZE),
      y: Math.floor(worldPxY / TILE_SIZE),
    };
  }

  private handleMouseDown = (e: MouseEvent) => {
    if (this.screenState !== 'PLAYING' || this.activeDialogue) return;
    if (e.button !== 0) return;

    const tile = this.screenToWorldTile(e.clientX, e.clientY);
    this.mouseWorldTile = tile;

    if (this.paintTool.active) {
      this.isPaintingDrag = true;
      this.applyStudioPaint(tile.x, tile.y);
      return;
    }

    // Clicking directly on a nearby NPC or interactable object triggers interaction!
    const clickedNpc = this.npcs.find((n) => Math.hypot(n.x - (tile.x + 0.5), n.y - (tile.y + 0.5)) < 1.5);
    if (clickedNpc && Math.hypot(clickedNpc.x - this.player.x, clickedNpc.y - this.player.y) < 4.5) {
      this.openNPCDialogue(clickedNpc.def.id);
      return;
    }

    // Face toward click & use current tool/interact
    const dx = tile.x + 0.5 - this.player.x;
    const dy = tile.y + 0.5 - this.player.y;
    if (Math.abs(dx) > Math.abs(dy)) this.player.dir = dx < 0 ? 'left' : 'right';
    else this.player.dir = dy < 0 ? 'up' : 'down';
    this.performPrimaryAction(tile);
  };

  private handleMouseMove = (e: MouseEvent) => {
    const tile = this.screenToWorldTile(e.clientX, e.clientY);
    this.mouseWorldTile = tile;
    if (this.isPaintingDrag && this.paintTool.active && this.paintTool.mode === 'terrain') {
      this.applyStudioPaint(tile.x, tile.y);
    }
  };

  private handleMouseUp = () => {
    this.isPaintingDrag = false;
  };

  private applyStudioPaint(tx: number, ty: number) {
    if (tx < 0 || ty < 0 || tx >= this.doc.meta.width || ty >= this.doc.meta.height) return;

    if (this.paintTool.mode === 'terrain') {
      const r = this.paintTool.brushSize - 1;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (nx >= 0 && ny >= 0 && nx < this.doc.meta.width && ny < this.doc.meta.height) {
            this.tiles[ny][nx] = this.paintTool.tile;
            this.doc.tileOverrides[`${nx},${ny}`] = this.paintTool.tile;
          }
        }
      }
      this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#ffe082', 5, 'sparkle');
      this.callbacks.onWorldMutated({ ...this.doc });
    } else if (this.paintTool.mode === 'object') {
      const meta = OBJECT_META[this.paintTool.objectType];
      const newObj: WorldObjectDef = {
        id: `obj_${this.paintTool.objectType}_${Date.now().toString(36)}`,
        type: this.paintTool.objectType,
        x: tx,
        y: ty,
        label: meta.defaultLabel,
        lit: meta.emitsLight ? true : undefined,
      };
      this.doc.objects.push(newObj);
      audioEngine.playPlant();
      this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#a6e27d', 8, 'sparkle');
      this.bus.emit('studio:object_placed', 'studio', { objectId: newObj.id, type: newObj.type, x: tx, y: ty });
      this.callbacks.onWorldMutated({ ...this.doc });
    } else if (this.paintTool.mode === 'erase_object') {
      const idx = this.doc.objects.findIndex((o) => {
        const m = OBJECT_META[o.type];
        return tx >= o.x && tx < o.x + m.w && ty >= o.y && ty < o.y + m.h;
      });
      if (idx >= 0) {
        const [removed] = this.doc.objects.splice(idx, 1);
        audioEngine.playHoe();
        this.callbacks.onToast(`Removed ${removed.label || removed.type}`);
        this.callbacks.onWorldMutated({ ...this.doc });
      }
    } else if (this.paintTool.mode === 'inspect') {
      const obj = this.findObjectAt(tx, ty);
      const tile = this.tiles[ty]?.[tx];
      this.callbacks.onToast(
        obj
          ? `Inspect (${tx},${ty}): ${obj.label || obj.type} [id: ${obj.id}]`
          : `Inspect (${tx},${ty}): Tile "${tile}" — ${this.getDistrictAt(tx, ty).name}`
      );
    }
  }

  // === CORE GAMEPLAY ACTIONS ===
  private getFacingTile(): { x: number; y: number } {
    const px = Math.floor(this.player.x);
    const py = Math.floor(this.player.y);
    switch (this.player.dir) {
      case 'up':
        return { x: px, y: py - 1 };
      case 'down':
        return { x: px, y: py + 1 };
      case 'left':
        return { x: px - 1, y: py };
      case 'right':
        return { x: px + 1, y: py };
    }
  }

  private performPrimaryAction(clickedTile?: { x: number; y: number }) {
    this.player.swingTimer = 0.22;

    // 1. Check nearby NPCs first when using Hand/Talk or clicking close
    const targetTile =
      clickedTile && Math.hypot(clickedTile.x + 0.5 - this.player.x, clickedTile.y + 0.5 - this.player.y) <= 2.4
        ? clickedTile
        : this.getFacingTile();

    if (this.player.selectedTool === 'hand') {
      const nearNpc = this.findNearestNPC(2.2);
      if (nearNpc) {
        this.openNPCDialogue(nearNpc.def.id);
        return;
      }

      const nearAnimal = this.findNearestAnimal(2.1);
      if (nearAnimal) {
        this.interactAnimal(nearAnimal);
        return;
      }

      // Check ready crop right in front for effortless cozy harvesting!
      const crop = this.crops.get(`${targetTile.x},${targetTile.y}`) || this.crops.get(`${Math.floor(this.player.x)},${Math.floor(this.player.y)}`);
      if (crop && crop.stage >= 4) {
        this.harvestCrop(crop);
        return;
      }

      const nearObj = this.findNearestInteractableObject(2.4);
      if (nearObj) {
        this.interactObject(nearObj);
        return;
      }
      return;
    }

    // 2. Farming & Building Tools
    const tx = targetTile.x;
    const ty = targetTile.y;
    if (tx < 1 || ty < 1 || tx >= this.doc.meta.width - 1 || ty >= this.doc.meta.height - 1) return;
    const currentTile = this.tiles[ty][tx];

    if (this.player.selectedTool === 'hoe') {
      if (currentTile === 'grass' || currentTile === 'grass_lush' || currentTile === 'grass_flowers') {
        this.tiles[ty][tx] = 'soil_tilled';
        this.doc.tileOverrides[`${tx},${ty}`] = 'soil_tilled';
        audioEngine.playHoe();
        this.triggerShake(0.08, 1.5);
        this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#a8724b', 7, 'pixel');
        this.bus.emit('farm:tilled', 'player', { x: tx, y: ty });
      } else {
        this.callbacks.onToast('Use the Hoe on meadow grass to till new farm plots.');
      }
    } else if (this.player.selectedTool === 'watering_can') {
      const nearWell = this.findNearestInteractableObject(2.6);
      if (currentTile === 'water' || nearWell?.type === 'well' || nearWell?.type === 'fountain') {
        this.player.waterLevel = 10;
        audioEngine.playWater();
        this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#87d2ea', 10, 'pixel');
        this.callbacks.onToast('Watering can refilled (10/10)!');
        this.pushHUD();
        return;
      }
      if (this.player.waterLevel <= 0) {
        this.callbacks.onToast('Watering can empty! Refill at the Stone Well or Crystal River.');
        return;
      }
      if (currentTile === 'soil_tilled' || currentTile === 'soil_watered') {
        this.tiles[ty][tx] = 'soil_watered';
        this.player.waterLevel = Math.max(0, this.player.waterLevel - 1);
        const crop = this.crops.get(`${tx},${ty}`);
        if (crop) {
          crop.watered = true;
          crop.growthProgress = Math.min(1, crop.growthProgress + 0.45);
          if (crop.growthProgress >= 1 && crop.stage < 4) {
            crop.stage += 1;
            crop.growthProgress = 0;
          }
        }
        audioEngine.playWater();
        this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#7ccdf0', 9, 'pixel');
        this.bus.emit('farm:watered', 'player', { x: tx, y: ty });
        this.pushHUD();
      }
    } else if (this.player.selectedTool === 'seeds') {
      if (currentTile !== 'soil_tilled' && currentTile !== 'soil_watered') {
        this.callbacks.onToast('Till meadow grass with the Hoe [2] before planting seeds.');
        return;
      }
      if (this.crops.has(`${tx},${ty}`)) {
        this.callbacks.onToast('A crop is already growing in this plot.');
        return;
      }
      const seedId = CROP_TO_SEED[this.player.selectedSeed];
      const seedItem = this.player.inventory.find((i) => i.id === seedId && i.count > 0);
      if (!seedItem) {
        this.callbacks.onToast(`Out of ${this.player.selectedSeed} seeds! Visit Clover at the Greenhouse.`);
        return;
      }
      seedItem.count -= 1;
      if (seedItem.count <= 0) {
        this.player.inventory = this.player.inventory.filter((i) => i.count > 0);
      }
      this.crops.set(`${tx},${ty}`, {
        x: tx,
        y: ty,
        kind: this.player.selectedSeed,
        stage: 0,
        watered: currentTile === 'soil_watered',
        growthProgress: 0,
      });
      audioEngine.playPlant();
      this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#e8d294', 6, 'pixel');
      this.bus.emit('crop:planted', 'player', { x: tx, y: ty, kind: this.player.selectedSeed });
      this.pushHUD();
    } else if (this.player.selectedTool === 'basket') {
      const crop = this.crops.get(`${tx},${ty}`);
      if (crop && crop.stage >= 4) {
        this.harvestCrop(crop);
      } else {
        const nearObj = this.findNearestInteractableObject(2.4);
        if (nearObj && (nearObj.type === 'apple_tree' || nearObj.type === 'berry_bush')) {
          this.interactObject(nearObj);
        } else {
          this.callbacks.onToast('Aim at a ripe crop, apple tree, or wild berry bush to harvest.');
        }
      }
    } else if (this.player.selectedTool === 'lantern') {
      const kit = this.player.inventory.find((i) => i.id === 'lantern_kit' && i.count > 0);
      if (!kit) {
        this.callbacks.onToast('No Cedar Lanterns left! Ask Bram to craft more.');
        return;
      }
      if (!this.isTileWalkable(tx, ty)) {
        this.callbacks.onToast('Place lanterns on open walkable ground.');
        return;
      }
      kit.count -= 1;
      if (kit.count <= 0) {
        this.player.inventory = this.player.inventory.filter((i) => i.count > 0);
      }
      const newLantern: WorldObjectDef = {
        id: `obj_player_lantern_${Date.now().toString(36)}`,
        type: 'lantern',
        x: tx,
        y: ty - 1,
        label: 'Handmade Lantern',
        lit: true,
      };
      this.doc.objects.push(newLantern);
      audioEngine.playPlant();
      this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#ffdf78', 10, 'sparkle');
      this.callbacks.onToast('Placed a warm Cedar Lantern!');
      this.callbacks.onWorldMutated({ ...this.doc });
      this.pushHUD();
    }
  }

  private harvestCrop(crop: CropInstance) {
    this.crops.delete(`${crop.x},${crop.y}`);
    this.addInventoryItem(crop.kind, 1);
    audioEngine.playHarvest();
    this.hitstopTimer = 0.035;
    this.spawnParticles(crop.x * TILE_SIZE + 8, crop.y * TILE_SIZE + 6, '#ffe066', 12, 'sparkle');
    this.callbacks.onToast(`Harvested ${ITEM_CATALOG[crop.kind]?.name || crop.kind}!`);
    this.bus.emit('crop:harvested', 'player', { kind: crop.kind, x: crop.x, y: crop.y });
    this.pushHUD();
  }

  private interactAnimal(animal: AnimalRuntime) {
    audioEngine.playAnimal(animal.def.kind);
    this.spawnHeartBurst(animal.x * TILE_SIZE, animal.y * TILE_SIZE - 10);
    if (animal.petCooldown <= 0) {
      animal.petCooldown = 25;
      if (animal.def.kind === 'cow') {
        this.addInventoryItem('fresh_milk', 1);
        this.callbacks.onToast(`${animal.def.name} moos happily! Collected Creamy Milk.`);
      } else if (animal.def.kind === 'chicken') {
        this.addInventoryItem('farm_egg', 1);
        this.callbacks.onToast(`${animal.def.name} clucks warmly! Collected a Speckled Egg.`);
      } else {
        this.callbacks.onToast(`${animal.def.name} splashes playfully on Driftwood Lake!`);
      }
    } else {
      this.callbacks.onToast(`${animal.def.name} nuzzles you contentedly!`);
    }
    this.bus.emit('animal:petted', 'player', { animalId: animal.def.id, kind: animal.def.kind });
  }

  private interactObject(obj: WorldObjectDef) {
    this.bus.emit('object:interacted', 'player', {
      objectId: obj.id,
      objectType: obj.type,
      label: obj.label || OBJECT_META[obj.type].defaultLabel,
    });

    if (obj.type === 'shipping_bin') {
      let total = 0;
      let soldCount = 0;
      const keep: InventoryItem[] = [];
      for (const item of this.player.inventory) {
        if (item.category === 'crop' || item.category === 'animal' || item.category === 'forage') {
          total += item.count * item.sellValue;
          soldCount += item.count;
        } else {
          keep.push(item);
        }
      }
      if (soldCount > 0) {
        this.player.inventory = keep;
        this.player.gold += total;
        audioEngine.playCoin();
        this.spawnParticles((obj.x + 1) * TILE_SIZE, obj.y * TILE_SIZE, '#ffda66', 14, 'sparkle');
        this.callbacks.onToast(`Shipped ${soldCount} farm goods for +${total}g!`);
        this.bus.emit('farm:shipped', 'player', { soldCount, goldEarned: total });
      } else {
        this.callbacks.onToast('Shipping Bin: Bring harvested crops, eggs, milk, or apples to sell for Gold.');
      }
      this.pushHUD();
      return;
    }

    if (obj.type === 'well') {
      this.player.waterLevel = 10;
      audioEngine.playWater();
      this.spawnParticles((obj.x + 1) * TILE_SIZE, (obj.y + 1) * TILE_SIZE, '#87d2ea', 10, 'pixel');
      this.callbacks.onToast('Refilled your Watering Can from the cool stone well (10/10).');
      this.pushHUD();
      return;
    }

    if (obj.type === 'apple_tree') {
      this.addInventoryItem('apple', 1);
      audioEngine.playHarvest();
      this.triggerShake(0.08, 1.5);
      this.spawnParticles((obj.x + 1) * TILE_SIZE, (obj.y + 1) * TILE_SIZE, '#e65555', 8, 'pixel');
      this.callbacks.onToast('Shook down a crisp Orchard Apple!');
      return;
    }

    if (obj.type === 'berry_bush') {
      this.addInventoryItem('wild_berry', 1);
      audioEngine.playHarvest();
      this.spawnParticles(obj.x * TILE_SIZE + 8, obj.y * TILE_SIZE + 6, '#f06285', 7, 'pixel');
      this.callbacks.onToast('Foraged sweet Wild Berries!');
      return;
    }

    if (obj.type === 'campfire' || obj.type === 'lantern' || obj.type === 'oven') {
      obj.lit = !obj.lit;
      audioEngine.playToggle();
      this.callbacks.onToast(`${obj.label || OBJECT_META[obj.type].defaultLabel} ${obj.lit ? 'lit warmly' : 'dimmed'}.`);
      return;
    }

    if (obj.type === 'farmhouse') {
      this.day += 1;
      this.gameMinutes = 7 * 60;
      this.player.energy = this.player.maxEnergy;
      // Advance all watered crops by 1 stage overnight!
      for (const crop of this.crops.values()) {
        if (crop.watered || this.weather === 'rainy') {
          crop.stage = Math.min(4, crop.stage + 1);
          crop.watered = false;
          this.tiles[crop.y][crop.x] = 'soil_tilled';
        }
      }
      audioEngine.playStartChime();
      this.callbacks.onToast(`Slept soundly! Welcome to Day ${this.day} — watered crops sprouted!`);
      this.bus.emit('world:new_day', 'engine', { day: this.day });
      this.pushHUD();
      return;
    }

    if (obj.type === 'chest') {
      this.addInventoryItem('turnip_seed', 2);
      this.addInventoryItem('pumpkin_seed', 2);
      audioEngine.playHarvest();
      this.callbacks.onToast('Found extra Turnip & Pumpkin Seeds tucked in the Supply Chest!');
      return;
    }

    if (obj.type === 'fountain') {
      // Visual script handles coin blessing; also provide friendly splash feedback
      audioEngine.playWater();
      this.spawnParticles((obj.x + 1.5) * TILE_SIZE, (obj.y + 1.5) * TILE_SIZE, '#c5f0fc', 12, 'sparkle');
      return;
    }

    if (obj.interactText) {
      audioEngine.playToggle();
      this.callbacks.onToast(`${obj.label || OBJECT_META[obj.type].defaultLabel}: ${obj.interactText}`);
    } else {
      audioEngine.playToggle();
      this.callbacks.onToast(`Inspected ${obj.label || OBJECT_META[obj.type].defaultLabel}.`);
    }
  }

  // === QUERIES & COLLISION ===
  private findObjectAt(tx: number, ty: number): WorldObjectDef | undefined {
    return this.doc.objects.find((o) => {
      const m = OBJECT_META[o.type];
      return tx >= o.x && tx < o.x + m.w && ty >= o.y && ty < o.y + m.h;
    });
  }

  private isTileWalkable(tx: number, ty: number): boolean {
    if (tx < 1 || ty < 1 || tx >= this.doc.meta.width - 1 || ty >= this.doc.meta.height - 1) return false;
    const tile = this.tiles[ty]?.[tx];
    if (!tile || tile === 'water') return false;

    for (const obj of this.doc.objects) {
      const m = OBJECT_META[obj.type];
      if (!m.solid) continue;
      const topSkip = m.solidOffsetY ?? 0;
      if (tx >= obj.x && tx < obj.x + m.w && ty >= obj.y + topSkip && ty < obj.y + m.h) {
        return false;
      }
    }
    return true;
  }

  private findNearestNPC(maxDist: number): NPCRuntimeState | null {
    let best: NPCRuntimeState | null = null;
    let bestD = maxDist;
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best;
  }

  private findNearestAnimal(maxDist: number): AnimalRuntime | null {
    let best: AnimalRuntime | null = null;
    let bestD = maxDist;
    for (const a of this.animals) {
      const d = Math.hypot(a.x - this.player.x, a.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  private findNearestInteractableObject(maxDist: number): WorldObjectDef | null {
    let best: WorldObjectDef | null = null;
    let bestD = maxDist;
    for (const obj of this.doc.objects) {
      const m = OBJECT_META[obj.type];
      if (!m.interactable) continue;
      const cx = obj.x + m.w / 2;
      const cy = obj.y + m.h - 0.5;
      const d = Math.hypot(cx - this.player.x, cy - this.player.y);
      if (d < bestD + Math.max(m.w, m.h) * 0.35) {
        bestD = d;
        best = obj;
      }
    }
    return best;
  }

  private getDistrictAt(x: number, y: number): { name: string; subtitle: string } {
    for (const d of this.doc.districts) {
      if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h) {
        return { name: d.name, subtitle: d.subtitle };
      }
    }
    return { name: 'Sproutvale Meadows', subtitle: 'Open pastoral countryside' };
  }

  private getNearbyPrompt(): string | null {
    const nearNpc = this.findNearestNPC(2.2);
    if (nearNpc) return `[E] Talk to ${nearNpc.def.name}`;
    const nearAnimal = this.findNearestAnimal(2.0);
    if (nearAnimal) return `[E] Pet ${nearAnimal.def.name}`;
    const ft = this.getFacingTile();
    const crop = this.crops.get(`${ft.x},${ft.y}`);
    if (crop && crop.stage >= 4) return `[E] Harvest ${ITEM_CATALOG[crop.kind]?.name || crop.kind}`;
    const nearObj = this.findNearestInteractableObject(2.3);
    if (nearObj) {
      const label = nearObj.label || OBJECT_META[nearObj.type].defaultLabel;
      if (nearObj.type === 'shipping_bin') return '[E] Ship Goods for Gold';
      if (nearObj.type === 'farmhouse') return '[E] Rest Until Next Morning';
      if (nearObj.type === 'fountain') return '[E] Make a Wish (10g)';
      return `[E] ${label}`;
    }
    return null;
  }

  // === SIMULATION LOOP ===
  private loop = (timestamp: number) => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    if (this.screenState === 'PAUSED') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.worldTimeSec += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Advance cozy game clock (1 real sec = 2 game minutes -> 12 min real day)
    if (this.screenState === 'PLAYING' && !this.activeDialogue) {
      this.gameMinutes += dt * 2.2;
      if (this.gameMinutes >= 24 * 60) {
        this.gameMinutes = 6 * 60;
        this.day += 1;
        this.bus.emit('world:new_day', 'engine', { day: this.day });
      }
      const curHour = Math.floor(this.gameMinutes / 60);
      if (curHour !== this.lastHourEmitted) {
        this.lastHourEmitted = curHour;
        this.bus.emit('world:hour_changed', 'engine', { hour: curHour, day: this.day });
        this.updateNPCSchedules(curHour);
      }
    }

    // Grow watered crops gently in real-time too!
    for (const crop of this.crops.values()) {
      if ((crop.watered || this.weather === 'rainy') && crop.stage < 4) {
        crop.growthProgress += dt * 0.035;
        if (crop.growthProgress >= 1) {
          crop.stage += 1;
          crop.growthProgress = 0;
          this.spawnParticles(crop.x * TILE_SIZE + 8, crop.y * TILE_SIZE + 8, '#a6e27d', 5, 'sparkle');
        }
      }
    }

    // Player movement
    if (this.screenState === 'PLAYING' && !this.activeDialogue) {
      this.updatePlayer(dt);
    }

    // Update Autonomous NPCs & Animals even on Title Screen so the world feels alive!
    this.updateNPCs(dt);
    this.updateAnimals(dt);
    this.updateParticles(dt);

    // Camera update
    if (this.screenState === 'TITLE_MENU') {
      this.titlePanTime += dt * 0.14;
      const waypoints = [
        { x: 20, y: 31 }, // Homestead
        { x: 44, y: 32 }, // Willowbrook Square
        { x: 43, y: 16 }, // Bakery & Greenhouse
        { x: 74, y: 15 }, // Windmill Hill
        { x: 49, y: 53 }, // Driftwood Lake
      ];
      const idx = Math.floor(this.titlePanTime) % waypoints.length;
      const nextIdx = (idx + 1) % waypoints.length;
      const frac = this.titlePanTime - Math.floor(this.titlePanTime);
      const smooth = frac * frac * (3 - 2 * frac);
      const tx = (waypoints[idx].x + (waypoints[nextIdx].x - waypoints[idx].x) * smooth) * TILE_SIZE;
      const ty = (waypoints[idx].y + (waypoints[nextIdx].y - waypoints[idx].y) * smooth) * TILE_SIZE;
      this.camX += (tx - this.camX) * Math.min(1, dt * 2.5);
      this.camY += (ty - this.camY) * Math.min(1, dt * 2.5);
    } else {
      const targetX = this.player.x * TILE_SIZE;
      const targetY = this.player.y * TILE_SIZE;
      this.camX += (targetX - this.camX) * Math.min(1, dt * 8.5);
      this.camY += (targetY - this.camY) * Math.min(1, dt * 8.5);
    }

    // Throttled HUD sync (~8Hz)
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.14) {
      this.hudSyncAccum = 0;
      this.pushHUD();
      if (this.minimapCanvas) this.renderMinimap();
    }
  }

  private updatePlayer(dt: number) {
    if (this.player.swingTimer > 0) {
      this.player.swingTimer = Math.max(0, this.player.swingTimer - dt);
    }

    let vx = 0;
    let vy = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) vy -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) vy += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) vx -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) vx += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;

      if (Math.abs(vx) > Math.abs(vy)) {
        this.player.dir = vx < 0 ? 'left' : 'right';
      } else {
        this.player.dir = vy < 0 ? 'up' : 'down';
      }

      const speed = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') ? 7.6 : 5.2;
      const nextX = this.player.x + vx * speed * dt;
      const nextY = this.player.y + vy * speed * dt;

      // Axis-separated smooth sliding collision
      if (this.canEntityStandAt(nextX, this.player.y)) {
        this.player.x = nextX;
      }
      if (this.canEntityStandAt(this.player.x, nextY)) {
        this.player.y = nextY;
      }

      this.player.walkFrame += dt * (speed > 6 ? 10 : 7);
      const tile = this.tiles[Math.floor(this.player.y)]?.[Math.floor(this.player.x)];
      audioEngine.playFootstep(
        tile === 'bridge' || tile === 'wood_floor' ? 'wood' : tile === 'cobble' || tile === 'stone_floor' ? 'stone' : 'grass'
      );
    } else {
      this.player.walkFrame = 0;
    }
  }

  private canEntityStandAt(wx: number, wy: number): boolean {
    const r = 0.28;
    return (
      this.isTileWalkable(Math.floor(wx - r), Math.floor(wy - r)) &&
      this.isTileWalkable(Math.floor(wx + r), Math.floor(wy - r)) &&
      this.isTileWalkable(Math.floor(wx - r), Math.floor(wy + r)) &&
      this.isTileWalkable(Math.floor(wx + r), Math.floor(wy + r))
    );
  }

  private updateNPCSchedules(hour: number) {
    for (const npc of this.npcs) {
      const slots = npc.def.schedule;
      if (!slots || slots.length === 0) continue;
      let activeSlot = slots[0];
      for (const s of slots) {
        if (hour >= s.hour) activeSlot = s;
      }
      if (npc.lastScheduleHour !== activeSlot.hour) {
        npc.lastScheduleHour = activeSlot.hour;
        npc.currentActivity = activeSlot.activity;
        npc.interactingWithId = activeSlot.interactObjectId || null;
        npc.path = findPath(
          npc.x,
          npc.y,
          activeSlot.targetX,
          activeSlot.targetY,
          this.doc.meta.width,
          this.doc.meta.height,
          (tx, ty) => this.isTileWalkable(tx, ty)
        );
        if (activeSlot.ambientLine) {
          npc.speechBubble = activeSlot.ambientLine;
          npc.speechTimer = 5.5;
        }
        this.bus.emit('npc:schedule_updated', npc.def.id, {
          activity: activeSlot.activity,
          targetX: activeSlot.targetX,
          targetY: activeSlot.targetY,
        });
      }
    }
  }

  private updateNPCs(dt: number) {
    if (this.npcChatCooldown > 0) this.npcChatCooldown -= dt;

    for (const npc of this.npcs) {
      if (npc.speechTimer > 0) {
        npc.speechTimer -= dt;
        if (npc.speechTimer <= 0) npc.speechBubble = null;
      }

      // Pause movement while talking to player
      if (this.activeDialogue?.npcId === npc.def.id) {
        npc.walkFrame = 0;
        continue;
      }

      if (npc.path.length > 0) {
        const next = npc.path[0];
        const tx = next.x + 0.5;
        const ty = next.y + 0.5;
        const dx = tx - npc.x;
        const dy = ty - npc.y;
        const dist = Math.hypot(dx, dy);
        const speed = 2.6;

        if (dist < 0.12) {
          npc.x = tx;
          npc.y = ty;
          npc.path.shift();
          if (npc.path.length === 0) {
            this.bus.emit('npc:arrived', npc.def.id, {
              activity: npc.currentActivity,
              x: Math.round(npc.x),
              y: Math.round(npc.y),
            });
          }
        } else {
          npc.x += (dx / dist) * speed * dt;
          npc.y += (dy / dist) * speed * dt;
          npc.walkFrame += dt * 6;
          if (Math.abs(dx) > Math.abs(dy)) npc.dir = dx < 0 ? 'left' : 'right';
          else npc.dir = dy < 0 ? 'up' : 'down';
        }
      } else {
        npc.walkFrame = 0;
        npc.idleTimer -= dt;
        if (npc.idleTimer <= 0) {
          npc.idleTimer = 4 + Math.random() * 5;
          // Gentle short local stroll near schedule spot
          const ox = Math.round(npc.x + (Math.random() - 0.5) * 4);
          const oy = Math.round(npc.y + (Math.random() - 0.5) * 4);
          if (this.isTileWalkable(ox, oy)) {
            npc.path = findPath(npc.x, npc.y, ox, oy, this.doc.meta.width, this.doc.meta.height, (x, y) =>
              this.isTileWalkable(x, y)
            );
          }
        }
      }
    }

    // Autonomous real-life NPC-to-NPC friendly exchanges when passing near each other!
    if (this.npcChatCooldown <= 0) {
      for (let i = 0; i < this.npcs.length; i++) {
        for (let j = i + 1; j < this.npcs.length; j++) {
          const a = this.npcs[i];
          const b = this.npcs[j];
          if (Math.hypot(a.x - b.x, a.y - b.y) < 3.5 && !a.speechBubble && !b.speechBubble) {
            const greetings = [
              [`Lovely ${this.weather} sky today, ${b.def.name}!`, `Sure is, ${a.def.name}! How's ${a.currentActivity.toLowerCase()}?`],
              [`Hey ${b.def.name}, smell those pastries from Hearthstone?`, `Always! Let's grab tea by the fountain later.`],
              [`Seen the new farmer over at Sunmeadow?`, `Yes! The crops are sprouting fast already.`],
            ];
            const pair = greetings[Math.floor(Math.random() * greetings.length)];
            a.speechBubble = pair[0];
            a.speechTimer = 4.5;
            b.speechBubble = pair[1];
            b.speechTimer = 5.5;
            a.memories.push(`Chatted with ${b.def.name} near ${this.getDistrictAt(a.x, a.y).name}.`);
            this.bus.emit('npc:chatted', a.def.id, { withNpc: b.def.id, line: pair[0] });
            this.npcChatCooldown = 18;
            return;
          }
        }
      }
    }
  }

  private updateAnimals(dt: number) {
    for (const a of this.animals) {
      if (a.petCooldown > 0) a.petCooldown -= dt;
      const dx = a.targetX - a.x;
      const dy = a.targetY - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.1) {
        const spd = a.def.kind === 'cow' ? 0.9 : 1.5;
        a.x += (dx / dist) * spd * dt;
        a.y += (dy / dist) * spd * dt;
        a.facingLeft = dx < 0;
        a.animPhase += dt * 7;
      } else {
        a.waitTimer -= dt;
        if (a.waitTimer <= 0) {
          a.waitTimer = 2 + Math.random() * 4;
          const nx = a.def.homeX + (Math.random() - 0.5) * a.def.radius * 2;
          const ny = a.def.homeY + (Math.random() - 0.5) * a.def.radius * 2;
          const tile = this.tiles[Math.floor(ny)]?.[Math.floor(nx)];
          if (a.def.kind === 'duck' ? tile === 'water' : this.isTileWalkable(Math.floor(nx), Math.floor(ny))) {
            a.targetX = nx;
            a.targetY = ny;
          }
        }
      }
    }
  }

  private updateParticles(dt: number) {
    // Occasional chimney smoke puffs & floating blossom petals
    if (Math.random() < dt * 7) {
      for (const obj of this.doc.objects) {
        if ((obj.type === 'farmhouse' || obj.type === 'bakery') && obj.lit && Math.random() < 0.35) {
          this.spawnParticle((obj.x + 4) * TILE_SIZE, obj.y * TILE_SIZE + 2, 'rgba(255,248,236,0.55)', 3, 'smoke', 4, -12, 1.8);
        } else if (obj.type === 'campfire' && obj.lit && Math.random() < 0.45) {
          this.spawnParticle(obj.x * TILE_SIZE + 8, obj.y * TILE_SIZE + 4, '#ffbe55', 2, 'sparkle', (Math.random() - 0.5) * 8, -16, 0.9);
        }
      }
    }

    if (Math.random() < dt * 4 && this.weather !== 'rainy') {
      const px = this.camX + (Math.random() - 0.5) * 420;
      const py = this.camY - 140;
      this.spawnParticle(px, py, Math.random() > 0.5 ? '#fff3d1' : '#ffd1dc', 2, 'petal', 12 + Math.random() * 10, 14 + Math.random() * 8, 5);
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'petal') {
        p.x += Math.sin(this.worldTimeSec * 3 + p.y * 0.05) * 10 * dt;
      }
    }

    if (this.weather === 'rainy') {
      for (const d of this.weatherDrops) {
        d.y += d.speed * dt;
        d.x -= d.speed * 0.22 * dt;
        if (d.y > window.innerHeight) {
          d.y = -10;
          d.x = Math.random() * (window.innerWidth + 160);
        }
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    color: string,
    size: number,
    kind: Particle['kind'],
    vx: number,
    vy: number,
    maxLife: number
  ) {
    const slot = this.particles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.size = size;
    slot.color = color;
    slot.kind = kind;
  }

  private spawnParticles(x: number, y: number, color: string, count: number, kind: Particle['kind']) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 14 + Math.random() * 24;
      this.spawnParticle(x, y, color, 2 + Math.random() * 1.5, kind, Math.cos(ang) * spd, Math.sin(ang) * spd - 8, 0.5 + Math.random() * 0.35);
    }
  }

  private spawnHeartBurst(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      this.spawnParticle(x + (i - 1) * 5, y, '#f25c6b', 4, 'heart', (i - 1) * 4, -18 - i * 3, 1.1);
    }
  }

  private triggerShake(duration: number, intensity: number) {
    this.shakeTimer = duration;
    this.shakeIntensity = intensity;
  }

  // === RENDERER ===
  private render() {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    ctx.fillStyle = '#56aac9';
    ctx.fillRect(0, 0, vw, vh);

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;

    ctx.save();
    ctx.translate(Math.round(vw / 2 + shakeX), Math.round(vh / 2 + shakeY));
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-Math.round(this.camX), -Math.round(this.camY));
    ctx.imageSmoothingEnabled = false;

    const halfW = vw / (2 * this.zoom) + TILE_SIZE * 2;
    const halfH = vh / (2 * this.zoom) + TILE_SIZE * 2;
    const minTX = Math.max(0, Math.floor((this.camX - halfW) / TILE_SIZE));
    const maxTX = Math.min(this.doc.meta.width - 1, Math.ceil((this.camX + halfW) / TILE_SIZE));
    const minTY = Math.max(0, Math.floor((this.camY - halfH) / TILE_SIZE));
    const maxTY = Math.min(this.doc.meta.height - 1, Math.ceil((this.camY + halfH) / TILE_SIZE));
    const waterFrame = Math.floor(this.worldTimeSec * 2.4) % 3;

    // 1. Terrain Tile Layer + Sprout Lands Grassy Water Bank Ledges
    for (let ty = minTY; ty <= maxTY; ty++) {
      const row = this.tiles[ty];
      for (let tx = minTX; tx <= maxTX; tx++) {
        const tile = row[tx];
        const variant = (tx * 7 + ty * 13) & 3;
        const sprite = this.atlas.getTile(tile, variant, waterFrame);
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        ctx.drawImage(sprite, px, py);

        // Soft Sprout Lands shoreline bank & cliff lip above water
        if (tile === 'water' && ty > 0 && this.tiles[ty - 1][tx] !== 'water' && this.tiles[ty - 1][tx] !== 'bridge') {
          ctx.fillStyle = '#5a8f45';
          ctx.fillRect(px, py, TILE_SIZE, 3);
          ctx.fillStyle = '#c5f0fc';
          ctx.fillRect(px + 2, py + 3, TILE_SIZE - 4, 1);
        }
      }
    }

    // 2. Depth-Sorted Y-Render List (Objects, Crops, Animals, NPCs, Player)
    const drawList: Array<{ sortY: number; draw: () => void }> = [];

    // Crops
    for (const crop of this.crops.values()) {
      if (crop.x < minTX - 1 || crop.x > maxTX + 1 || crop.y < minTY - 1 || crop.y > maxTY + 1) continue;
      drawList.push({
        sortY: (crop.y + 0.85) * TILE_SIZE,
        draw: () => {
          const sprite = this.atlas.getCrop(crop.kind, crop.stage);
          const sway = crop.stage >= 3 ? Math.sin(this.worldTimeSec * 2.5 + crop.x) * 0.6 : 0;
          ctx.drawImage(sprite, crop.x * TILE_SIZE + sway, crop.y * TILE_SIZE - 4);
          // Subtle golden ripe sparkle cue on harvestable crops
          if (crop.stage >= 4 && Math.sin(this.worldTimeSec * 4 + crop.x + crop.y) > 0.65) {
            ctx.fillStyle = '#fff5b5';
            ctx.fillRect(crop.x * TILE_SIZE + 11, crop.y * TILE_SIZE, 2, 2);
          }
        },
      });
    }

    // World Objects
    const hour = this.gameMinutes / 60;
    const isDuskOrNight = hour >= 18 || hour < 6.5;
    for (const obj of this.doc.objects) {
      const m = OBJECT_META[obj.type];
      if (obj.x + m.w < minTX - 1 || obj.x > maxTX + 1 || obj.y + m.h < minTY - 1 || obj.y > maxTY + 1) continue;
      const isLit = Boolean(obj.lit && (isDuskOrNight || obj.type === 'campfire' || obj.type === 'oven' || obj.type === 'shrine'));
      drawList.push({
        sortY: (obj.y + m.h) * TILE_SIZE,
        draw: () => {
          const sprite = this.atlas.getObject(obj.type, isLit);
          const sway =
            obj.type === 'oak_tree' || obj.type === 'apple_tree' || obj.type === 'pine_tree'
              ? Math.sin(this.worldTimeSec * 1.4 + obj.x) * 0.45
              : 0;
          ctx.drawImage(sprite, Math.round(obj.x * TILE_SIZE + sway), obj.y * TILE_SIZE);

          // Live rotating cedar sails for Whispering Windmill!
          if (obj.type === 'windmill') {
            ctx.save();
            ctx.translate(obj.x * TILE_SIZE + 32, obj.y * TILE_SIZE + 26);
            ctx.rotate(this.worldTimeSec * 0.75);
            for (let b = 0; b < 4; b++) {
              ctx.rotate(Math.PI / 2);
              ctx.fillStyle = SPROUT_PALETTE.woodDark;
              ctx.fillRect(-1, -24, 2, 24);
              ctx.fillStyle = '#f6ecd4';
              ctx.fillRect(1, -22, 6, 16);
              ctx.fillStyle = '#d9c5a0';
              ctx.fillRect(1, -14, 6, 1);
              ctx.fillRect(1, -18, 6, 1);
            }
            ctx.fillStyle = SPROUT_PALETTE.woodOutline;
            ctx.fillRect(-3, -3, 6, 6);
            ctx.restore();
          }

          // Animated fountain water jet
          if (obj.type === 'fountain') {
            const jetH = 3 + Math.sin(this.worldTimeSec * 8) * 1.5;
            ctx.fillStyle = '#e5fbff';
            ctx.fillRect(obj.x * TILE_SIZE + 22, obj.y * TILE_SIZE + 6 - jetH, 4, jetH + 2);
          }
        },
      });
    }

    // Animals
    for (const a of this.animals) {
      drawList.push({
        sortY: a.y * TILE_SIZE,
        draw: () => {
          this.atlas.drawAnimal(ctx, a.x * TILE_SIZE, a.y * TILE_SIZE, a.def.kind, a.facingLeft, a.animPhase);
        },
      });
    }

    // NPCs
    for (const npc of this.npcs) {
      drawList.push({
        sortY: npc.y * TILE_SIZE,
        draw: () => {
          this.atlas.drawCharacter(
            ctx,
            npc.x * TILE_SIZE,
            npc.y * TILE_SIZE,
            npc.def.appearance,
            npc.dir,
            npc.walkFrame
          );
          // Subtle name tag beneath/above when nearby
          if (this.screenState === 'PLAYING' && Math.hypot(npc.x - this.player.x, npc.y - this.player.y) < 7) {
            ctx.font = '600 5px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            const ny = Math.round(npc.y * TILE_SIZE - 22);
            ctx.fillStyle = 'rgba(42, 26, 16, 0.72)';
            const w = ctx.measureText(npc.def.name).width + 6;
            ctx.fillRect(Math.round(npc.x * TILE_SIZE - w / 2), ny - 5, Math.round(w), 7);
            ctx.fillStyle = '#fbf3e2';
            ctx.fillText(npc.def.name, Math.round(npc.x * TILE_SIZE), ny);
          }
        },
      });
    }

    // Player
    drawList.push({
      sortY: this.player.y * TILE_SIZE,
      draw: () => {
        this.atlas.drawCharacter(
          ctx,
          this.player.x * TILE_SIZE,
          this.player.y * TILE_SIZE,
          PLAYER_APPEARANCE,
          this.player.dir,
          this.player.walkFrame,
          this.player.swingTimer
        );
      },
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    // 3. Tool Target Tile Highlight & World Studio Paint Brush Preview
    if (this.screenState === 'PLAYING' && !this.activeDialogue) {
      if (this.paintTool.active && this.mouseWorldTile) {
        const { x, y } = this.mouseWorldTile;
        const size = this.paintTool.mode === 'object' ? OBJECT_META[this.paintTool.objectType] : null;
        const rx = this.paintTool.mode === 'terrain' ? x - (this.paintTool.brushSize - 1) : x;
        const ry = this.paintTool.mode === 'terrain' ? y - (this.paintTool.brushSize - 1) : y;
        const rw = size ? size.w : this.paintTool.brushSize * 2 - 1;
        const rh = size ? size.h : this.paintTool.brushSize * 2 - 1;
        ctx.strokeStyle = this.paintTool.mode === 'erase_object' ? '#ef4444' : '#fde047';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx * TILE_SIZE + 0.5, ry * TILE_SIZE + 0.5, rw * TILE_SIZE - 1, rh * TILE_SIZE - 1);
      } else if (this.player.selectedTool !== 'hand') {
        const ft = this.getFacingTile();
        ctx.strokeStyle = 'rgba(255, 246, 200, 0.85)';
        ctx.lineWidth = 1;
        ctx.strokeRect(ft.x * TILE_SIZE + 1, ft.y * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      }
    }

    // 4. Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      if (p.kind === 'heart') {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - 2), Math.round(p.y - 2), 2, 2);
        ctx.fillRect(Math.round(p.x + 1), Math.round(p.y - 2), 2, 2);
        ctx.fillRect(Math.round(p.x - 2), Math.round(p.y), 5, 2);
        ctx.fillRect(Math.round(p.x - 1), Math.round(p.y + 2), 3, 1);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.size), Math.ceil(p.size));
      }
    }
    ctx.globalAlpha = 1;

    // 5. Twilight Fireflies
    if (isDuskOrNight) {
      for (const ff of this.fireflies) {
        const fx = ff.x + Math.sin(this.worldTimeSec * 1.1 + ff.phase) * 14;
        const fy = ff.y + Math.cos(this.worldTimeSec * 0.9 + ff.phase) * 10;
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(this.worldTimeSec * 2.5 + ff.phase));
        ctx.fillStyle = `rgba(255, 238, 128, ${pulse.toFixed(2)})`;
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      }
    }

    // 6. Floating NPC Speech Bubbles (World Space)
    for (const npc of this.npcs) {
      if (!npc.speechBubble) continue;
      const text = npc.speechBubble.length > 42 ? npc.speechBubble.slice(0, 41) + '…' : npc.speechBubble;
      ctx.font = '600 5.5px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(text).width;
      const bw = Math.min(120, tw + 10);
      const bx = Math.round(npc.x * TILE_SIZE - bw / 2);
      const by = Math.round(npc.y * TILE_SIZE - 34);
      ctx.fillStyle = '#fbf4e4';
      ctx.fillRect(bx, by, Math.round(bw), 11);
      ctx.strokeStyle = '#6b452d';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(bx, by, Math.round(bw), 11);
      ctx.fillStyle = '#3a2618';
      ctx.textAlign = 'center';
      ctx.fillText(text, Math.round(npc.x * TILE_SIZE), by + 7.5);
    }

    // 7. Warm Radial Lantern / Campfire Light Pools at Dusk & Night
    const nightAlpha = this.computeNightOverlayAlpha();
    if (nightAlpha > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const obj of this.doc.objects) {
        if (!obj.lit || !OBJECT_META[obj.type]?.emitsLight) continue;
        const m = OBJECT_META[obj.type];
        const lx = (obj.x + m.w / 2) * TILE_SIZE;
        const ly = (obj.y + m.h / 2) * TILE_SIZE;
        const rad = obj.type === 'campfire' ? 46 : obj.type === 'lantern' ? 42 : 52;
        const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, rad);
        grad.addColorStop(0, `rgba(255, 206, 112, ${(nightAlpha * 0.65).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lx, ly, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();

    // 8. Screen-Space Day/Night Atmospheric Tint
    if (nightAlpha > 0.01) {
      ctx.fillStyle =
        hour >= 17 && hour < 19.5
          ? `rgba(186, 98, 52, ${(nightAlpha * 0.42).toFixed(2)})` // Golden Sunset
          : `rgba(22, 32, 68, ${nightAlpha.toFixed(2)})`; // Cozy Twilight Indigo
      ctx.fillRect(0, 0, vw, vh);
    }

    // 9. Rain Weather Streaks
    if (this.weather === 'rainy') {
      ctx.strokeStyle = 'rgba(186, 226, 255, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const d of this.weatherDrops) {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 4, d.y + 13);
      }
      ctx.stroke();
    }
  }

  private computeNightOverlayAlpha(): number {
    const h = this.gameMinutes / 60;
    if (h >= 7 && h <= 16.5) return 0;
    if (h > 16.5 && h < 19.5) return ((h - 16.5) / 3) * 0.36;
    if (h >= 19.5) return Math.min(0.46, 0.36 + ((h - 19.5) / 3) * 0.1);
    return Math.max(0, (7 - h) * 0.14);
  }

  private renderMinimap() {
    if (!this.minimapCanvas) return;
    const ctx = this.minimapCanvas.getContext('2d');
    if (!ctx) return;
    const W = this.doc.meta.width;
    const H = this.doc.meta.height;
    const scale = 2;
    if (this.minimapCanvas.width !== W * scale || this.minimapCanvas.height !== H * scale) {
      this.minimapCanvas.width = W * scale;
      this.minimapCanvas.height = H * scale;
    }

    const tileColor: Record<TileType, string> = {
      grass: '#86bf63',
      grass_lush: '#6ea650',
      grass_flowers: '#9ed178',
      dirt_path: '#dfbc85',
      cobble: '#c4bba9',
      sand: '#eed8a2',
      water: '#63b8d9',
      bridge: '#a86e3d',
      soil_tilled: '#996540',
      soil_watered: '#6e4429',
      wood_floor: '#c49362',
      stone_floor: '#bcb6aa',
    };

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        ctx.fillStyle = tileColor[this.tiles[y][x]] || '#86bf63';
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }

    // Buildings
    for (const obj of this.doc.objects) {
      const m = OBJECT_META[obj.type];
      if (m.w >= 3) {
        ctx.fillStyle = '#c8684f';
        ctx.fillRect(obj.x * scale, obj.y * scale, m.w * scale, m.h * scale);
      }
    }

    // NPCs (amber dots)
    for (const npc of this.npcs) {
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(Math.round(npc.x * scale) - 1, Math.round(npc.y * scale) - 1, 3, 3);
    }

    // Player (bright crimson-white marker)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(this.player.x * scale) - 2, Math.round(this.player.y * scale) - 2, 5, 5);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(Math.round(this.player.x * scale) - 1, Math.round(this.player.y * scale) - 1, 3, 3);
  }

  public formatTime(): string {
    const total = Math.floor(this.gameMinutes);
    const h24 = Math.floor(total / 60) % 24;
    const m = Math.floor((total % 60) / 5) * 5;
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  private pushHUD() {
    const dist = this.getDistrictAt(this.player.x, this.player.y);
    this.callbacks.onHUDUpdate({
      day: this.day,
      hour: Math.floor(this.gameMinutes / 60),
      minute: Math.floor(this.gameMinutes % 60),
      timeFormatted: this.formatTime(),
      weather: this.weather,
      gold: this.player.gold,
      energy: this.player.energy,
      maxEnergy: this.player.maxEnergy,
      waterLevel: this.player.waterLevel,
      selectedTool: this.player.selectedTool,
      selectedSeed: this.player.selectedSeed,
      districtName: dist.name,
      districtSubtitle: dist.subtitle,
      playerX: Math.round(this.player.x),
      playerY: Math.round(this.player.y),
      nearbyPrompt: this.screenState === 'PLAYING' && !this.activeDialogue ? this.getNearbyPrompt() : null,
      inventory: [...this.player.inventory],
      cropCount: this.crops.size,
      npcSummary: this.npcs.map((n) => ({
        id: n.def.id,
        name: n.def.name,
        role: n.def.role,
        x: Math.round(n.x),
        y: Math.round(n.y),
        activity: n.currentActivity,
        mood: n.mood,
        affinity: n.affinity,
      })),
    });
  }
}
