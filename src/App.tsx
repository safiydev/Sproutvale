/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { DialogueOverlay } from './components/DialogueOverlay';
import { GameHUD } from './components/GameHUD';
import { TitleOverlay } from './components/TitleOverlay';
import { WorldStudio } from './components/WorldStudio';
import { audioEngine } from './engine/audio';
import { ActiveDialogueSession } from './engine/dialogueEngine';
import { SproutvaleEngine } from './engine/gameEngine';
import { DEFAULT_LLM_CONFIG } from './engine/llmBridge';
import {
  CropKind,
  GameScreenState,
  HUDStateSnapshot,
  LLMProviderConfig,
  StudioPaintTool,
  ToolId,
  WorldDocument,
  WorldEvent,
} from './engine/types';
import { createDefaultWorldDocument } from './engine/worldBlueprint';

const INITIAL_HUD: HUDStateSnapshot = {
  day: 1,
  hour: 8,
  minute: 15,
  timeFormatted: '8:15 AM',
  weather: 'sunny',
  gold: 85,
  energy: 100,
  maxEnergy: 100,
  waterLevel: 10,
  selectedTool: 'hand',
  selectedSeed: 'turnip',
  districtName: 'Sunmeadow Homestead',
  districtSubtitle: 'Farm plots, orchard & animal pasture',
  playerX: 19,
  playerY: 30,
  nearbyPrompt: null,
  inventory: [],
  cropCount: 0,
  npcSummary: [],
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SproutvaleEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [screenState, setScreenState] = useState<GameScreenState>('TITLE_MENU');
  const [hud, setHud] = useState<HUDStateSnapshot>(INITIAL_HUD);
  const [doc, setDoc] = useState<WorldDocument>(() => createDefaultWorldDocument());
  const [dialogue, setDialogue] = useState<ActiveDialogueSession | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(true);
  const [muted, setMuted] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [events, setEvents] = useState<WorldEvent[]>([]);
  const [firedNodeIds, setFiredNodeIds] = useState<Record<string, number>>({});
  const [llmConfig, setLLMConfig] = useState<LLMProviderConfig>(DEFAULT_LLM_CONFIG);
  const [paintTool, setPaintTool] = useState<StudioPaintTool>({
    active: false,
    mode: 'terrain',
    tile: 'dirt_path',
    objectType: 'oak_tree',
    brushSize: 1,
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3800);
  }, []);

  // Mount isolated 60fps canvas engine once
  useEffect(() => {
    const engine = new SproutvaleEngine({
      onHUDUpdate: (snapshot) => setHud(snapshot),
      onToast: (msg) => showToast(msg),
      onDialogueChange: (session) => setDialogue(session),
      onWorldMutated: (nextDoc) => setDoc({ ...nextDoc }),
      onScriptTrace: (_graphId, nodeId) => {
        setFiredNodeIds((prev) => ({ ...prev, [nodeId]: Date.now() }));
        window.setTimeout(() => {
          setFiredNodeIds((prev) => {
            const copy = { ...prev };
            if (copy[nodeId] && Date.now() - copy[nodeId] >= 1800) delete copy[nodeId];
            return copy;
          });
        }, 1900);
      },
    });

    const unsubBus = engine.bus.on('*', () => {
      setEvents([...engine.bus.getHistory()]);
    });

    engineRef.current = engine;
    setDoc({ ...engine.doc });

    if (canvasRef.current) {
      engine.mount(canvasRef.current);
    }

    return () => {
      unsubBus();
      engine.unmount();
      engineRef.current = null;
    };
  }, [showToast]);

  // Sync screen state into engine
  useEffect(() => {
    engineRef.current?.setScreenState(screenState);
  }, [screenState]);

  const enterWorld = useCallback((openStudio = false) => {
    audioEngine.playStartChime();
    setScreenState('PLAYING');
    if (openStudio) setStudioOpen(true);
  }, []);

  // Global Game Shell Keyboard Shortcuts (Title Enter/Space, Esc Pause, Tab Studio, M Minimap)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.code === 'Escape' && dialogue) {
          engineRef.current?.closeDialogue();
        }
        return;
      }

      if (screenState === 'TITLE_MENU') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          enterWorld(false);
        }
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (dialogue) {
          engineRef.current?.closeDialogue();
        } else if (screenState === 'PLAYING') {
          setScreenState('PAUSED');
        } else if (screenState === 'PAUSED') {
          setScreenState('PLAYING');
        }
        return;
      }

      if (screenState === 'PLAYING' && !dialogue) {
        if (e.code === 'Tab') {
          e.preventDefault();
          setStudioOpen((open) => {
            if (open) {
              setPaintTool((pt) => {
                const off = { ...pt, active: false };
                engineRef.current?.setPaintTool(off);
                return off;
              });
            }
            return !open;
          });
        } else if (e.code === 'KeyM') {
          setMinimapOpen((v) => !v);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screenState, dialogue, enterWorld]);

  const handleSelectTool = useCallback((tool: ToolId) => {
    engineRef.current?.selectTool(tool);
  }, []);

  const handleSelectSeed = useCallback((seed: CropKind) => {
    engineRef.current?.selectSeed(seed);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = audioEngine.toggleMute();
    setMuted(next);
  }, []);

  const handleAttachMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleChangePaintTool = useCallback((next: StudioPaintTool) => {
    setPaintTool(next);
    engineRef.current?.setPaintTool(next);
  }, []);

  const handleChangeLLMConfig = useCallback((next: LLMProviderConfig) => {
    setLLMConfig(next);
    engineRef.current?.setLLMConfig(next);
  }, []);

  const handleResetValley = useCallback(() => {
    const fresh = createDefaultWorldDocument();
    engineRef.current?.loadWorldDocument(fresh, true);
    engineRef.current?.teleportPlayer(19, 30);
    setScreenState('PLAYING');
  }, []);

  const activeNpcRuntime =
    dialogue?.npcId && engineRef.current
      ? engineRef.current.getNPCs().find((n) => n.def.id === dialogue.npcId) || null
      : null;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#1b241c]">
      {/* Isolated Full-Viewport 60fps Canvas Container */}
      <canvas
        ref={canvasRef}
        className={`block w-full h-full pixelated ${paintTool.active && studioOpen ? 'cursor-crosshair' : 'cursor-pointer'}`}
      />

      {/* State 1: Atmospheric Title Screen over live valley camera pan */}
      {screenState === 'TITLE_MENU' && (
        <TitleOverlay
          onStart={() => enterWorld(false)}
          onStartStudio={() => enterWorld(true)}
        />
      )}

      {/* State 2: Active Play HUD */}
      {screenState === 'PLAYING' && (
        <GameHUD
          hud={hud}
          muted={muted}
          studioOpen={studioOpen}
          minimapOpen={minimapOpen}
          toastMessage={toastMessage}
          onSelectTool={handleSelectTool}
          onSelectSeed={handleSelectSeed}
          onToggleStudio={() => {
            setStudioOpen((open) => {
              if (open) handleChangePaintTool({ ...paintTool, active: false });
              return !open;
            });
          }}
          onToggleMinimap={() => setMinimapOpen((v) => !v)}
          onToggleMute={handleToggleMute}
          onPause={() => setScreenState('PAUSED')}
          onAttachMinimap={handleAttachMinimap}
          onTeleportDistrict={(x, y) => engineRef.current?.teleportPlayer(x, y)}
        />
      )}

      {/* Event-Driven Dialogue & AI Chat Box */}
      {screenState === 'PLAYING' && dialogue && (
        <DialogueOverlay
          session={dialogue}
          npc={activeNpcRuntime}
          inventory={hud.inventory}
          llmConfig={llmConfig}
          onSelectChoice={(choiceId) => engineRef.current?.selectDialogueChoice(choiceId)}
          onSendChat={async (text) => {
            await engineRef.current?.sendPlayerChatToNPC(text);
          }}
          onGiftItem={(itemId) => engineRef.current?.giftItemToActiveNPC(itemId)}
          onClose={() => engineRef.current?.closeDialogue()}
        />
      )}

      {/* Slide-Over World Studio (Map Painter, Visual Scripts, AI & Bus, Lightweight JSON) */}
      {screenState === 'PLAYING' && studioOpen && engineRef.current && (
        <WorldStudio
          engine={engineRef.current}
          doc={doc}
          paintTool={paintTool}
          llmConfig={llmConfig}
          events={events}
          firedNodeIds={firedNodeIds}
          currentHour={hud.hour}
          currentWeather={hud.weather}
          onChangePaintTool={handleChangePaintTool}
          onChangeLLMConfig={handleChangeLLMConfig}
          onClose={() => setStudioOpen(false)}
          onToast={showToast}
        />
      )}

      {/* State 3: Pause Modal */}
      {screenState === 'PAUSED' && (
        <div className="fixed inset-0 z-50 bg-[#1a130e]/75 flex items-center justify-center p-4">
          <div className="wood-panel rounded-xl w-full max-w-sm p-6 flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-2xl font-bold text-[#3a2618]">Valley Paused</h2>
              <p className="text-xs text-[#6f5037]">
                Day {hud.day} · {hud.timeFormatted} · {hud.districtName} · {hud.gold}g
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setScreenState('PLAYING')}
                className="wood-button-primary py-2.5 px-4 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Resume Valley
              </button>
              <button
                type="button"
                onClick={() => {
                  setScreenState('PLAYING');
                  setStudioOpen(true);
                }}
                className="wood-button py-2.5 px-4 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Open World Studio
              </button>
              <button
                type="button"
                onClick={handleResetValley}
                className="wood-button py-2.5 px-4 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Reset Default World
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioOpen(false);
                  setScreenState('TITLE_MENU');
                }}
                className="wood-button py-2.5 px-4 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Return to Title Screen
              </button>
            </div>

            <p className="text-[11px] text-[#7c5c40] text-center">
              Press Esc to resume · Tab to open World Studio
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
