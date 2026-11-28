import { WorldEventBus } from './eventBus';
import { ScriptNode, VisualScriptGraph, WeatherKind, WorldEvent } from './types';

export interface ScriptExecutionHost {
  getGold: () => number;
  addGold: (amount: number) => void;
  giveItem: (itemId: string, count: number) => void;
  getWeather: () => WeatherKind;
  setWeather: (weather: WeatherKind) => void;
  getHour: () => number;
  getFlag: (key: string) => unknown;
  showToast: (msg: string) => void;
  npcSay: (npcId: string, text: string) => void;
  npcMove: (npcId: string, x: number, y: number) => void;
  toggleLights: (lit: boolean) => void;
  triggerLLMHook: (npcId: string, prompt: string) => void;
}

export class VisualScriptRunner {
  private graphs: VisualScriptGraph[] = [];
  private bus: WorldEventBus;
  private host: ScriptExecutionHost;
  private unsubscribe: (() => void) | null = null;
  private lastFiredNodeIds = new Map<string, number>(); // nodeId -> timestamp
  private onTraceCallback: ((graphId: string, nodeId: string) => void) | null = null;

  constructor(bus: WorldEventBus, host: ScriptExecutionHost) {
    this.bus = bus;
    this.host = host;
    this.unsubscribe = this.bus.on('*', (event) => this.handleEvent(event));
  }

  setGraphs(graphs: VisualScriptGraph[]) {
    this.graphs = graphs;
  }

  setTraceListener(fn: ((graphId: string, nodeId: string) => void) | null) {
    this.onTraceCallback = fn;
  }

  getRecentlyFiredNodes(): Record<string, number> {
    const now = Date.now();
    const out: Record<string, number> = {};
    for (const [k, ts] of this.lastFiredNodeIds.entries()) {
      if (now - ts < 2200) out[k] = ts;
    }
    return out;
  }

  dispose() {
    this.unsubscribe?.();
  }

  // Allow manual "Run Test" from the Visual Script Editor!
  testRunGraph(graphId: string) {
    const graph = this.graphs.find((g) => g.id === graphId);
    if (!graph) return;
    const triggers = graph.nodes.filter((n) => n.category === 'trigger');
    for (const trig of triggers) {
      this.executeFromNode(graph, trig, {
        id: 'manual_test',
        type: 'script:manual_test',
        timestamp: Date.now(),
        gameTime: 'TEST',
        source: 'studio',
        payload: {},
      });
    }
  }

  private handleEvent(event: WorldEvent) {
    for (const graph of this.graphs) {
      if (!graph.enabled) continue;
      for (const node of graph.nodes) {
        if (node.category !== 'trigger') continue;
        if (this.matchesTrigger(node, event)) {
          this.executeFromNode(graph, node, event);
        }
      }
    }
  }

  private matchesTrigger(node: ScriptNode, event: WorldEvent): boolean {
    switch (node.kind) {
      case 'on_interact_object': {
        if (event.type !== 'object:interacted') return false;
        const target = String(node.config.objectType || '').trim();
        if (!target || target === '*') return true;
        return event.payload.objectType === target || event.payload.objectId === target;
      }
      case 'on_talk_npc': {
        if (event.type !== 'npc:talked') return false;
        const target = String(node.config.npcId || '').trim();
        if (!target || target === '*') return true;
        return event.payload.npcId === target;
      }
      case 'on_hour_reached': {
        if (event.type !== 'world:hour_changed') return false;
        return Number(event.payload.hour) === Number(node.config.hour ?? 18);
      }
      case 'on_crop_harvested': {
        if (event.type !== 'crop:harvested') return false;
        const kind = String(node.config.cropKind || '').trim();
        if (!kind || kind === '*') return true;
        return event.payload.kind === kind;
      }
      case 'on_custom_event': {
        return event.type === String(node.config.eventType || '');
      }
      default:
        return false;
    }
  }

  private executeFromNode(graph: VisualScriptGraph, startNode: ScriptNode, event: WorldEvent, depth = 0) {
    if (depth > 16) return;
    this.markNodeFired(graph.id, startNode.id);

    if (startNode.category === 'condition') {
      if (!this.evaluateCondition(startNode)) return;
    } else if (startNode.category === 'action') {
      this.runAction(startNode, event);
    }

    const outgoing = graph.edges.filter((e) => e.fromNodeId === startNode.id);
    for (const edge of outgoing) {
      const nextNode = graph.nodes.find((n) => n.id === edge.toNodeId);
      if (nextNode) {
        this.executeFromNode(graph, nextNode, event, depth + 1);
      }
    }
  }

  private evaluateCondition(node: ScriptNode): boolean {
    switch (node.kind) {
      case 'cond_gold_gte':
        return this.host.getGold() >= Number(node.config.amount ?? 10);
      case 'cond_weather':
        return this.host.getWeather() === String(node.config.weather || 'sunny');
      case 'cond_flag':
        return Boolean(this.host.getFlag(String(node.config.flag || '')));
      case 'cond_time_range': {
        const h = this.host.getHour();
        return h >= Number(node.config.minHour ?? 6) && h <= Number(node.config.maxHour ?? 22);
      }
      default:
        return true;
    }
  }

  private runAction(node: ScriptNode, event: WorldEvent) {
    switch (node.kind) {
      case 'act_toast':
        this.host.showToast(String(node.config.message || 'Visual script triggered!'));
        break;
      case 'act_npc_say':
        this.host.npcSay(
          String(node.config.npcId || event.payload.npcId || 'mina'),
          String(node.config.text || 'What a lovely day!')
        );
        break;
      case 'act_npc_move':
        this.host.npcMove(
          String(node.config.npcId || 'mina'),
          Number(node.config.x ?? 46),
          Number(node.config.y ?? 34)
        );
        break;
      case 'act_add_gold':
        this.host.addGold(Number(node.config.amount ?? 10));
        break;
      case 'act_give_item':
        this.host.giveItem(String(node.config.itemId || 'turnip_seed'), Number(node.config.count ?? 1));
        break;
      case 'act_toggle_lights':
        this.host.toggleLights(Boolean(node.config.lit ?? true));
        break;
      case 'act_set_weather':
        this.host.setWeather((node.config.weather as WeatherKind) || 'sunny');
        break;
      case 'act_emit_event': {
        const nextType = String(node.config.eventType || 'custom:spark');
        if (nextType !== event.type) {
          this.bus.emit(nextType, 'visual_script', {
            fromScript: node.id,
            note: node.config.note || '',
          });
        }
        break;
      }
      case 'act_llm_hook':
        this.host.triggerLLMHook(
          String(node.config.npcId || 'mina'),
          String(node.config.prompt || 'React to what just happened in the village.')
        );
        break;
    }
  }

  private markNodeFired(graphId: string, nodeId: string) {
    this.lastFiredNodeIds.set(nodeId, Date.now());
    this.onTraceCallback?.(graphId, nodeId);
  }
}
