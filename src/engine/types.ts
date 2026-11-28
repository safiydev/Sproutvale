// Lightweight, human & AI-readable Sproutvale World Format (.sprout.json v1)

export type TileType =
  | 'grass'
  | 'grass_lush'
  | 'grass_flowers'
  | 'dirt_path'
  | 'cobble'
  | 'sand'
  | 'water'
  | 'bridge'
  | 'soil_tilled'
  | 'soil_watered'
  | 'wood_floor'
  | 'stone_floor';

export type ObjectType =
  | 'farmhouse'
  | 'bakery'
  | 'greenhouse'
  | 'library'
  | 'windmill'
  | 'workshop'
  | 'market_stall'
  | 'oak_tree'
  | 'apple_tree'
  | 'pine_tree'
  | 'berry_bush'
  | 'flower_bed'
  | 'shipping_bin'
  | 'well'
  | 'fountain'
  | 'campfire'
  | 'lantern'
  | 'mailbox'
  | 'bulletin_board'
  | 'bench'
  | 'cafe_table'
  | 'fence_h'
  | 'fence_v'
  | 'fence_post'
  | 'hay_bale'
  | 'rock'
  | 'stump'
  | 'mushroom_ring'
  | 'boat'
  | 'pier_post'
  | 'shrine'
  | 'bookshelf'
  | 'oven'
  | 'anvil'
  | 'signpost'
  | 'scarecrow'
  | 'lily_pad'
  | 'chest';

export type CropKind = 'turnip' | 'strawberry' | 'wheat' | 'sunflower' | 'pumpkin';

export type ToolId = 'hand' | 'hoe' | 'watering_can' | 'seeds' | 'basket' | 'lantern';

export type WeatherKind = 'sunny' | 'breezy' | 'rainy';

export type Direction = 'down' | 'up' | 'left' | 'right';

export type GameScreenState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED';

export interface TerrainOp {
  op: 'rect' | 'ellipse' | 'path' | 'river' | 'tile';
  tile: TileType;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  points?: Array<[number, number]>;
  width?: number;
}

export interface DistrictDef {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  subtitle: string;
}

export interface WorldObjectDef {
  id: string;
  type: ObjectType;
  x: number; // tile x
  y: number; // tile y
  label?: string;
  lit?: boolean;
  interactText?: string;
  props?: Record<string, string | number | boolean>;
}

export interface CropInstance {
  x: number;
  y: number;
  kind: CropKind;
  stage: number; // 0..4 (4 = harvestable)
  watered: boolean;
  growthProgress: number; // 0..1 to next stage
}

export interface AnimalDef {
  id: string;
  kind: 'cow' | 'chicken' | 'duck';
  name: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  radius: number;
  variant?: number;
}

export interface NPCScheduleSlot {
  hour: number; // 6..23
  targetX: number;
  targetY: number;
  activity: string;
  interactObjectId?: string;
  ambientLine?: string;
}

export interface NPCAppearance {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  hat?: string;
  accent?: string;
}

export interface NPCDefinition {
  id: string;
  name: string;
  role: string;
  bio: string;
  personality: string;
  favoriteItem: string;
  voicePitch: number;
  homeX: number;
  homeY: number;
  appearance: NPCAppearance;
  dialogueGraphId: string;
  schedule: NPCScheduleSlot[];
  initialMemories: string[];
}

export interface NPCRuntimeState {
  def: NPCDefinition;
  x: number; // world tile float
  y: number;
  dir: Direction;
  walkFrame: number;
  path: Array<{ x: number; y: number }>;
  currentActivity: string;
  mood: 'joyful' | 'content' | 'curious' | 'tired' | 'inspired';
  energy: number; // 0..100
  social: number; // 0..100
  affinity: number; // 0..10 hearts
  memories: string[];
  speechBubble: string | null;
  speechTimer: number;
  idleTimer: number;
  lastScheduleHour: number;
  interactingWithId: string | null;
}

// Event-Driven Dialogue System
export interface DialogueCondition {
  type: 'gold_gte' | 'affinity_gte' | 'has_item' | 'flag_is' | 'time_between' | 'weather_is';
  key?: string;
  value?: string | number | boolean;
  min?: number;
  max?: number;
}

export interface DialogueAction {
  type:
    | 'give_item'
    | 'remove_item'
    | 'add_gold'
    | 'change_affinity'
    | 'set_flag'
    | 'emit_event'
    | 'npc_move_to'
    | 'npc_mood'
    | 'add_memory'
    | 'open_llm_chat';
  key?: string;
  value?: string | number | boolean;
  x?: number;
  y?: number;
  eventType?: string;
  payload?: Record<string, unknown>;
}

export interface DialogueChoice {
  id: string;
  label: string;
  nextNodeId: string | null;
  condition?: DialogueCondition;
  actions?: DialogueAction[];
}

export interface DialogueNode {
  id: string;
  speaker?: string;
  text: string;
  emotion?: 'neutral' | 'happy' | 'curious' | 'warm' | 'excited';
  actions?: DialogueAction[];
  choices?: DialogueChoice[];
  nextNodeId?: string | null;
}

export interface DialogueGraph {
  id: string;
  title: string;
  entryNodeId: string;
  nodes: Record<string, DialogueNode>;
}

// Visual Scripting Engine (Node-and-Wire Graph)
export type ScriptNodeCategory = 'trigger' | 'condition' | 'action';

export type ScriptNodeKind =
  | 'on_interact_object'
  | 'on_talk_npc'
  | 'on_hour_reached'
  | 'on_crop_harvested'
  | 'on_custom_event'
  | 'cond_gold_gte'
  | 'cond_weather'
  | 'cond_flag'
  | 'cond_time_range'
  | 'act_toast'
  | 'act_npc_say'
  | 'act_npc_move'
  | 'act_add_gold'
  | 'act_give_item'
  | 'act_toggle_lights'
  | 'act_set_weather'
  | 'act_emit_event'
  | 'act_llm_hook';

export interface ScriptNode {
  id: string;
  kind: ScriptNodeKind;
  category: ScriptNodeCategory;
  label: string;
  x: number;
  y: number;
  config: Record<string, string | number | boolean>;
}

export interface ScriptEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
}

export interface VisualScriptGraph {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  nodes: ScriptNode[];
  edges: ScriptEdge[];
}

export interface InventoryItem {
  id: string;
  name: string;
  count: number;
  sellValue: number;
  category: 'crop' | 'seed' | 'animal' | 'forage' | 'gift';
}

export interface PlayerState {
  name: string;
  x: number; // tile float
  y: number;
  dir: Direction;
  walkFrame: number;
  gold: number;
  energy: number;
  maxEnergy: number;
  selectedTool: ToolId;
  selectedSeed: CropKind;
  waterLevel: number; // 0..10
  swingTimer: number;
  inventory: InventoryItem[];
  flags: Record<string, string | number | boolean>;
}

export interface WorldEvent {
  id: string;
  type: string;
  timestamp: number;
  gameTime: string;
  source: string;
  payload: Record<string, unknown>;
}

export interface LLMProviderConfig {
  mode: 'local_reactive' | 'custom_webhook';
  endpointUrl: string;
  model: string;
  apiKeyHeader: string;
  apiKeyValue: string;
  systemPromptTemplate: string;
  enableWorldActions: boolean;
}

export interface WorldDocument {
  formatVersion: 'sprout-world-1.0';
  meta: {
    name: string;
    author: string;
    description: string;
    width: number;
    height: number;
    seed: number;
    season: 'Spring' | 'Summer' | 'Autumn';
  };
  districts: DistrictDef[];
  terrainOps: TerrainOp[];
  tileOverrides: Record<string, TileType>; // "x,y" -> tile
  objects: WorldObjectDef[];
  initialCrops: Array<{ x: number; y: number; kind: CropKind; stage: number }>;
  animals: AnimalDef[];
  npcs: NPCDefinition[];
  dialogues: Record<string, DialogueGraph>;
  scripts: VisualScriptGraph[];
}

export interface HUDStateSnapshot {
  day: number;
  hour: number;
  minute: number;
  timeFormatted: string;
  weather: WeatherKind;
  gold: number;
  energy: number;
  maxEnergy: number;
  waterLevel: number;
  selectedTool: ToolId;
  selectedSeed: CropKind;
  districtName: string;
  districtSubtitle: string;
  playerX: number;
  playerY: number;
  nearbyPrompt: string | null;
  inventory: InventoryItem[];
  cropCount: number;
  npcSummary: Array<{
    id: string;
    name: string;
    role: string;
    x: number;
    y: number;
    activity: string;
    mood: string;
    affinity: number;
  }>;
}

export interface StudioPaintTool {
  active: boolean;
  mode: 'terrain' | 'object' | 'erase_object' | 'inspect';
  tile: TileType;
  objectType: ObjectType;
  brushSize: 1 | 2 | 3;
}
