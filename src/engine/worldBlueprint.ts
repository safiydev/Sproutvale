import {
  CropInstance,
  DialogueGraph,
  TileType,
  VisualScriptGraph,
  WorldDocument,
  WorldObjectDef,
} from './types';

// Compact AI Schema Prompt users can copy into ChatGPT / Claude / Gemini to generate or edit worlds!
export const AI_WORLD_SCHEMA_PROMPT = `You are designing or modifying a 2D Stardew-style cozy world for the Sproutvale Engine (.sprout.json v1).
Return valid JSON matching this lightweight declarative format (either a full WorldDocument or a partial patch object with keys like terrainOps, objects, npcs, dialogues, scripts):

{
  "formatVersion": "sprout-world-1.0",
  "meta": { "name": "String", "author": "String", "description": "String", "width": 96, "height": 72, "seed": 42, "season": "Spring" },
  "terrainOps": [
    { "op": "rect", "tile": "grass|grass_lush|grass_flowers|dirt_path|cobble|sand|water|bridge|soil_tilled|wood_floor|stone_floor", "x": 10, "y": 10, "w": 8, "h": 6 },
    { "op": "ellipse", "tile": "water", "cx": 50, "cy": 58, "rx": 18, "ry": 8 },
    { "op": "path", "tile": "dirt_path", "width": 2, "points": [[18,30],[44,30],[44,18]] }
  ],
  "objects": [
    { "id": "unique_id", "type": "farmhouse|bakery|greenhouse|library|windmill|workshop|market_stall|oak_tree|apple_tree|pine_tree|berry_bush|flower_bed|shipping_bin|well|fountain|campfire|lantern|mailbox|bulletin_board|bench|cafe_table|hay_bale|rock|stump|mushroom_ring|boat|shrine|bookshelf|oven|anvil|signpost|scarecrow|lily_pad|chest", "x": 40, "y": 30, "label": "Optional Name", "lit": true }
  ],
  "npcs": [
    {
      "id": "npc_id", "name": "Name", "role": "Role", "bio": "Short bio", "personality": "LLM personality prompt",
      "favoriteItem": "strawberry", "voicePitch": 1.0, "homeX": 40, "homeY": 30,
      "appearance": { "skin": "#f5cca6", "hair": "#5a3825", "shirt": "#c8684f", "pants": "#4c5c75", "hat": "#e8c47a" },
      "dialogueGraphId": "dlg_id",
      "schedule": [{ "hour": 8, "targetX": 42, "targetY": 32, "activity": "Morning stroll", "ambientLine": "Lovely morning!" }],
      "initialMemories": ["First memory"]
    }
  ],
  "scripts": [
    {
      "id": "script_id", "name": "Script Name", "description": "What it does", "enabled": true,
      "nodes": [
        { "id": "n1", "kind": "on_interact_object|on_talk_npc|on_hour_reached|on_crop_harvested|on_custom_event", "category": "trigger", "label": "Trigger", "x": 40, "y": 80, "config": { "objectType": "fountain" } },
        { "id": "n2", "kind": "act_toast|act_npc_say|act_npc_move|act_add_gold|act_give_item|act_toggle_lights|act_set_weather|act_emit_event|act_llm_hook", "category": "action", "label": "Action", "x": 300, "y": 80, "config": { "message": "Hello world!" } }
      ],
      "edges": [{ "id": "e1", "fromNodeId": "n1", "toNodeId": "n2" }]
    }
  ]
}`;

function buildTreesAndDecor(): WorldObjectDef[] {
  const objs: WorldObjectDef[] = [
    // === DISTRICT 1: SUNMEADOW HOMESTEAD ===
    { id: 'obj_farmhouse', type: 'farmhouse', x: 17, y: 24, label: 'Sunmeadow Farmhouse', lit: true, interactText: 'Rest on the porch to recover energy and advance time.' },
    { id: 'obj_mailbox', type: 'mailbox', x: 22, y: 27, label: 'Homestead Mailbox', interactText: 'A crisp parchment letter from Mayor Alden: "Welcome to Sproutvale! Till soil with [2], plant seeds with [4], water with [3], and sell crops in your Shipping Bin."' },
    { id: 'obj_shipping_bin', type: 'shipping_bin', x: 24, y: 27, label: 'Farm Shipping Bin' },
    { id: 'obj_farm_well', type: 'well', x: 13, y: 27, label: 'Homestead Well' },
    { id: 'obj_scarecrow', type: 'scarecrow', x: 18, y: 36, label: 'Patchwork Scarecrow', interactText: 'Keep the crows friendly and the turnips plump!' },
    { id: 'obj_farm_chest', type: 'chest', x: 15, y: 26, label: 'Seed & Supply Chest' },
    { id: 'obj_farm_lantern_1', type: 'lantern', x: 16, y: 28, label: 'Porch Lantern', lit: true },
    { id: 'obj_farm_lantern_2', type: 'lantern', x: 26, y: 30, label: 'Path Lantern', lit: true },
    { id: 'obj_farm_sign', type: 'signpost', x: 28, y: 30, label: 'Valley Signpost', interactText: '← Sunmeadow Homestead  |  → Willowbrook Square  |  ↑ Amberwood Forest  |  ↓ Driftwood Lake' },
    { id: 'obj_farm_bench', type: 'bench', x: 20, y: 29, label: 'Porch Bench', interactText: 'You sit on the warm cedar bench and listen to the meadow breeze.' },

    // Pasture fences around x:7..16, y:16..22 (with gate opening at x:11..12, y:22)
    ...Array.from({ length: 9 }, (_, i) => ({ id: `f_past_top_${i}`, type: 'fence_h' as const, x: 7 + i, y: 16 })),
    ...Array.from({ length: 5 }, (_, i) => ({ id: `f_past_l_${i}`, type: 'fence_v' as const, x: 7, y: 17 + i })),
    ...Array.from({ length: 5 }, (_, i) => ({ id: `f_past_r_${i}`, type: 'fence_v' as const, x: 15, y: 17 + i })),
    { id: 'f_past_b1', type: 'fence_h', x: 8, y: 22 },
    { id: 'f_past_b2', type: 'fence_h', x: 9, y: 22 },
    { id: 'f_past_b3', type: 'fence_h', x: 13, y: 22 },
    { id: 'f_past_b4', type: 'fence_h', x: 14, y: 22 },
    { id: 'obj_pasture_hay1', type: 'hay_bale', x: 8, y: 17 },
    { id: 'obj_pasture_hay2', type: 'hay_bale', x: 9, y: 17 },

    // Apple Orchard West of Farm
    { id: 'apple_1', type: 'apple_tree', x: 7, y: 31, label: 'Honeycrisp Tree' },
    { id: 'apple_2', type: 'apple_tree', x: 10, y: 31, label: 'Orchard Apple Tree' },
    { id: 'apple_3', type: 'apple_tree', x: 7, y: 36, label: 'Sweet Apple Tree' },
    { id: 'apple_4', type: 'apple_tree', x: 10, y: 36, label: 'Orchard Apple Tree' },
    { id: 'apple_5', type: 'apple_tree', x: 7, y: 41, label: 'Golden Apple Tree' },
    { id: 'apple_6', type: 'apple_tree', x: 10, y: 41, label: 'Orchard Apple Tree' },

    // === DISTRICT 2: AMBERWOOD FOREST ===
    { id: 'obj_shrine', type: 'shrine', x: 9, y: 6, label: 'Mossy Forest Shrine', lit: true, interactText: 'Ancient carvings depict rain clouds and golden grain.' },
    { id: 'obj_forest_fire', type: 'campfire', x: 22, y: 9, label: 'Amberwood Campfire', lit: true },
    { id: 'obj_stump_1', type: 'stump', x: 20, y: 9, label: 'Campfire Stump' },
    { id: 'obj_stump_2', type: 'stump', x: 24, y: 9, label: 'Campfire Stump' },
    { id: 'obj_mushrooms', type: 'mushroom_ring', x: 15, y: 8, label: 'Whispering Fairy Ring', interactText: 'Tiny spotted toadstools form a perfect ring. The air smells of pine and moss.' },
    { id: 'berry_1', type: 'berry_bush', x: 18, y: 6, label: 'Wild Berry Bush' },
    { id: 'berry_2', type: 'berry_bush', x: 25, y: 7, label: 'Wild Berry Bush' },
    { id: 'berry_3', type: 'berry_bush', x: 13, y: 11, label: 'Wild Berry Bush' },
    { id: 'berry_4', type: 'berry_bush', x: 27, y: 12, label: 'Wild Berry Bush' },

    // Forest trees
    { id: 'ft_1', type: 'pine_tree', x: 3, y: 3 },
    { id: 'ft_2', type: 'oak_tree', x: 6, y: 3 },
    { id: 'ft_3', type: 'pine_tree', x: 13, y: 3 },
    { id: 'ft_4', type: 'oak_tree', x: 17, y: 2 },
    { id: 'ft_5', type: 'pine_tree', x: 21, y: 3 },
    { id: 'ft_6', type: 'oak_tree', x: 26, y: 3 },
    { id: 'ft_7', type: 'pine_tree', x: 3, y: 8 },
    { id: 'ft_8', type: 'oak_tree', x: 5, y: 11 },
    { id: 'ft_9', type: 'pine_tree', x: 29, y: 6 },
    { id: 'ft_10', type: 'oak_tree', x: 29, y: 11 },
    { id: 'ft_11', type: 'rock', x: 12, y: 8 },
    { id: 'ft_12', type: 'rock', x: 24, y: 6 },

    // === DISTRICT 3: WILLOWBROOK VILLAGE SQUARE ===
    { id: 'obj_fountain', type: 'fountain', x: 43, y: 31, label: 'Willowbrook Wishing Fountain' },
    { id: 'obj_bulletin', type: 'bulletin_board', x: 39, y: 27, label: 'Village Notice Board', interactText: 'DAILY NOTICES: 1) Fresh Honey Loaves at Mina\'s Bakery! 2) Toss 10g into the Wishing Fountain for a valley blessing. 3) Press [Tab] anytime to edit this world or author visual scripts!' },
    { id: 'obj_stall_1', type: 'market_stall', x: 38, y: 37, label: 'Harvest Produce Stall', interactText: 'Crisp valley vegetables and handmade jams are neatly arranged.' },
    { id: 'obj_stall_2', type: 'market_stall', x: 47, y: 37, label: 'Clover Seed Stand', interactText: 'Packets of Turnip, Strawberry, Sunflower, and Pumpkin seeds!' },
    { id: 'obj_sq_bench_1', type: 'bench', x: 40, y: 34, label: 'Plaza Bench' },
    { id: 'obj_sq_bench_2', type: 'bench', x: 47, y: 34, label: 'Plaza Bench' },
    { id: 'obj_sq_lantern_1', type: 'lantern', x: 37, y: 28, label: 'Square Lantern', lit: true },
    { id: 'obj_sq_lantern_2', type: 'lantern', x: 50, y: 28, label: 'Square Lantern', lit: true },
    { id: 'obj_sq_lantern_3', type: 'lantern', x: 37, y: 39, label: 'Square Lantern', lit: true },
    { id: 'obj_sq_lantern_4', type: 'lantern', x: 50, y: 39, label: 'Square Lantern', lit: true },
    { id: 'obj_sq_flowers_1', type: 'flower_bed', x: 41, y: 28, label: 'Marigold Bed' },
    { id: 'obj_sq_flowers_2', type: 'flower_bed', x: 46, y: 28, label: 'Tulip Bed' },
    { id: 'sq_tree_1', type: 'oak_tree', x: 34, y: 25 },
    { id: 'sq_tree_2', type: 'oak_tree', x: 34, y: 39 },

    // === DISTRICT 4: HEARTHSTONE BAKERY & CLOVER'S GREENHOUSE ===
    { id: 'obj_bakery', type: 'bakery', x: 36, y: 12, label: 'Hearthstone Bakery', lit: true, interactText: 'Warm scents of cinnamon, honey, and sourdough drift from Mina\'s bakery.' },
    { id: 'obj_bread_oven', type: 'oven', x: 42, y: 14, label: 'Stone Bread Oven', lit: true, interactText: 'Golden loaves crackle inside the brick oven.' },
    { id: 'obj_cafe_1', type: 'cafe_table', x: 37, y: 18, label: 'Bakery Café Table', interactText: 'A cozy gingham table set with chamomile tea.' },
    { id: 'obj_cafe_2', type: 'cafe_table', x: 41, y: 18, label: 'Bakery Café Table', interactText: 'Fresh crumbs from morning scones!' },
    { id: 'obj_greenhouse', type: 'greenhouse', x: 46, y: 12, label: 'Clover\'s Greenhouse', lit: true, interactText: 'Sunlight sparkles through glass panes filled with rare sprouts and herbs.' },
    { id: 'obj_gh_flowers_1', type: 'flower_bed', x: 46, y: 17, label: 'Herb Planter' },
    { id: 'obj_gh_flowers_2', type: 'flower_bed', x: 49, y: 17, label: 'Lavender Planter' },
    { id: 'obj_bk_lantern', type: 'lantern', x: 44, y: 18, label: 'Bakery Lantern', lit: true },
    { id: 'bk_tree_1', type: 'apple_tree', x: 33, y: 11 },
    { id: 'bk_tree_2', type: 'oak_tree', x: 52, y: 9 },

    // === DISTRICT 5: WHISPERING WINDMILL HILL ===
    { id: 'obj_windmill', type: 'windmill', x: 71, y: 8, label: 'Whispering Windmill', lit: true, interactText: 'The cedar sails turn steadily, grinding valley wheat into fine flour.' },
    { id: 'obj_workshop', type: 'workshop', x: 81, y: 11, label: 'Bram\'s Carpenter Workshop', lit: true, interactText: 'Wood shavings, hand planes, and blueprints for village bridges.' },
    { id: 'obj_anvil', type: 'anvil', x: 79, y: 14, label: 'Craftsman Anvil', interactText: 'Solid iron for sharpening hoes and forging fence hinges.' },
    { id: 'obj_wm_hay_1', type: 'hay_bale', x: 68, y: 13 },
    { id: 'obj_wm_hay_2', type: 'hay_bale', x: 69, y: 13 },
    { id: 'obj_wm_hay_3', type: 'hay_bale', x: 68, y: 14 },
    { id: 'obj_wm_lantern_1', type: 'lantern', x: 76, y: 14, label: 'Hillside Lantern', lit: true },
    { id: 'obj_wm_lantern_2', type: 'lantern', x: 65, y: 16, label: 'Bridge Lantern', lit: true },
    { id: 'wm_tree_1', type: 'pine_tree', x: 64, y: 6 },
    { id: 'wm_tree_2', type: 'oak_tree', x: 88, y: 7 },
    { id: 'wm_tree_3', type: 'pine_tree', x: 90, y: 12 },
    { id: 'wm_tree_4', type: 'oak_tree', x: 87, y: 20 },
    { id: 'wm_stump_1', type: 'stump', x: 85, y: 16, label: 'Chopping Block' },

    // === DISTRICT 6: ARCHIVIST'S TERRACE & LIBRARY ===
    { id: 'obj_library', type: 'library', x: 71, y: 31, label: 'Sproutvale Archive & Library', lit: true, interactText: 'Shelves of valley almanacs, seed journals, and oral histories collected by Alden.' },
    { id: 'obj_bookshelf_1', type: 'bookshelf', x: 68, y: 34, label: 'Almanac Shelf', interactText: 'Volume IV: "Turnips grow fast in spring; Strawberries fetch the highest gold at market."' },
    { id: 'obj_bookshelf_2', type: 'bookshelf', x: 77, y: 34, label: 'Botany Shelf', interactText: 'Field notes by Clover on cross-pollinating meadow sunflowers.' },
    { id: 'obj_lib_bench_1', type: 'bench', x: 69, y: 39, label: 'Reading Bench' },
    { id: 'obj_lib_bench_2', type: 'bench', x: 76, y: 39, label: 'Reading Bench' },
    { id: 'obj_lib_lantern_1', type: 'lantern', x: 67, y: 38, label: 'Terrace Lantern', lit: true },
    { id: 'obj_lib_lantern_2', type: 'lantern', x: 79, y: 38, label: 'Terrace Lantern', lit: true },
    { id: 'obj_lib_flowers', type: 'flower_bed', x: 72, y: 39, label: 'Terrace Rosebed' },
    { id: 'lib_tree_1', type: 'oak_tree', x: 84, y: 31 },
    { id: 'lib_tree_2', type: 'apple_tree', x: 86, y: 37 },
    { id: 'lib_tree_3', type: 'pine_tree', x: 89, y: 42 },
    { id: 'lib_tree_4', type: 'oak_tree', x: 65, y: 42 },

    // === DISTRICT 7 & 8: CRYSTAL RIVER & DRIFTWOOD LAKE ===
    { id: 'obj_lake_fire', type: 'campfire', x: 39, y: 49, label: 'Lakeside Campfire', lit: true },
    { id: 'obj_lake_bench', type: 'bench', x: 41, y: 49, label: 'Lakeside Bench' },
    { id: 'obj_lake_lantern_1', type: 'lantern', x: 45, y: 50, label: 'Pier Lantern', lit: true },
    { id: 'obj_lake_lantern_2', type: 'lantern', x: 33, y: 51, label: 'Cove Lantern', lit: true },
    { id: 'obj_boat', type: 'boat', x: 49, y: 56, label: 'Otis\'s Cedar Rowboat', interactText: 'Gently bobbing on the aqua ripples of Driftwood Lake.' },
    { id: 'pier_p1', type: 'pier_post', x: 46, y: 58 },
    { id: 'pier_p2', type: 'pier_post', x: 48, y: 58 },
    { id: 'lily_1', type: 'lily_pad', x: 56, y: 23 },
    { id: 'lily_2', type: 'lily_pad', x: 55, y: 42 },
    { id: 'lily_3', type: 'lily_pad', x: 41, y: 56 },
    { id: 'lily_4', type: 'lily_pad', x: 57, y: 58 },
    { id: 'lily_5', type: 'lily_pad', x: 63, y: 55 },
    { id: 'lake_tree_1', type: 'oak_tree', x: 25, y: 50 },
    { id: 'lake_tree_2', type: 'pine_tree', x: 22, y: 56 },
    { id: 'lake_tree_3', type: 'oak_tree', x: 76, y: 54 },
    { id: 'lake_tree_4', type: 'pine_tree', x: 82, y: 59 },
    { id: 'lake_rock_1', type: 'rock', x: 31, y: 53 },
    { id: 'lake_rock_2', type: 'rock', x: 70, y: 51 },
    { id: 'lake_berry_1', type: 'berry_bush', x: 28, y: 48, label: 'Lakeside Berry Bush' },
  ];
  return objs;
}

function buildDialogues(): Record<string, DialogueGraph> {
  return {
    dlg_mina: {
      id: 'dlg_mina',
      title: 'Mina — Village Baker',
      entryNodeId: 'greet',
      nodes: {
        greet: {
          id: 'greet',
          text: 'Morning warmth to you, {{playerName}}! It\'s {{time}} and I\'m {{npcActivity}}. The honey loaves smell heavenly in this {{weather}} breeze.',
          emotion: 'warm',
          choices: [
            { id: 'c_chat', label: 'Chat freely with Mina (AI / Open Dialogue)', nextNodeId: null, actions: [{ type: 'open_llm_chat' }] },
            { id: 'c_bread', label: 'Buy a Fresh Honey Loaf (15g)', nextNodeId: 'bought_bread', condition: { type: 'gold_gte', value: 15 }, actions: [{ type: 'add_gold', value: -15 }, { type: 'give_item', key: 'honey_loaf', value: 1 }, { type: 'change_affinity', value: 1 }, { type: 'add_memory', value: 'Sold a fresh honey loaf to {{playerName}}.' }] },
            { id: 'c_news', label: 'Any gossip around Willowbrook Square?', nextNodeId: 'gossip', actions: [{ type: 'change_affinity', value: 1 }] },
            { id: 'c_bye', label: 'See you around the valley!', nextNodeId: null },
          ],
        },
        bought_bread: {
          id: 'bought_bread',
          text: 'Here you go — still warm from the brick oven! If you ever bring me fresh strawberries from Sunmeadow, I\'ll bake a tart for the whole square.',
          emotion: 'excited',
          choices: [
            { id: 'c_chat2', label: 'Talk more with Mina', nextNodeId: null, actions: [{ type: 'open_llm_chat' }] },
            { id: 'c_done', label: 'Thanks, Mina!', nextNodeId: null },
          ],
        },
        gossip: {
          id: 'gossip',
          text: 'Alden says the Wishing Fountain in the center of the square grants a tiny blessing when you drop 10 gold in. And Bram\'s been tuning the windmill sails all morning!',
          emotion: 'happy',
          choices: [
            { id: 'c_back', label: 'Back', nextNodeId: 'greet' },
            { id: 'c_close', label: 'Good to know!', nextNodeId: null },
          ],
        },
      },
    },
    dlg_bram: {
      id: 'dlg_bram',
      title: 'Bram — Master Carpenter',
      entryNodeId: 'greet',
      nodes: {
        greet: {
          id: 'greet',
          text: 'Hey there, {{playerName}}! Good timber weather today. I\'m {{npcActivity}} over here in {{district}}.',
          emotion: 'warm',
          choices: [
            { id: 'c_chat', label: 'Chat freely with Bram (AI / Open Dialogue)', nextNodeId: null, actions: [{ type: 'open_llm_chat' }] },
            { id: 'c_lantern', label: 'Craft a Valley Lantern Post (20g)', nextNodeId: 'craft_done', condition: { type: 'gold_gte', value: 20 }, actions: [{ type: 'add_gold', value: -20 }, { type: 'give_item', key: 'lantern_kit', value: 1 }, { type: 'change_affinity', value: 1 }, { type: 'add_memory', value: 'Crafted a cedar lantern post for {{playerName}}.' }] },
            { id: 'c_windmill', label: 'How is the Whispering Windmill holding up?', nextNodeId: 'wm_info' },
            { id: 'c_bye', label: 'Keep up the great work!', nextNodeId: null },
          ],
        },
        craft_done: {
          id: 'craft_done',
          text: 'Solid cedar and brass! Select tool [6] to place lanterns anywhere in the valley, or open World Studio [Tab] to build whole new cottages.',
          emotion: 'happy',
          choices: [{ id: 'c_ok', label: 'Awesome, thanks Bram!', nextNodeId: null }],
        },
        wm_info: {
          id: 'wm_info',
          text: 'Smooth as butter! Built those oak gears myself. Stop by the Amberwood campfire after 6 PM if you want to swap stories.',
          emotion: 'warm',
          choices: [{ id: 'c_ok2', label: 'I\'ll be there!', nextNodeId: null }],
        },
      },
    },
    dlg_clover: {
      id: 'dlg_clover',
      title: 'Clover — Botanist & Seed Keeper',
      entryNodeId: 'greet',
      nodes: {
        greet: {
          id: 'greet',
          text: 'Oh, hello {{playerName}}! Look how bright the sprouts are today ({{weather}} sky!). Need seeds for Sunmeadow Homestead?',
          emotion: 'happy',
          choices: [
            { id: 'c_chat', label: 'Chat freely with Clover (AI / Open Dialogue)', nextNodeId: null, actions: [{ type: 'open_llm_chat' }] },
            { id: 'c_buy_turnip', label: 'Buy 5 Turnip Seeds (20g)', nextNodeId: 'sold', condition: { type: 'gold_gte', value: 20 }, actions: [{ type: 'add_gold', value: -20 }, { type: 'give_item', key: 'turnip_seed', value: 5 }, { type: 'change_affinity', value: 1 }] },
            { id: 'c_buy_straw', label: 'Buy 5 Strawberry Seeds (35g)', nextNodeId: 'sold', condition: { type: 'gold_gte', value: 35 }, actions: [{ type: 'add_gold', value: -35 }, { type: 'give_item', key: 'strawberry_seed', value: 5 }, { type: 'change_affinity', value: 1 }] },
            { id: 'c_buy_sun', label: 'Buy 5 Sunflower Seeds (30g)', nextNodeId: 'sold', condition: { type: 'gold_gte', value: 30 }, actions: [{ type: 'add_gold', value: -30 }, { type: 'give_item', key: 'sunflower_seed', value: 5 }, { type: 'change_affinity', value: 1 }] },
            { id: 'c_bye', label: 'Just admiring the greenhouse!', nextNodeId: null },
          ],
        },
        sold: {
          id: 'sold',
          text: 'Tucked right into your satchel! Remember: press [2] to till grass, [4] to plant (click the seed chip to switch varieties), and [3] to water.',
          emotion: 'excited',
          choices: [
            { id: 'c_more', label: 'Buy more seeds', nextNodeId: 'greet' },
            { id: 'c_done', label: 'Happy planting!', nextNodeId: null },
          ],
        },
      },
    },
    dlg_otis: {
      id: 'dlg_otis',
      title: 'Otis — Dockside Angler',
      entryNodeId: 'greet',
      nodes: {
        greet: {
          id: 'greet',
          text: 'Ahoy, {{playerName}}! The water in Driftwood Lake is crystal clear at {{time}}. Watch the ducks paddling near the lily pads!',
          emotion: 'warm',
          choices: [
            { id: 'c_chat', label: 'Chat freely with Otis (AI / Open Dialogue)', nextNodeId: null, actions: [{ type: 'open_llm_chat' }] },
            { id: 'c_fish', label: 'Any fishing tips?', nextNodeId: 'tips', actions: [{ type: 'change_affinity', value: 1 }] },
            { id: 'c_bye', label: 'Tight lines, Otis!', nextNodeId: null },
          ],
        },
        tips: {
          id: 'tips',
          text: 'Patience and a warm lantern at twilight! When the sky turns indigo around 7 PM, fireflies dance across the wooden pier.',
          emotion: 'happy',
          choices: [{ id: 'c_ok', label: 'Sounds peaceful.', nextNodeId: null }],
        },
      },
    },
    dlg_pippa: {
      id: 'dlg_pippa',
      title: 'Pippa — Meadow Rancher',
      entryNodeId: 'greet',
      nodes: {
        greet: {
          id: 'greet',
          text: 'Hiya {{playerName}}! Have you petted Daisy the cow or the hens in the pasture yet? Just walk up and press [E] — they love gentle pats!',
          emotion: 'excited',
          choices: [
            { id: 'c_chat', label: 'Chat freely with Pippa (AI / Open Dialogue)', nextNodeId: null, actions: [{ type: 'open_llm_chat' }] },
            { id: 'c_animals', label: 'How do the animals produce milk & eggs?', nextNodeId: 'anim_info' },
            { id: 'c_bye', label: 'I\'ll go say hi to them!', nextNodeId: null },
          ],
        },
        anim_info: {
          id: 'anim_info',
          text: 'Whenever you pet a happy cow or chicken, they\'ll gift you Fresh Milk or Farm Eggs! Drop them in your Shipping Bin for cozy profits.',
          emotion: 'happy',
          choices: [{ id: 'c_ok', label: 'Got it, thanks Pippa!', nextNodeId: null }],
        },
      },
    },
    dlg_alden: {
      id: 'dlg_alden',
      title: 'Alden — Town Archivist',
      entryNodeId: 'greet',
      nodes: {
        greet: {
          id: 'greet',
          text: 'Greetings, {{playerName}}. Welcome to {{district}}. I\'m cataloging today\'s events — currently {{npcActivity}}.',
          emotion: 'curious',
          choices: [
            { id: 'c_chat', label: 'Chat freely with Alden (AI / Open Dialogue)', nextNodeId: null, actions: [{ type: 'open_llm_chat' }] },
            { id: 'c_engine', label: 'Tell me about Sproutvale\'s World Studio', nextNodeId: 'studio_lore', actions: [{ type: 'change_affinity', value: 1 }] },
            { id: 'c_bye', label: 'See you at the Archive!', nextNodeId: null },
          ],
        },
        studio_lore: {
          id: 'studio_lore',
          text: 'Press [Tab] anytime to open the World Studio! You can paint new rivers, wire up Visual Scripts, inspect live Event Bus logs, connect your own LLM backend, or export the whole valley as a lightweight .sprout.json blueprint.',
          emotion: 'excited',
          choices: [{ id: 'c_ok', label: 'That\'s incredible!', nextNodeId: null }],
        },
      },
    },
  };
}

function buildVisualScripts(): VisualScriptGraph[] {
  return [
    {
      id: 'script_dusk_lanterns',
      name: 'Twilight Lantern Lighting',
      description: 'Automatically lights all valley lanterns & campfires at 18:00 and has Mina greet dusk.',
      enabled: true,
      nodes: [
        { id: 'n_dusk_trig', kind: 'on_hour_reached', category: 'trigger', label: 'When Hour Reaches 18:00', x: 30, y: 80, config: { hour: 18 } },
        { id: 'n_dusk_lit', kind: 'act_toggle_lights', category: 'action', label: 'Turn On Valley Lights', x: 270, y: 40, config: { lit: true } },
        { id: 'n_dusk_toast', kind: 'act_toast', category: 'action', label: 'Announce Twilight', x: 270, y: 140, config: { message: 'Twilight falls — village lanterns and campfires glow warmly.' } },
        { id: 'n_dusk_say', kind: 'act_npc_say', category: 'action', label: 'Mina Greets Evening', x: 510, y: 90, config: { npcId: 'mina', text: 'Look at the lanterns lighting up across the square!' } },
      ],
      edges: [
        { id: 'e_d1', fromNodeId: 'n_dusk_trig', toNodeId: 'n_dusk_lit' },
        { id: 'e_d2', fromNodeId: 'n_dusk_trig', toNodeId: 'n_dusk_toast' },
        { id: 'e_d3', fromNodeId: 'n_dusk_lit', toNodeId: 'n_dusk_say' },
      ],
    },
    {
      id: 'script_wishing_fountain',
      name: 'Wishing Fountain Blessing',
      description: 'Toss 10g into the square fountain to emit a valley blessing and inspire Alden.',
      enabled: true,
      nodes: [
        { id: 'n_wf_trig', kind: 'on_interact_object', category: 'trigger', label: 'Interact: Fountain', x: 30, y: 90, config: { objectType: 'fountain' } },
        { id: 'n_wf_cond', kind: 'cond_gold_gte', category: 'condition', label: 'If Gold >= 10', x: 240, y: 90, config: { amount: 10 } },
        { id: 'n_wf_pay', kind: 'act_add_gold', category: 'action', label: 'Spend 10 Gold', x: 450, y: 35, config: { amount: -10 } },
        { id: 'n_wf_toast', kind: 'act_toast', category: 'action', label: 'Blessing Toast', x: 450, y: 140, config: { message: 'Your coin shimmers in the fountain! A lucky breeze sweeps the square.' } },
        { id: 'n_wf_npc', kind: 'act_npc_say', category: 'action', label: 'Alden Celebrates', x: 670, y: 90, config: { npcId: 'alden', text: 'Did you feel that fountain breeze? Wonderful omen!' } },
      ],
      edges: [
        { id: 'e_w1', fromNodeId: 'n_wf_trig', toNodeId: 'n_wf_cond' },
        { id: 'e_w2', fromNodeId: 'n_wf_cond', toNodeId: 'n_wf_pay' },
        { id: 'e_w3', fromNodeId: 'n_wf_cond', toNodeId: 'n_wf_toast' },
        { id: 'e_w4', fromNodeId: 'n_wf_toast', toNodeId: 'n_wf_npc' },
      ],
    },
    {
      id: 'script_harvest_bonus',
      name: 'Fresh Harvest Bonus',
      description: 'Rewards +5g valley freshness bonus and triggers an event whenever a crop is harvested.',
      enabled: true,
      nodes: [
        { id: 'n_hb_trig', kind: 'on_crop_harvested', category: 'trigger', label: 'On Any Crop Harvested', x: 30, y: 80, config: { cropKind: '*' } },
        { id: 'n_hb_gold', kind: 'act_add_gold', category: 'action', label: 'Award +5 Gold Bonus', x: 280, y: 40, config: { amount: 5 } },
        { id: 'n_hb_evt', kind: 'act_emit_event', category: 'action', label: 'Emit Harvest Festival Ping', x: 280, y: 140, config: { eventType: 'valley:fresh_harvest', note: 'Organic Sproutvale harvest' } },
      ],
      edges: [
        { id: 'e_h1', fromNodeId: 'n_hb_trig', toNodeId: 'n_hb_gold' },
        { id: 'e_h2', fromNodeId: 'n_hb_trig', toNodeId: 'n_hb_evt' },
      ],
    },
    {
      id: 'script_shrine_llm',
      name: 'Forest Shrine AI Reaction',
      description: 'Interacting with the Amberwood Forest Shrine triggers an autonomous AI LLM hook for Alden.',
      enabled: true,
      nodes: [
        { id: 'n_sh_trig', kind: 'on_interact_object', category: 'trigger', label: 'Interact: Forest Shrine', x: 30, y: 80, config: { objectType: 'shrine' } },
        { id: 'n_sh_toast', kind: 'act_toast', category: 'action', label: 'Shrine Resonance', x: 270, y: 40, config: { message: 'The mossy shrine hums softly with woodland light.' } },
        { id: 'n_sh_llm', kind: 'act_llm_hook', category: 'action', label: 'Trigger Alden AI Hook', x: 270, y: 140, config: { npcId: 'alden', prompt: 'The player just touched the ancient Amberwood Forest Shrine!' } },
      ],
      edges: [
        { id: 'e_s1', fromNodeId: 'n_sh_trig', toNodeId: 'n_sh_toast' },
        { id: 'e_s2', fromNodeId: 'n_sh_trig', toNodeId: 'n_sh_llm' },
      ],
    },
  ];
}

export function createDefaultWorldDocument(): WorldDocument {
  const initialCrops: WorldDocument['initialCrops'] = [];
  // Starter farm plots in Sunmeadow Homestead (rows y: 33..38, x: 14..23)
  const kinds: Array<'turnip' | 'strawberry' | 'sunflower' | 'wheat' | 'pumpkin'> = [
    'turnip',
    'strawberry',
    'sunflower',
    'wheat',
    'pumpkin',
  ];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 8; col++) {
      if (col === 4 && row === 3) continue; // scarecrow spot
      const stage = (row + col) % 2 === 0 ? 4 : 2; // Half ready to harvest right away!
      initialCrops.push({
        x: 14 + col,
        y: 33 + row,
        kind: kinds[row % kinds.length],
        stage,
      });
    }
  }
  // Golden wheat fields by Whispering Windmill (x: 68..81, y: 18..22)
  for (let y = 18; y <= 21; y++) {
    for (let x = 68; x <= 79; x++) {
      if ((x + y) % 3 !== 0) {
        initialCrops.push({ x, y, kind: 'wheat', stage: 4 });
      }
    }
  }

  return {
    formatVersion: 'sprout-world-1.0',
    meta: {
      name: 'Sproutvale',
      author: 'Sproutvale Studio',
      description: 'A lush 96x72 Stardew-inspired cozy valley with 8 districts, autonomous AI-ready NPCs, and reactive visual scripts.',
      width: 96,
      height: 72,
      seed: 108,
      season: 'Spring',
    },
    districts: [
      { id: 'homestead', name: 'Sunmeadow Homestead', x: 4, y: 15, w: 28, h: 31, subtitle: 'Farm plots, orchard & animal pasture' },
      { id: 'forest', name: 'Amberwood Forest', x: 0, y: 0, w: 32, h: 15, subtitle: 'Ancient oaks, campfire & woodland shrine' },
      { id: 'bakery_row', name: 'Hearthstone Row', x: 32, y: 6, w: 22, h: 16, subtitle: 'Bakery café & botanical greenhouse' },
      { id: 'square', name: 'Willowbrook Square', x: 32, y: 22, w: 22, h: 24, subtitle: 'Cobblestone plaza, fountain & market stalls' },
      { id: 'windmill_hill', name: 'Whispering Windmill Hill', x: 60, y: 2, w: 35, h: 25, subtitle: 'Rotating windmill, wheat fields & workshop' },
      { id: 'archive', name: 'Archivist\'s Terrace', x: 60, y: 27, w: 35, h: 22, subtitle: 'Village library, bookshelves & quiet overlook' },
      { id: 'river', name: 'Crystal River', x: 52, y: 0, w: 10, h: 49, subtitle: 'Sparkling bridges & lily pads' },
      { id: 'lake', name: 'Driftwood Lake & Pier', x: 20, y: 46, w: 66, h: 26, subtitle: 'Fishing piers, sandy cove & swimming ducks' },
    ],
    terrainOps: [
      // Base sunlit meadow
      { op: 'rect', tile: 'grass', x: 0, y: 0, w: 96, h: 72 },
      // Lush forest floor & wildflower meadows
      { op: 'rect', tile: 'grass_lush', x: 1, y: 1, w: 30, h: 14 },
      { op: 'ellipse', tile: 'grass_flowers', cx: 22, cy: 46, rx: 10, ry: 5 },
      { op: 'ellipse', tile: 'grass_flowers', cx: 74, cy: 25, rx: 12, ry: 4 },
      { op: 'ellipse', tile: 'grass_flowers', cx: 43, cy: 22, rx: 10, ry: 3 },
      { op: 'ellipse', tile: 'grass_lush', cx: 11, cy: 19, rx: 6, ry: 4 },

      // Amberwood campfire clearing
      { op: 'ellipse', tile: 'dirt_path', cx: 22, cy: 9, rx: 4, ry: 3 },

      // Farm yard & tilled crop field
      { op: 'rect', tile: 'dirt_path', x: 16, y: 28, w: 10, h: 3 },
      { op: 'rect', tile: 'soil_tilled', x: 14, y: 33, w: 8, h: 5 },

      // Windmill wheat fields
      { op: 'rect', tile: 'soil_tilled', x: 68, y: 18, w: 12, h: 4 },

      // Village Square cobblestone plaza
      { op: 'rect', tile: 'cobble', x: 37, y: 27, w: 14, h: 13 },
      // Bakery & Greenhouse courtyard
      { op: 'rect', tile: 'dirt_path', x: 36, y: 16, w: 16, h: 5 },
      // Archivist's Stone Terrace
      { op: 'rect', tile: 'stone_floor', x: 67, y: 35, w: 13, h: 6 },

      // Main interconnected dirt roads
      { op: 'path', tile: 'dirt_path', width: 2, points: [[19, 30], [38, 30]] },
      { op: 'path', tile: 'dirt_path', width: 2, points: [[19, 28], [19, 10], [22, 10]] },
      { op: 'path', tile: 'dirt_path', width: 2, points: [[44, 27], [44, 17]] },
      { op: 'path', tile: 'dirt_path', width: 2, points: [[44, 17], [73, 17], [73, 13]] },
      { op: 'path', tile: 'dirt_path', width: 2, points: [[50, 33], [68, 33], [68, 37]] },
      { op: 'path', tile: 'dirt_path', width: 2, points: [[44, 40], [44, 51]] },
      { op: 'path', tile: 'dirt_path', width: 2, points: [[73, 17], [73, 31]] },

      // Crystal River winding North -> South into Driftwood Lake
      { op: 'river', tile: 'water', width: 5, points: [[58, 0], [57, 15], [55, 28], [56, 40], [54, 52]] },

      // Driftwood Lake sandy beach & vast water basin
      { op: 'ellipse', tile: 'sand', cx: 52, cy: 59, rx: 24, ry: 11 },
      { op: 'ellipse', tile: 'water', cx: 52, cy: 59, rx: 21, ry: 9 },

      // Wooden Bridges across Crystal River
      { op: 'rect', tile: 'bridge', x: 54, y: 16, w: 7, h: 3 },
      { op: 'rect', tile: 'bridge', x: 53, y: 32, w: 7, h: 3 },

      // Wooden Fishing Piers into Driftwood Lake
      { op: 'rect', tile: 'bridge', x: 46, y: 50, w: 3, h: 9 },
      { op: 'rect', tile: 'bridge', x: 34, y: 52, w: 3, h: 6 },
    ],
    tileOverrides: {},
    objects: buildTreesAndDecor(),
    initialCrops,
    animals: [
      { id: 'cow_daisy', kind: 'cow', name: 'Daisy', x: 10, y: 19, homeX: 11, homeY: 19, radius: 3 },
      { id: 'cow_clover', kind: 'cow', name: 'Buttercup', x: 13, y: 20, homeX: 11, homeY: 19, radius: 3 },
      { id: 'hen_pip', kind: 'chicken', name: 'Pip', x: 12, y: 18, homeX: 11, homeY: 19, radius: 3 },
      { id: 'hen_sunny', kind: 'chicken', name: 'Sunny', x: 9, y: 20, homeX: 11, homeY: 19, radius: 3 },
      { id: 'hen_muffin', kind: 'chicken', name: 'Muffin', x: 14, y: 18, homeX: 11, homeY: 19, radius: 3 },
      { id: 'duck_1', kind: 'duck', name: 'Puddles', x: 42, y: 58, homeX: 43, homeY: 58, radius: 5 },
      { id: 'duck_2', kind: 'duck', name: 'Quackers', x: 58, y: 59, homeX: 57, homeY: 59, radius: 5 },
    ],
    npcs: [
      {
        id: 'mina',
        name: 'Mina',
        role: 'Village Baker',
        bio: 'Runs Hearthstone Bakery and knows every warm recipe in Sproutvale.',
        personality: 'Warm, nurturing, cheerful, passionate about baking sourdough and berry tarts, loves welcoming neighbors.',
        favoriteItem: 'strawberry',
        voicePitch: 1.22,
        homeX: 39,
        homeY: 17,
        appearance: { skin: '#f6d2b0', hair: '#7c452d', shirt: '#d96e5b', pants: '#6d584b', hat: '#fff8ec', accent: '#f7ead2' },
        dialogueGraphId: 'dlg_mina',
        schedule: [
          { hour: 6, targetX: 41, targetY: 16, activity: 'Firing the Stone Bread Oven', interactObjectId: 'obj_bread_oven', ambientLine: 'Time to bake morning honey loaves!' },
          { hour: 10, targetX: 39, targetY: 19, activity: 'Greeting guests at the Bakery Café', interactObjectId: 'obj_cafe_1', ambientLine: 'Fresh scones and chamomile tea!' },
          { hour: 13, targetX: 42, targetY: 34, activity: 'Chatting by the Wishing Fountain', interactObjectId: 'obj_fountain', ambientLine: 'Willowbrook Square feels so lively today.' },
          { hour: 17, targetX: 38, targetY: 18, activity: 'Preparing evening pastries', interactObjectId: 'obj_bakery', ambientLine: 'Cinnamon rolls for twilight!' },
          { hour: 20, targetX: 40, targetY: 49, activity: 'Relaxing by the Lakeside Campfire', interactObjectId: 'obj_lake_fire', ambientLine: 'Nothing beats firelight by the water.' },
        ],
        initialMemories: ['Opened Hearthstone Bakery at sunrise with a fresh batch of honey loaves.'],
      },
      {
        id: 'bram',
        name: 'Bram',
        role: 'Master Carpenter',
        bio: 'Maintains the Whispering Windmill, bridges, and timber cottages.',
        personality: 'Grounded, dependable, dry sense of humor, proud of honest woodworking and helping new farmers.',
        favoriteItem: 'turnip',
        voicePitch: 0.78,
        homeX: 80,
        homeY: 15,
        appearance: { skin: '#ebc098', hair: '#4a3525', shirt: '#5e7e99', pants: '#4d3b2c', hat: '#b87c4b', accent: '#8e5a34' },
        dialogueGraphId: 'dlg_bram',
        schedule: [
          { hour: 6, targetX: 79, targetY: 15, activity: 'Sharpening tools at the Anvil', interactObjectId: 'obj_anvil', ambientLine: 'Good steel makes light work.' },
          { hour: 9, targetX: 73, targetY: 14, activity: 'Inspecting the Whispering Windmill', interactObjectId: 'obj_windmill', ambientLine: 'Sails are catching a fine east breeze.' },
          { hour: 13, targetX: 45, targetY: 36, activity: 'Checking timber at the Village Market', interactObjectId: 'obj_stall_1', ambientLine: 'Need any sturdy fencing built?' },
          { hour: 17, targetX: 23, targetY: 10, activity: 'Tending the Amberwood Campfire', interactObjectId: 'obj_forest_fire', ambientLine: 'Pine logs crackle best at dusk.' },
        ],
        initialMemories: ['Tightened the cedar braces on the Crystal River bridge.'],
      },
      {
        id: 'clover',
        name: 'Clover',
        role: 'Botanist & Seed Keeper',
        bio: 'Tends the glass greenhouse and trades rare valley seeds.',
        personality: 'Curious, gentle, enthusiastic about plants, soil health, pollinators, and seasonal blooms.',
        favoriteItem: 'sunflower',
        voicePitch: 1.32,
        homeX: 48,
        homeY: 18,
        appearance: { skin: '#f2c8a2', hair: '#3e6e44', shirt: '#6ba85a', pants: '#634d39', hat: '#e8c474', accent: '#a8d97c' },
        dialogueGraphId: 'dlg_clover',
        schedule: [
          { hour: 6, targetX: 48, targetY: 18, activity: 'Watering Greenhouse Herbs', interactObjectId: 'obj_greenhouse', ambientLine: 'Grow strong, little sprouts!' },
          { hour: 10, targetX: 48, targetY: 39, activity: 'Running the Seed Market Stall', interactObjectId: 'obj_stall_2', ambientLine: 'Fresh turnip & strawberry seeds!' },
          { hour: 15, targetX: 25, targetY: 35, activity: 'Admiring Sunmeadow Homestead Crops', ambientLine: 'Your soil looks wonderfully rich!' },
          { hour: 18, targetX: 47, targetY: 18, activity: 'Logging botanical notes', interactObjectId: 'obj_greenhouse', ambientLine: 'Evening dew is setting in.' },
        ],
        initialMemories: ['Cataloged three new wildflower hybrids near Sunmeadow.'],
      },
      {
        id: 'otis',
        name: 'Otis',
        role: 'Dockside Angler',
        bio: 'Spends peaceful hours casting lines off Driftwood Pier.',
        personality: 'Laid-back, poetic storyteller, patient, loves rivers, lake breezes, and village legends.',
        favoriteItem: 'pumpkin',
        voicePitch: 0.85,
        homeX: 47,
        homeY: 57,
        appearance: { skin: '#e6b892', hair: '#c9c4ba', shirt: '#4d7c94', pants: '#3b4a59', hat: '#d6a54b', accent: '#75a6bd' },
        dialogueGraphId: 'dlg_otis',
        schedule: [
          { hour: 6, targetX: 47, targetY: 57, activity: 'Fishing off Driftwood Pier', interactObjectId: 'obj_boat', ambientLine: 'Easy now... big trout beneath the lilies.' },
          { hour: 12, targetX: 41, targetY: 19, activity: 'Grabbing lunch at Hearthstone Bakery', interactObjectId: 'obj_cafe_2', ambientLine: 'Mina\'s soup warms an angler right up.' },
          { hour: 15, targetX: 46, targetY: 55, activity: 'Watching ducks on Driftwood Lake', interactObjectId: 'obj_boat', ambientLine: 'Look at Puddles showing off!' },
          { hour: 19, targetX: 41, targetY: 50, activity: 'Stargazing by the Lakeside Campfire', interactObjectId: 'obj_lake_fire', ambientLine: 'Fireflies love the warm reeds.' },
        ],
        initialMemories: ['Spotted a shimmering golden carp leap near the eastern lily pads.'],
      },
      {
        id: 'pippa',
        name: 'Pippa',
        role: 'Meadow Rancher',
        bio: 'Cares for Sproutvale\'s cows, hens, and pasture orchards.',
        personality: 'Upbeat, affectionate toward animals, energetic, always full of practical farm advice.',
        favoriteItem: 'apple',
        voicePitch: 1.28,
        homeX: 16,
        homeY: 22,
        appearance: { skin: '#f5cfa8', hair: '#d4843d', shirt: '#e6a84c', pants: '#586e91', hat: '#c9684f', accent: '#f7e4b5' },
        dialogueGraphId: 'dlg_pippa',
        schedule: [
          { hour: 6, targetX: 12, targetY: 23, activity: 'Checking Daisy & the Hens', ambientLine: 'Morning, Daisy! Morning, little hens!' },
          { hour: 11, targetX: 40, targetY: 36, activity: 'Trading fresh eggs at the Plaza', interactObjectId: 'obj_stall_1', ambientLine: 'Farm-fresh eggs and sweet cream!' },
          { hour: 15, targetX: 69, targetY: 15, activity: 'Stacking golden hay by the Windmill', ambientLine: 'Softest hay in the whole valley.' },
          { hour: 18, targetX: 16, targetY: 23, activity: 'Tucking the pasture animals in', ambientLine: 'Sleep tight, everyone!' },
        ],
        initialMemories: ['Collected five warm speckled eggs from Pip and Sunny.'],
      },
      {
        id: 'alden',
        name: 'Alden',
        role: 'Town Archivist',
        bio: 'Curates the Sproutvale Library and documents village history.',
        personality: 'Thoughtful, articulate, fascinated by folklore, architecture, and how systems interconnect.',
        favoriteItem: 'honey_loaf',
        voicePitch: 0.94,
        homeX: 73,
        homeY: 36,
        appearance: { skin: '#efd0b4', hair: '#564d5e', shirt: '#5b517a', pants: '#3b3747', accent: '#e0c68b' },
        dialogueGraphId: 'dlg_alden',
        schedule: [
          { hour: 6, targetX: 70, targetY: 36, activity: 'Organizing Valley Almanacs', interactObjectId: 'obj_bookshelf_1', ambientLine: 'Let\'s note today\'s weather in the ledger.' },
          { hour: 10, targetX: 40, targetY: 29, activity: 'Posting updates on the Notice Board', interactObjectId: 'obj_bulletin', ambientLine: 'Fresh announcements for the square!' },
          { hour: 14, targetX: 45, targetY: 33, activity: 'Observing the Wishing Fountain', interactObjectId: 'obj_fountain', ambientLine: 'Every ripple tells a story.' },
          { hour: 17, targetX: 75, targetY: 38, activity: 'Reading on the Archivist\'s Terrace', interactObjectId: 'obj_lib_bench_2', ambientLine: 'Golden hour is the best reading light.' },
        ],
        initialMemories: ['Pinned the Spring Welcome Charter to the Willowbrook Notice Board.'],
      },
    ],
    dialogues: buildDialogues(),
    scripts: buildVisualScripts(),
  };
}

// Compile declarative WorldDocument into a fast 2D tile grid + crop map
export function compileWorldTerrain(doc: WorldDocument): {
  tiles: TileType[][];
  crops: Map<string, CropInstance>;
} {
  const { width, height } = doc.meta;
  const tiles: TileType[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 'grass' as TileType)
  );

  const setSafe = (x: number, y: number, tile: TileType) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix >= 0 && iy >= 0 && ix < width && iy < height) {
      tiles[iy][ix] = tile;
    }
  };

  for (const op of doc.terrainOps) {
    if (op.op === 'rect') {
      const x0 = op.x ?? 0;
      const y0 = op.y ?? 0;
      const w = op.w ?? 1;
      const h = op.h ?? 1;
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          setSafe(x, y, op.tile);
        }
      }
    } else if (op.op === 'ellipse') {
      const cx = op.cx ?? 0;
      const cy = op.cy ?? 0;
      const rx = Math.max(1, op.rx ?? 2);
      const ry = Math.max(1, op.ry ?? 2);
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x - cx) / rx;
          const dy = (y - cy) / ry;
          if (dx * dx + dy * dy <= 1) {
            setSafe(x, y, op.tile);
          }
        }
      }
    } else if (op.op === 'path' || op.op === 'river') {
      const pts = op.points || [];
      const half = Math.max(0, Math.floor((op.width ?? 2) / 2));
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1) * 2;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const px = x1 + (x2 - x1) * t;
          const py = y1 + (y2 - y1) * t;
          for (let dy = -half; dy <= half; dy++) {
            for (let dx = -half; dx <= half; dx++) {
              if (op.op === 'river' && dx * dx + dy * dy > half * half + 1) continue;
              setSafe(px + dx, py + dy, op.tile);
            }
          }
        }
      }
    } else if (op.op === 'tile' && op.x !== undefined && op.y !== undefined) {
      setSafe(op.x, op.y, op.tile);
    }
  }

  // Deterministic subtle natural meadow flowers/lush patches so the huge world feels alive
  let s = doc.meta.seed || 42;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] === 'grass') {
        const r = rand();
        if (r < 0.055) tiles[y][x] = 'grass_flowers';
        else if (r < 0.16) tiles[y][x] = 'grass_lush';
      }
    }
  }

  // Apply explicit pixel-exact tile overrides last (from Studio Painter or AI edits)
  for (const [coord, tile] of Object.entries(doc.tileOverrides || {})) {
    const [xs, ys] = coord.split(',');
    const x = Number(xs);
    const y = Number(ys);
    if (!Number.isNaN(x) && !Number.isNaN(y)) {
      setSafe(x, y, tile);
    }
  }

  const crops = new Map<string, CropInstance>();
  for (const c of doc.initialCrops || []) {
    const key = `${c.x},${c.y}`;
    if (tiles[c.y]?.[c.x] === 'soil_tilled' || tiles[c.y]?.[c.x] === 'soil_watered') {
      crops.set(key, {
        x: c.x,
        y: c.y,
        kind: c.kind,
        stage: c.stage,
        watered: false,
        growthProgress: 0,
      });
    }
  }

  return { tiles, crops };
}
