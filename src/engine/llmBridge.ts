import {
  LLMProviderConfig,
  NPCRuntimeState,
  PlayerState,
  WeatherKind,
  WorldObjectDef,
} from './types';

export interface NPCDialogueContext {
  npc: NPCRuntimeState;
  player: PlayerState;
  playerMessage: string;
  timeFormatted: string;
  day: number;
  weather: WeatherKind;
  districtName: string;
  nearbyObjects: WorldObjectDef[];
  nearbyNPCs: string[];
  recentHistory: Array<{ role: 'player' | 'npc'; text: string }>;
}

export interface LLMActionDirective {
  type: 'give_item' | 'add_gold' | 'change_affinity' | 'move_to' | 'emit_event' | 'set_mood';
  key?: string;
  value?: string | number;
  x?: number;
  y?: number;
}

export interface LLMReplyResult {
  reply: string;
  emotion: 'neutral' | 'happy' | 'curious' | 'warm' | 'excited';
  actions: LLMActionDirective[];
  memoryToStore?: string;
  providerUsed: 'local_reactive' | 'custom_webhook';
  rawPromptPreview: string;
}

export const DEFAULT_LLM_CONFIG: LLMProviderConfig = {
  mode: 'local_reactive',
  endpointUrl: 'http://localhost:8000/api/npc-reply',
  model: 'custom-llm',
  apiKeyHeader: 'Authorization',
  apiKeyValue: '',
  systemPromptTemplate: `You are {{npcName}}, the {{npcRole}} in Sproutvale, a cozy pastoral village.
Personality: {{personality}}
Current Time: Day {{day}}, {{time}} ({{weather}}). Location: {{district}}.
Current Activity: {{activity}}. Mood: {{mood}}. Relationship with {{playerName}}: {{affinity}}/10.
Recent Memories: {{memories}}
Nearby Landmarks: {{nearbyObjects}}
Respond warmly in 1-3 short conversational sentences. Optionally return JSON {"reply":"...","emotion":"happy","actions":[...]}.`,
  enableWorldActions: true,
};

export function buildNPCPromptPreview(
  config: LLMProviderConfig,
  ctx: NPCDialogueContext
): string {
  const memories =
    ctx.npc.memories.length > 0 ? ctx.npc.memories.slice(-5).join(' | ') : 'None yet.';
  const nearby =
    ctx.nearbyObjects.length > 0
      ? ctx.nearbyObjects.map((o) => o.label || o.type).join(', ')
      : 'Open meadow';

  return config.systemPromptTemplate
    .replaceAll('{{npcName}}', ctx.npc.def.name)
    .replaceAll('{{npcRole}}', ctx.npc.def.role)
    .replaceAll('{{personality}}', ctx.npc.def.personality)
    .replaceAll('{{day}}', String(ctx.day))
    .replaceAll('{{time}}', ctx.timeFormatted)
    .replaceAll('{{weather}}', ctx.weather)
    .replaceAll('{{district}}', ctx.districtName)
    .replaceAll('{{activity}}', ctx.npc.currentActivity)
    .replaceAll('{{mood}}', ctx.npc.mood)
    .replaceAll('{{playerName}}', ctx.player.name)
    .replaceAll('{{affinity}}', String(ctx.npc.affinity))
    .replaceAll('{{memories}}', memories)
    .replaceAll('{{nearbyObjects}}', nearby);
}

/**
 * Extensible LLM Bridge.
 * - Ships with LocalReactiveAdapter so NPCs feel deeply alive out-of-the-box with zero API keys.
 * - Ready for developers to switch to `custom_webhook` and connect OpenAI, Ollama, Gemini, or any custom backend.
 */
export async function requestNPCReply(
  config: LLMProviderConfig,
  ctx: NPCDialogueContext
): Promise<LLMReplyResult> {
  const promptPreview = buildNPCPromptPreview(config, ctx);

  if (config.mode === 'custom_webhook' && config.endpointUrl.trim()) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (config.apiKeyHeader && config.apiKeyValue) {
        headers[config.apiKeyHeader] = config.apiKeyValue;
      }

      const res = await fetch(config.endpointUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: config.model,
          systemPrompt: promptPreview,
          npcId: ctx.npc.def.id,
          npcName: ctx.npc.def.name,
          playerMessage: ctx.playerMessage,
          history: ctx.recentHistory,
          worldState: {
            day: ctx.day,
            time: ctx.timeFormatted,
            weather: ctx.weather,
            district: ctx.districtName,
            affinity: ctx.npc.affinity,
            activity: ctx.npc.currentActivity,
            nearbyObjects: ctx.nearbyObjects.map((o) => ({ id: o.id, type: o.type, label: o.label })),
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        return {
          reply: String(data.reply || data.content || data.text || '...'),
          emotion: data.emotion || 'warm',
          actions: Array.isArray(data.actions) ? data.actions : [],
          memoryToStore: data.memoryToStore,
          providerUsed: 'custom_webhook',
          rawPromptPreview: promptPreview,
        };
      }
    } catch {
      // Gracefully fall back to local reactive engine if backend is offline
    }
  }

  return generateLocalReactiveReply(ctx, promptPreview);
}

function generateLocalReactiveReply(
  ctx: NPCDialogueContext,
  promptPreview: string
): LLMReplyResult {
  const msg = ctx.playerMessage.toLowerCase();
  const npc = ctx.npc;
  const actions: LLMActionDirective[] = [];
  let emotion: LLMReplyResult['emotion'] = 'warm';
  let reply = '';
  let memoryToStore: string | undefined;

  // Intent matching for lively real-life local interactions
  if (msg.includes('follow') || msg.includes('come with') || msg.includes('meet')) {
    reply = `Of course, ${ctx.player.name}! Let me wrap up ${npc.currentActivity.toLowerCase()} and head right over to you.`;
    emotion = 'happy';
    actions.push({ type: 'move_to', x: Math.round(ctx.player.x), y: Math.round(ctx.player.y) });
    actions.push({ type: 'change_affinity', value: 1 });
    memoryToStore = `Walked with ${ctx.player.name} near ${ctx.districtName}.`;
  } else if (msg.includes('seed') || msg.includes('crop') || msg.includes('farm') || msg.includes('harvest')) {
    if (npc.def.id === 'clover') {
      reply = `The soil in Sunmeadow is rich today! Here, take a few fresh Turnip Seeds on the house — water them well before dusk.`;
      actions.push({ type: 'give_item', key: 'turnip_seed', value: 3 });
      emotion = 'excited';
      memoryToStore = `Shared fresh turnip seeds with ${ctx.player.name}.`;
    } else {
      reply = `Your farm is looking lovelier every day! If you drop harvested crops in your Shipping Bin, you'll earn gold right away.`;
      emotion = 'happy';
    }
  } else if (msg.includes('bread') || msg.includes('bake') || msg.includes('hungry') || msg.includes('coffee')) {
    if (npc.def.id === 'mina') {
      reply = `Fresh sourdough just came out of the Hearthstone oven! Take a warm Honey Loaf — it smells like spring butter.`;
      actions.push({ type: 'give_item', key: 'honey_loaf', value: 1 });
      actions.push({ type: 'change_affinity', value: 1 });
      emotion = 'excited';
      memoryToStore = `Gave ${ctx.player.name} a warm Honey Loaf from the bakery.`;
    } else {
      reply = `Mina over at Hearthstone Bakery makes the best loaves in the valley. You can smell cinnamon all the way to the fountain!`;
      emotion = 'warm';
    }
  } else if (msg.includes('weather') || msg.includes('rain') || msg.includes('sun')) {
    reply =
      ctx.weather === 'rainy'
        ? `Rainy days save you from hauling the watering can, though the wooden bridges get a bit slick. Cozy day for reading!`
        : `This ${ctx.weather} sky over ${ctx.districtName} is wonderful. Perfect light for tending the valley.`;
    emotion = 'curious';
  } else if (msg.includes('fish') || msg.includes('lake') || msg.includes('river')) {
    reply =
      npc.def.id === 'otis'
        ? `The silver trout are biting right off the southern pier today! Stick around at sunset and you'll see fireflies skimming the water.`
        : `Otis spends half his mornings down by Driftwood Pier watching the river lilies drift past.`;
    emotion = 'warm';
  } else if (msg.includes('story') || msg.includes('history') || msg.includes('secret') || msg.includes('shrine')) {
    reply = `Legend says if you toss 10 gold into the Village Wishing Fountain, the whole valley brightens and the villagers feel a sudden spark of luck.`;
    emotion = 'curious';
    memoryToStore = `Told ${ctx.player.name} the legend of the Wishing Fountain.`;
  } else if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey') || msg.includes('morning')) {
    reply = `Good to see you around ${ctx.districtName}, ${ctx.player.name}! I'm currently ${npc.currentActivity.toLowerCase()}. How's the homestead coming along?`;
    actions.push({ type: 'change_affinity', value: 1 });
    emotion = 'happy';
  } else if (msg.includes('gift') || msg.includes('thank') || msg.includes('love')) {
    reply = `You always know how to brighten my day! Folks like you make Sproutvale feel like home.`;
    actions.push({ type: 'change_affinity', value: 1 });
    actions.push({ type: 'set_mood', key: 'joyful' });
    emotion = 'excited';
    memoryToStore = `Had a heartwarming chat with ${ctx.player.name}.`;
  } else {
    // Rich contextual fallback using NPC's personality, location, and memory
    const lastMem = npc.memories[npc.memories.length - 1];
    const memClause = lastMem ? ` Still smiling about when I ${lastMem.charAt(0).toLowerCase() + lastMem.slice(1)}` : '';
    reply = `Hmm, "${ctx.playerMessage.slice(0, 48)}" — that's a thoughtful point! As the village ${npc.def.role.toLowerCase()}, I love hearing what's on your mind while I'm ${npc.currentActivity.toLowerCase()}.${memClause}`;
    emotion = 'warm';
    memoryToStore = `${ctx.player.name} mentioned: "${ctx.playerMessage.slice(0, 44)}"`;
  }

  return {
    reply,
    emotion,
    actions,
    memoryToStore,
    providerUsed: 'local_reactive',
    rawPromptPreview: promptPreview,
  };
}
