import React, { useEffect, useRef } from 'react';
import {
  CloudRain,
  Coins,
  Droplets,
  Hand,
  Hammer,
  Lamp,
  Map as MapIcon,
  Pause,
  Shovel,
  Sprout,
  Sun,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  ShoppingBasket,
} from 'lucide-react';
import { CropKind, HUDStateSnapshot, ToolId } from '../engine/types';

interface GameHUDProps {
  hud: HUDStateSnapshot;
  muted: boolean;
  studioOpen: boolean;
  minimapOpen: boolean;
  toastMessage: string | null;
  onSelectTool: (tool: ToolId) => void;
  onSelectSeed: (seed: CropKind) => void;
  onToggleStudio: () => void;
  onToggleMinimap: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onAttachMinimap: (canvas: HTMLCanvasElement | null) => void;
  onTeleportDistrict: (x: number, y: number) => void;
}

const TOOLS: Array<{ id: ToolId; key: string; label: string; icon: React.ReactNode }> = [
  { id: 'hand', key: '1', label: 'Interact', icon: <Hand className="w-4 h-4" /> },
  { id: 'hoe', key: '2', label: 'Hoe', icon: <Shovel className="w-4 h-4" /> },
  { id: 'watering_can', key: '3', label: 'Water', icon: <Droplets className="w-4 h-4" /> },
  { id: 'seeds', key: '4', label: 'Plant', icon: <Sprout className="w-4 h-4" /> },
  { id: 'basket', key: '5', label: 'Harvest', icon: <ShoppingBasket className="w-4 h-4" /> },
  { id: 'lantern', key: '6', label: 'Lantern', icon: <Lamp className="w-4 h-4" /> },
];

const SEED_OPTIONS: Array<{ kind: CropKind; itemId: string; label: string }> = [
  { kind: 'turnip', itemId: 'turnip_seed', label: 'Turnip' },
  { kind: 'strawberry', itemId: 'strawberry_seed', label: 'Strawberry' },
  { kind: 'sunflower', itemId: 'sunflower_seed', label: 'Sunflower' },
  { kind: 'wheat', itemId: 'wheat_seed', label: 'Wheat' },
  { kind: 'pumpkin', itemId: 'pumpkin_seed', label: 'Pumpkin' },
];

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  studioOpen,
  minimapOpen,
  toastMessage,
  onSelectTool,
  onSelectSeed,
  onToggleStudio,
  onToggleMinimap,
  onToggleMute,
  onPause,
  onAttachMinimap,
  onTeleportDistrict,
}) => {
  const mapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (minimapOpen) {
      onAttachMinimap(mapRef.current);
    } else {
      onAttachMinimap(null);
    }
    return () => onAttachMinimap(null);
  }, [minimapOpen, onAttachMinimap]);

  const seedCount = (itemId: string) => hud.inventory.find((i) => i.id === itemId)?.count ?? 0;
  const lanternCount = hud.inventory.find((i) => i.id === 'lantern_kit')?.count ?? 0;
  const harvestCount = hud.inventory
    .filter((i) => i.category === 'crop' || i.category === 'animal' || i.category === 'forage')
    .reduce((acc, i) => acc + i.count, 0);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4">
      {/* Top Row: Perimeter Status Cluster (Left) + Utility Controls (Right) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Sprout Lands Wooden Calendar & Gold Cluster */}
        <div className="pointer-events-auto wood-panel rounded-lg px-4 py-2.5 flex flex-col gap-1 min-w-[240px]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#3a2618]">
              {hud.weather === 'rainy' ? (
                <CloudRain className="w-4 h-4 text-[#4a85a8]" />
              ) : hud.weather === 'breezy' ? (
                <Wind className="w-4 h-4 text-[#5b9349]" />
              ) : (
                <Sun className="w-4 h-4 text-[#d68c27]" />
              )}
              <span className="tabular-nums">Day {hud.day}</span>
              <span aria-hidden="true" className="text-[#9e7d5a]">·</span>
              <span className="tabular-nums">{hud.timeFormatted}</span>
            </div>

            <div className="flex items-center gap-1.5 text-sm font-bold text-[#8c5a18] tabular-nums">
              <Coins className="w-4 h-4 text-[#d49622]" />
              <span>{hud.gold}g</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs text-[#6e4f36]">
            <span className="font-semibold text-[#47301e] truncate">{hud.districtName}</span>
            <span className="font-mono-code text-[11px] text-[#8a6a4b] shrink-0">
              {hud.playerX}, {hud.playerY}
            </span>
          </div>
        </div>

        {/* Top-Right: Clean Single-Line Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleStudio}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              studioOpen ? 'wood-button-primary' : 'wood-button'
            }`}
            title="Open World Studio & Visual Scripting (Tab)"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{studioOpen ? 'Close Studio' : 'World Studio'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMinimap}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              minimapOpen ? 'wood-button-primary' : 'wood-button'
            }`}
            title="Toggle Valley Map (M)"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Map</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="wood-button p-2 rounded-lg cursor-pointer shrink-0"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            className="wood-button p-2 rounded-lg cursor-pointer shrink-0"
            aria-label="Pause game"
            title="Pause (Esc)"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Middle-Right Floating Compact Minimap (Only when toggled on and Studio is closed) */}
      {minimapOpen && !studioOpen && (
        <div className="pointer-events-auto self-end wood-panel rounded-lg p-2.5 flex flex-col gap-2 w-[224px]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#47301e]">
            <span>Sproutvale Valley</span>
            <span className="text-[11px] font-normal text-[#7a5b3e]">Click to travel</span>
          </div>
          <canvas
            ref={mapRef}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const tx = Math.floor(((e.clientX - rect.left) / rect.width) * 96);
              const ty = Math.floor(((e.clientY - rect.top) / rect.height) * 72);
              onTeleportDistrict(tx, ty);
            }}
            className="w-full h-[144px] rounded border border-[#8e6340] pixelated cursor-crosshair"
          />
          <div className="flex flex-wrap gap-1.5 text-[11px] text-[#6b4d34]">
            <button type="button" onClick={() => onTeleportDistrict(19, 30)} className="underline hover:text-[#2f1d11] cursor-pointer">Farm</button>
            <span>·</span>
            <button type="button" onClick={() => onTeleportDistrict(44, 34)} className="underline hover:text-[#2f1d11] cursor-pointer">Square</button>
            <span>·</span>
            <button type="button" onClick={() => onTeleportDistrict(73, 15)} className="underline hover:text-[#2f1d11] cursor-pointer">Windmill</button>
            <span>·</span>
            <button type="button" onClick={() => onTeleportDistrict(47, 52)} className="underline hover:text-[#2f1d11] cursor-pointer">Lake</button>
          </div>
        </div>
      )}

      {/* Bottom Area: Contextual Prompt + Toast + Compact Hotbar */}
      <div className="flex flex-col items-center gap-2.5">
        {toastMessage && (
          <div className="wood-panel rounded-md px-4 py-1.5 text-xs font-semibold text-[#3a2618] max-w-lg text-center">
            {toastMessage}
          </div>
        )}

        {hud.nearbyPrompt && (
          <div className="bg-[#2c1d13]/90 text-[#fbf3e2] border border-[#8e6543] rounded-md px-3.5 py-1 text-xs font-semibold tracking-wide">
            {hud.nearbyPrompt}
          </div>
        )}

        {/* Seed Variety Selector Strip when Seed Tool is active */}
        {hud.selectedTool === 'seeds' && (
          <div className="pointer-events-auto wood-panel rounded-lg px-2 py-1.5 flex items-center gap-1">
            {SEED_OPTIONS.map((s) => {
              const cnt = seedCount(s.itemId);
              const active = hud.selectedSeed === s.kind;
              return (
                <button
                  key={s.kind}
                  type="button"
                  onClick={() => onSelectSeed(s.kind)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    active
                      ? 'bg-[#5b9349] text-[#fdfaf2]'
                      : 'text-[#4e3422] hover:bg-[#ecd8b4]'
                  }`}
                >
                  {s.label} ({cnt})
                </button>
              );
            })}
          </div>
        )}

        {/* Compact 6-Slot Sprout Lands Hotbar */}
        <div className="pointer-events-auto wood-panel rounded-xl px-2.5 py-2 flex items-center gap-1.5">
          {TOOLS.map((tool) => {
            const active = hud.selectedTool === tool.id;
            let countBadge: string | null = null;
            if (tool.id === 'watering_can') countBadge = `${hud.waterLevel}/10`;
            if (tool.id === 'seeds') countBadge = `${seedCount(`${hud.selectedSeed}_seed`)}`;
            if (tool.id === 'basket' && harvestCount > 0) countBadge = `${harvestCount}`;
            if (tool.id === 'lantern') countBadge = `${lanternCount}`;

            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className={`relative flex flex-col items-center justify-center w-14 h-12 rounded-lg cursor-pointer transition-transform ${
                  active
                    ? 'bg-[#5b9349] text-[#fdfaf2] border-2 border-[#2d5024] -translate-y-0.5'
                    : 'bg-[#f4e4c4] text-[#47301e] border border-[#b0875a] hover:bg-[#fbf1dc]'
                }`}
                title={`${tool.label} (${tool.key})`}
              >
                <span className="absolute top-0.5 left-1.5 text-[10px] font-mono-code opacity-75">
                  {tool.key}
                </span>
                {tool.icon}
                <span className="text-[10px] font-semibold mt-0.5 leading-none">{tool.label}</span>
                {countBadge && (
                  <span
                    className={`absolute bottom-0.5 right-1 text-[9px] font-mono-code font-bold ${
                      active ? 'text-[#fff5bd]' : 'text-[#734f30]'
                    }`}
                  >
                    {countBadge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="h-8 w-px bg-[#cbb08a] mx-1 hidden sm:block" />

          <div className="hidden sm:flex flex-col justify-center px-2 text-[11px] text-[#6b4d34] leading-tight">
            <span className="font-semibold text-[#3a2618] flex items-center gap-1">
              <Hammer className="w-3 h-3 text-[#7a5233]" />
              Satchel: <span className="tabular-nums">{harvestCount} goods</span>
            </span>
            <span>Ship at Farm Bin for Gold</span>
          </div>
        </div>
      </div>
    </div>
  );
};
