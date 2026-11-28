import React, { useMemo, useRef, useState } from 'react';
import {
  Bot,
  Brush,
  Check,
  Code2,
  Copy,
  Download,
  Eraser,
  Eye,
  GitBranch,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SproutvaleEngine } from '../engine/gameEngine';
import {
  importSproutPackFromGitHub,
  loadImageFromFile,
  matchSproutFilenameToSlot,
  SPROUT_PACK_SLOTS,
} from '../engine/sproutPackLoader';
import {
  LLMProviderConfig,
  ObjectType,
  ScriptNode,
  ScriptNodeCategory,
  ScriptNodeKind,
  StudioPaintTool,
  TileType,
  VisualScriptGraph,
  WeatherKind,
  WorldDocument,
  WorldEvent,
} from '../engine/types';
import { AI_WORLD_SCHEMA_PROMPT } from '../engine/worldBlueprint';

interface WorldStudioProps {
  engine: SproutvaleEngine;
  doc: WorldDocument;
  paintTool: StudioPaintTool;
  llmConfig: LLMProviderConfig;
  events: WorldEvent[];
  firedNodeIds: Record<string, number>;
  currentHour: number;
  currentWeather: WeatherKind;
  onChangePaintTool: (tool: StudioPaintTool) => void;
  onChangeLLMConfig: (cfg: LLMProviderConfig) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type StudioTab = 'painter' | 'scripts' | 'ai_events' | 'json';

const TERRAIN_PALETTE: Array<{ id: TileType; label: string; color: string }> = [
  { id: 'grass', label: 'Meadow Grass', color: '#8cc468' },
  { id: 'grass_lush', label: 'Lush Grass', color: '#7cb559' },
  { id: 'grass_flowers', label: 'Wildflowers', color: '#a0d479' },
  { id: 'dirt_path', label: 'Dirt Path', color: '#e4c38c' },
  { id: 'cobble', label: 'Cobblestone', color: '#c8bfb0' },
  { id: 'sand', label: 'Beach Sand', color: '#f1dca7' },
  { id: 'water', label: 'River Water', color: '#69bddb' },
  { id: 'bridge', label: 'Wood Bridge', color: '#b87c4b' },
  { id: 'soil_tilled', label: 'Tilled Soil', color: '#a8724b' },
  { id: 'wood_floor', label: 'Wood Floor', color: '#cfa06e' },
  { id: 'stone_floor', label: 'Stone Patio', color: '#ccc6ba' },
];

const OBJECT_PALETTE: Array<{ id: ObjectType; label: string; group: string }> = [
  { id: 'oak_tree', label: 'Oak Tree', group: 'Nature' },
  { id: 'apple_tree', label: 'Apple Tree', group: 'Nature' },
  { id: 'pine_tree', label: 'Pine Tree', group: 'Nature' },
  { id: 'berry_bush', label: 'Berry Bush', group: 'Nature' },
  { id: 'flower_bed', label: 'Flower Bed', group: 'Nature' },
  { id: 'rock', label: 'Mossy Rock', group: 'Nature' },
  { id: 'mushroom_ring', label: 'Fairy Ring', group: 'Nature' },
  { id: 'lantern', label: 'Lantern Post', group: 'Props' },
  { id: 'campfire', label: 'Campfire', group: 'Props' },
  { id: 'bench', label: 'Wood Bench', group: 'Props' },
  { id: 'cafe_table', label: 'Café Table', group: 'Props' },
  { id: 'fence_h', label: 'Fence (Horiz)', group: 'Props' },
  { id: 'fence_v', label: 'Fence (Vert)', group: 'Props' },
  { id: 'hay_bale', label: 'Hay Bale', group: 'Props' },
  { id: 'well', label: 'Stone Well', group: 'Props' },
  { id: 'fountain', label: 'Fountain', group: 'Props' },
  { id: 'shipping_bin', label: 'Shipping Bin', group: 'Props' },
  { id: 'market_stall', label: 'Market Stall', group: 'Buildings' },
  { id: 'farmhouse', label: 'Farmhouse', group: 'Buildings' },
  { id: 'bakery', label: 'Bakery', group: 'Buildings' },
  { id: 'greenhouse', label: 'Greenhouse', group: 'Buildings' },
  { id: 'library', label: 'Archive Library', group: 'Buildings' },
  { id: 'windmill', label: 'Windmill', group: 'Buildings' },
  { id: 'workshop', label: 'Workshop', group: 'Buildings' },
  { id: 'shrine', label: 'Forest Shrine', group: 'Buildings' },
];

const NODE_TEMPLATES: Record<
  ScriptNodeCategory,
  Array<{ kind: ScriptNodeKind; label: string; config: Record<string, string | number | boolean> }>
> = {
  trigger: [
    { kind: 'on_interact_object', label: 'Interact Object', config: { objectType: 'fountain' } },
    { kind: 'on_talk_npc', label: 'Talk to NPC', config: { npcId: 'mina' } },
    { kind: 'on_hour_reached', label: 'Hour Reached', config: { hour: 18 } },
    { kind: 'on_crop_harvested', label: 'Crop Harvested', config: { cropKind: '*' } },
    { kind: 'on_custom_event', label: 'Custom Event', config: { eventType: 'valley:blessing' } },
  ],
  condition: [
    { kind: 'cond_gold_gte', label: 'Gold >= Amount', config: { amount: 10 } },
    { kind: 'cond_weather', label: 'Weather Is', config: { weather: 'sunny' } },
    { kind: 'cond_time_range', label: 'Hour Range', config: { minHour: 6, maxHour: 20 } },
    { kind: 'cond_flag', label: 'Flag Is Set', config: { flag: 'quest_started' } },
  ],
  action: [
    { kind: 'act_toast', label: 'Show Notification', config: { message: 'Magic stirs in Sproutvale!' } },
    { kind: 'act_npc_say', label: 'NPC Speech Bubble', config: { npcId: 'mina', text: 'What a cozy surprise!' } },
    { kind: 'act_npc_move', label: 'Move NPC To Tile', config: { npcId: 'mina', x: 44, y: 34 } },
    { kind: 'act_add_gold', label: 'Add / Spend Gold', config: { amount: 25 } },
    { kind: 'act_give_item', label: 'Give Item', config: { itemId: 'strawberry_seed', count: 3 } },
    { kind: 'act_toggle_lights', label: 'Toggle All Lights', config: { lit: true } },
    { kind: 'act_set_weather', label: 'Change Weather', config: { weather: 'rainy' } },
    { kind: 'act_emit_event', label: 'Emit Custom Event', config: { eventType: 'valley:festival' } },
    { kind: 'act_llm_hook', label: 'Trigger NPC LLM Hook', config: { npcId: 'alden', prompt: 'React to the village festival!' } },
  ],
};

export const WorldStudio: React.FC<WorldStudioProps> = ({
  engine,
  doc,
  paintTool,
  llmConfig,
  events,
  firedNodeIds,
  currentHour,
  currentWeather,
  onChangePaintTool,
  onChangeLLMConfig,
  onClose,
  onToast,
}) => {
  const [tab, setTab] = useState<StudioTab>('painter');
  const [selectedScriptId, setSelectedScriptId] = useState<string>(doc.scripts[0]?.id || '');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [draggingNode, setDraggingNode] = useState<{ id: string; offsetX: number; offsetY: number } | null>(null);

  const [selectedNpcId, setSelectedNpcId] = useState<string>(doc.npcs[0]?.id || 'mina');
  const [patchText, setPatchText] = useState<string>(
    `{\n  "objects": [\n    { "id": "ai_campfire_sq", "type": "campfire", "x": 44, "y": 35, "label": "Festival Bonfire", "lit": true }\n  ]\n}`
  );
  const [copiedSchema, setCopiedSchema] = useState(false);
  const [loadedSproutSlots, setLoadedSproutSlots] = useState<string[]>(() =>
    engine.atlas.listCustomSheets()
  );
  const [githubPackUrl, setGithubPackUrl] = useState('');
  const [importingGithub, setImportingGithub] = useState(false);
  const [packImportStatus, setPackImportStatus] = useState<string | null>(null);
  const jsonUploadRef = useRef<HTMLInputElement | null>(null);
  const pngUploadRef = useRef<HTMLInputElement | null>(null);
  const folderUploadRef = useRef<HTMLInputElement | null>(null);

  const activeScript: VisualScriptGraph | undefined = useMemo(
    () => doc.scripts.find((s) => s.id === selectedScriptId) || doc.scripts[0],
    [doc.scripts, selectedScriptId]
  );

  const selectedNode: ScriptNode | undefined = useMemo(
    () => activeScript?.nodes.find((n) => n.id === selectedNodeId),
    [activeScript, selectedNodeId]
  );

  const npcsRuntime = engine.getNPCs();
  const activeNpcRuntime = npcsRuntime.find((n) => n.def.id === selectedNpcId) || npcsRuntime[0];

  const updateActiveScript = (updater: (script: VisualScriptGraph) => VisualScriptGraph) => {
    if (!activeScript) return;
    const nextScripts = doc.scripts.map((s) => (s.id === activeScript.id ? updater(s) : s));
    engine.updateVisualScripts(nextScripts);
  };

  const handleAddScript = () => {
    const id = `script_${Date.now().toString(36)}`;
    const newGraph: VisualScriptGraph = {
      id,
      name: 'New Valley Rule',
      description: 'Event-driven visual script',
      enabled: true,
      nodes: [
        {
          id: `n_${Date.now().toString(36)}_t`,
          kind: 'on_interact_object',
          category: 'trigger',
          label: 'Interact Object',
          x: 24,
          y: 70,
          config: { objectType: 'campfire' },
        },
        {
          id: `n_${Date.now().toString(36)}_a`,
          kind: 'act_toast',
          category: 'action',
          label: 'Show Notification',
          x: 250,
          y: 70,
          config: { message: 'Warm sparks rise into the valley sky!' },
        },
      ],
      edges: [],
    };
    newGraph.edges.push({
      id: `e_${Date.now().toString(36)}`,
      fromNodeId: newGraph.nodes[0].id,
      toNodeId: newGraph.nodes[1].id,
    });
    engine.updateVisualScripts([...doc.scripts, newGraph]);
    setSelectedScriptId(id);
    setSelectedNodeId(newGraph.nodes[0].id);
  };

  const handleAddNode = (category: ScriptNodeCategory) => {
    if (!activeScript) return;
    const tpl = NODE_TEMPLATES[category][0];
    const id = `n_${Date.now().toString(36)}`;
    const xPos = category === 'trigger' ? 24 : category === 'condition' ? 220 : 420;
    const yPos = 30 + ((activeScript.nodes.length * 46) % 160);
    const node: ScriptNode = {
      id,
      kind: tpl.kind,
      category,
      label: tpl.label,
      x: xPos,
      y: yPos,
      config: { ...tpl.config },
    };
    updateActiveScript((s) => ({ ...s, nodes: [...s.nodes, node] }));
    setSelectedNodeId(id);
  };

  const handleNodeMouseDown = (e: React.MouseEvent, node: ScriptNode) => {
    e.stopPropagation();
    if (connectingFromId && connectingFromId !== node.id) {
      updateActiveScript((s) => {
        const exists = s.edges.some((ed) => ed.fromNodeId === connectingFromId && ed.toNodeId === node.id);
        if (exists) return s;
        return {
          ...s,
          edges: [...s.edges, { id: `e_${Date.now().toString(36)}`, fromNodeId: connectingFromId, toNodeId: node.id }],
        };
      });
      setConnectingFromId(null);
      return;
    }
    setSelectedNodeId(node.id);
    setDraggingNode({
      id: node.id,
      offsetX: e.clientX - node.x,
      offsetY: e.clientY - node.y,
    });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!draggingNode || !activeScript) return;
    const nx = Math.max(8, Math.min(620, e.clientX - draggingNode.offsetX));
    const ny = Math.max(8, Math.min(240, e.clientY - draggingNode.offsetY));
    updateActiveScript((s) => ({
      ...s,
      nodes: s.nodes.map((n) => (n.id === draggingNode.id ? { ...n, x: nx, y: ny } : n)),
    }));
  };

  const handleDownloadJSON = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.meta.name.toLowerCase().replace(/\s+/g, '-')}.sprout.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported lightweight .sprout.json world blueprint.');
  };

  const handleImportJSONFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.formatVersion === 'sprout-world-1.0' && parsed.meta && parsed.terrainOps) {
          engine.loadWorldDocument(parsed, true);
        } else {
          const res = engine.applyAIPatch(parsed);
          onToast(res.summary);
        }
      } catch {
        onToast('Could not parse JSON file. Check formatting.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportSproutFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    let matched = 0;
    for (const file of files) {
      const slot = matchSproutFilenameToSlot(file.name);
      if (!slot) continue;
      try {
        const img = await loadImageFromFile(file);
        engine.atlas.registerCustomSheet(slot, img);
        matched++;
      } catch {
        // skip unreadable image
      }
    }
    setLoadedSproutSlots(engine.atlas.listCustomSheets());
    if (matched > 0) {
      setPackImportStatus(`Loaded ${matched} Cup Nooble Sprout Lands sheet${matched === 1 ? '' : 's'} live onto the canvas!`);
      onToast(`Applied ${matched} Sprout Lands sprite sheet${matched === 1 ? '' : 's'}!`);
    } else {
      setPackImportStatus('No standard Sprout Lands filenames matched (e.g. Grass.png, Water.png, Basic Charakter Spritesheet.png).');
    }
    e.target.value = '';
  };

  const handleImportSproutGitHub = async () => {
    if (!githubPackUrl.trim() || importingGithub) return;
    setImportingGithub(true);
    setPackImportStatus('Scanning GitHub repository for Sprout Lands PNG sheets…');
    try {
      const res = await importSproutPackFromGitHub(githubPackUrl, (slot, img) => {
        engine.atlas.registerCustomSheet(slot, img);
      });
      setLoadedSproutSlots(engine.atlas.listCustomSheets());
      if (res.loadedSlots.length > 0) {
        const msg = `Imported ${res.loadedSlots.length} Sprout Lands sheet${res.loadedSlots.length === 1 ? '' : 's'} from GitHub!`;
        setPackImportStatus(msg);
        onToast(msg);
      } else {
        setPackImportStatus(res.errors[0] || 'No Sprout Lands PNGs found at that URL.');
      }
    } finally {
      setImportingGithub(false);
    }
  };

  const handleResetBuiltInSprites = () => {
    engine.atlas.clearCustomSheets();
    setLoadedSproutSlots([]);
    setPackImportStatus('Reverted to built-in Sprout Lands-style procedural sprites.');
    onToast('Restored built-in pixel sprites.');
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(AI_WORLD_SCHEMA_PROMPT).then(() => {
      setCopiedSchema(true);
      onToast('Copied AI World-Gen Schema Prompt to clipboard!');
      setTimeout(() => setCopiedSchema(false), 2000);
    });
  };

  const handleApplyPatch = () => {
    try {
      const parsed = JSON.parse(patchText);
      const res = engine.applyAIPatch(parsed);
      onToast(res.summary);
    } catch {
      onToast('Invalid JSON syntax in patch editor.');
    }
  };

  return (
    <aside className="fixed top-16 right-4 bottom-4 z-30 w-[440px] max-w-[calc(100vw-2rem)] wood-panel-dark text-[#f3e8d7] rounded-xl flex flex-col overflow-hidden pointer-events-auto">
      {/* Studio Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#4a3527] bg-[#1e1612]">
        <div className="flex flex-col">
          <h2 className="font-display text-base font-bold text-[#fbf3e2] leading-tight">
            Sproutvale World Studio
          </h2>
          <span className="text-[11px] text-[#b89f84]">
            Live terrain · Visual scripts · AI &amp; JSON blueprints
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            onChangePaintTool({ ...paintTool, active: false });
            onClose();
          }}
          className="p-1.5 rounded-md text-[#ccb499] hover:bg-[#34261e] hover:text-white cursor-pointer"
          aria-label="Close World Studio"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1.5 bg-[#19120e] border-b border-[#3c2b20]">
        {[
          { id: 'painter' as const, label: 'World', icon: <Brush className="w-3.5 h-3.5" /> },
          { id: 'scripts' as const, label: 'Scripts', icon: <GitBranch className="w-3.5 h-3.5" /> },
          { id: 'ai_events' as const, label: 'AI & Bus', icon: <Bot className="w-3.5 h-3.5" /> },
          { id: 'json' as const, label: 'JSON', icon: <Code2 className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'bg-[#5b9349] text-white'
                : 'text-[#c2ab90] hover:bg-[#2c2019] hover:text-[#fbf3e2]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content Area */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 flex flex-col gap-5">
        {/* === TAB 1: LIVE MAP PAINTER & ENVIRONMENT === */}
        {tab === 'painter' && (
          <>
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#e6d3b8]">Canvas Edit Mode</span>
                <button
                  type="button"
                  onClick={() => onChangePaintTool({ ...paintTool, active: !paintTool.active })}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    paintTool.active
                      ? 'bg-[#d98a36] text-[#1f140c]'
                      : 'bg-[#34261e] text-[#d6bfa3] hover:bg-[#423026]'
                  }`}
                >
                  {paintTool.active ? 'Painting Active (Click Map)' : 'Enable Live Map Paint'}
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { mode: 'terrain' as const, label: 'Terrain', icon: <Brush className="w-3.5 h-3.5" /> },
                  { mode: 'object' as const, label: 'Object', icon: <Plus className="w-3.5 h-3.5" /> },
                  { mode: 'erase_object' as const, label: 'Erase', icon: <Eraser className="w-3.5 h-3.5" /> },
                  { mode: 'inspect' as const, label: 'Inspect', icon: <Eye className="w-3.5 h-3.5" /> },
                ].map((m) => (
                  <button
                    key={m.mode}
                    type="button"
                    onClick={() => onChangePaintTool({ ...paintTool, active: true, mode: m.mode })}
                    className={`py-2 px-2 rounded-md text-xs font-medium flex flex-col items-center gap-1 border cursor-pointer ${
                      paintTool.active && paintTool.mode === m.mode
                        ? 'bg-[#3d2d22] border-[#d9a65b] text-[#fff6e5]'
                        : 'bg-[#2a1f19] border-[#423025] text-[#bfa78c] hover:text-white'
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {paintTool.mode === 'terrain' && (
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#e6d3b8]">Terrain Brush</span>
                  <div className="flex items-center gap-1">
                    {([1, 2, 3] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onChangePaintTool({ ...paintTool, active: true, brushSize: sz })}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono-code cursor-pointer ${
                          paintTool.brushSize === sz
                            ? 'bg-[#5b9349] text-white'
                            : 'bg-[#31241c] text-[#bfa78c]'
                        }`}
                      >
                        {sz * 2 - 1}×{sz * 2 - 1}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TERRAIN_PALETTE.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangePaintTool({ ...paintTool, active: true, mode: 'terrain', tile: t.id })}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-left border cursor-pointer ${
                        paintTool.tile === t.id
                          ? 'bg-[#3c2d22] border-[#d9a65b] text-white font-semibold'
                          : 'bg-[#291f19] border-[#3d2c22] text-[#d4bfa4] hover:border-[#694e3b]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/40 shrink-0"
                        style={{ backgroundColor: t.color }}
                      />
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {paintTool.mode === 'object' && (
              <section className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#e6d3b8]">Place Sprout Lands Object</span>
                <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto studio-scroll pr-1">
                  {OBJECT_PALETTE.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() =>
                        onChangePaintTool({ ...paintTool, active: true, mode: 'object', objectType: o.id })
                      }
                      className={`px-2.5 py-1.5 rounded-md text-xs text-left border cursor-pointer truncate ${
                        paintTool.objectType === o.id
                          ? 'bg-[#3c2d22] border-[#d9a65b] text-white font-semibold'
                          : 'bg-[#291f19] border-[#3d2c22] text-[#d4bfa4] hover:border-[#694e3b]'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Time & Weather Controls */}
            <section className="flex flex-col gap-3 pt-3 border-t border-[#3d2c22]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#e6d3b8]">Time of Day</span>
                <span className="font-mono-code text-[#e6c37a]">{String(currentHour).padStart(2, '0')}:00</span>
              </div>
              <input
                type="range"
                min={6}
                max={23}
                value={currentHour}
                onChange={(e) => engine.setTimeHour(Number(e.target.value))}
                className="w-full accent-[#5b9349] cursor-pointer"
              />
              <div className="flex items-center gap-1.5">
                {(['sunny', 'breezy', 'rainy'] as WeatherKind[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => engine.setWeather(w)}
                    className={`flex-1 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer border ${
                      currentWeather === w
                        ? 'bg-[#5b9349] border-[#78b862] text-white'
                        : 'bg-[#2a1f19] border-[#423025] text-[#c7b095]'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </section>

            {/* District Fast Travel */}
            <section className="flex flex-col gap-2 pt-3 border-t border-[#3d2c22]">
              <span className="text-xs font-semibold text-[#e6d3b8]">Jump to District</span>
              <div className="grid grid-cols-2 gap-1.5">
                {doc.districts.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => engine.teleportPlayer(Math.round(d.x + d.w / 2), Math.round(d.y + d.h / 2))}
                    className="px-2.5 py-1.5 rounded-md bg-[#2a1f19] border border-[#423025] hover:border-[#8c6749] text-xs text-left text-[#e6d3b8] truncate cursor-pointer"
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </section>

            {/* Cup Nooble Sprout Lands Official Pack Importer (GitHub URL + Local Folder/PNGs) */}
            <section className="flex flex-col gap-2.5 pt-3 border-t border-[#3d2c22]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#e6d3b8]">
                  Sprout Lands Pack (Cup Nooble)
                </span>
                <span className="text-[11px] font-mono-code text-[#a89179] tabular-nums">
                  {loadedSproutSlots.length}/{SPROUT_PACK_SLOTS.length} active
                </span>
              </div>
              <p className="text-[11px] text-[#a89179] leading-relaxed">
                Import your Cup Nooble Sprout Lands PNG sheets from a public GitHub repo URL or from your unzipped local download folder to slice and render them live.
              </p>

              {/* GitHub Repo / Folder URL Importer */}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={githubPackUrl}
                  onChange={(e) => setGithubPackUrl(e.target.value)}
                  placeholder="https://github.com/user/repo/tree/main/Sprout-Lands"
                  className="flex-1 bg-[#18120e] border border-[#4d3729] rounded-md px-2.5 py-1.5 text-[11px] font-mono-code text-[#f3e6d3] placeholder:text-[#7e6955] focus:outline-none focus:border-[#d9a65b]"
                />
                <button
                  type="button"
                  disabled={importingGithub || !githubPackUrl.trim()}
                  onClick={handleImportSproutGitHub}
                  className="px-2.5 py-1.5 rounded-md bg-[#5b9349] hover:bg-[#6aa856] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  {importingGithub ? 'Loading…' : 'Import GitHub'}
                </button>
              </div>

              {/* Local Folder or Multi-PNG Upload */}
              <input
                ref={folderUploadRef}
                type="file"
                multiple
                webkitdirectory=""
                onChange={handleImportSproutFiles}
                className="hidden"
              />
              <input
                ref={pngUploadRef}
                type="file"
                accept="image/png"
                multiple
                onChange={handleImportSproutFiles}
                className="hidden"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => folderUploadRef.current?.click()}
                  className="py-1.5 px-2.5 rounded-md bg-[#33251d] border border-[#5a4233] hover:bg-[#402f25] text-xs font-semibold text-[#f2e2c8] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Select Pack Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => pngUploadRef.current?.click()}
                  className="py-1.5 px-2.5 rounded-md bg-[#33251d] border border-[#5a4233] hover:bg-[#402f25] text-xs font-semibold text-[#f2e2c8] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Select PNG Files</span>
                </button>
              </div>

              {packImportStatus && (
                <p className="text-[11px] text-[#e6c785] leading-snug">{packImportStatus}</p>
              )}

              {loadedSproutSlots.length > 0 && (
                <div className="flex flex-col gap-1.5 bg-[#1b1410] border border-[#3d2c22] rounded-md p-2">
                  <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-[#a7d894]">
                    {loadedSproutSlots.map((slot) => (
                      <span key={slot}>✓ {slot}</span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleResetBuiltInSprites}
                    className="self-start text-[11px] underline text-[#c9ae91] hover:text-white cursor-pointer"
                  >
                    Revert to Built-In Sprites
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {/* === TAB 2: INTERACTIVE VISUAL SCRIPTING EDITOR === */}
        {tab === 'scripts' && (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <select
                value={activeScript?.id || ''}
                onChange={(e) => {
                  setSelectedScriptId(e.target.value);
                  setSelectedNodeId(null);
                  setConnectingFromId(null);
                }}
                className="flex-1 bg-[#1b1410] border border-[#4e382a] rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#f7ebda]"
              >
                {doc.scripts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.enabled ? '● ' : '○ '}
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddScript}
                className="px-2.5 py-1.5 rounded-md bg-[#34261e] border border-[#5a4233] text-xs font-semibold text-[#f2e2c8] hover:bg-[#443227] cursor-pointer whitespace-nowrap"
              >
                + Script
              </button>
            </div>

            {activeScript && (
              <>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-2 text-[#d9c4a7] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeScript.enabled}
                      onChange={(e) => updateActiveScript((s) => ({ ...s, enabled: e.target.checked }))}
                      className="accent-[#5b9349]"
                    />
                    <span>Active in World</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => engine.scriptRunner.testRunGraph(activeScript.id)}
                    className="px-3 py-1 rounded-md bg-[#5b9349] hover:bg-[#6aa856] text-white font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>Run Test</span>
                  </button>
                </div>

                {/* Add Node Toolbar */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddNode('trigger')}
                    className="flex-1 py-1 rounded bg-[#47331d] border border-[#8f6635] text-[11px] font-semibold text-[#ffd994] cursor-pointer"
                  >
                    + Trigger
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddNode('condition')}
                    className="flex-1 py-1 rounded bg-[#1f3447] border border-[#457299] text-[11px] font-semibold text-[#9fd4ff] cursor-pointer"
                  >
                    + Condition
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddNode('action')}
                    className="flex-1 py-1 rounded bg-[#213d25] border border-[#4e8f56] text-[11px] font-semibold text-[#a8e8af] cursor-pointer"
                  >
                    + Action
                  </button>
                </div>

                {connectingFromId && (
                  <div className="text-[11px] text-[#ffe082] bg-[#362814] border border-[#7a5b28] rounded px-2.5 py-1 flex items-center justify-between">
                    <span>Click any target node to wire connection…</span>
                    <button type="button" onClick={() => setConnectingFromId(null)} className="underline cursor-pointer">
                      Cancel
                    </button>
                  </div>
                )}

                {/* Interactive Draggable Node & Wire Graph Canvas */}
                <div
                  className="relative h-[265px] w-full overflow-auto rounded-lg bg-[#16110e] border border-[#473427] select-none"
                  onMouseMove={handleCanvasMouseMove}
                  onMouseUp={() => setDraggingNode(null)}
                  onMouseLeave={() => setDraggingNode(null)}
                >
                  <div className="relative w-[780px] h-[250px]">
                    {/* SVG Bézier Wires */}
                    <svg className="absolute inset-0 w-full h-full pointer-events-none">
                      {activeScript.edges.map((edge) => {
                        const from = activeScript.nodes.find((n) => n.id === edge.fromNodeId);
                        const to = activeScript.nodes.find((n) => n.id === edge.toNodeId);
                        if (!from || !to) return null;
                        const x1 = from.x + 158;
                        const y1 = from.y + 24;
                        const x2 = to.x;
                        const y2 = to.y + 24;
                        const mx = (x1 + x2) / 2;
                        const lit = Boolean(firedNodeIds[from.id] && firedNodeIds[to.id]);
                        return (
                          <path
                            key={edge.id}
                            d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                            fill="none"
                            stroke={lit ? '#fde047' : '#8f7156'}
                            strokeWidth={lit ? 2.5 : 1.75}
                          />
                        );
                      })}
                    </svg>

                    {/* Nodes */}
                    {activeScript.nodes.map((node) => {
                      const isSelected = selectedNodeId === node.id;
                      const isFired = Boolean(firedNodeIds[node.id]);
                      const palette =
                        node.category === 'trigger'
                          ? 'bg-[#3b2916] border-[#c48d3f] text-[#ffe5b4]'
                          : node.category === 'condition'
                          ? 'bg-[#192b3b] border-[#5189ba] text-[#c7e7ff]'
                          : 'bg-[#1b331f] border-[#59a363] text-[#c7f5cd]';

                      return (
                        <div
                          key={node.id}
                          onMouseDown={(e) => handleNodeMouseDown(e, node)}
                          style={{ transform: `translate(${node.x}px, ${node.y}px)` }}
                          className={`absolute top-0 left-0 w-[158px] rounded-md border px-2.5 py-2 cursor-grab active:cursor-grabbing ${palette} ${
                            isSelected ? 'ring-2 ring-[#ffe082]' : ''
                          } ${isFired ? 'brightness-125' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] opacity-80">
                            <span className="capitalize">{node.category}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConnectingFromId(node.id);
                              }}
                              className="px-1 rounded bg-black/30 hover:bg-black/50 text-[10px] cursor-pointer"
                              title="Wire output to another node"
                            >
                              Wire →
                            </button>
                          </div>
                          <div className="text-xs font-semibold truncate mt-0.5">{node.label}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Node Property Inspector */}
                {selectedNode && (
                  <div className="rounded-lg bg-[#1d1511] border border-[#4a3527] p-3 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#f5e3c6]">Node Properties</span>
                      <button
                        type="button"
                        onClick={() => {
                          updateActiveScript((s) => ({
                            ...s,
                            nodes: s.nodes.filter((n) => n.id !== selectedNode.id),
                            edges: s.edges.filter(
                              (e) => e.fromNodeId !== selectedNode.id && e.toNodeId !== selectedNode.id
                            ),
                          }));
                          setSelectedNodeId(null);
                        }}
                        className="text-[#e07a72] hover:text-[#ff9c94] p-1 cursor-pointer"
                        title="Delete node"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1 text-[11px] text-[#baa287]">
                        <span>Node Type</span>
                        <select
                          value={selectedNode.kind}
                          onChange={(e) => {
                            const nextKind = e.target.value as ScriptNodeKind;
                            const tpl = NODE_TEMPLATES[selectedNode.category].find((t) => t.kind === nextKind);
                            updateActiveScript((s) => ({
                              ...s,
                              nodes: s.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? {
                                      ...n,
                                      kind: nextKind,
                                      label: tpl?.label || n.label,
                                      config: tpl ? { ...tpl.config } : n.config,
                                    }
                                  : n
                              ),
                            }));
                          }}
                          className="bg-[#291e18] border border-[#4f392a] rounded px-2 py-1 text-xs text-white"
                        >
                          {NODE_TEMPLATES[selectedNode.category].map((t) => (
                            <option key={t.kind} value={t.kind}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-[11px] text-[#baa287]">
                        <span>Label</span>
                        <input
                          type="text"
                          value={selectedNode.label}
                          onChange={(e) =>
                            updateActiveScript((s) => ({
                              ...s,
                              nodes: s.nodes.map((n) =>
                                n.id === selectedNode.id ? { ...n, label: e.target.value } : n
                              ),
                            }))
                          }
                          className="bg-[#291e18] border border-[#4f392a] rounded px-2 py-1 text-xs text-white"
                        />
                      </label>
                    </div>

                    {/* Dynamic Config Fields */}
                    {Object.entries(selectedNode.config).map(([k, v]) => (
                      <label key={k} className="flex flex-col gap-1 text-[11px] text-[#baa287]">
                        <span className="font-mono-code">{k}</span>
                        {typeof v === 'boolean' ? (
                          <input
                            type="checkbox"
                            checked={v}
                            onChange={(e) =>
                              updateActiveScript((s) => ({
                                ...s,
                                nodes: s.nodes.map((n) =>
                                  n.id === selectedNode.id
                                    ? { ...n, config: { ...n.config, [k]: e.target.checked } }
                                    : n
                                ),
                              }))
                            }
                            className="w-4 h-4 accent-[#5b9349]"
                          />
                        ) : (
                          <input
                            type={typeof v === 'number' ? 'number' : 'text'}
                            value={String(v)}
                            onChange={(e) => {
                              const parsed = typeof v === 'number' ? Number(e.target.value) : e.target.value;
                              updateActiveScript((s) => ({
                                ...s,
                                nodes: s.nodes.map((n) =>
                                  n.id === selectedNode.id
                                    ? { ...n, config: { ...n.config, [k]: parsed } }
                                    : n
                                ),
                              }));
                            }}
                            className="bg-[#291e18] border border-[#4f392a] rounded px-2 py-1 text-xs text-white"
                          />
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* === TAB 3: AI NPC BRAINS, LLM CONNECTOR & LIVE EVENT BUS === */}
        {tab === 'ai_events' && (
          <>
            {/* Open Backend LLM Connector */}
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#e6d3b8]">AI NPC Dialogue Provider</span>
                <span className="text-[11px] text-[#a9c993]">Open for backend LLM</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeLLMConfig({ ...llmConfig, mode: 'local_reactive' })}
                  className={`py-1.5 px-2.5 rounded-md text-xs font-semibold border cursor-pointer ${
                    llmConfig.mode === 'local_reactive'
                      ? 'bg-[#5b9349] border-[#78b862] text-white'
                      : 'bg-[#2a1f19] border-[#423025] text-[#c4ad91]'
                  }`}
                >
                  Local Event Engine
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLLMConfig({ ...llmConfig, mode: 'custom_webhook' })}
                  className={`py-1.5 px-2.5 rounded-md text-xs font-semibold border cursor-pointer ${
                    llmConfig.mode === 'custom_webhook'
                      ? 'bg-[#5b9349] border-[#78b862] text-white'
                      : 'bg-[#2a1f19] border-[#423025] text-[#c4ad91]'
                  }`}
                >
                  Custom LLM Webhook
                </button>
              </div>

              {llmConfig.mode === 'custom_webhook' && (
                <div className="flex flex-col gap-2 bg-[#1c1510] border border-[#423025] rounded-lg p-3">
                  <label className="flex flex-col gap-1 text-[11px] text-[#bfa78c]">
                    <span>POST Endpoint URL (receives systemPrompt, worldState, history)</span>
                    <input
                      type="text"
                      value={llmConfig.endpointUrl}
                      onChange={(e) => onChangeLLMConfig({ ...llmConfig, endpointUrl: e.target.value })}
                      className="bg-[#291e18] border border-[#4f392a] rounded px-2 py-1 text-xs font-mono-code text-white"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-[11px] text-[#bfa78c]">
                      <span>Model ID</span>
                      <input
                        type="text"
                        value={llmConfig.model}
                        onChange={(e) => onChangeLLMConfig({ ...llmConfig, model: e.target.value })}
                        className="bg-[#291e18] border border-[#4f392a] rounded px-2 py-1 text-xs font-mono-code text-white"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-[#bfa78c]">
                      <span>Auth Header Name</span>
                      <input
                        type="text"
                        value={llmConfig.apiKeyHeader}
                        onChange={(e) => onChangeLLMConfig({ ...llmConfig, apiKeyHeader: e.target.value })}
                        className="bg-[#291e18] border border-[#4f392a] rounded px-2 py-1 text-xs font-mono-code text-white"
                      />
                    </label>
                  </div>
                </div>
              )}

              <label className="flex flex-col gap-1 text-[11px] text-[#bfa78c]">
                <span>System Prompt Template (auto-filled with world state)</span>
                <textarea
                  rows={3}
                  value={llmConfig.systemPromptTemplate}
                  onChange={(e) => onChangeLLMConfig({ ...llmConfig, systemPromptTemplate: e.target.value })}
                  className="bg-[#1b1410] border border-[#453226] rounded p-2 text-[11px] font-mono-code text-[#e8d9c3]"
                />
              </label>
            </section>

            {/* NPC Brain & Memory Inspector */}
            <section className="flex flex-col gap-2 pt-3 border-t border-[#3d2c22]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#e6d3b8]">Autonomous NPC Inspector</span>
                <select
                  value={selectedNpcId}
                  onChange={(e) => setSelectedNpcId(e.target.value)}
                  className="bg-[#1b1410] border border-[#4e382a] rounded px-2 py-1 text-xs text-white"
                >
                  {doc.npcs.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} — {n.role}
                    </option>
                  ))}
                </select>
              </div>

              {activeNpcRuntime && (
                <div className="bg-[#1c1510] border border-[#423025] rounded-lg p-3 flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#fbf3e2]">
                      {activeNpcRuntime.def.name} ({activeNpcRuntime.mood})
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          engine.teleportPlayer(Math.round(activeNpcRuntime.x), Math.round(activeNpcRuntime.y + 1))
                        }
                        className="text-[11px] underline text-[#e6c37a] cursor-pointer"
                      >
                        Go To
                      </button>
                      <button
                        type="button"
                        onClick={() => engine.openNPCDialogue(activeNpcRuntime.def.id)}
                        className="text-[11px] underline text-[#99d884] cursor-pointer"
                      >
                        Talk
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#c7b197]">
                    Activity: {activeNpcRuntime.currentActivity} · Pos ({Math.round(activeNpcRuntime.x)}, {Math.round(activeNpcRuntime.y)}) · Hearts {activeNpcRuntime.affinity}/10
                  </p>
                  <div className="flex flex-col gap-1 pt-1 border-t border-[#33251c]">
                    <span className="text-[11px] font-semibold text-[#d6bfa3]">Recent Memories</span>
                    {activeNpcRuntime.memories.slice(-4).map((m, i) => (
                      <span key={i} className="text-[11px] text-[#b39b80]">
                        • {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Live Event Bus Monitor */}
            <section className="flex flex-col gap-2 pt-3 border-t border-[#3d2c22]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#e6d3b8]">Live Event Bus Feed</span>
                <span className="text-[11px] font-mono-code text-[#a89179] tabular-nums">{events.length} events</span>
              </div>
              <div className="max-h-44 overflow-y-auto studio-scroll bg-[#15100d] border border-[#3d2c22] rounded-lg p-2 flex flex-col gap-1.5 font-mono-code text-[11px]">
                {events.length === 0 ? (
                  <span className="text-[#8a7560]">Walk, farm, or talk to villagers to watch world events stream here.</span>
                ) : (
                  events.slice(0, 24).map((ev) => (
                    <div key={ev.id} className="border-b border-[#2b2019] pb-1 last:border-none">
                      <div className="flex items-center justify-between text-[#e6c37a]">
                        <span>{ev.type}</span>
                        <span className="text-[10px] text-[#8f7962]">{ev.gameTime}</span>
                      </div>
                      <div className="text-[10px] text-[#b5a088] truncate">
                        src: {ev.source} · {JSON.stringify(ev.payload)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}

        {/* === TAB 4: LIGHTWEIGHT .SPROUT.JSON & AI GENERATION TOOLS === */}
        {tab === 'json' && (
          <>
            <section className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[#e6d3b8]">AI Tool Integration (.sprout.json v1)</span>
              <p className="text-xs text-[#bfa78c] leading-relaxed">
                Sproutvale stores the entire 96×72 valley as compact declarative ops, NPC schedules, dialogues, and visual scripts. Copy the schema prompt into any external AI tool, then paste the generated JSON patch below for instant live hot-reload.
              </p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="flex-1 py-2 px-3 rounded-md bg-[#5b9349] hover:bg-[#6aa856] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedSchema ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSchema ? 'Schema Prompt Copied' : 'Copy AI World-Gen Prompt'}</span>
                </button>
              </div>
            </section>

            {/* Apply Live AI JSON Patch */}
            <section className="flex flex-col gap-2 pt-3 border-t border-[#3d2c22]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#e6d3b8]">Live AI JSON Patch Editor</span>
                <span className="text-[11px] text-[#a89179]">Hot-merges objects, terrain, NPCs, scripts</span>
              </div>
              <textarea
                rows={8}
                value={patchText}
                onChange={(e) => setPatchText(e.target.value)}
                spellCheck={false}
                className="w-full bg-[#15100d] border border-[#4a3527] rounded-lg p-2.5 text-[11px] font-mono-code text-[#e8d9c3] leading-relaxed focus:outline-none focus:border-[#d9a65b]"
              />
              <button
                type="button"
                onClick={handleApplyPatch}
                className="py-2 px-3 rounded-md bg-[#3c2c20] border border-[#8f6743] hover:bg-[#4c3829] text-[#fff2d9] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#f0c756]" />
                <span>Apply Live JSON Patch</span>
              </button>
            </section>

            {/* Full File Export / Import */}
            <section className="flex flex-col gap-2 pt-3 border-t border-[#3d2c22]">
              <span className="text-xs font-semibold text-[#e6d3b8]">Lightweight File Export &amp; Import</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadJSON}
                  className="py-2 px-3 rounded-md bg-[#2f231c] border border-[#523c2e] hover:bg-[#3d2e25] text-xs font-semibold text-[#f3e5cf] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export .sprout.json</span>
                </button>
                <input
                  ref={jsonUploadRef}
                  type="file"
                  accept=".json"
                  onChange={handleImportJSONFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => jsonUploadRef.current?.click()}
                  className="py-2 px-3 rounded-md bg-[#2f231c] border border-[#523c2e] hover:bg-[#3d2e25] text-xs font-semibold text-[#f3e5cf] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import JSON File</span>
                </button>
              </div>
              <div className="text-[11px] text-[#9e876f] font-mono-code pt-1">
                Current World: {doc.meta.width}×{doc.meta.height} · {doc.terrainOps.length} ops · {doc.objects.length} objects · {doc.npcs.length} NPCs · {doc.scripts.length} scripts
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
