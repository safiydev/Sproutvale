import {
  DialogueAction,
  DialogueCondition,
  DialogueGraph,
  DialogueNode,
  NPCRuntimeState,
  PlayerState,
  WeatherKind,
} from './types';

export interface DialogueContextVars {
  player: PlayerState;
  npc: NPCRuntimeState | null;
  timeFormatted: string;
  hour: number;
  day: number;
  weather: WeatherKind;
  districtName: string;
}

export function evaluateDialogueCondition(
  cond: DialogueCondition | undefined,
  vars: DialogueContextVars
): boolean {
  if (!cond) return true;
  switch (cond.type) {
    case 'gold_gte':
      return vars.player.gold >= Number(cond.value ?? 0);
    case 'affinity_gte':
      return (vars.npc?.affinity ?? 0) >= Number(cond.value ?? 0);
    case 'has_item': {
      const item = vars.player.inventory.find((i) => i.id === cond.key);
      return !!item && item.count >= Number(cond.value ?? 1);
    }
    case 'flag_is':
      return vars.player.flags[cond.key || ''] === cond.value;
    case 'time_between':
      return vars.hour >= (cond.min ?? 0) && vars.hour <= (cond.max ?? 24);
    case 'weather_is':
      return vars.weather === cond.value;
    default:
      return true;
  }
}

export function interpolateDialogueText(text: string, vars: DialogueContextVars): string {
  return text
    .replaceAll('{{playerName}}', vars.player.name)
    .replaceAll('{{gold}}', String(vars.player.gold))
    .replaceAll('{{day}}', String(vars.day))
    .replaceAll('{{time}}', vars.timeFormatted)
    .replaceAll('{{weather}}', vars.weather)
    .replaceAll('{{district}}', vars.districtName)
    .replaceAll('{{npcName}}', vars.npc?.def.name || 'Villager')
    .replaceAll('{{npcMood}}', vars.npc?.mood || 'content')
    .replaceAll('{{npcActivity}}', vars.npc?.currentActivity || 'strolling')
    .replaceAll('{{affinity}}', String(vars.npc?.affinity ?? 0));
}

export interface ActiveDialogueSession {
  graphId: string;
  npcId: string | null;
  speakerName: string;
  speakerRole: string;
  currentNodeId: string;
  renderedText: string;
  emotion: NonNullable<DialogueNode['emotion']>;
  choices: Array<{ id: string; label: string; nextNodeId: string | null; actions?: DialogueAction[] }>;
  llmChatOpen: boolean;
  chatHistory: Array<{ role: 'player' | 'npc'; text: string }>;
}

export function resolveDialogueNode(
  graph: DialogueGraph,
  nodeId: string,
  vars: DialogueContextVars
): ActiveDialogueSession | null {
  const node = graph.nodes[nodeId];
  if (!node) return null;

  const validChoices = (node.choices || [])
    .filter((c) => evaluateDialogueCondition(c.condition, vars))
    .map((c) => ({
      id: c.id,
      label: interpolateDialogueText(c.label, vars),
      nextNodeId: c.nextNodeId,
      actions: c.actions,
    }));

  return {
    graphId: graph.id,
    npcId: vars.npc?.def.id ?? null,
    speakerName: node.speaker || vars.npc?.def.name || graph.title,
    speakerRole: vars.npc?.def.role || 'World Interaction',
    currentNodeId: node.id,
    renderedText: interpolateDialogueText(node.text, vars),
    emotion: node.emotion || 'warm',
    choices: validChoices,
    llmChatOpen: false,
    chatHistory: [],
  };
}
