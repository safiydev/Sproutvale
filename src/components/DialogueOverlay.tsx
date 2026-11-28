import React, { useState } from 'react';
import { Gift, Heart, MessageSquare, Send, X } from 'lucide-react';
import { ActiveDialogueSession } from '../engine/dialogueEngine';
import { InventoryItem, LLMProviderConfig, NPCRuntimeState } from '../engine/types';

interface DialogueOverlayProps {
  session: ActiveDialogueSession;
  npc: NPCRuntimeState | null;
  inventory: InventoryItem[];
  llmConfig: LLMProviderConfig;
  onSelectChoice: (choiceId: string) => void;
  onSendChat: (text: string) => Promise<void>;
  onGiftItem: (itemId: string) => void;
  onClose: () => void;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({
  session,
  npc,
  inventory,
  llmConfig,
  onSelectChoice,
  onSendChat,
  onGiftItem,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showGiftTray, setShowGiftTray] = useState(false);

  const giftableItems = inventory.filter(
    (i) => i.count > 0 && (i.category === 'crop' || i.category === 'forage' || i.category === 'animal' || i.category === 'gift')
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput('');
    setSending(true);
    try {
      await onSendChat(text);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto wood-panel rounded-xl w-full max-w-2xl p-5 flex flex-col gap-4">
        {/* Header Row: Portrait Swatch + Name/Role + Affinity Hearts + Close */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Pixel-inspired NPC portrait emblem */}
            <div
              className="w-12 h-12 rounded-lg border-2 border-[#6b452d] flex items-center justify-center shrink-0 relative overflow-hidden"
              style={{ backgroundColor: npc?.def.appearance.shirt || '#7ea862' }}
            >
              <div
                className="w-6 h-6 rounded-sm border border-[#3e291d]"
                style={{ backgroundColor: npc?.def.appearance.skin || '#f6d2b0' }}
              />
              <div
                className="absolute top-1.5 inset-x-2 h-2.5 rounded-t-sm"
                style={{ backgroundColor: npc?.def.appearance.hat || npc?.def.appearance.hair || '#5a3825' }}
              />
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold text-[#3a2618] leading-tight">
                  {session.speakerName}
                </h2>
                <span aria-hidden="true" className="text-[#a88663]">·</span>
                <span className="text-xs font-medium text-[#704f35]">{session.speakerRole}</span>
              </div>
              {npc && (
                <div className="flex items-center gap-2 text-xs text-[#7c5c40] mt-0.5">
                  <span>Mood: {npc.mood}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Heart className="w-3.5 h-3.5 text-[#d94d5a] fill-[#d94d5a]" />
                    {npc.affinity}/10
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {llmConfig.mode === 'custom_webhook' ? 'Custom LLM Connected' : 'Local Event Engine'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {npc && (
              <button
                type="button"
                onClick={() => setShowGiftTray((v) => !v)}
                className="wood-button px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                title="Give a gift from your satchel"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Gift</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="wood-button p-1.5 rounded-md cursor-pointer"
              aria-label="Close dialogue"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Gift Tray */}
        {showGiftTray && npc && (
          <div className="bg-[#f2e2c2] border border-[#c5a47a] rounded-lg p-2.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#5a3b24]">Give item:</span>
            {giftableItems.length === 0 ? (
              <span className="text-xs text-[#826347]">
                Harvest crops, milk cows, or pick apples to share gifts.
              </span>
            ) : (
              giftableItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onGiftItem(item.id);
                    setShowGiftTray(false);
                  }}
                  className="wood-button px-2.5 py-1 rounded text-xs font-semibold cursor-pointer tabular-nums"
                >
                  {item.name} ({item.count})
                </button>
              ))
            )}
          </div>
        )}

        {/* Main Dialogue Prose */}
        <p className="text-[15px] leading-relaxed text-[#2f1d11] font-medium">
          “{session.renderedText}”
        </p>

        {/* Event-Driven Branching Choices */}
        {!session.llmChatOpen && session.choices.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-1">
            {session.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => onSelectChoice(choice.id)}
                className="wood-button text-left px-3.5 py-2 rounded-lg text-sm font-semibold flex items-center justify-between cursor-pointer"
              >
                <span>{choice.label}</span>
                <span className="text-xs text-[#8a6544]">→</span>
              </button>
            ))}
          </div>
        )}

        {/* Open AI / Free-Text Dialogue Input */}
        {session.llmChatOpen && npc && (
          <div className="flex flex-col gap-2.5 pt-1 border-t border-[#dec59f]">
            {session.chatHistory.length > 0 && (
              <div className="max-h-28 overflow-y-auto flex flex-col gap-1.5 pr-1 text-xs">
                {session.chatHistory.slice(-4).map((m, idx) => (
                  <div
                    key={idx}
                    className={
                      m.role === 'player'
                        ? 'text-right text-[#5e442e] font-medium'
                        : 'text-left text-[#2f1d11] font-semibold'
                    }
                  >
                    <span>{m.role === 'player' ? 'You: ' : `${npc.def.name}: `}</span>
                    <span>{m.text}</span>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <MessageSquare className="w-4 h-4 text-[#8c6b4a] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Say anything to ${npc.def.name} (ask about seeds, weather, stories, or ask them to follow)...`}
                  className="w-full bg-[#fffaf0] border-2 border-[#a8825a] rounded-lg pl-9 pr-3 py-2 text-sm text-[#2f1d11] placeholder:text-[#9a7d5f] focus:outline-none focus:border-[#5b9349]"
                  autoFocus
                />
              </div>
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="wood-button-primary px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'Thinking…' : 'Send'}</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
