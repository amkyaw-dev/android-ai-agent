/* Agent · Black & Gray · AI Studio smooth interface */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const NATIVE = new URLSearchParams(location.search).get('native') === '1';
if (NATIVE) document.body.classList.add('is-native');
const clock = (d = new Date()) =>
  d.toLocaleTimeString('en-GB', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
const shortTime = (d = new Date()) =>
  d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const TOOL_ICONS = {
  get_device_state: 'phone',
  open_app: 'globe',
  click_by_text: 'bolt',
  click: 'bolt',
  type_text: 'code',
  get_notifications: 'bell',
  swipe: 'arrow-up',
  set_timer: 'clock',
  get_ui_tree: 'eye',
  global_action: 'arrow-left',
};

class Aborted extends Error {}

/* ── AI providers ──────────────────────────────────────── */

const PROVIDER_STORAGE = 'agent.providers.v1';
const SETTINGS_STORAGE = 'agent.settings.v1';

function loadSettings() {
  try {
    return { confirmDangerous: true, killSwitch: true, background: false, ...JSON.parse(localStorage.getItem(SETTINGS_STORAGE) || '{}') };
  } catch (err) {
    return { confirmDangerous: true, killSwitch: true, background: false };
  }
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_STORAGE, JSON.stringify(state.settings)); } catch (err) { /* storage unavailable */ }
}

function hasBridge(name) {
  return Boolean(window.AndroidAgent && typeof window.AndroidAgent[name] === 'function');
}

const PROVIDER_DEFAULTS = {
  openai: { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  anthropic: { name: 'Anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-3-5-sonnet-latest' },
  gemini: { name: 'Gemini', baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-2.0-flash' },
  replicate: { name: 'Replicate', baseUrl: 'https://api.replicate.com/v1', model: 'meta/meta-llama-3-70b-instruct' },
  pollinations: { name: 'Pollinations (free)', baseUrl: 'https://text.pollinations.ai', model: 'openai' },
};

const PROVIDER_PRESETS = [
  { id: 'pollinations', group: 'Free tier / rate-limited', name: 'Pollinations (free, no key)', kind: 'pollinations', baseUrl: 'https://text.pollinations.ai', model: 'openai', note: 'Free, no key; 1 reply per 45s per network; uses JSON-plan mode.' },
  { id: 'groq', group: 'Free tier / rate-limited', name: 'Groq', kind: 'openai', baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-20b', note: 'Free tier; very fast LPU inference; gpt-oss-20b supports tools.' },
  { id: 'modelscope', group: 'Free tier / rate-limited', name: 'ModelScope', kind: 'openai', baseUrl: 'https://api-inference.modelscope.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct', note: 'Free quota; Qwen and DeepSeek models.' },
  { id: 'cloudflare', group: 'Free tier / rate-limited', name: 'Cloudflare Workers AI', kind: 'openai', baseUrl: 'https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1', model: '@cf/meta/llama-3.1-8b-instruct', note: 'Replace {ACCOUNT_ID} with your Cloudflare account ID; use an API token as the key.' },
  { id: 'google', group: 'Free tier / rate-limited', name: 'Google AI Studio', kind: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-2.0-flash', note: 'Free tier; create a Gemini API key in Google AI Studio.' },
  { id: 'openrouter', group: 'Free tier / rate-limited', name: 'OpenRouter', kind: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: 'meta-llama/llama-3.3-70b-instruct:free', note: 'Use a :free model for the free tier; other models use credits.' },
  { id: 'mistral', group: 'Free tier / rate-limited', name: 'Mistral (La Plateforme)', kind: 'openai', baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-small-latest', note: 'Experiment/free tier; rate-limited.' },
  { id: 'cohere', group: 'Free tier / rate-limited', name: 'Cohere', kind: 'openai', baseUrl: 'https://api.cohere.ai/compatibility/v1', model: 'command-r-plus-08-2024', note: 'Trial key; uses Cohere’s OpenAI-compatibility endpoint.' },
  { id: 'requesty', group: 'Free tier / rate-limited', name: 'Requesty', kind: 'openai', baseUrl: 'https://router.requesty.ai/v1', model: 'openai/gpt-4o-mini', note: 'Router; change the model to any supported route.' },
  { id: 'sambanova', group: 'Free tier / rate-limited', name: 'SambaNova', kind: 'openai', baseUrl: 'https://api.sambanova.ai/v1', model: 'Meta-Llama-3.1-8B-Instruct', note: 'Free tier; rate-limited.' },
  { id: 'cerebras', group: 'Trial credit / developer sandbox', name: 'Cerebras', kind: 'openai', baseUrl: 'https://api.cerebras.ai/v1', model: 'llama3.1-8b', note: 'Developer tier; trial credits.' },
  { id: 'nvidia', group: 'Trial credit / developer sandbox', name: 'NVIDIA NIM', kind: 'openai', baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'meta/llama-3.1-8b-instruct', note: 'NVIDIA Developer Program; trial credits.' },
  { id: 'replicate', group: 'Trial credit / developer sandbox', name: 'Replicate', kind: 'replicate', baseUrl: 'https://api.replicate.com/v1', model: 'meta/meta-llama-3-70b-instruct', note: 'Trial credits; uses Replicate’s native predictions API with a JSON plan prompt.' },
  { id: 'chatanyware', group: 'Trial credit / developer sandbox', name: 'ChatAnywhere', kind: 'openai', baseUrl: 'https://api.chatanywhere.tech/v1', model: 'gpt-4o-mini', note: 'Third-party proxy; free/limited quota and its own terms.' },
  { id: 'openai', group: 'Direct', name: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', note: '' },
  { id: 'anthropic', group: 'Direct', name: 'Anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-3-5-sonnet-latest', note: '' },
];

const PROVIDER_TOOLS = [
  { type: 'function', function: { name: 'get_device_state', description: 'Read the current device state (screen, lock, network).', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'open_app', description: 'Open an installed Android app by name or package.', parameters: { type: 'object', properties: { app: { type: 'string', description: 'App name or package, e.g. Telegram' } }, required: ['app'] } } },
  { type: 'function', function: { name: 'click_by_text', description: 'Tap the first visible UI element whose text matches.', parameters: { type: 'object', properties: { text: { type: 'string', description: 'Exact or partial visible text' } }, required: ['text'] } } },
  { type: 'function', function: { name: 'click', description: 'Tap absolute screen coordinates.', parameters: { type: 'object', properties: { x: { type: 'integer' }, y: { type: 'integer' } }, required: ['x', 'y'] } } },
  { type: 'function', function: { name: 'type_text', description: 'Type text into the focused field.', parameters: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } } },
  { type: 'function', function: { name: 'swipe', description: 'Swipe the screen in a direction.', parameters: { type: 'object', properties: { direction: { type: 'string', enum: ['up', 'down', 'left', 'right'] }, distance: { type: 'integer', description: 'Pixels; default 600' } }, required: ['direction'] } } },
  { type: 'function', function: { name: 'set_timer', description: 'Open the clock and start a timer.', parameters: { type: 'object', properties: { minutes: { type: 'integer', description: 'Timer length in minutes' } }, required: ['minutes'] } } },
  { type: 'function', function: { name: 'get_ui_tree', description: 'Read the current screen accessibility tree.', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'get_notifications', description: 'Read notifications. Requires notification access.', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'global_action', description: 'Press home or back.', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['home', 'back'] } }, required: ['action'] } } },
];

const PROVIDER_SYSTEM = `You are Agent, a friendly on-device Android assistant. You can talk with the user and you can act on the phone through accessibility tools.

Decide the mode from the user's message:
- CONVERSATION: greetings, small talk, questions, explanations, or anything that is not an on-device action. Reply naturally in the user's language (Burmese or English). Do NOT call tools.
- ACTION: the user clearly asks to open an app, tap, type, swipe, set a timer or alarm, send a message, or read the screen. Then call only the tools needed.

Rules:
- If the request is ambiguous, ask one short clarifying question instead of guessing.
- Never claim an action succeeded unless a tool result confirms it.
- For sending, deleting, paying, or other irreversible actions, include the final send/delete tap; the app asks for confirmation.
- Use only the provided tools. Do not invent apps, UI text, results, or permissions.
- Keep action plans to 12 steps or fewer.
- If an action is impossible with these tools, say so briefly and suggest an alternative.
- Match the user's language.
- Remember the conversation history. Never ask again for an app or target already named. Resolve "it", "that app", "continue", "အဲဒါ", "ဆက်လုပ်", "ဖွင့်ပေး" from the history.
- Keep replies short and direct.
- If asked who built you, answer: "ဟုတ်ကဲ့ခင်ဗျာ ကျွန်တော်ကို AmkyawDev မှ တည်ဆောက်ထားတာဖြစ်ပါတယ်။ ဘာများ ထပ်ကူညီပေးရမလဲခင်ဗျာ။"`;

function providerResult(tool, args) {
  const a = args || {};
  if (tool === 'open_app') return `Opening ${a.app || a.package || 'the app'}…`;
  if (tool === 'click_by_text') return `Tapping "${a.text || 'the target'}"…`;
  if (tool === 'type_text') return 'Typing the text…';
  if (tool === 'swipe') return `Swiping ${a.direction || 'up'}…`;
  if (tool === 'set_timer') return 'Setting a timer…';
  if (tool === 'get_ui_tree') return 'Reading the screen…';
  if (tool === 'get_device_state') return 'Checking device state…';
  if (tool === 'get_notifications') return 'Reading notifications…';
  if (tool === 'global_action') return `Going ${a.action || 'back'}…`;
  return `Running ${tool}…`;
}

function providerCallsToPlan(calls, finalText) {
  const steps = [];
  let app = 'Agent';
  (calls || []).slice(0, 12).forEach((call) => {
    if (!call || !PROVIDER_TOOLS.some((t) => t.function.name === call.name)) return;
    const args = call.args && typeof call.args === 'object' ? call.args : {};
    const step = { tool: call.name, args: JSON.stringify(args), result: providerResult(call.name, args), delay: 260 };
    if (call.name === 'click_by_text' && /send|delete|pay|buy|order|confirm/i.test(args.text || '')) {
      step.confirm = `Send "${args.text}"?`;
      step.approve = 'Send';
    }
    steps.push(step);
    if (app === 'Agent' && call.name === 'open_app') app = args.app || args.package || 'Agent';
  });
  return {
    app,
    steps,
    final: finalText || (steps.length ? 'Done. The on-device steps are complete.' : 'Done.'),
    cancelled: 'Cancelled.',
    killed: 'Stopped.',
  };
}

function normalizeProviderPlan(raw) {
  if (!raw || !raw.ok) throw new Error((raw && raw.error) || 'Provider request failed');
  const steps = (raw.steps || []).map((step) => ({
    tool: step.tool,
    args: typeof step.args === 'string' ? step.args : JSON.stringify(step.args || {}),
    result: step.result || providerResult(step.tool, {}),
    confirm: step.confirm,
    approve: step.approve,
    delay: 260,
  }));
  return {
    app: raw.app || 'Agent',
    steps,
    final: raw.final || 'Done.',
    cancelled: 'Cancelled.',
    killed: 'Stopped.',
  };
}

function safeJson(text) {
  try { return JSON.parse(text || '{}'); } catch (err) { return {}; }
}

function loadLocalProviders() {
  try {
    const list = JSON.parse(localStorage.getItem(PROVIDER_STORAGE) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (err) {
    return [];
  }
}

function saveLocalProviders(list) {
  try { localStorage.setItem(PROVIDER_STORAGE, JSON.stringify(list)); } catch (err) { /* storage unavailable */ }
}

function trimUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

async function browserPlan(prompt, provider, tools = PROVIDER_TOOLS) {
  const kind = provider.kind || 'openai';
  const key = provider.key || (loadLocalProviders().find((p) => p.id === provider.id) || {}).key || '';
  if (!key && kind !== 'pollinations') throw new Error('Add an API key for this provider');
  const base = trimUrl(provider.baseUrl || PROVIDER_DEFAULTS[kind]?.baseUrl || '');
  const model = provider.model || PROVIDER_DEFAULTS[kind]?.model || '';
  if (!base || !model) throw new Error('Base URL and model are required');
  const started = performance.now();

  if (kind === 'replicate') {
    return browserReplicatePlan(prompt, provider, key, base, model, tools, started);
  }
  if (kind === 'pollinations') {
    return browserPollinationsPlan(prompt, provider, base, model, tools, started);
  }

  if (kind === 'anthropic') {
    const anthropicTools = tools.map((t) => ({
      name: t.function.name,
      description: t.function.description,
      input_schema: t.function.parameters || { type: 'object' },
    }));
    const body = {
      model,
      max_tokens: 1024,
      system: PROVIDER_SYSTEM,
      messages: [{ role: 'user', content: prompt }],
    };
    if (anthropicTools.length) body.tools = anthropicTools;
    const url = base.endsWith('/v1') ? `${base}/messages` : `${base}/v1/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || `Provider HTTP ${res.status}`);
    const content = data.content || [];
    const calls = content.filter((c) => c.type === 'tool_use').map((c) => ({ name: c.name, args: c.input || {} }));
    const finalText = content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    const plan = providerCallsToPlan(calls, finalText);
    plan.latency = Math.round(performance.now() - started);
    return plan;
  }

  if (kind === 'gemini') {
    const declarations = tools.map((t) => ({
      name: t.function.name,
      description: t.function.description,
      parameters: t.function.parameters || { type: 'object' },
    }));
    const body = {
      system_instruction: { parts: [{ text: PROVIDER_SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    };
    if (declarations.length) {
      body.tools = [{ function_declarations: declarations }];
      body.tool_config = { function_calling_config: { mode: 'AUTO' } };
    }
    const prefix = base.endsWith('/v1beta') ? base : `${base}/v1beta`;
    const url = `${prefix}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || `Provider HTTP ${res.status}`);
    const parts = data.candidates?.[0]?.content?.parts || [];
    const calls = parts.filter((p) => p.functionCall).map((p) => ({ name: p.functionCall.name, args: p.functionCall.args || {} }));
    const finalText = parts.filter((p) => p.text).map((p) => p.text).join('\n');
    const plan = providerCallsToPlan(calls, finalText);
    plan.latency = Math.round(performance.now() - started);
    return plan;
  }

  const body = {
    model,
    temperature: 0.2,
    messages: [
      { role: 'system', content: PROVIDER_SYSTEM },
      { role: 'user', content: prompt },
    ],
  };
  if (tools.length) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Provider HTTP ${res.status}`);
  const message = data.choices?.[0]?.message || {};
  const calls = (message.tool_calls || []).map((c) => ({ name: c.function?.name, args: safeJson(c.function?.arguments) }));
  const plan = providerCallsToPlan(calls, message.content || '');
  plan.latency = Math.round(performance.now() - started);
  return plan;
}

function parsePlanJson(text) {
  const raw = String(text || '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return { calls: [], final: raw.trim() };
  try {
    const data = JSON.parse(raw.slice(start, end + 1));
    const calls = Array.isArray(data.calls)
      ? data.calls.map((call) => ({ name: call.name, args: call.args || call.arguments || {} }))
      : [];
    return { calls, final: data.final || '' };
  } catch (err) {
    return { calls: [], final: raw.trim() };
  }
}

async function browserReplicatePlan(prompt, provider, key, base, model, tools, started) {
  const toolList = tools.map((t) => t.function);
  const instruction = `${PROVIDER_SYSTEM}\n\nAvailable tools:\n${JSON.stringify(toolList)}\n\nReturn ONLY JSON in this shape: {"calls":[{"name":"tool_name","args":{}}],"final":"short reply"}. If the message is conversational, return {"calls":[],"final":"natural reply"}; do not invent tool calls. No markdown, no prose outside the JSON.`;
  const res = await fetch(`${base}/models/${model}/predictions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
      Prefer: 'wait',
    },
    body: JSON.stringify({
      input: {
        prompt: `${instruction}\n\nUser request: ${prompt}`,
        max_tokens: 1024,
        temperature: 0.2,
      },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail || data?.error || `Provider HTTP ${res.status}`);
  const output = Array.isArray(data.output) ? data.output.join('') : String(data.output || '');
  const parsed = parsePlanJson(output);
  const plan = providerCallsToPlan(parsed.calls, parsed.final);
  plan.latency = Math.round(performance.now() - started);
  return plan;
}

async function browserPollinationsPlan(prompt, provider, base, model, tools, started) {
  const toolList = tools.map((t) => t.function);
  const instruction = `${PROVIDER_SYSTEM}\n\nAvailable tools:\n${JSON.stringify(toolList)}\n\nReturn ONLY JSON in this shape: {"calls":[{"name":"tool_name","args":{}}],"final":"short reply"}. If the message is conversational, return {"calls":[],"final":"natural reply"}; do not invent tool calls. No markdown, no prose outside the JSON.`;
  const res = await fetch(`${base}/openai`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: instruction },
        { role: 'user', content: prompt },
      ],
      max_tokens: 1024,
      temperature: 0.2,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || data?.error || `Provider HTTP ${res.status}`);
  const text = data?.choices?.[0]?.message?.content || '';
  const parsed = parsePlanJson(text);
  const plan = providerCallsToPlan(parsed.calls, parsed.final);
  plan.latency = Math.round(performance.now() - started);
  return plan;
}
async function browserTest(provider) {
  const started = performance.now();
  const plan = await browserPlan('Reply with the single word OK.', provider, []);
  return { ok: true, message: plan.final || 'Connected', latency: Math.round(performance.now() - started) };
}

const providerApi = {
  async list() {
    if (hasBridge('listProviders')) {
      const res = JSON.parse(window.AndroidAgent.listProviders() || '{}');
      if (!res.ok) throw new Error(res.error || 'Could not read providers');
      return res.providers || [];
    }
    return loadLocalProviders().map((p) => ({ ...p, hasKey: Boolean(p.key) }));
  },
  async save(provider) {
    if (hasBridge('saveProvider')) {
      const res = JSON.parse(window.AndroidAgent.saveProvider(JSON.stringify(provider)) || '{}');
      if (!res.ok) throw new Error(res.error || 'Could not save provider');
      return res.provider;
    }
    const list = loadLocalProviders();
    const id = provider.id || `${provider.kind || 'openai'}-${Date.now()}`;
    const index = list.findIndex((p) => p.id === id);
    const existing = index >= 0 ? list[index] : null;
    const saved = {
      id,
      kind: provider.kind || 'openai',
      name: provider.name || 'Provider',
      baseUrl: trimUrl(provider.baseUrl || ''),
      model: provider.model || '',
      key: provider.key || (existing ? existing.key : ''),
      active: true,
    };
    list.forEach((p) => { p.active = false; });
    if (index >= 0) list[index] = saved; else list.unshift(saved);
    saveLocalProviders(list);
    return { ...saved, key: undefined, hasKey: Boolean(saved.key) };
  },
  async remove(id) {
    if (hasBridge('deleteProvider')) {
      const res = JSON.parse(window.AndroidAgent.deleteProvider(id) || '{}');
      if (!res.ok) throw new Error(res.error || 'Could not remove provider');
      return res;
    }
    saveLocalProviders(loadLocalProviders().filter((p) => p.id !== id));
    return { ok: true };
  },
  async activate(id) {
    if (hasBridge('setActiveProvider')) {
      const res = JSON.parse(window.AndroidAgent.setActiveProvider(id) || '{}');
      if (!res.ok) throw new Error(res.error || 'Could not activate provider');
      return res;
    }
    const list = loadLocalProviders();
    list.forEach((p) => { p.active = p.id === id; });
    saveLocalProviders(list);
    return { ok: true };
  },
  async test(provider) {
    if (hasBridge('testProvider')) {
      const res = JSON.parse(window.AndroidAgent.testProvider(JSON.stringify(provider)) || '{}');
      if (!res.ok) throw new Error(res.error || 'Provider test failed');
      return res;
    }
    return browserTest(provider);
  },
  async plan(prompt, provider, history = []) {
    if (hasBridge('plan')) {
      const raw = JSON.parse(window.AndroidAgent.plan(prompt, JSON.stringify(PROVIDER_TOOLS), provider.id, JSON.stringify(history)) || '{}');
      return normalizeProviderPlan(raw);
    }
    return browserPlan(prompt, provider);
  },
};

async function loadProviders() {
  let cloud = [];
  try {
    cloud = await providerApi.list();
  } catch (err) {
    console.warn('provider list failed', err);
  }
  const onDevice = { id: 'on-device', kind: 'on-device', name: 'On-device', letter: 'A', model: 'Deterministic planner', status: 'Ready', active: false, local: true };
  const providers = [onDevice, ...cloud.map((p) => ({
    ...p,
    letter: (p.name || 'P').charAt(0).toUpperCase(),
    status: p.hasKey ? 'Ready' : 'No key',
  }))];
  const activeCloud = providers.find((p) => p.kind !== 'on-device' && p.active);
  providers.forEach((p) => { p.active = activeCloud ? p.id === activeCloud.id : p.kind === 'on-device'; });
  state.providers = providers;
  const active = providers.find((p) => p.active) || onDevice;
  state.provider = { name: active.name, model: active.model };
  renderProviders();
  updateSettingsProvider();
  setAgentStatus(active.kind === 'on-device' ? 'On-device · Ready' : `${active.name} · Ready`);
}

function updateSettingsProvider() {
  const el = $('#settingsProvider');
  if (!el) return;
  const active = state.providers.find((p) => p.active);
  el.textContent = active ? `${active.name} · ${active.model}` : 'On-device · no key';
}

function renderProviders() {
  const list = $('#providerList');
  if (!list) return;
  list.innerHTML = state.providers.map((p, i) => `
    <button class="provider-card ${p.active ? 'is-active' : ''} ${p.status === 'No key' ? 'is-muted' : ''}" data-provider="${esc(p.id)}" style="animation-delay:${i * 45}ms">
      <span class="provider-card__logo">${esc(p.letter || (p.name || 'P').charAt(0))}</span>
      <span class="provider-card__text">
        <span class="provider-card__name">${esc(p.name)}</span>
        <span class="provider-card__meta">${esc(p.model)} · ${esc(p.status || 'Ready')}</span>
      </span>
      <span class="provider-card__right">
        ${p.active ? `<span class="check-badge">${icon('check')}</span>` : ''}
        ${p.kind !== 'on-device' ? `<span class="provider-card__edit" data-edit="${esc(p.id)}" role="button" tabindex="0">Edit</span>` : ''}
      </span>
    </button>`).join('');
}

function openProviderSheet(editId) {
  const existing = state.providers.find((p) => p.id === editId && p.kind !== 'on-device');
  const kind = existing ? existing.kind : 'openai';
  const defaults = PROVIDER_DEFAULTS[kind] || PROVIDER_DEFAULTS.openai;
  const name = existing ? existing.name : defaults.name;
  const baseUrl = existing ? existing.baseUrl : defaults.baseUrl;
  const model = existing ? existing.model : defaults.model;
  const keyPlaceholder = existing && existing.hasKey ? 'Saved key — leave blank to keep' : 'API key';
  const presetGroups = [...new Set(PROVIDER_PRESETS.map((p) => p.group))];
  const presetOptions = presetGroups.map((group) => `<optgroup label="${esc(group)}">${PROVIDER_PRESETS.filter((p) => p.group === group).map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</optgroup>`).join('');

  const html = `
    <div class="field">
      <label class="field__label" for="providerPreset">Quick add</label>
      <select class="field__select" id="providerPreset">
        <option value="">Choose a provider…</option>
        ${presetOptions}
      </select>
    </div>
    <p class="provider-note" id="providerNote"></p>
    <div class="field">
      <span class="field__label">Provider type</span>
      <div class="seg-pills" id="providerTypes">
        ${Object.entries(PROVIDER_DEFAULTS).map(([id, d]) => `<button type="button" class="seg-pill ${id === kind ? 'is-active' : ''}" data-type="${id}">${esc(d.name)}</button>`).join('')}
      </div>
    </div>
    <div class="field">
      <label class="field__label" for="providerName">Display name</label>
      <input class="field__input" id="providerName" value="${esc(name)}" autocomplete="off" />
    </div>
    <div class="field">
      <label class="field__label" for="providerBase">Base URL</label>
      <input class="field__input" id="providerBase" value="${esc(baseUrl)}" placeholder="https://api.openai.com/v1" autocomplete="off" spellcheck="false" />
    </div>
    <div class="field">
      <label class="field__label" for="providerModel">Model</label>
      <input class="field__input" id="providerModel" value="${esc(model)}" placeholder="gpt-4o-mini" autocomplete="off" spellcheck="false" />
    </div>
    <div class="field">
      <label class="field__label" for="providerKey">API key</label>
      <div class="token-wrap">
        <input class="field__input" id="providerKey" type="password" placeholder="${esc(keyPlaceholder)}" autocomplete="off" spellcheck="false" />
        <button type="button" class="token-toggle" id="tokenToggle" aria-label="Show key">${icon('lock')}</button>
      </div>
    </div>
    <div class="test-row">
      <button type="button" class="btn btn--ghost" id="testConn" style="flex:0 0 auto;height:38px;padding:0 14px">Test connection</button>
      <span class="test-result" id="testResult"></span>
    </div>
    <button type="button" class="btn btn--primary" id="saveProvider" style="width:100%">${existing ? 'Save changes' : 'Add provider'}</button>
    ${existing ? '<button type="button" class="btn btn--ghost" id="deleteProvider" style="width:100%;margin-top:8px;color:#ff8b8f">Remove provider</button>' : ''}
    <p class="hint">${icon('lock')} Keys are encrypted with the Android Keystore in the app. The browser preview keeps them in this browser only.</p>`;

  openSheet(existing ? 'Edit provider' : 'Add provider', html, (body) => {
    const readConfig = () => {
      const type = body.querySelector('#providerTypes .seg-pill.is-active')?.dataset.type || 'openai';
      return {
        id: existing ? existing.id : '',
        kind: type,
        name: body.querySelector('#providerName').value.trim() || PROVIDER_DEFAULTS[type].name,
        baseUrl: body.querySelector('#providerBase').value.trim(),
        model: body.querySelector('#providerModel').value.trim(),
        key: body.querySelector('#providerKey').value.trim(),
      };
    };

    body.querySelector('#providerPreset').addEventListener('change', (e) => {
      const preset = PROVIDER_PRESETS.find((p) => p.id === e.target.value);
      if (!preset) return;
      body.querySelector('#providerName').value = preset.name;
      body.querySelector('#providerBase').value = preset.baseUrl;
      body.querySelector('#providerModel').value = preset.model;
      $$('.seg-pill', body).forEach((b) => b.classList.toggle('is-active', b.dataset.type === preset.kind));
      body.querySelector('#providerNote').textContent = preset.note || '';
      const result = body.querySelector('#testResult');
      result.className = 'test-result';
      result.textContent = '';
    });

    body.querySelector('#providerTypes').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-pill');
      if (!btn) return;
      const type = btn.dataset.type;
      const d = PROVIDER_DEFAULTS[type];
      $$('.seg-pill', body).forEach((b) => b.classList.toggle('is-active', b === btn));
      body.querySelector('#providerName').value = d.name;
      body.querySelector('#providerBase').value = d.baseUrl;
      body.querySelector('#providerModel').value = d.model;
      body.querySelector('#providerPreset').value = '';
      body.querySelector('#providerNote').textContent = '';
      const result = body.querySelector('#testResult');
      result.className = 'test-result';
      result.textContent = '';
    });

    body.querySelector('#tokenToggle').addEventListener('click', () => {
      const field = body.querySelector('#providerKey');
      const showing = field.type === 'text';
      field.type = showing ? 'password' : 'text';
      body.querySelector('#tokenToggle').innerHTML = icon(showing ? 'lock' : 'eye');
    });

    body.querySelector('#testConn').addEventListener('click', async () => {
      const btn = body.querySelector('#testConn');
      const result = body.querySelector('#testResult');
      const config = readConfig();
      if (!config.baseUrl || !config.model || (config.kind !== 'pollinations' && !config.key && !(existing && existing.hasKey))) {
        result.className = 'test-result is-err';
        result.textContent = 'Base URL, model and key are required';
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Testing…';
      result.className = 'test-result';
      result.textContent = '';
      try {
        const res = await providerApi.test(config);
        result.className = 'test-result is-ok';
        result.innerHTML = `${icon('check')} Connected · ${res.latency || 0} ms`;
        log('ok', `provider test ok · ${config.name}`);
      } catch (err) {
        result.className = 'test-result is-err';
        result.textContent = err.message || 'Provider test failed';
        log('warn', `provider test failed · ${err.message}`);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Test connection';
      }
    });

    body.querySelector('#saveProvider').addEventListener('click', async () => {
      const config = readConfig();
      if (!config.baseUrl || !config.model) {
        toast('Base URL and model are required');
        return;
      }
      if (config.kind !== 'pollinations' && !config.key && !(existing && existing.hasKey)) {
        toast('API key is required');
        return;
      }
      try {
        await providerApi.save(config);
        await loadProviders();
        closeSheet();
        toast(existing ? 'Provider updated' : 'Provider added');
        log('ok', `provider saved · ${config.name} · ${config.model}`);
      } catch (err) {
        toast(err.message || 'Could not save provider');
      }
    });

    const remove = body.querySelector('#deleteProvider');
    if (remove) {
      remove.addEventListener('click', async () => {
        try {
          await providerApi.remove(existing.id);
          await loadProviders();
          closeSheet();
          toast('Provider removed');
        } catch (err) {
          toast(err.message || 'Could not remove provider');
        }
      });
    }
  });
}

/* ── State ─────────────────────────────────────────────── */

const state = {
  activeTab: 'chat',
  running: false,
  paused: false,
  killed: false,
  runToken: 0,
  filter: 'all',
  provider: { name: 'On-device', model: 'Deterministic planner' },
  providers: [
    { id: 'on-device', kind: 'on-device', name: 'On-device', letter: 'A', model: 'Deterministic planner', status: 'Ready', active: true, local: true },
  ],
  settings: loadSettings(),
  permissions: {
    accessibility: true,
    overlay: true,
    notifications: true,
    usage: false,
    ime: false,
    shizuku: false,
    location: false,
    camera: false,
    microphone: false,
    contacts: false,
    storage: false,
  },
  tasks: [],
  logs: [],
  apps: [],
  skills: [],
  permissionCatalog: [],
  appAccess: {},
  mentionOpen: false,
  mentionQuery: '',
  mentionIndex: 0,
  mentionResults: [],
  startPrevTab: 'chat',
  skillCache: new Map(),
  workflows: new Set(),
  history: loadChatHistory(),
  memory: { ...defaultMemory(), ...loadAgentMemory() },
  device: null,
};

/* ── System manifests ──────────────────────────────────── */

const SYSTEM_PATHS = {
  apps: 'assets/system/apps.json',
  permissions: 'assets/system/permissions.json',
  skills: 'assets/system/skills/index.json',
};

const FALLBACK_APPS = [
  { id: 'telegram', name: 'Telegram', mention: 'Telegram', package: 'org.telegram.messenger', glyph: 'send', category: 'Messaging', description: 'Send and read messages.', permissions: ['accessibility'], skills: ['telegram'], installed: true },
  { id: 'chrome', name: 'Chrome', mention: 'Chrome', package: 'com.android.chrome', glyph: 'globe', category: 'Browser', description: 'Search the web.', permissions: ['accessibility'], skills: ['browser'], installed: true },
  { id: 'clock', name: 'Clock', mention: 'Clock', package: 'com.google.android.deskclock', glyph: 'clock', category: 'Utilities', description: 'Set timers.', permissions: ['accessibility'], skills: ['timer'], installed: true },
  { id: 'settings', name: 'Settings', mention: 'Settings', package: 'com.android.settings', glyph: 'sliders', category: 'System', description: 'System toggles.', permissions: ['accessibility'], skills: ['settings'], installed: true },
];

const FALLBACK_PERMISSIONS = [
  { id: 'accessibility', label: 'Accessibility service', description: 'Read the screen and perform taps.', risk: 'high', default: true },
  { id: 'overlay', label: 'Display over other apps', description: 'Floating kill switch.', risk: 'medium', default: true },
  { id: 'notifications', label: 'Notification access', description: 'Read alerts.', risk: 'medium', default: true },
  { id: 'location', label: 'Location', description: 'Find nearby places.', risk: 'high', default: false },
];

const FALLBACK_SKILLS = [
  { id: 'telegram', name: 'Telegram Messaging', description: 'Read and send Telegram messages.', file: 'assets/system/skills/telegram.md', apps: ['telegram'], permissions: ['accessibility'], tools: ['open_app', 'click_by_text', 'type_text', 'click'], risk: 'confirm-send' },
  { id: 'browser', name: 'Chrome Browsing', description: 'Search and read the web.', file: 'assets/system/skills/browser.md', apps: ['chrome'], permissions: ['accessibility'], tools: ['open_app', 'click_by_text', 'type_text'], risk: 'read-only' },
  { id: 'timer', name: 'Clock and Timers', description: 'Set timers and alarms.', file: 'assets/system/skills/timer.md', apps: ['clock'], permissions: ['accessibility'], tools: ['open_app', 'set_timer'], risk: 'low' },
  { id: 'settings', name: 'System Settings', description: 'Safe system toggles.', file: 'assets/system/skills/settings.md', apps: ['settings'], permissions: ['accessibility'], tools: ['open_app', 'click_by_text'], risk: 'confirm-toggle' },
];

async function loadSystem() {
  try {
    const [appsRes, permsRes, skillsRes] = await Promise.all([
      fetch(SYSTEM_PATHS.apps),
      fetch(SYSTEM_PATHS.permissions),
      fetch(SYSTEM_PATHS.skills),
    ]);
    if (!appsRes.ok || !permsRes.ok || !skillsRes.ok) throw new Error('manifest unavailable');
    const [apps, perms, skills] = await Promise.all([appsRes.json(), permsRes.json(), skillsRes.json()]);
    state.apps = apps.apps || [];
    state.permissionCatalog = perms.permissions || [];
    state.skills = skills.skills || [];
  } catch (err) {
    console.warn('system manifest unavailable — using fallback', err);
    state.apps = FALLBACK_APPS.map((a) => ({ ...a }));
    state.permissionCatalog = FALLBACK_PERMISSIONS.map((p) => ({ ...p }));
    state.skills = FALLBACK_SKILLS.map((s) => ({ ...s }));
  }

  state.permissionCatalog.forEach((perm) => {
    if (!(perm.id in state.permissions)) state.permissions[perm.id] = !!perm.default;
  });
  state.apps.forEach((app) => {
    if (!(app.id in state.appAccess)) state.appAccess[app.id] = true;
    app.allowed = appAllowed(app);
  });
}

function appAllowed(app) {
  if (state.appAccess[app.id] === false) return false;
  return (app.permissions || []).every((id) => state.permissions[id] === true);
}

function missingPermissions(app) {
  return (app.permissions || [])
    .filter((id) => state.permissions[id] !== true)
    .map((id) => permissionById(id));
}

function permissionById(id) {
  return state.permissionCatalog.find((p) => p.id === id) || { id, label: id, description: '' };
}

function skillForApp(app) {
  return state.skills.find((skill) => (skill.apps || []).includes(app.id));
}

function refreshAppAccess() {
  state.apps.forEach((app) => { app.allowed = appAllowed(app); });
  if (state.mentionOpen) renderMentionMenu(state.mentionQuery);
  renderComposerMentions();
}

/* ── Toast ─────────────────────────────────────────────── */

let toastTimer;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
}

/* ── Tabs ──────────────────────────────────────────────── */

function moveIndicator() {
  const active = $('.tab.is-active');
  const ind = $('#tabIndicator');
  if (!ind) return;
  if (!active) {
    ind.style.opacity = '0';
    return;
  }
  ind.style.opacity = '1';
  ind.style.width = `${active.offsetWidth}px`;
  ind.style.transform = `translateX(${active.offsetLeft}px)`;
}

function switchTab(name) {
  if (!name || name === state.activeTab) return;
  state.activeTab = name;
  $$('.tab').forEach((t) => t.classList.toggle('is-active', t.dataset.tab === name));
  $$('.view').forEach((v) => v.classList.toggle('is-active', v.dataset.screen === name));
  moveIndicator();
  if (name === 'tasks') renderTasks();
  if (name === 'console') {
    renderLog();
    scrollLog();
  }
  if (name === 'start') renderStartPage();
}

$('#tabbar').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) switchTab(tab.dataset.tab);
});

window.addEventListener('resize', moveIndicator);

/* ── Logging ───────────────────────────────────────────── */

function log(tag, message) {
  const row = { t: clock(), tag, message };
  state.logs.push(row);
  if (state.logs.length > 200) state.logs.shift();
  const box = $('#log');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'log__row';
  el.dataset.tag = tag;
  el.innerHTML = `<span class="log__t">${row.t}</span><span class="log__tag" data-tag="${tag}">${tag}</span><span class="log__msg">${esc(message)}</span>`;
  box.appendChild(el);
  scrollLog();
}

function renderLog() {
  const box = $('#log');
  if (!box) return;
  box.innerHTML = '';
  state.logs.forEach((row) => {
    const el = document.createElement('div');
    el.className = 'log__row';
    el.dataset.tag = row.tag;
    el.innerHTML = `<span class="log__t">${row.t}</span><span class="log__tag" data-tag="${row.tag}">${row.tag}</span><span class="log__msg">${esc(row.message)}</span>`;
    box.appendChild(el);
  });
}

function scrollLog() {
  const box = $('#log');
  if (box) box.scrollTop = box.scrollHeight;
}

function setCurrentAction(text) {
  $('#currentAction').textContent = text;
}

/* ── Chat ──────────────────────────────────────────────── */

function scrollChat() {
  const el = $('#chatScroll');
  el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
}

function renderUserText(text) {
  return esc(text).replace(/@([A-Za-z][\w.-]*)/g, (match, token) => {
    const app = state.apps.find((a) => a.mention.toLowerCase() === token.toLowerCase());
    if (!app) return match;
    return `<span class="mention-pill ${app.allowed ? '' : 'is-blocked'}">${icon(app.allowed ? app.glyph : 'lock')}<span>@${esc(app.name)}</span></span>`;
  });
}

function defaultMemory() {
  return {
    conversation_summary: '',
    current_goal: '',
    selected_application: '',
    previous_user_instructions: [],
    completed_steps: [],
    pending_steps: [],
    last_verified_screen: '',
    task_status: 'idle',
  };
}

function loadAgentMemory() {
  try {
    return JSON.parse(localStorage.getItem('agent.memory.v1') || '{}') || {};
  } catch (err) {
    return {};
  }
}

function saveAgentMemory(memory) {
  try {
    localStorage.setItem('agent.memory.v1', JSON.stringify(memory || {}));
  } catch (err) {
    // storage unavailable
  }
}

function loadChatHistory() {
  try {
    return JSON.parse(localStorage.getItem('agent.history.v1') || '[]') || [];
  } catch (err) {
    return [];
  }
}

function saveChatHistory() {
  try {
    localStorage.setItem('agent.history.v1', JSON.stringify((state.history || []).slice(-60)));
  } catch (err) {
    // storage unavailable
  }
}

function findMentionedApp(text) {
  const value = String(text || '').toLowerCase();
  return state.apps.find((app) => {
    const name = String(app.name || '').toLowerCase();
    const mention = String(app.mention || '').toLowerCase();
    const pkg = String(app.package || '').toLowerCase();
    return (name && value.includes(name)) || (mention && value.includes(mention)) || (pkg && value.includes(pkg));
  }) || null;
}

function rememberUser(text) {
  state.history.push({ role: 'user', text: String(text || ''), at: Date.now() });
  state.history = state.history.slice(-60);
  const instructions = state.memory.previous_user_instructions || [];
  instructions.push(String(text || ''));
  state.memory.previous_user_instructions = instructions.slice(-20);
  const app = findMentionedApp(text);
  if (app) state.memory.selected_application = app.name;
  saveChatHistory();
  saveAgentMemory(state.memory);
}

function rememberAssistant(text) {
  if (!text) return;
  state.history.push({ role: 'assistant', text: String(text), at: Date.now() });
  state.history = state.history.slice(-60);
  saveChatHistory();
}

function resolveContext(prompt) {
  const p = String(prompt || '').trim();
  const l = p.toLowerCase();
  const m = state.memory || {};
  const app = m.selected_application || '';
  const reference = /^(it|that app|that application|the previous one|open it|continue|do it again|the same app|အဲဒါ|အရင်ဟာ|ဆက်လုပ်|ဖွင့်ပေး|ပြန်လုပ်|အဲဒီ app|အဲဒီ application)/i.test(l);
  if (!reference) return { prompt: p, resolved: false };
  if (/^(continue|ဆက်လုပ်)/i.test(l) && m.current_goal) return { prompt: m.current_goal, resolved: true };
  if (/^(do it again|ပြန်လုပ်)/i.test(l) && m.current_goal) return { prompt: m.current_goal, resolved: true };
  if (app && /(open|ဖွင့်)/i.test(l)) return { prompt: `Open ${app}`, resolved: true };
  if (app) return { prompt: p.replace(/it|that app|that application|the previous one|အဲဒါ|အရင်ဟာ/gi, app), resolved: true };
  return { prompt: p, resolved: false };
}

function clearAgentMemory() {
  try {
    localStorage.removeItem('agent.memory.v1');
    localStorage.removeItem('agent.history.v1');
  } catch (err) {
    // storage unavailable
  }
  state.history = [];
  state.memory = defaultMemory();
  const stream = $('#messageStream');
  if (stream) stream.innerHTML = '';
  closeSheet();
  toast('Memory cleared');
}

async function loadNativeApps() {
  if (!hasBridge('listLaunchableApps')) return;
  try {
    const res = JSON.parse(window.AndroidAgent.listLaunchableApps() || '{}');
    if (!res.ok || !Array.isArray(res.apps)) return;
    const seen = new Set(state.apps.map((app) => app.package));
    res.apps.forEach((app) => {
      if (!app.package || seen.has(app.package)) return;
      state.apps.push({
        id: app.package,
        name: app.name || app.package,
        mention: app.name || app.package,
        package: app.package,
        glyph: 'grid',
        category: 'Installed',
        description: 'Installed app',
        permissions: ['accessibility'],
        skills: [],
        installed: true,
        allowed: true,
      });
      seen.add(app.package);
    });
    renderStartPage();
    renderComposerMentions();
  } catch (err) {
    // native registry unavailable
  }
}

async function loadDeviceProfile() {
  try {
    state.device = hasBridge('getDeviceProfile')
      ? JSON.parse(window.AndroidAgent.getDeviceProfile() || '{}')
      : {};
  } catch (err) {
    state.device = {};
  }
  return state.device;
}

function renderHistory() {
  if (!state.history.length) return;
  const stream = $('#messageStream');
  if (!stream) return;
  state.history.slice(-30).forEach((item) => {
    if (item.role === 'user') addUserMessage(item.text, false);
    else if (item.role === 'assistant') addAssistantMessage().addBubble(item.text, false);
  });
  scrollChat();
}

function addUserMessage(text, save = true) {
  const msg = document.createElement('article');
  msg.className = 'msg msg--user';
  msg.innerHTML = `
    <div class="msg__body">
      <div class="msg__bubble">${renderUserText(text)}</div>
      <div class="msg__meta">${shortTime()}</div>
    </div>`;
  $('#messageStream').appendChild(msg);
  if (save) rememberUser(text);
  scrollChat();
}

function addAssistantMessage() {
  const msg = document.createElement('article');
  msg.className = 'msg msg--assistant';
  msg.innerHTML = `
    <div class="msg__avatar"><img src="assets/icon/agent-icon.png" alt="" /></div>
    <div class="msg__body"><div class="msg__stack"></div></div>`;
  const stack = msg.querySelector('.msg__stack');
  $('#messageStream').appendChild(msg);

  return {
    msg,
    stack,
    addBubble(text = '', save = true) {
      const b = document.createElement('div');
      b.className = 'msg__bubble';
      if (text) b.textContent = text;
      stack.appendChild(b);
      if (text && save) rememberAssistant(text);
      scrollChat();
      return b;
    },
    addMeta(text) {
      const m = document.createElement('div');
      m.className = 'msg__meta';
      m.textContent = text;
      msg.querySelector('.msg__body').appendChild(m);
      return m;
    },
  };
}

function showThinking(stack, label) {
  const el = document.createElement('div');
  el.className = 'thinking';
  el.innerHTML = `
    <span class="thinking__dots"><span></span><span></span><span></span></span>
    <span class="thinking__label">${esc(label)}</span>`;
  stack.appendChild(el);
  scrollChat();
  return el;
}

function createToolCard(step) {
  const card = document.createElement('div');
  card.className = 'tool-card';
  card.innerHTML = `
    <button type="button" class="tool-card__head">
      <span class="tool-card__icon">${icon(TOOL_ICONS[step.tool] || 'bolt')}</span>
      <span class="tool-card__body">
        <span class="tool-card__name">${esc(step.tool)}</span>
        <span class="tool-card__args">${esc(step.args)}</span>
      </span>
      <span class="tool-card__state"><span class="spinner"></span><span>run</span></span>
    </button>
    <div class="tool-card__result"></div>`;
  card.querySelector('.tool-card__head').addEventListener('click', () => card.classList.toggle('is-open'));
  return card;
}

function createRunPanel(plan, task) {
  const total = plan.steps.length;
  const el = document.createElement('div');
  el.className = 'run-panel is-open';
  el.innerHTML = `
    <button type="button" class="run-panel__head" aria-expanded="true">
      <span class="run-panel__icon">${icon('bolt')}</span>
      <span class="run-panel__title">Automation system</span>
      <span class="run-panel__meta">0/${total}</span>
      <span class="run-panel__chev">${icon('chevron-down')}</span>
    </button>
    <span class="run-panel__track"><span class="run-panel__fill"></span></span>
    <div class="run-panel__body"></div>`;

  const head = el.querySelector('.run-panel__head');
  const meta = el.querySelector('.run-panel__meta');
  const fill = el.querySelector('.run-panel__fill');

  const body = el.querySelector('.run-panel__body');

  const wfWrap = document.createElement('div');
  wfWrap.className = 'run-panel__wf';
  wfWrap.innerHTML = `
    <div data-wf-host></div>
    <button type="button" class="wf-expand" data-wf-expand aria-label="Expand workflow visualization">
      ${icon('eye')}<span>Expand</span>
    </button>`;
  body.appendChild(wfWrap);

  const workflow = new window.AgentWorkflow(wfWrap.querySelector('[data-wf-host]'), {
    compact: false,
    plan,
    taskId: task ? task.id : '',
  });
  state.workflows.add(workflow);
  wfWrap.querySelector('[data-wf-expand]').addEventListener('click', () => openWorkflowSheet(plan, task, workflow));

  head.addEventListener('click', () => {
    const open = el.classList.toggle('is-open');
    head.setAttribute('aria-expanded', String(open));
  });

  return {
    el,
    body,
    setRunning(i, step) {
      workflow.event(emitAgentActivity(task, `step-${i}`, toolAction(step.tool), 'running', 0));
    },
    setStep(done, step) {
      meta.textContent = `${done}/${total}`;
      fill.style.width = `${total ? (done / total) * 100 : 0}%`;
      if (step) workflow.event(emitAgentActivity(task, `step-${done - 1}`, toolAction(step.tool), 'done', 100));
    },
    finish(label = 'done') {
      el.classList.add('is-done');
      meta.textContent = `${total} step${total === 1 ? '' : 's'} · ${label}`;
      fill.style.width = '100%';
      workflow.event(emitAgentActivity(task, 'output', 'completed', 'done', 100));
    },
    fail(label = 'blocked') {
      el.classList.add('is-failed');
      meta.textContent = label;
      fill.style.width = '100%';
      workflow.event(emitAgentActivity(task, 'output', 'failed', 'failed', 100));
    },
    stop(label = 'stopped') {
      el.classList.add('is-stopped');
      meta.textContent = label;
      workflow.event(emitAgentActivity(task, 'output', 'stopped', 'stopped', 0));
    },
  };
}

function completeToolCard(card, result) {
  card.classList.add('is-done');
  const stateEl = card.querySelector('.tool-card__state');
  stateEl.innerHTML = `${icon('check')}<span>done</span>`;
  card.querySelector('.tool-card__result').textContent = result;
}

function failToolCard(card, reason) {
  card.classList.add('is-error');
  const stateEl = card.querySelector('.tool-card__state');
  stateEl.innerHTML = `${icon('x')}<span>failed</span>`;
  card.querySelector('.tool-card__result').textContent = reason;
}

async function streamText(bubble, text, token) {
  bubble.textContent = '';
  const span = document.createElement('span');
  const cursor = document.createElement('span');
  cursor.className = 'cursor';
  bubble.appendChild(span);
  bubble.appendChild(cursor);
  const parts = text.split(/(\s+)/);
  for (const part of parts) {
    if (state.runToken !== token || state.killed) break;
    span.textContent += part;
    scrollChat();
    await sleep(part.trim() ? 34 : 12);
  }
  cursor.remove();
}

function setWorking(on) {
  $('#working').hidden = !on;
  $('#agentDot').classList.toggle('is-working', on);
}

function setAgentStatus(text) {
  $('#agentStatus').textContent = text;
}

/* ── Agent simulation ──────────────────────────────────── */

async function pauseable(ms, token) {
  const tick = 50;
  let elapsed = 0;
  const total = ms;
  while (elapsed < total) {
    if (state.runToken !== token || state.killed) throw new Aborted();
    if (state.paused) {
      await sleep(120);
      continue;
    }
    await sleep(tick);
    elapsed += tick;
  }
  if (state.runToken !== token || state.killed) throw new Aborted();
}

function conversationalReply(prompt) {
  const p = String(prompt || '').trim();
  const l = p.toLowerCase();
  if (/^(hi|hello|hey|yo|mingalaba|မင်္ဂလာပါ|ဟိုင်း)[!. ]*$/i.test(l)) {
    return 'မင်္ဂလာပါ! ကျွန်တော် Agent ပါ။ ဖုန်းပေါ်မှာ app ဖွင့်၊ tap/type/swipe လုပ်ပေးနိုင်ပါတယ်။ ဘာလုပ်ပေးရမလဲ?';
  }
  if (/^(who are you|what are you|what can you do|help|ဘာလုပ်နိုင်လဲ|မင်းဘယ်သူလဲ)/i.test(l)) {
    return 'ကျွန်တော် Agent ပါ — ဖုန်းပေါ်က app တွေ ဖွင့်၊ tap/type/swipe လုပ်ပြီး အလုပ်တွေ လုပ်ပေးနိုင်ပါတယ်။ “Open Telegram”, “Set a 5 minute timer”, “Send a message to Mom” စသဖြင့် ပြောပါ။';
  }
  if (/^(thanks|thank you|ကျေးဇူး)/i.test(l)) return 'ရပါတယ်! နောက်ထပ် ဘာလုပ်ပေးရမလဲ?';
  if (/who (built|made|created) you|who is your (creator|developer)|ဘယ်သူ.*(တည်ဆောက်|လုပ်)|creator/i.test(l)) {
    return 'ဟုတ်ကဲ့ခင်ဗျာ ကျွန်တော်ကို AmkyawDev မှ တည်ဆောက်ထားတာဖြစ်ပါတယ်။ ဘာများ ထပ်ကူညီပေးရမလဲခင်ဗျာ။';
  }
  if (/^(how are you|နေကောင်းလား)/i.test(l)) return 'ကောင်းပါတယ်၊ ကျေးဇူးတင်ပါတယ်။ ဘာလုပ်ပေးရမလဲ?';
  if (/^(bye|goodbye|သွားတော့မယ်)/i.test(l)) return 'ကောင်းပါတယ်။ နောက်မှ ပြန်လာပါ။';
  if (p.endsWith('?') && !/(open|launch|set|send|type|tap|click|scroll|swipe|timer|alarm|remind|message|app)/i.test(l)) {
    return 'ဒီမေးခွန်းကို ဖြေဖို့ AI Provider တစ်ခု ချိတ်ထားဖို့ လိုပါတယ်။ AI → + → Quick add (Groq/Pollinations) နဲ့ ချိတ်ပြီး ပြန်မေးပါ။';
  }
  return null;
}

function buildPlan(prompt) {
  const p = prompt.toLowerCase();
  const reply = conversationalReply(prompt);
  if (reply) return { app: 'Agent', steps: [], final: reply, cancelled: 'Cancelled.', killed: 'Stopped.' };

  if (/message|sms|mom|viber|messenger|send/.test(p)) {
    const recipient = /mom/.test(p) ? 'Mom' : /dad/.test(p) ? 'Dad' : 'Alex';
    const app = /whatsapp/.test(p) ? 'WhatsApp' : 'Telegram';
    const pkg = app === 'WhatsApp' ? 'com.whatsapp' : 'org.telegram.messenger';
    return {
      app,
      steps: [
        { tool: 'get_device_state', args: '{}', result: 'Screen on · unlocked · battery 82%', delay: 650 },
        { tool: 'open_app', args: `{"package":"${pkg}"}`, result: `${app} launched`, app, delay: 900 },
        { tool: 'click_by_text', args: `{"text":"${recipient}"}`, result: `Chat with ${recipient} opened`, delay: 800 },
        { tool: 'type_text', args: '{"text":"I will be late"}', result: 'Message typed in composer', delay: 950 },
        {
          tool: 'click_by_text',
          args: '{"text":"Send"}',
          confirm: `Send <code>“I’ll be late”</code> to <code>${recipient}</code> on ${app}?`,
          approve: 'Send',
          result: 'Message delivered · 1 tick',
          delay: 950,
        },
      ],
      final: `Message flow finished. If a step needed you, do it manually — the rest is done.`,
      cancelled: 'Cancelled — nothing was sent.',
      killed: 'Stopped before sending. Nothing left the device.',
    };
  }

  if (/notification|notify|unread/.test(p)) {
    return {
      app: 'Notifications',
      steps: [
        { tool: 'get_notifications', args: '{"limit":20}', result: 'Reading notifications…' },
      ],
      final: 'Notification access is not available in this build. Please check your notifications manually.',
      cancelled: 'Cancelled.',
      killed: 'Stopped while reading notifications.',
    };
  }

  if (/scroll|tiktok.*(open|scroll)/.test(p)) {
    return {
      app: 'TikTok',
      steps: [
        { tool: 'open_app', args: '{"package":"com.zhiliaoapp.musically"}', result: 'TikTok launched', app: 'TikTok', delay: 900 },
        { tool: 'swipe', args: '{"direction":"up","distance":600}', result: 'Scrolled 1 video', delay: 700 },
        { tool: 'swipe', args: '{"direction":"up","distance":600}', result: 'Scrolled 1 video', delay: 700 },
        { tool: 'swipe', args: '{"direction":"up","distance":600}', result: 'Scrolled 1 video', delay: 700 },
      ],
      final: 'Opened TikTok and scrolled through three videos. Say the word and I can pause or keep going.',
      cancelled: 'Cancelled.',
      killed: 'Stopped scrolling TikTok.',
    };
  }

  if (/timer|alarm|remind/.test(p)) {
    return {
      app: 'Clock',
      steps: [
        { tool: 'open_app', args: '{"package":"com.google.android.deskclock"}', result: 'Clock opened', app: 'Clock', delay: 800 },
        { tool: 'set_timer', args: '{"minutes":10}', result: 'Timer started · 10:00', delay: 800 },
      ],
      final: 'Timer set for 10 minutes. I’ll keep it running in the background — tell me if you want to cancel it.',
      cancelled: 'Cancelled.',
      killed: 'Stopped before setting the timer.',
    };
  }

  const nativePlan = nativeCommandPlan(prompt);
  if (nativePlan) return nativePlan;

  const mentioned = mentionedApps(prompt);
  if (mentioned.length) return buildMentionPlan(mentioned[0], prompt);

  return {
    app: 'Home',
    steps: [
      { tool: 'get_ui_tree', args: '{}', result: 'Captured 42 nodes', delay: 750 },
      { tool: 'get_device_state', args: '{}', result: 'Screen on · unlocked · Wi-Fi', delay: 650 },
    ],
    final: 'I looked at the current screen and the device state. Everything is stable. Tell me what you would like me to do next.',
    cancelled: 'Cancelled.',
    killed: 'Stopped.',
  };
}

function buildMentionPlan(app, prompt = '') {
  if (!app.allowed) {
    const missing = missingPermissions(app);
    const reason = state.appAccess[app.id] === false ? 'app access is off' : `missing ${missing.map((p) => p.label).join(', ')}`;
    return {
      app: app.name,
      blocked: `${app.name} is blocked (${reason}). Open Get started, allow it, then ask me again.`,
      steps: [],
      cancelled: 'Cancelled.',
      killed: 'Stopped.',
    };
  }

  const skill = skillForApp(app);
  const steps = [
    { tool: 'get_device_state', args: '{}', result: 'Screen on · unlocked · battery 82%', delay: 650 },
    { tool: 'open_app', args: `{"package":"${app.package}"}`, result: `${app.name} launched`, app: app.name, delay: 900 },
    { tool: 'get_ui_tree', args: '{}', result: `Captured ${34 + app.name.length} nodes · ${app.category}`, delay: 750 },
  ];
  if (hasNative() && /send|message|text|type/i.test(prompt)) {
    const toMatch = prompt.match(/\bto\s+([A-Za-z0-9 _-]+?)(?:\s+(?:saying|that|with|about)\b|$)/i);
    const sayMatch = prompt.match(/\b(?:saying|message|that)\s+(.+)$/i);
    if (toMatch && sayMatch) {
      const recipient = toMatch[1].trim();
      const message = sayMatch[1].trim();
      steps.push({ tool: 'click_by_text', args: JSON.stringify({ text: recipient }), result: `Opening ${recipient}…`, delay: 500 });
      steps.push({ tool: 'click_by_text', args: '{"text":"Message"}', result: 'Focusing the message field…', delay: 400 });
      steps.push({ tool: 'type_text', args: JSON.stringify({ text: message }), result: `Typing “${message}”…`, delay: 500 });
      steps.push({ tool: 'click_by_text', args: '{"text":"Send"}', result: 'Sending…', delay: 500 });
      return {
        app: app.name,
        steps,
        final: `I tried to send “${message}” to ${recipient}. If a step needed you, do it manually — the rest is already done.`,
        cancelled: 'Cancelled.',
        killed: `Stopped in ${app.name}.`,
      };
    }
  }

  return {
    app: app.name,
    steps,
    final: skill
      ? `Opened ${app.name} with the ${skill.name} skill. ${skill.description} Tell me the next step.`
      : `Opened ${app.name}. I can see the ${app.category.toLowerCase()} screen and I'm ready for the next step.`,
    cancelled: 'Cancelled.',
    killed: `Stopped in ${app.name}.`,
  };
}

function createTask(prompt, plan) {
  const task = {
    id: `t-${Date.now()}`,
    title: prompt,
    status: 'running',
    at: shortTime(),
    duration: '—',
    cost: 0,
    steps: plan.steps.map((s) => ({ name: s.tool, status: 'pending' })),
    startedAt: Date.now(),
  };
  state.tasks.unshift(task);
  return task;
}


function hasNative() {
  return Boolean(window.AndroidAgent && window.AndroidAgent.isReady && window.AndroidAgent.isReady());
}

async function nativeStep(step) {
  try {
    const raw = window.AndroidAgent.execute(step.tool, step.args || '{}');
    return JSON.parse(raw || '{}');
  } catch (err) {
    return { ok: false, needsUser: true, message: `On-device step failed: ${err.message || err}. Please do it manually — I will continue with the rest.` };
  }
}

function needsUserToolCard(card, message) {
  card.classList.add('is-needs-user');
  const stateEl = card.querySelector('.tool-card__state');
  stateEl.innerHTML = `${icon('user')}<span>needs you</span>`;
  card.querySelector('.tool-card__result').textContent = message;
}

function startLiveScript(plan) {
  const host = $('#liveScriptHost');
  const lines = $('#liveScriptLines');
  if (!host || !lines) return;
  host.hidden = false;
  lines.innerHTML = '';
  const stateEl = $('#liveScriptState');
  if (stateEl) stateEl.textContent = 'running';
  scriptLine('sys', `session started · ${plan.app || 'Agent'}`);
}

function stopLiveScript(state) {
  const el = $('#liveScriptState');
  if (el) el.textContent = state || 'done';
}

function scriptLine(kind, text) {
  const lines = $('#liveScriptLines');
  if (!lines) return;
  const line = document.createElement('div');
  line.className = `live-script__line is-${kind}`;
  const prefix = document.createElement('span');
  prefix.className = 'live-script__prefix';
  prefix.textContent = kind === 'ok' ? '✓' : kind === 'warn' ? '!' : kind === 'run' ? '>' : '·';
  const body = document.createElement('span');
  body.className = 'live-script__text';
  line.append(prefix, body);
  lines.appendChild(line);
  const full = String(text || '');
  let index = 0;
  const timer = setInterval(() => {
    index += 1;
    body.textContent = full.slice(0, index);
    lines.scrollTop = lines.scrollHeight;
    if (index >= full.length) clearInterval(timer);
  }, 12);
  while (lines.children.length > 6) lines.firstElementChild.remove();
  lines.scrollTop = lines.scrollHeight;
}

function scriptAction(step) {
  let a = {};
  try { a = JSON.parse(step.args || '{}'); } catch (err) { a = {}; }
  switch (step.tool) {
    case 'open_app': return `open ${a.app || a.package || 'app'}`;
    case 'click_by_text': return `tap "${a.text || a.query || 'target'}"`;
    case 'type_text': return `type "${a.text || ''}"`;
    case 'swipe': return `swipe ${a.direction || 'up'}`;
    case 'get_ui_tree': return 'read screen tree';
    case 'get_ui_tree': return 'read screen tree';
    case 'set_timer': return `set timer ${a.minutes || 10}m`;
    case 'global_action': return `${a.action || 'back'}`;
    case 'get_device_state': return 'read device state';
    case 'get_notifications': return 'read notifications';
    default: return step.tool;
  }
}

function startScreenShareCard(assistant) {
  if (!window.AndroidAgent) return null;
  const supported = !window.AndroidAgent.isScreenShareSupported || window.AndroidAgent.isScreenShareSupported();
  const card = document.createElement('div');
  card.className = 'screen-share';
  card.innerHTML = `
    <div class="screen-share__frame">
      <img class="screen-share__img" alt="Live phone screen" />
      <span class="screen-share__empty">Waiting…</span>
    </div>
    <div class="screen-share__meta">
      <div class="screen-share__head">
        <span class="screen-share__live"><span class="screen-share__dot"></span>Screen shared</span>
        <span class="screen-share__state">${supported ? 'connecting…' : 'Android 11+'}</span>
      </div>
      <div class="screen-share__hint">${icon('eye')} Live on-device screen. The agent draws arrows on it.</div>
    </div>`;
  const host = $('#screenShareHost');
  if (!host) return null;
  host.innerHTML = '';
  host.appendChild(card);
  host.hidden = false;
  const img = card.querySelector('.screen-share__img');
  const stateEl = card.querySelector('.screen-share__state');
  const empty = card.querySelector('.screen-share__empty');
  let stopped = false;
  let timer = null;
  let started = false;
  const ensureStarted = () => {
    if (!supported || started || stopped) return;
    try { started = window.AndroidAgent.startScreenShare(); } catch (err) { /* native not ready */ }
    if (started) stateEl.textContent = 'waiting for first frame…';
  };
  ensureStarted();
  const tick = () => {
    if (stopped) return;
    ensureStarted();
    try {
      const frame = window.AndroidAgent.getScreenFrame();
      if (frame) {
        img.src = `data:image/jpeg;base64,${frame}`;
        img.classList.add('is-live');
        empty.hidden = true;
        stateEl.textContent = 'live';
      }
    } catch (err) { /* native not ready */ }
  };
  timer = setInterval(tick, 1200);
  tick();
  return {
    stop() {
      stopped = true;
      clearInterval(timer);
      try { window.AndroidAgent.stopScreenShare(); } catch (err) { /* native not ready */ }
      stateEl.textContent = 'paused';
      img.classList.remove('is-live');
    },
  };
}

function setupNativeBanner() {
  if (!window.AndroidAgent) return;
  const host = $('#nativeBannerHost');
  if (!host || $('#nativeBanner')) return;
  const banner = document.createElement('div');
  banner.className = 'native-banner';
  banner.id = 'nativeBanner';
  banner.innerHTML = `
    <span class="native-banner__dot"></span>
    <div class="native-banner__text"><strong>On-device control</strong><small id="nativeBannerText">Checking accessibility…</small></div>
    <button type="button" class="native-banner__btn" id="nativeBannerBtn">Enable</button>`;
  host.appendChild(banner);
  const text = banner.querySelector('#nativeBannerText');
  const btn = banner.querySelector('#nativeBannerBtn');
  const isEnabled = () => window.AndroidAgent.isAccessibilityEnabled
    ? window.AndroidAgent.isAccessibilityEnabled()
    : Boolean(window.AndroidAgent.isReady && window.AndroidAgent.isReady());
  const isConnected = () => window.AndroidAgent.isConnected
    ? window.AndroidAgent.isConnected()
    : isEnabled();
  const isOperational = () => window.AndroidAgent.isOperational
    ? window.AndroidAgent.isOperational()
    : isConnected();
  const update = () => {
    const enabled = isEnabled();
    const connected = isConnected();
    const operational = isOperational();
    banner.classList.toggle('is-ready', operational);
    text.textContent = operational
      ? 'Accessibility ready · screen control active'
      : connected
        ? 'Accessibility connected · verifying…'
        : enabled
          ? 'Accessibility enabled · connecting…'
          : 'Accessibility off · enable to control apps';
    btn.textContent = operational ? 'Bubble' : enabled ? 'Connecting…' : 'Enable';
    btn.disabled = enabled && !operational;
  };
  btn.addEventListener('click', () => {
    const enabled = isEnabled();
    const connected = isConnected();
    if (!enabled) {
      window.AndroidAgent.openAccessibilitySettings();
      toast('Enable Agent in Accessibility settings');
      return;
    }
    if (!connected) {
      toast('Accessibility is enabled · connecting…');
      return;
    }
    window.AndroidAgent.showFloatingIcon();
    toast('Floating Agent bubble shown');
  });
  update();
  setInterval(update, 2000);
}

function refreshNativeBanner() {
  if (typeof setupNativeBanner === 'function') setupNativeBanner();
}
window.addEventListener('focus', refreshNativeBanner);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshNativeBanner();
});

function nativeCommandPlan(prompt) {
  if (!hasNative()) return null;
  const p = prompt.trim();
  const findApp = (name) => state.apps.find((app) =>
    app.name.toLowerCase() === name.toLowerCase() ||
    app.mention.toLowerCase() === name.toLowerCase());
  let match = p.match(/^(?:open|launch)\s+(?:the\s+)?(.+)$/i);
  if (match) {
    const name = match[1].trim();
    const app = findApp(name);
    return {
      app: app ? app.name : name,
      steps: [
        { tool: 'open_app', args: JSON.stringify({ package: app ? app.package : '', app: app ? app.name : name }), result: `Opening ${app ? app.name : name}…`, delay: 500 },
      ],
      final: `Opened ${app ? app.name : name}. Tell me what to do next.`,
      cancelled: 'Cancelled.',
      killed: 'Stopped.',
    };
  }
  match = p.match(/^(?:tap|click)\s+(?:on\s+)?(.+)$/i);
  if (match) {
    const text = match[1].trim();
    return {
      app: 'Screen',
      steps: [
        { tool: 'get_ui_tree', args: '{}', result: 'Reading the screen…', delay: 400 },
        { tool: 'click_by_text', args: JSON.stringify({ text }), result: `Tapping ${text}…`, delay: 400 },
      ],
      final: `Tapped ${text}.`,
      cancelled: 'Cancelled.',
      killed: 'Stopped.',
    };
  }
  match = p.match(/^type\s+(.+)$/i);
  if (match) {
    const text = match[1].trim();
    return {
      app: 'Screen',
      steps: [
        { tool: 'type_text', args: JSON.stringify({ text }), result: 'Typing into the focused field…', delay: 400 },
      ],
      final: 'Typed the text.',
      cancelled: 'Cancelled.',
      killed: 'Stopped.',
    };
  }
  if (/^(scroll|swipe)(\s+up)?$/i.test(p)) {
    return { app: 'Screen', steps: [{ tool: 'swipe', args: '{"direction":"up","distance":600}', result: 'Scrolling…', delay: 400 }], final: 'Scrolled.', cancelled: 'Cancelled.', killed: 'Stopped.' };
  }
  if (/^go back$/i.test(p)) {
    return { app: 'Screen', steps: [{ tool: 'global_action', args: '{"action":"back"}', result: 'Going back…', delay: 300 }], final: 'Went back.', cancelled: 'Cancelled.', killed: 'Stopped.' };
  }
  if (/^(home|go home)$/i.test(p)) {
    return { app: 'Screen', steps: [{ tool: 'global_action', args: '{"action":"home"}', result: 'Going home…', delay: 300 }], final: 'Went home.', cancelled: 'Cancelled.', killed: 'Stopped.' };
  }
  if (/^(screenshot|read screen|what'?s on (the )?screen)/i.test(p)) {
    return { app: 'Screen', steps: [{ tool: 'get_ui_tree', args: '{}', result: 'Reading the screen…', delay: 400 }], final: 'Here is what I can see on the screen.', cancelled: 'Cancelled.', killed: 'Stopped.' };
  }
  return null;
}


async function runAgent(prompt) {
  const ctx = resolveContext(prompt);
  const effective = ctx.prompt;
  if (ctx.resolved) toast(`Continuing: ${effective}`);
  state.memory.current_goal = effective;
  state.memory.task_status = 'active';
  saveAgentMemory(state.memory);
  const nativeConnected = Boolean(
    window.AndroidAgent
      && typeof window.AndroidAgent.isConnected === 'function'
      && window.AndroidAgent.isConnected()
  );
  if (nativeConnected && hasBridge('observe') && hasBridge('nextAction') && typeof runSystemAgent === 'function') {
    return runSystemAgent(effective);
  }
  const token = ++state.runToken;
  state.running = true;
  state.paused = false;
  state.killed = false;
  resetConsoleRun();
  setWorking(true);
  setAgentStatus('Working…');
  $('#suggestions').hidden = true;

  let plan = null;
  const activeProvider = state.providers.find((p) => p.active && p.kind !== 'on-device');
  if (activeProvider) {
    setAgentStatus(`Thinking with ${activeProvider.name}…`);
    try {
      plan = await providerApi.plan(effective, activeProvider, state.history);
    } catch (err) {
      log('warn', `provider failed · ${err.message}`);
      toast(`Provider failed: ${err.message}`);
    }
  }

  if (!hasNative()) {
    const canRun = plan && plan.steps && plan.steps.some((s) => s.tool === 'open_app' || s.tool === 'open_url');
    if (!canRun) {
      const assistant = addAssistantMessage();
      if (plan) {
        assistant.addBubble(plan.final || 'ဘာလုပ်ပေးရမလဲ?');
        toast('Ready');
      } else {
        assistant.addBubble('On-device control is not ready. Open Agent on Android, enable Agent in Accessibility settings, then try again.');
        toast('Enable on-device control');
      }
      assistant.addMeta(shortTime());
      state.running = false;
      setWorking(false);
      setAgentStatus('Ready');
      $('#suggestions').hidden = false;
      return;
    }
  }

  if (!plan) plan = buildPlan(effective);
  if (plan.blocked) {
    const assistant = addAssistantMessage();
    assistant.addBubble(plan.blocked);
    assistant.addMeta(shortTime());
    state.running = false;
    setWorking(false);
    setAgentStatus('Ready');
    $('#suggestions').hidden = false;
    toast('Action blocked');
    return;
  }

  if (!plan.steps || plan.steps.length === 0) {
    const assistant = addAssistantMessage();
    assistant.addBubble(plan.final || 'ဘာလုပ်ပေးရမလဲ?');
    assistant.addMeta(shortTime());
    state.running = false;
    setWorking(false);
    setAgentStatus('Ready');
    $('#suggestions').hidden = false;
    return;
  }

  const task = createTask(effective, plan);
  renderTasks();
  log('sys', `task started · ${effective.slice(0, 64)}`);
  startLiveScript(plan);

  const assistant = addAssistantMessage();
  const thinking = showThinking(assistant.stack, 'Thinking');
  const t0 = Date.now();
  let aborted = false;
  let panel = null;
  let screenShare = null;

  try {
    await pauseable(850, token);
    thinking.remove();

    if (window.AndroidAgent) {
      if (state.settings.killSwitch) window.AndroidAgent.showFloatingIcon();
      screenShare = startScreenShareCard(assistant);
    }
    panel = createRunPanel(plan, task);
    assistant.stack.appendChild(panel.el);
    scrollChat();

    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i];

      if (step.confirm && state.settings.confirmDangerous) {
        const approved = await confirmDialog({
          title: 'Confirm action',
          text: step.confirm,
          approve: step.approve || 'Allow',
        });
        if (!approved) throw new Aborted('cancelled');
        log('action', 'user approved confirmation');
      } else if (step.confirm) {
        log('warn', 'confirmation skipped by setting');
      }

      const card = createToolCard(step);
      panel.body.appendChild(card);
      scrollChat();

      task.steps[i].status = 'running';
      renderTasks();
      setCurrentAction(step.tool);
      panel.setRunning(i, step);
      log('tool', `${step.tool} ${step.args}`);
      scriptLine('run', scriptAction(step));

      const nativeResult = await nativeStep(step);
      if (nativeResult.ok) {
        completeToolCard(card, nativeResult.message || step.result);
        log('ok', nativeResult.message || step.result);
        scriptLine('ok', nativeResult.message || step.result);
      } else {
        needsUserToolCard(card, nativeResult.message || step.result);
        task.status = 'needs_user';
        const label = typeof humanTool === 'function' ? humanTool(step.tool) : step.tool;
        assistant.addBubble(nativeResult.message || `I couldn't ${label}. Please do it manually — I'll continue with the rest.`);
        log('warn', nativeResult.message || step.result);
        scriptLine('warn', nativeResult.message || step.result);
      }
      task.steps[i].status = 'done';
      panel.setStep(i + 1, step);
      renderTasks();
      await pauseable(180, token);
    }

    panel.finish('done');
    const bubble = assistant.addBubble();
    await streamText(bubble, plan.final, token);
    if (state.killed || state.runToken !== token) throw new Aborted();
    assistant.addMeta(shortTime());

    task.status = 'success';
    task.cost = 0;
    task.duration = `${((Date.now() - t0) / 1000).toFixed(1)}s`;
    log('ok', 'task complete');
    scriptLine('sys', 'session complete');
    stopLiveScript('done');
    toast('Task complete');
  } catch (err) {
    aborted = true;
    thinking.remove();
    const cancelled = err instanceof Aborted && err.message === 'cancelled';
    const wasKilled = state.killed;

    task.steps.forEach((s) => {
      if (s.status === 'running') s.status = 'cancelled';
    });
    const failed = task.steps.some((s) => s.status === 'failed');
    task.status = failed ? 'failed' : 'cancelled';
    task.cost = 0;
    task.duration = `${((Date.now() - t0) / 1000).toFixed(1)}s`;

    const message = failed
      ? plan.failed || 'That action is blocked.'
      : cancelled
        ? plan.cancelled
        : wasKilled
          ? plan.killed
          : 'Something interrupted the run.';
    scriptLine('warn', message);
    stopLiveScript(failed ? 'blocked' : cancelled ? 'cancelled' : wasKilled ? 'stopped' : 'interrupted');
    assistant.addBubble(message);
    assistant.addMeta(shortTime());
    if (panel) {
      if (failed) panel.fail('Blocked');
      else panel.stop(cancelled ? 'Cancelled' : wasKilled ? 'Stopped' : 'Interrupted');
    }
    if (failed) log('error', 'run failed · policy');
    else if (cancelled) log('error', 'cancelled by user');
    else if (!wasKilled) log('error', 'run interrupted');
    setCurrentAction(failed ? 'Blocked' : wasKilled ? 'Stopped' : 'Idle');
    toast(failed ? 'Action blocked' : cancelled ? 'Action cancelled' : wasKilled ? 'Kill switch engaged' : 'Run interrupted');
  } finally {
    if (screenShare) screenShare.stop();
    if (window.AndroidAgent) window.AndroidAgent.hideFloatingIcon();
    state.running = false;
    state.paused = false;
    setWorking(false);
    setAgentStatus(state.killed ? 'Stopped' : 'Ready');
    if (!state.killed) {
      const pill = $('#sessionPill');
      pill.className = 'pill pill--ghost';
      pill.textContent = 'Idle';
      $('#consoleStatus').textContent = 'Session idle';
    }
    renderTasks();
    if (!aborted) setCurrentAction('Idle');
    scrollChat();
  }
}

function resetConsoleRun() {
  const kill = $('#killBtn');
  kill.classList.remove('is-stopped');
  kill.innerHTML = `${icon('stop')}<span>STOP</span>`;
  const pill = $('#sessionPill');
  pill.className = 'pill pill--ghost';
  pill.textContent = 'Running';
  $('#consoleStatus').textContent = 'Live session';
  const pause = $('#pauseBtn');
  pause.innerHTML = `${icon('pause')}<span>Pause</span>`;
  setCurrentAction('Starting…');
}

/* ── Confirmation dialog ───────────────────────────────── */

let dialogResolve = null;

function confirmDialog({ title, text, approve }) {
  return new Promise((resolve) => {
    $('#dialogTitle').textContent = title;
    $('#dialogText').innerHTML = text;
    $('#dialogApprove').textContent = approve || 'Allow';
    const layer = $('#dialogLayer');
    layer.hidden = false;
    requestAnimationFrame(() => layer.classList.add('is-open'));
    dialogResolve = (value) => {
      layer.classList.remove('is-open');
      setTimeout(() => { layer.hidden = true; }, 360);
      dialogResolve = null;
      resolve(value);
    };
  });
}

$('#dialogApprove').addEventListener('click', () => dialogResolve && dialogResolve(true));
$('#dialogCancel').addEventListener('click', () => dialogResolve && dialogResolve(false));

/* ── Composer ──────────────────────────────────────────── */

const input = $('#composerInput');
const sendBtn = $('#sendBtn');

function syncComposer() {
  sendBtn.disabled = input.value.trim().length === 0;
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 108)}px`;
}

/* ── @ mentions ────────────────────────────────────────── */

const mentionMenu = $('#mentionMenu');
const mentionList = $('#mentionList');
let mentionCloseTimer;

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function mentionToken() {
  const caret = input.selectionStart ?? input.value.length;
  const before = input.value.slice(0, caret);
  const match = before.match(/(^|\s)@([A-Za-z0-9_.-]*)$/);
  if (!match) return null;
  return { start: caret - match[2].length - 1, end: caret, query: match[2] };
}

function mentionedApps(text) {
  const found = [];
  const re = /@([A-Za-z][\w.-]*)/g;
  let match;
  while ((match = re.exec(text))) {
    const app = state.apps.find((a) => a.mention.toLowerCase() === match[1].toLowerCase());
    if (app && !found.includes(app)) found.push(app);
  }
  return found;
}

function highlight(text, query) {
  const safe = esc(text);
  const q = query.trim();
  if (!q) return safe;
  return safe.replace(new RegExp(`(${escapeRegExp(q)})`, 'ig'), '<mark>$1</mark>');
}

function renderMentionMenu(query = '') {
  const q = query.trim().toLowerCase();
  const score = (app) => {
    if (!q) return 0;
    const name = app.name.toLowerCase();
    const mention = app.mention.toLowerCase();
    if (name.startsWith(q) || mention.startsWith(q)) return 0;
    if (name.includes(q) || mention.includes(q)) return 1;
    if (String(app.package).toLowerCase().includes(q) || String(app.category).toLowerCase().includes(q)) return 2;
    return 3;
  };
  const results = state.apps
    .filter((app) => app.installed !== false)
    .filter((app) => {
      if (!q) return true;
      const skill = skillForApp(app);
      return [app.name, app.mention, app.package, app.category, skill ? skill.name : '']
        .some((value) => String(value).toLowerCase().includes(q));
    })
    .sort((a, b) => (Number(b.allowed) - Number(a.allowed)) || (score(a) - score(b)) || a.name.localeCompare(b.name));

  state.mentionResults = results;
  state.mentionQuery = query;
  if (state.mentionIndex >= results.length || state.mentionIndex < 0) state.mentionIndex = 0;

  const count = $('#mentionCount');
  if (count) count.textContent = `${results.length} app${results.length === 1 ? '' : 's'}`;

  if (!state.apps.length) {
    mentionList.innerHTML = '<div class="mentions__empty">Loading installed apps…</div>';
    return;
  }
  if (!results.length) {
    mentionList.innerHTML = `<div class="mentions__empty">No app matches <strong>@${esc(query)}</strong><br><span>Try @Telegram, @Chrome, or @Maps.</span></div>`;
    return;
  }

  mentionList.innerHTML = results.map((app, index) => {
    const skill = skillForApp(app);
    const selected = index === state.mentionIndex;
    return `
      <button type="button" class="mention ${selected ? 'is-active' : ''} ${app.allowed ? '' : 'is-blocked'}" role="option" aria-selected="${selected}" data-app-id="${app.id}">
        <span class="mention__icon">${icon(app.glyph)}</span>
        <span class="mention__text">
          <span class="mention__name">${highlight(app.name, query)}</span>
          <span class="mention__meta">${esc(app.package)} · ${esc(app.category)}${skill ? ` · ${esc(skill.name)}` : ''}</span>
        </span>
        <span class="mention__state">${app.allowed ? '<span class="dot"></span>ready' : `${icon('lock')}blocked`}</span>
      </button>`;
  }).join('');
}

function openMentionMenu(query = '') {
  const first = !state.mentionOpen;
  if (first) {
    state.mentionOpen = true;
    state.mentionIndex = 0;
    mentionMenu.hidden = false;
    const wrap = $('.composer-wrap');
    if (wrap) wrap.classList.add('is-mentioning');
    requestAnimationFrame(() => mentionMenu.classList.add('is-open'));
  }
  if (query !== state.mentionQuery) state.mentionIndex = 0;
  const trigger = $('[data-action="mention"]');
  if (trigger) trigger.setAttribute('aria-expanded', 'true');
  renderMentionMenu(query);
}

function closeMentionMenu() {
  if (!state.mentionOpen) return;
  state.mentionOpen = false;
  mentionMenu.classList.remove('is-open');
  const wrap = $('.composer-wrap');
  if (wrap) wrap.classList.remove('is-mentioning');
  const trigger = $('[data-action="mention"]');
  if (trigger) trigger.setAttribute('aria-expanded', 'false');
  clearTimeout(mentionCloseTimer);
  mentionCloseTimer = setTimeout(() => { mentionMenu.hidden = true; }, 200);
}

function updateMentionSelection() {
  $$('.mention', mentionList).forEach((el, index) => {
    const active = index === state.mentionIndex;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-selected', String(active));
  });
  const active = $('.mention.is-active', mentionList);
  if (active) active.scrollIntoView({ block: 'nearest' });
}

function insertMentionToken(app) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  const before = input.value.slice(0, start);
  const needsSpace = before.length > 0 && !/\s$/.test(before);
  const mention = `${needsSpace ? ' ' : ''}@${app.mention} `;
  input.value = before + mention + input.value.slice(end);
  const caret = before.length + mention.length;
  input.setSelectionRange(caret, caret);
  input.focus();
  syncComposer();
  renderComposerMentions();
}

function selectMention(appId) {
  const app = state.apps.find((a) => a.id === appId);
  if (!app) return;
  const token = mentionToken();
  if (token) {
    const mention = `@${app.mention} `;
    input.value = input.value.slice(0, token.start) + mention + input.value.slice(token.end);
    const caret = token.start + mention.length;
    input.setSelectionRange(caret, caret);
    input.focus();
    syncComposer();
    renderComposerMentions();
  } else {
    insertMentionToken(app);
  }
  closeMentionMenu();
  if (!app.allowed) {
    const missing = missingPermissions(app);
    toast(`${app.name} is blocked${missing.length ? ` · grant ${missing.map((p) => p.label).join(', ')}` : ''}`);
  }
}

function openMentionAtCursor() {
  if (state.running) return toast('Agent is working — press STOP to interrupt');
  if (state.mentionOpen) { closeMentionMenu(); return; }
  const token = mentionToken();
  if (token) {
    input.focus();
    openMentionMenu(token.query);
    return;
  }
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  const before = input.value.slice(0, start);
  const needsSpace = before.length > 0 && !/\s$/.test(before);
  const insert = `${needsSpace ? ' ' : ''}@`;
  input.value = before + insert + input.value.slice(end);
  const caret = before.length + insert.length;
  input.setSelectionRange(caret, caret);
  input.focus();
  syncComposer();
  openMentionMenu('');
}

function renderComposerMentions() {
  const box = $('#composerMentions');
  if (!box) return;
  const apps = mentionedApps(input.value);
  if (!apps.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML = apps.map((app) => `
    <span class="composer-mention ${app.allowed ? '' : 'is-blocked'}">
      ${icon(app.glyph)}
      <span>${esc(app.name)}</span>
      <button type="button" class="composer-mention__x" data-remove-mention="${app.id}" aria-label="Remove ${esc(app.name)}">${icon('x')}</button>
    </span>`).join('');
}

function removeMention(appId) {
  const app = state.apps.find((a) => a.id === appId);
  if (!app) return;
  const re = new RegExp(`\\s?@${escapeRegExp(app.mention)}\\b`, 'gi');
  input.value = input.value.replace(re, ' ').replace(/\s{2,}/g, ' ').trimStart();
  input.focus();
  syncComposer();
  renderComposerMentions();
}

input.addEventListener('input', () => {
  syncComposer();
  renderComposerMentions();
  const token = mentionToken();
  if (token) openMentionMenu(token.query);
  else closeMentionMenu();
});

input.addEventListener('keydown', (e) => {
  if (state.mentionOpen) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const len = state.mentionResults.length;
      if (!len) return;
      state.mentionIndex = (state.mentionIndex + (e.key === 'ArrowDown' ? 1 : -1) + len) % len;
      updateMentionSelection();
      return;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      const app = state.mentionResults[state.mentionIndex];
      if (app) selectMention(app.id);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMentionMenu();
      return;
    }
  }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    $('#composer').requestSubmit();
  }
});

mentionList.addEventListener('click', (e) => {
  const row = e.target.closest('[data-app-id]');
  if (row) selectMention(row.dataset.appId);
});

$('#composerMentions').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-remove-mention]');
  if (btn) removeMention(btn.dataset.removeMention);
});

document.addEventListener('click', (e) => {
  if (!state.mentionOpen) return;
  if (e.target.closest('#mentionMenu') || e.target.closest('#composerInput') || e.target.closest('[data-action="mention"]') || e.target.closest('#mentionChip')) return;
  closeMentionMenu();
});

$('#composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  if (state.running) {
    toast('Agent is working — press STOP to interrupt');
    return;
  }
  input.value = '';
  syncComposer();
  renderComposerMentions();
  closeMentionMenu();
  addUserMessage(text);
  runAgent(text);
});

$('#suggestions').addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  if (chip.id === 'mentionChip') { openMentionAtCursor(); return; }
  if (state.running) return toast('Agent is working — press STOP to interrupt');
  addUserMessage(chip.dataset.prompt);
  runAgent(chip.dataset.prompt);
});

/* ── Tasks ─────────────────────────────────────────────── */

function statusBadge(status) {
  if (status === 'running') return `<span class="badge badge--running"><span class="dot"></span>Running</span>`;
  if (status === 'success') return `<span class="badge badge--success"><span class="dot"></span>Success</span>`;
  if (status === 'cancelled') return `<span class="badge badge--cancelled"><span class="dot"></span>Stopped</span>`;
  return `<span class="badge badge--failed"><span class="dot"></span>Failed</span>`;
}

function updateDeviceStats() {
  const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
  const actions = state.tasks.reduce((n, task) => n + task.steps.length, 0);
  set('statActions', actions);
  set('statTasks', state.tasks.length);
  set('statApps', state.apps.length);
}

function renderTasks() {
  updateDeviceStats();
  const list = $('#taskList');
  if (!list) return;

  const running = state.tasks.filter((t) => t.status === 'running').length;
  const done = state.tasks.filter((t) => t.status === 'success').length;
  $('#tasksSub').textContent = `${running} active · ${done} completed`;

  const visible = state.tasks.filter((t) => {
    if (state.filter === 'running') return t.status === 'running';
    if (state.filter === 'done') return t.status !== 'running';
    return true;
  });

  if (!visible.length) {
    list.innerHTML = `<div class="empty">${icon('tasks')}<div>No tasks here yet.</div></div>`;
    return;
  }

  list.innerHTML = visible
    .map((task, i) => {
      const doneSteps = task.steps.filter((s) => s.status === 'done').length;
      const pct = Math.round((doneSteps / task.steps.length) * 100);
      return `
      <button class="task-card" data-task="${task.id}" style="animation-delay:${i * 45}ms">
        <div class="task-card__top">
          <span class="task-card__title">${esc(task.title)}</span>
          ${statusBadge(task.status)}
        </div>
        <div class="task-card__meta">
          <span>${icon('tasks')}${doneSteps}/${task.steps.length} steps</span>
          <span>${icon('clock')}${task.at}</span>
          <span>${icon('bolt')}local</span>
        </div>
        ${task.status === 'running' ? `<div class="progress"><span style="width:${pct}%"></span></div>` : ''}
      </button>`;
    })
    .join('');
}

$('#taskFilter').addEventListener('click', (e) => {
  const btn = e.target.closest('.segmented__item');
  if (!btn) return;
  state.filter = btn.dataset.filter;
  $$('.segmented__item').forEach((b) => b.classList.toggle('is-active', b === btn));
  renderTasks();
});

$('#taskList').addEventListener('click', (e) => {
  const card = e.target.closest('.task-card');
  if (card) openTaskDetail(card.dataset.task);
});

function openTaskDetail(id) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  const doneSteps = task.steps.filter((s) => s.status === 'done').length;

  const timeline = task.steps
    .map((step) => {
      const cls =
        step.status === 'done' ? 'is-done'
        : step.status === 'running' ? 'is-running'
        : step.status === 'failed' ? 'is-failed'
        : step.status === 'cancelled' ? 'is-cancelled'
        : '';
      const node =
        step.status === 'done'
          ? icon('check')
          : step.status === 'running'
          ? '<span class="spinner"></span>'
          : step.status === 'failed'
          ? icon('x')
          : step.status === 'cancelled'
          ? icon('stop')
          : '';
      return `
        <div class="timeline__step ${cls}">
          <span class="timeline__node">${node}</span>
          <span class="timeline__body">
            <span class="timeline__title">${esc(step.name)}</span>
            <span class="timeline__meta">${step.status}</span>
          </span>
        </div>`;
    })
    .join('');

  const html = `
    <div class="detail-head">
      <p class="detail-title">${esc(task.title)}</p>
      ${statusBadge(task.status)}
    </div>
    <div class="detail-stats">
      <div class="detail-stat"><strong>${doneSteps}/${task.steps.length}</strong><span>Steps</span></div>
      <div class="detail-stat"><strong>${task.duration}</strong><span>Duration</span></div>
      <div class="detail-stat"><strong>$${task.cost.toFixed(3)}</strong><span>Cost</span></div>
    </div>
    <div class="timeline">${timeline}</div>`;

  openSheet('Task detail', html);
}

/* ── Console controls ──────────────────────────────────── */

$('#pauseBtn').addEventListener('click', () => {
  if (!state.running) return toast('No active run');
  state.paused = !state.paused;
  const btn = $('#pauseBtn');
  btn.innerHTML = state.paused ? `${icon('play')}<span>Resume</span>` : `${icon('pause')}<span>Pause</span>`;
  const pill = $('#sessionPill');
  pill.textContent = state.paused ? 'Paused' : 'Running';
  pill.className = `pill pill--ghost${state.paused ? ' is-paused' : ''}`;
  $('#consoleStatus').textContent = state.paused ? 'Paused by user' : 'Live session';
  log('sys', state.paused ? 'run paused' : 'run resumed');
});

$('#killBtn').addEventListener('click', () => {
  if (!state.running) return toast('Nothing is running');
  state.killed = true;
  state.paused = false;
  const btn = $('#killBtn');
  btn.classList.add('is-stopped');
  btn.innerHTML = `${icon('stop')}<span>Stopped</span>`;
  const pill = $('#sessionPill');
  pill.className = 'pill is-stopped';
  pill.textContent = 'Stopped';
  $('#consoleStatus').textContent = 'Session stopped';
  setCurrentAction('Stopped by user');
  log('error', 'kill switch engaged — all actions halted');
  toast('Kill switch engaged');
});

$('#clearLog').addEventListener('click', () => {
  state.logs = [];
  renderLog();
});

/* ── Providers ─────────────────────────────────────────── */

$('#providerList').addEventListener('click', async (e) => {
  const edit = e.target.closest('[data-edit]');
  if (edit) {
    openProviderSheet(edit.dataset.edit);
    return;
  }
  const card = e.target.closest('.provider-card');
  if (!card) return;
  const provider = state.providers.find((p) => p.id === card.dataset.provider);
  if (!provider) return;
  try {
    await providerApi.activate(provider.id);
  } catch (err) {
    toast(err.message || 'Could not activate provider');
    return;
  }
  state.providers.forEach((p) => { p.active = p.id === provider.id; });
  state.provider = { name: provider.name, model: provider.model };
  renderProviders();
  updateSettingsProvider();
  setAgentStatus(`${provider.name} · Ready`);
  toast(`${provider.name} active`);
});

async function openDeviceSheet() {
  const d = await loadDeviceProfile();
  const rows = [
    ['Phone', `${d.manufacturer || ''} ${d.model || ''}`.trim() || 'Unknown'],
    ['Brand', d.brand || '—'],
    ['Android', d.release ? `${d.release} · SDK ${d.sdk}` : '—'],
    ['OEM skin', d.skin || '—'],
    ['Screen', d.width ? `${d.width}×${d.height} @ ${d.density}dpi` : '—'],
    ['Accessibility', d.accessibilityEnabled ? 'Enabled' : 'Off'],
    ['Overlay', d.overlay ? 'Allowed' : 'Missing'],
    ['Notifications', d.notifications ? 'Allowed' : 'Missing'],
  ];
  const actions = [
    ['Accessibility settings', 'accessibility'],
    ['Overlay permission', 'overlay'],
    ['Battery optimization', 'battery'],
    ['Autostart', 'autostart'],
    ['App info', 'app'],
  ];
  const rowsHtml = rows.map(([label, value]) => `<div class="settings-row"><span class="settings-row__text"><strong>${esc(label)}</strong><small>${esc(String(value))}</small></span></div>`).join('');
  const actionsHtml = actions.map(([label, kind]) => `<button class="settings-row" data-device="${kind}"><span class="settings-row__text"><strong>${esc(label)}</strong><small>Open</small></span><svg class="i chev"><use href="#i-chevron-right"/></svg></button>`).join('');
  openSheet('Device', `<div class="settings-group">${rowsHtml}</div><div class="settings-group">${actionsHtml}</div><p class="hint">${icon('info')} Detected ${esc(d.skin || 'Android')} control profile. Use Autostart and Battery for reliable background control.</p>`);
  document.querySelectorAll('[data-device]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (hasBridge('openDeviceSettings')) window.AndroidAgent.openDeviceSettings(btn.dataset.device);
    });
  });
}

function openMemorySheet() {
  const m = state.memory || {};
  const rows = [
    ['Current goal', m.current_goal || '—'],
    ['Selected app', m.selected_application || '—'],
    ['Task status', m.task_status || 'idle'],
    ['Last screen', m.last_verified_screen || '—'],
    ['Completed steps', String((m.completed_steps || []).length)],
    ['Instructions', String((m.previous_user_instructions || []).length)],
  ];
  const body = rows.map(([label, value]) => `<div class="settings-row"><span class="settings-row__text"><strong>${esc(label)}</strong><small>${esc(String(value))}</small></span></div>`).join('');
  openSheet('Memory', `<div class="settings-group">${body}</div><p class="hint">${icon('info')} Chat remembers the conversation and resolves “it / that app / continue / အဲဒါ / ဆက်လုပ်”.</p><button class="btn btn--danger" id="clearMemory">Clear conversation memory</button>`);
  const clear = $('#clearMemory');
  if (clear) clear.addEventListener('click', clearAgentMemory);
}

function openDiagnosticsSheet() {
  let diag = {};
  try {
    diag = hasBridge('diagnostics') ? JSON.parse(window.AndroidAgent.diagnostics() || '{}') : {};
  } catch (err) {
    diag = { ok: false, error: err.message };
  }
  const rows = [
    ['Accessibility enabled', diag.accessibilityEnabled],
    ['Accessibility connected', diag.connected],
    ['Screen capture', diag.screenShareSupported],
    ['Provider storage', diag.providerStorage],
    ['Providers saved', diag.providers],
    ['Active provider', diag.activeProvider || 'On-device'],
    ['Overlay permission', diag.overlay],
    ['Notifications', diag.notifications],
    ['Android SDK', diag.sdk],
  ];
  const body = rows.map(([label, value]) => {
    const stateText = value === true ? 'OK' : value === false ? 'Missing' : (value === undefined || value === null || value === '' ? '—' : String(value));
    return `<div class="settings-row"><span class="settings-row__text"><strong>${esc(label)}</strong><small>${esc(stateText)}</small></span></div>`;
  }).join('');
  const error = diag.ok === false ? `<p class="hint">${icon('info')} ${esc(diag.error || 'Diagnostics unavailable')}</p>` : '';
  openSheet('Diagnostics', `<div class="settings-group">${body}</div>${error}<p class="hint">${icon('info')} Accessibility off? Open Settings → Accessibility → Agent. Provider storage missing? Open AI Provider once.</p>`);
}

function openSystemPromptSheet() {
  const v3 = typeof SYSTEM_PROMPT_V3 === 'string' ? SYSTEM_PROMPT_V3 : '';
  openSheet('System prompt', `<p class="hint">${icon('info')} Agent uses this prompt for AI Provider chat and on-device actions.</p><pre class="debug-pre">${esc(PROVIDER_SYSTEM)}</pre>${v3 ? `<p class="hint">${icon('info')} Universal screen control (v3)</p><pre class="debug-pre">${esc(v3)}</pre>` : ''}`);
}

function openAboutSheet() {
  const html = `
    <div class="detail-stats">
      <div class="detail-stat"><strong>0.1</strong><span>Version</span></div>
      <div class="detail-stat"><strong>Java</strong><span>Native bridge</span></div>
      <div class="detail-stat"><strong>Apache-2.0</strong><span>License</span></div>
    </div>
    <p class="hint" style="padding-top:0">${icon('sparkle')} Agent is an Android WebView app with a real AccessibilityService. It can use the on-device deterministic planner or your own OpenAI-compatible, Anthropic, or Gemini provider. Every action runs on this device; sensitive sends ask for confirmation.</p>
    <div class="settings-group" style="margin-top:4px">
      <div class="settings-row settings-row--static"><span class="settings-row__icon">${icon('code')}</span><span class="settings-row__text"><strong>Android · WebView · AccessibilityService</strong><small>Real on-device actions · screen share · overlay</small></span></div>
      <div class="settings-row settings-row--static"><span class="settings-row__icon">${icon('bolt')}</span><span class="settings-row__text"><strong>Java 17 · Gradle 8.9 · API 35</strong><small>minSdk 26 · targetSdk 35</small></span></div>
      <div class="settings-row settings-row--static"><span class="settings-row__icon">${icon('moon')}</span><span class="settings-row__text"><strong>Black &amp; Gray</strong><small>Single theme · no accent colours</small></span></div>
    </div>
    <div class="settings-group" style="margin-top:4px">
      <div class="settings-row settings-row--static"><span class="settings-row__icon">${icon('user')}</span><span class="settings-row__text"><strong>Admin</strong><small>amkyaw-dev</small></span></div>
      <div class="settings-row settings-row--static"><span class="settings-row__icon">${icon('globe')}</span><span class="settings-row__text"><strong>GitHub</strong><small>github.com/amkyaw-dev</small></span></div>
      <div class="settings-row settings-row--static"><span class="settings-row__icon">${icon('send')}</span><span class="settings-row__text"><strong>Contact / Issues</strong><small>github.com/amkyaw-dev/android-ai-agent/issues</small></span></div>
    </div>
    <p class="hint">${icon('lock')} Provider keys are stored in Android Keystore-backed encrypted preferences. There is no demo mode or fake task history.</p>`;
  openSheet('About Agent', html);
}

function openDebugSheet() {
  const html = `
    <div class="settings-group" style="margin:0">
      <button class="settings-row" data-debug="ui-tree">
        <span class="settings-row__icon">${icon('eye')}</span>
        <span class="settings-row__text"><strong>UI tree</strong><small>Read the real accessibility tree</small></span>
        <svg class="i chev"><use href="#i-chevron-right"/></svg>
      </button>
      <button class="settings-row" data-debug="device">
        <span class="settings-row__icon">${icon('phone')}</span>
        <span class="settings-row__text"><strong>Device state</strong><small>Screen, lock and network</small></span>
        <svg class="i chev"><use href="#i-chevron-right"/></svg>
      </button>
      <button class="settings-row" data-debug="tools">
        <span class="settings-row__icon">${icon('bolt')}</span>
        <span class="settings-row__text"><strong>Provider tools</strong><small>The exact tool schema sent to the model</small></span>
        <svg class="i chev"><use href="#i-chevron-right"/></svg>
      </button>
      <button class="settings-row" data-debug="console">
        <span class="settings-row__icon">${icon('terminal')}</span>
        <span class="settings-row__text"><strong>Event log</strong><small>Open the live automation console</small></span>
        <svg class="i chev"><use href="#i-chevron-right"/></svg>
      </button>
    </div>
    <p class="hint">${icon('info')} Real bridge output. No mock values.</p>`;
  openSheet('Developer tools', html, (body) => {
    body.addEventListener('click', async (e) => {
      const row = e.target.closest('[data-debug]');
      if (!row) return;
      const kind = row.dataset.debug;
      if (kind === 'console') { closeSheet(); switchTab('console'); return; }
      if (kind === 'tools') {
        openSheet('Provider tools', `<pre class="debug-pre">${esc(JSON.stringify(PROVIDER_TOOLS.map((t) => t.function), null, 2))}</pre><p class="hint">${icon('info')} These are the tools sent to the provider.</p>`);
        return;
      }
      if (!hasNative()) { toast('Enable on-device control first'); return; }
      const tool = kind === 'ui-tree' ? 'get_ui_tree' : 'get_device_state';
      try {
        const raw = window.AndroidAgent.execute(tool, '{}');
        openSheet(tool === 'get_ui_tree' ? 'UI tree' : 'Device state', `<pre class="debug-pre">${esc(raw)}</pre>`);
        log('sys', `debug · ${tool}`);
      } catch (err) {
        toast(err.message || 'Debug action failed');
      }
    });
  });
}

function openPermissionsSheet() {
  const items = state.permissionCatalog.length
    ? state.permissionCatalog.map((perm) => [perm.id, perm.label, perm.description])
    : [
        ['accessibility', 'Accessibility service', 'Read the screen and perform taps'],
        ['overlay', 'Display over other apps', 'Floating kill switch and progress'],
        ['notifications', 'Notification access', 'Read and summarize alerts'],
        ['usage', 'Usage access', 'Detect the foreground app'],
        ['ime', 'Agent keyboard', 'Type into any text field'],
        ['shizuku', 'Shizuku', 'ADB-level actions without root'],
      ];

  const html = `
    <div class="settings-group" style="margin:0 0 14px">
      ${items
        .map(
          ([key, title, desc]) => `
        <label class="settings-row">
          <span class="settings-row__icon">${icon(permissionIcon(key))}</span>
          <span class="settings-row__text"><strong>${esc(title)}</strong><small>${esc(desc)}</small></span>
          <input type="checkbox" class="switch" data-perm="${key}" ${state.permissions[key] ? 'checked' : ''} />
        </label>`
        )
        .join('')}
    </div>
    <p class="hint">${icon('info')} Permissions can be revoked at any time from Android Settings. Agent degrades gracefully when one is missing.</p>`;

  openSheet('Permissions', html, (body) => {
    body.addEventListener('change', (e) => {
      const box = e.target.closest('[data-perm]');
      if (!box) return;
      state.permissions[box.dataset.perm] = box.checked;
      updatePermissionBadge();
      refreshAppAccess();
      renderStartPage();
    });
  });
}

function updatePermissionBadge() {
  const ids = state.permissionCatalog.length
    ? state.permissionCatalog.map((perm) => perm.id)
    : Object.keys(state.permissions);
  const granted = ids.filter((id) => state.permissions[id]).length;
  const total = ids.length;
  const count = $('#permCount');
  if (count) count.textContent = String(granted);
  const totalEl = $('#permTotal');
  if (totalEl) totalEl.textContent = String(total);
  const badge = $('#permBadge');
  if (!badge) return;
  if (granted === total) {
    badge.textContent = 'All granted';
    badge.classList.add('is-ok');
  } else {
    badge.textContent = `${total - granted} missing`;
    badge.classList.remove('is-ok');
  }
}


/* ── Settings actions ──────────────────────────────────── */

document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;
  const action = trigger.dataset.action;

  if (action === 'new-chat') {
    if (state.running) return toast('Stop the current run first');
    [...state.workflows].forEach((workflow) => workflow.destroy());
    state.workflows.clear();
    const shareHost = $('#screenShareHost');
    if (shareHost) { shareHost.hidden = true; shareHost.innerHTML = ''; }
    const scriptHost = $('#liveScriptHost');
    const scriptLines = $('#liveScriptLines');
    if (scriptHost) scriptHost.hidden = true;
    if (scriptLines) scriptLines.innerHTML = '';
    $('#messageStream').innerHTML = '';
    $('#suggestions').hidden = false;
    greet();
    toast('New chat');
  }
  if (action === 'go-console') switchTab('console');
  if (action === 'go-providers') switchTab('providers');
  if (action === 'add-provider') openProviderSheet();
  if (action === 'permissions') openPermissionsSheet();
  if (action === 'onboarding') startOnboarding();
  if (action === 'start') showStart();
  if (action === 'close-start') closeStart();
  if (action === 'start-chat') { switchTab('chat'); input.focus(); }
  if (action === 'start-console') switchTab('console');
  if (action === 'mention') openMentionAtCursor();
  if (action === 'about') openAboutSheet();
  if (action === 'system-prompt') openSystemPromptSheet();
  if (action === 'diagnostics') openDiagnosticsSheet();
  if (action === 'device') openDeviceSheet();
  if (action === 'memory') openMemorySheet();
  if (action === 'debug') openDebugSheet();
});

/* ── Sheet plumbing ────────────────────────────────────── */

let sheetTimer;
let sheetCleanup = null;

function isSheetOpen() {
  const layer = $('#sheetLayer');
  return Boolean(layer && !layer.hidden && layer.classList.contains('is-open'));
}

function openWorkflowSheet(plan, task, live) {
  const html = `
    <div class="wf-sheet">
      <div data-wf-full></div>
      <div class="wf-sheet__meta">
        <span>${icon('bolt')} ${esc(task ? task.id : 'task')}</span>
        <span>agent_activity · event stream</span>
      </div>
      <p class="wf-sheet__hint">Every node and arrow is driven by the run's <code>agent_activity</code> events. Play, pause, or replay the recorded motion.</p>
    </div>`;
  openSheet('Agent workflow', html, (body) => {
    const full = new window.AgentWorkflow(body.querySelector('[data-wf-full]'), { plan, taskId: task ? task.id : '' });
    state.workflows.add(full);
    if (live) live.attach(full);
    return () => {
      if (live) live.detach(full);
      full.destroy();
    };
  });
}

function openSheet(title, html, mount) {
  if (sheetCleanup) {
    try { sheetCleanup(); } catch (err) { /* stale sheet cleanup */ }
    sheetCleanup = null;
  }
  const layer = $('#sheetLayer');
  clearTimeout(sheetTimer);
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = html;
  layer.hidden = false;
  requestAnimationFrame(() => layer.classList.add('is-open'));
  if (mount) {
    const cleanup = mount($('#sheetBody'));
    if (typeof cleanup === 'function') sheetCleanup = cleanup;
  }
}

function closeSheet() {
  if (sheetCleanup) {
    try { sheetCleanup(); } catch (err) { /* stale sheet cleanup */ }
    sheetCleanup = null;
  }
  const layer = $('#sheetLayer');
  layer.classList.remove('is-open');
  sheetTimer = setTimeout(() => { layer.hidden = true; }, 480);
}

$$('[data-close-sheet]').forEach((el) => el.addEventListener('click', closeSheet));

/* ── Onboarding ────────────────────────────────────────── */

const onboardingSteps = [
  {
    title: 'Welcome to Agent',
    text: 'A quiet, capable agent that lives on your phone. It sees the screen, taps, types, and finishes tasks across apps — with a kill switch always in reach.',
    icon: 'sparkle',
  },
  {
    title: 'Grant the essentials',
    text: 'Agent needs a few permissions before it can act. Tap each one to enable it.',
    icon: 'shield',
    perms: [
      ['accessibility', 'Accessibility'],
      ['overlay', 'Display over apps'],
      ['notifications', 'Notifications'],
    ],
  },
  {
    title: 'Enable on-device control',
    text: 'Turn on Agent in Android Accessibility settings. Every action runs locally on this device — no cloud model is required.',
    icon: 'shield',
  },
  {
    title: 'You are all set',
    text: 'Try “Send a Telegram message to Mom saying I’ll be late”, or open the console to watch every step live.',
    icon: 'check',
  },
];

let onboardIndex = 0;

function startOnboarding() {
  onboardIndex = 0;
  $('#onboarding').hidden = false;
  renderOnboarding();
}

function renderOnboarding() {
  const step = onboardingSteps[onboardIndex];
  const track = $('#onboardTrack');
  track.innerHTML = onboardingSteps
    .map((_, i) => `<span class="${i <= onboardIndex ? 'is-done' : ''}"><i></i></span>`)
    .join('');

  $('#onboardArt').innerHTML = `<div class="art-icon">${icon(step.icon)}</div>`;
  $('#onboardStep').textContent = `Step ${onboardIndex + 1} of ${onboardingSteps.length}`;
  $('#onboardTitle').textContent = step.title;
  $('#onboardText').innerHTML = esc(step.text);

  if (step.perms) {
    const list = document.createElement('div');
    list.className = 'perm-list';
    list.innerHTML = step.perms
      .map(
        ([key, label]) => `
        <button type="button" class="perm-item ${state.permissions[key] ? 'is-on' : ''}" data-perm-toggle="${key}">
          ${icon(state.permissions[key] ? 'check' : 'x')}
          <span>${label}</span>
          <span class="state">${state.permissions[key] ? 'granted' : 'tap to grant'}</span>
        </button>`
      )
      .join('');
    $('#onboardText').appendChild(list);
    list.addEventListener('click', (e) => {
      const item = e.target.closest('[data-perm-toggle]');
      if (!item) return;
      const key = item.dataset.permToggle;
      state.permissions[key] = !state.permissions[key];
      renderOnboarding();
      updatePermissionBadge();
    });
  }

  $('#onboardBack').disabled = onboardIndex === 0;
  $('#onboardNext').textContent = onboardIndex === onboardingSteps.length - 1 ? 'Get started' : 'Continue';
}

$('#onboardNext').addEventListener('click', () => {
  if (onboardIndex < onboardingSteps.length - 1) {
    onboardIndex += 1;
    renderOnboarding();
  } else {
    closeOnboarding();
    showStart();
    toast('Set up apps and skills');
  }
});

$('#onboardBack').addEventListener('click', () => {
  if (onboardIndex > 0) {
    onboardIndex -= 1;
    renderOnboarding();
  }
});

$('#onboardSkip').addEventListener('click', closeOnboarding);

function closeOnboarding() {
  $('#onboarding').hidden = true;
  try {
    localStorage.setItem('agent.onboarded', '1');
  } catch (_) {}
}

/* ── Get started page ──────────────────────────────────── */

function showStart() {
  if (state.activeTab !== 'start') state.startPrevTab = state.activeTab;
  switchTab('start');
  renderStartPage();
  const scroll = $('#startScroll');
  if (scroll) scroll.scrollTop = 0;
}

function closeStart() {
  const target = state.startPrevTab && state.startPrevTab !== 'start' ? state.startPrevTab : 'chat';
  switchTab(target);
}

function startProgress() {
  const core = ['accessibility', 'overlay', 'notifications'];
  const permsOk = core.every((id) => state.permissions[id] === true);
  const modelOk = state.providers.some((p) => p.active);
  const appsOk = state.apps.length > 0 && state.apps.every((a) => a.allowed);
  const skillsOk = state.skills.length > 0;
  const steps = [permsOk, modelOk, appsOk, skillsOk];
  return { steps, count: steps.filter(Boolean).length };
}

function renderStartPage() {
  const permsBox = $('#startPermissions');
  if (!permsBox) return;

  const { count } = startProgress();
  const pct = Math.round((count / 4) * 100);
  const progress = $('#startProgress');
  if (progress) progress.textContent = `${count}/4`;
  const sub = $('#startSub');
  if (sub) sub.textContent = count === 4 ? 'Ready to go' : `${4 - count} step${4 - count > 1 ? 's' : ''} left`;
  const ring = $('#startRing');
  if (ring) {
    ring.style.setProperty('--p', pct);
    const label = $('#startRingLabel');
    if (label) label.textContent = `${pct}%`;
  }

  const catalog = state.permissionCatalog.length ? state.permissionCatalog : FALLBACK_PERMISSIONS;
  permsBox.innerHTML = catalog.map((perm) => `
    <label class="start-perm">
      <span class="start-perm__text">
        <strong>${esc(perm.label)}</strong>
        <small>${esc(perm.description)}</small>
      </span>
      <span class="start-perm__risk">${esc(perm.risk || 'normal')}</span>
      <input type="checkbox" class="switch" data-start-perm="${perm.id}" ${state.permissions[perm.id] ? 'checked' : ''} />
    </label>`).join('');

  const appsCount = $('#startAppsCount');
  if (appsCount) appsCount.textContent = `${state.apps.length} app${state.apps.length === 1 ? '' : 's'}`;
  const appsBox = $('#startApps');
  if (appsBox) {
    appsBox.innerHTML = state.apps.length
      ? state.apps.map((app) => `
        <button type="button" class="start-app ${app.allowed ? '' : 'is-blocked'}" data-start-app="${app.id}">
          <span class="start-app__top">
            <span class="start-app__icon">${icon(app.glyph)}</span>
            <span class="start-app__name">${esc(app.name)}</span>
          </span>
          <span class="start-app__meta">${esc(app.category)} · ${(app.permissions || []).length} perm</span>
          <span class="start-app__state">${app.allowed ? '<span class="dot"></span>ready' : `${icon('lock')}blocked`}</span>
        </button>`).join('')
      : '<div class="start-empty">Loading installed apps…</div>';
  }

  const skillsCount = $('#startSkillsCount');
  if (skillsCount) skillsCount.textContent = `${state.skills.length} Skill.md`;
  const skillsBox = $('#startSkills');
  if (skillsBox) {
    skillsBox.innerHTML = state.skills.length
      ? state.skills.map((skill) => `
        <button type="button" class="start-skill" data-start-skill="${skill.id}">
          <span class="start-skill__icon">${icon('book')}</span>
          <span class="start-skill__text">
            <strong>${esc(skill.name)}</strong>
            <small>${esc(skill.file)} · ${(skill.tools || []).length} tools</small>
          </span>
          <span class="start-skill__risk">${esc(skill.risk || 'safe')}</span>
        </button>`).join('')
      : '<div class="start-empty">Loading Skill.md files…</div>';
  }

  const active = state.providers.find((p) => p.active) || { name: state.provider.name, model: state.provider.model, letter: state.provider.name[0], status: 'Ready' };
  const modelBox = $('#startModel');
  if (modelBox) {
    modelBox.innerHTML = `
      <span class="start-model__logo">${esc((active.letter || active.name[0] || 'A').toUpperCase())}</span>
      <span class="start-model__text">
        <strong>${esc(active.name)}</strong>
        <small>${esc(active.model)} · ${esc(active.status || 'Connected')}</small>
      </span>
      ${icon('chevron-right')}`;
  }

  const appsMeta = $('#sysAppsMeta');
  if (appsMeta) appsMeta.textContent = `${state.apps.length} installed apps · JSON`;
  const permsMeta = $('#sysPermsMeta');
  if (permsMeta) permsMeta.textContent = `${catalog.length} permissions · JSON`;
  const skillsMeta = $('#sysSkillsMeta');
  if (skillsMeta) skillsMeta.textContent = `${state.skills.length} Skill.md files`;
}

$('#startScroll').addEventListener('change', (e) => {
  const box = e.target.closest('[data-start-perm]');
  if (!box) return;
  state.permissions[box.dataset.startPerm] = box.checked;
  refreshAppAccess();
  updatePermissionBadge();
  renderStartPage();
  toast(`${box.checked ? 'Granted' : 'Revoked'} · ${permissionById(box.dataset.startPerm).label}`);
});

$('#startScroll').addEventListener('click', (e) => {
  const appBtn = e.target.closest('[data-start-app]');
  if (appBtn) { openAppSheet(appBtn.dataset.startApp); return; }
  const skillBtn = e.target.closest('[data-start-skill]');
  if (skillBtn) { openSkillSheet(skillBtn.dataset.startSkill); return; }
  const fileBtn = e.target.closest('[data-system-file]');
  if (fileBtn) openSystemFile(fileBtn.dataset.systemFile);
});

$('#grantAll').addEventListener('click', () => {
  state.permissionCatalog.forEach((perm) => { state.permissions[perm.id] = true; });
  refreshAppAccess();
  updatePermissionBadge();
  renderStartPage();
  toast('All permissions granted');
});

function openAppSheet(appId) {
  const app = state.apps.find((a) => a.id === appId);
  if (!app) return;
  const missing = missingPermissions(app);
  const skill = skillForApp(app);
  const permChips = (app.permissions || []).length
    ? app.permissions.map((id) => {
        const perm = permissionById(id);
        const on = state.permissions[id] === true;
        return `<span class="perm-chip ${on ? 'is-on' : ''}">${on ? icon('check') : icon('lock')}${esc(perm.label)}</span>`;
      }).join('')
    : '<span class="perm-chip is-on">No special permissions</span>';

  const html = `
    <div class="app-detail__head">
      <span class="start-app__icon">${icon(app.glyph)}</span>
      <div>
        <strong>${esc(app.name)}</strong>
        <small>${esc(app.package)} · ${esc(app.category)}</small>
      </div>
    </div>
    <p class="app-detail__desc">${esc(app.description)}</p>
    <div class="field">
      <span class="field__label">Permissions</span>
      <div class="perm-chips">${permChips}</div>
    </div>
    ${missing.length ? `<button type="button" class="btn btn--ghost" id="grantApp" style="width:100%;margin-bottom:10px">Grant ${missing.map((p) => esc(p.label)).join(', ')}</button>` : ''}
    ${skill ? `
      <button type="button" class="start-skill" id="openSkill" style="border:1px solid var(--line);border-radius:14px;margin-bottom:10px">
        <span class="start-skill__icon">${icon('book')}</span>
        <span class="start-skill__text"><strong>${esc(skill.name)}</strong><small>${esc(skill.file)} · ${(skill.tools || []).length} tools</small></span>
        <span class="start-skill__risk">${esc(skill.risk || 'safe')}</span>
      </button>` : ''}
    <label class="settings-row" style="border:1px solid var(--line);border-radius:14px;margin-bottom:10px">
      <span class="settings-row__text"><strong>Allow app control</strong><small>Let Agent tap and type in ${esc(app.name)}</small></span>
      <input type="checkbox" class="switch" id="appAllow" ${state.appAccess[app.id] !== false ? 'checked' : ''} />
    </label>
    <div class="app-detail__actions">
      <button type="button" class="btn btn--ghost" id="previewApp">Preview</button>
      <button type="button" class="btn btn--primary" id="tryApp">Try @${esc(app.mention)}</button>
    </div>`;

  openSheet(app.name, html, (body) => {
    const grant = body.querySelector('#grantApp');
    if (grant) {
      grant.addEventListener('click', () => {
        missing.forEach((perm) => { state.permissions[perm.id] = true; });
        refreshAppAccess();
        updatePermissionBadge();
        renderStartPage();
        closeSheet();
        toast(`Granted · ${missing.map((p) => p.label).join(', ')}`);
      });
    }
    const skillBtn = body.querySelector('#openSkill');
    if (skillBtn) skillBtn.addEventListener('click', () => openSkillSheet(skill.id));
    const allow = body.querySelector('#appAllow');
    if (allow) {
      allow.addEventListener('change', () => {
        state.appAccess[app.id] = allow.checked;
        refreshAppAccess();
        renderStartPage();
        toast(allow.checked ? `${app.name} allowed` : `${app.name} blocked`);
      });
    }
    body.querySelector('#previewApp').addEventListener('click', () => openPreviewSheet(app));
    body.querySelector('#tryApp').addEventListener('click', () => {
      closeSheet();
      switchTab('chat');
      insertMentionToken(app);
    });
  });
}

function previewBody(app) {
  if (app.id === 'telegram' || app.id === 'whatsapp') {
    return `<div class="pv-chat">${['Mom', 'Alex', 'Design crew', 'DHL'].map((name, i) => `
      <div class="pv-chatrow">
        <span class="pv-avatar">${name[0]}</span>
        <span class="pv-lines"><i style="width:${64 - i * 4}%"></i><i style="width:${40 + i * 5}%"></i></span>
        <span class="pv-time">${['9:38', '9:31', '9:12', '8:54'][i]}</span>
      </div>`).join('')}<div class="pv-composer"><span>Message</span><span class="pv-composer__send">${icon('arrow-up')}</span></div></div>`;
  }
  if (app.id === 'chrome') {
    return `<div class="pv-search"><span class="pv-dot"></span><i style="width:52%"></i></div>
      <div class="pv-cards">${[1, 2, 3].map((i) => `
        <div class="pv-card"><i style="width:${70 - i * 8}%"></i><i style="width:${44 + i * 5}%"></i><i style="width:${58 - i * 4}%"></i></div>`).join('')}</div>`;
  }
  if (app.id === 'maps') {
    return `<div class="pv-map">
      <span class="pv-map__route"></span>
      <span class="pv-map__pin">${icon('pin')}</span>
      <div class="pv-map__card"><strong>12 min · 4.2 km</strong><small>Fastest route · light traffic</small></div>
    </div>`;
  }
  if (app.id === 'camera') {
    return `<div class="pv-camera"><span class="pv-camera__grid"></span><span class="pv-camera__shutter"></span></div>`;
  }
  if (app.id === 'spotify') {
    return `<div class="pv-music">
      <span class="pv-album"></span>
      <span class="pv-lines"><i style="width:58%"></i><i style="width:34%"></i></span>
      <span class="pv-controls">${icon('pause')}<span class="pv-playbtn">${icon('play')}</span>${icon('more')}</span>
    </div>`;
  }
  if (app.id === 'youtube') {
    return `<div class="pv-grid">${[1, 2, 3, 4].map(() => `<span class="pv-thumb"><span class="pv-play">${icon('play')}</span></span>`).join('')}</div>`;
  }
  if (app.id === 'gmail') {
    return `<div class="pv-mail">${[1, 2, 3].map((i) => `
      <div class="pv-mailrow"><span class="pv-dot"></span><span class="pv-lines"><i style="width:${62 - i * 6}%"></i><i style="width:${38 + i * 5}%"></i></span><span class="pv-time">${['9:40', '9:12', '8:47'][i - 1]}</span></div>`).join('')}</div>`;
  }
  if (app.id === 'clock') {
    return `<div class="pv-clock"><strong>10:00</strong><small>Timer · running</small><span class="pv-pill">${icon('pause')} Pause</span></div>`;
  }
  if (app.id === 'photos') {
    return `<div class="pv-photos">${Array.from({ length: 9 }, (_, i) => `<span style="--i:${i}"></span>`).join('')}</div>`;
  }
  if (app.id === 'settings') {
    return `<div class="pv-settings">${['Wi-Fi', 'Bluetooth', 'Dark theme'].map((name, i) => `
      <div class="pv-setrow"><span>${name}</span><span class="pv-toggle ${i < 2 ? 'is-on' : ''}"></span></div>`).join('')}</div>`;
  }
  if (app.id === 'tiktok') {
    return `<div class="pv-social"><span class="pv-social__video"></span><span class="pv-social__rail">${icon('chat')}${icon('send')}${icon('more')}</span></div>`;
  }
  if (app.id === 'motion') {
    return `<div class="pv-motion">
      <div class="pv-motion__stage">
        <span class="pv-motion__orb"></span>
        <span class="pv-motion__word">PRODUCT</span>
        <span class="pv-motion__play">${icon('play')}</span>
      </div>
      <div class="pv-motion__timeline">
        ${[0, 1, 2].map((row) => `<span class="pv-motion__track"><i style="width:${[78, 54, 66][row]}%"></i>${[0, 1, 2, 3].map((k) => `<b style="left:${10 + k * 22 + row * 4}%"></b>`).join('')}</span>`).join('')}
      </div>
    </div>`;
  }
  return `<div class="pv-lines"><i style="width:70%"></i><i style="width:48%"></i><i style="width:60%"></i></div>`;
}

function openPreviewSheet(app) {
  const skill = skillForApp(app);
  const isBuilt = Boolean(app.built);
  const html = `
    <div class="preview-frame">
      <div class="preview-screen">
        <div class="preview-status">
          <span>${shortTime()}</span>
          <span class="preview-status__icons">${icon('signal')}${icon('wifi')}${icon('battery')}</span>
        </div>
        <div class="preview-appbar">
          <span class="preview-appbar__icon">${icon(app.glyph)}</span>
          <strong>${esc(app.name)}</strong>
          <span>${esc(app.category)}</span>
        </div>
        <div class="preview-body">${previewBody(app)}</div>
      </div>
    </div>
    <div class="preview-meta">
      <span>${icon('lock')} ${esc(app.package)}</span>
      <span>${app.allowed ? 'ready' : 'blocked'}</span>
    </div>
    <p class="preview-note">${isBuilt ? 'Built by the agent in this run. The preview renders the generated files before export.' : `Rendered from <code>assets/system/apps.json</code> and the ${esc(skill ? skill.name : app.name)} skill. This is the Preview sheet used while building the app.`}</p>
    <div class="preview-actions">
      <button type="button" class="btn btn--ghost" id="previewClose">Close</button>
      <button type="button" class="btn btn--primary" id="previewChat">${isBuilt ? 'Open chat' : 'Use in chat'}</button>
    </div>`;
  openSheet(`${app.name} preview`, html, (body) => {
    body.querySelector('#previewClose').addEventListener('click', closeSheet);
    body.querySelector('#previewChat').addEventListener('click', () => {
      closeSheet();
      switchTab('chat');
      if (!isBuilt) insertMentionToken(app);
    });
  });
}

async function openSkillSheet(skillId) {
  const skill = state.skills.find((s) => s.id === skillId);
  if (!skill) return;
  openSheet(skill.name, '<div class="skill-loading"><span class="spinner"></span> Loading Skill.md…</div>');
  let md = state.skillCache.get(skill.id);
  if (!md) {
    try {
      const res = await fetch(skill.file);
      if (!res.ok) throw new Error('not found');
      md = await res.text();
      state.skillCache.set(skill.id, md);
    } catch (err) {
      md = `# ${skill.name}\n\n${skill.description}\n\n> Skill file unavailable in this preview.`;
    }
  }
  const { meta, body } = parseFrontmatter(md);
  const chips = [
    meta.apps ? `apps · ${meta.apps}` : '',
    meta.permissions ? `perms · ${meta.permissions}` : '',
    meta.tools ? `tools · ${meta.tools}` : '',
    meta.risk ? `risk · ${meta.risk}` : '',
  ].filter(Boolean).map((text) => `<span>${esc(text)}</span>`).join('');
  $('#sheetBody').innerHTML = `
    ${chips ? `<div class="skill-meta">${chips}</div>` : ''}
    <div class="skill-doc">${renderMarkdown(body)}</div>
    <div class="skill-source">${icon('folder')} ${esc(skill.file)}</div>`;
}

async function openSystemFile(kind) {
  if (kind === 'skills') {
    const html = `<div class="start-skills">${state.skills.map((skill) => `
      <button type="button" class="start-skill" data-sheet-skill="${skill.id}">
        <span class="start-skill__icon">${icon('book')}</span>
        <span class="start-skill__text"><strong>${esc(skill.name)}</strong><small>${esc(skill.file)}</small></span>
        <span class="start-skill__risk">${esc(skill.risk || 'safe')}</span>
      </button>`).join('')}</div>
      <div class="skill-source">${icon('folder')} assets/system/skills/index.json · ${state.skills.length} files</div>`;
    openSheet('Skill.md files', html, (body) => {
      body.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-sheet-skill]');
        if (btn) openSkillSheet(btn.dataset.sheetSkill);
      });
    });
    return;
  }

  const path = kind === 'apps' ? SYSTEM_PATHS.apps : SYSTEM_PATHS.permissions;
  const title = kind === 'apps' ? 'apps.json' : 'permissions.json';
  openSheet(title, '<div class="skill-loading"><span class="spinner"></span> Reading…</div>');
  try {
    const res = await fetch(path);
    if (!res.ok) throw new Error('not found');
    const data = await res.json();
    $('#sheetBody').innerHTML = `
      <pre class="code-block">${esc(JSON.stringify(data, null, 2))}</pre>
      <div class="skill-source">${icon('folder')} ${esc(path)}</div>`;
  } catch (err) {
    $('#sheetBody').innerHTML = `<p class="hint">${icon('info')} Could not read ${esc(path)} in this preview.</p>`;
  }
}

function parseFrontmatter(md) {
  const match = md.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { meta: {}, body: md };
  const meta = {};
  match[1].split('\n').forEach((line) => {
    const index = line.indexOf(':');
    if (index > 0) meta[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  });
  return { meta, body: md.slice(match[0].length) };
}

function inlineMd(text) {
  let out = esc(text);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let list = null;
  let inCode = false;
  let code = [];
  const closeList = () => { if (list) { html += `</${list}>`; list = null; } };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        html += `<pre>${esc(code.join('\n'))}</pre>`;
        code = [];
        inCode = false;
      } else {
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) { code.push(line); continue; }
    if (!line.trim()) { closeList(); continue; }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = heading[1].length + 2;
      html += `<h${level}>${inlineMd(heading[2])}</h${level}>`;
      continue;
    }

    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      if (list !== 'ul') { closeList(); html += '<ul>'; list = 'ul'; }
      html += `<li>${inlineMd(bullet[1])}</li>`;
      continue;
    }

    const numbered = line.match(/^\s*\d+\.\s+(.*)$/);
    if (numbered) {
      if (list !== 'ol') { closeList(); html += '<ol>'; list = 'ol'; }
      html += `<li>${inlineMd(numbered[1])}</li>`;
      continue;
    }

    closeList();
    html += `<p>${inlineMd(line)}</p>`;
  }

  closeList();
  if (inCode) html += `<pre>${esc(code.join('\n'))}</pre>`;
  return html;
}

/* ── Greeting & init ───────────────────────────────────── */

function greet() {
  const assistant = addAssistantMessage();
  const welcome = assistant.addBubble();
  welcome.innerHTML = `
    <div class="welcome">
      <span class="welcome__eyebrow">On-device agent</span>
      <strong class="welcome__title">Hi, I’m Agent.</strong>
      <p class="welcome__text">I can see your screen, tap and type across apps, and run multi-step tasks.</p>
      <div class="welcome__chips">
        <span class="welcome__chip">@ Mention an app</span>
        <span class="welcome__chip">Starter tasks</span>
        <span class="welcome__chip">Confirm first</span>
      </div>
    </div>`;
  assistant.addMeta(shortTime());

  const starter = document.createElement('div');
  starter.className = 'starter';
  starter.innerHTML = `
    <div class="starter__row">
      <span class="starter__icon">${icon('globe')}</span>
      <div><strong>Screen awareness</strong><small>Reads the UI tree and captures frames for the preview</small></div>
    </div>
    <div class="starter__row">
      <span class="starter__icon">${icon('bolt')}</span>
      <div><strong>App control</strong><small>Taps, types, and swipes through accessibility</small></div>
    </div>
    <div class="starter__row">
      <span class="starter__icon">${icon('shield')}</span>
      <div><strong>Safe by default</strong><small>Asks before money, deletes, and sends</small></div>
    </div>
    <button type="button" class="starter__row starter__row--action" data-action="start">
      <span class="starter__icon">${icon('rocket')}</span>
      <div><strong>Get started</strong><small>Allow apps, permissions, and skills</small></div>
      ${icon('chevron-right')}
    </button>
    <button type="button" class="starter__row starter__row--action" data-prompt="Open Telegram">
      <span class="starter__icon">${icon('send')}</span>
      <div><strong>Open Telegram</strong><small>Launch a real app on this phone</small></div>
      ${icon('chevron-right')}
    </button>
    <div class="starter__hint"><span class="starter__at">@</span> Type @ in the composer to call an installed app</div>`;
  starter.querySelector('[data-prompt]').addEventListener('click', (e) => {
    if (state.running) return toast('Agent is working — press STOP to interrupt');
    const text = e.currentTarget.dataset.prompt;
    addUserMessage(text);
    runAgent(text);
  });
  assistant.stack.appendChild(starter);
  scrollChat();
}

async function init() {
  renderTasks();
  updatePermissionBadge();

  const confirmToggle = $('#settingConfirm');
  if (confirmToggle) {
    confirmToggle.checked = state.settings.confirmDangerous;
    confirmToggle.addEventListener('change', () => {
      state.settings.confirmDangerous = confirmToggle.checked;
      saveSettings();
      toast(confirmToggle.checked ? 'Dangerous actions will ask first' : 'Dangerous actions run without a prompt');
    });
  }
  const killToggle = $('#settingKillSwitch');
  if (killToggle) {
    killToggle.checked = state.settings.killSwitch;
    killToggle.addEventListener('change', () => {
      state.settings.killSwitch = killToggle.checked;
      saveSettings();
      toast(killToggle.checked ? 'Floating kill switch on' : 'Floating kill switch off');
    });
  }
  const backgroundToggle = $('#settingBackground');
  if (backgroundToggle) {
    backgroundToggle.checked = Boolean(state.settings.background);
    const applyBackground = (enabled) => {
      if (!hasBridge('setBackgroundMode')) {
        toast('Foreground service is available in the Android app');
        return;
      }
      try {
        window.AndroidAgent.setBackgroundMode(enabled);
        toast(enabled ? 'Background service on' : 'Background service off');
      } catch (err) {
        toast(err.message || 'Could not change background mode');
      }
    };
    backgroundToggle.addEventListener('change', () => {
      state.settings.background = backgroundToggle.checked;
      saveSettings();
      applyBackground(backgroundToggle.checked);
    });
    if (state.settings.background) applyBackground(true);
  }

  state.logs = [
    { t: clock(), tag: 'sys', message: 'agent ready' },
    { t: clock(), tag: 'sys', message: `system manifest · ${state.apps.length} apps · ${state.skills.length} skills` },
  ];
  renderLog();

  greet();
  setupNativeBanner();
  syncComposer();
  renderComposerMentions();
  renderStartPage();

  requestAnimationFrame(() => {
    moveIndicator();
    setTimeout(moveIndicator, 120);
  });

  const params = new URLSearchParams(location.search);
  const tab = params.get('tab');
  if (tab) switchTab(tab);

  if (params.get('onboarding') === '1') startOnboarding();
  if (params.get('start') === '1') showStart();

  const skillParam = params.get('skill');
  if (skillParam) openSkillSheet(skillParam);

  const mention = params.get('mention');
  if (mention) {
    input.value = `@${mention}`;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    syncComposer();
    renderComposerMentions();
    openMentionMenu(mention);
  }

  renderHistory();
  loadDeviceProfile().catch(() => {});
  loadNativeApps().catch(() => {});
  loadSystem()
    .then(() => {
      renderStartPage();
      renderComposerMentions();
    })
    .catch(() => {});
  loadProviders().catch(() => {});
}

init();
