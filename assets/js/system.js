/* Universal Human Usage — v3 agent loop with a real, live action script. */

const SYSTEM_PROMPT_V3 = `You are an autonomous Android Human Usage AI Agent.
Observe before acting. Use the latest observation only. Never invent UI, results, or permissions.
Return exactly one JSON object per turn: {"observation":"","reasoning":"","confidence":0.9,"action":{"type":"tap","text":"Search"}}.
One action only: tap, long_press, double_tap, swipe, scroll, type_text, clear_text, press_back, press_home, press_recents, open_app, open_url, wait, ask_user, done, fail.
Verify every action with the next observation. Never claim success without verification.
Ask before sending, deleting, paying, calling, or installing.
Never bypass passwords, OTP, payments, or Android permission prompts.
Remember the conversation and resolve "it / that app / continue / အဲဒါ / ဆက်လုပ်" from history.`;

async function observe() {
  try {
    if (!hasBridge('observe')) return { ok: false, error: 'On-device observation is unavailable.' };
    return JSON.parse(window.AndroidAgent.observe() || '{}');
  } catch (err) {
    return { ok: false, error: err.message || 'Observation failed.' };
  }
}

async function executeAction(action) {
  try {
    if (!hasBridge('executeAction')) return { ok: false, message: 'On-device actions are unavailable.' };
    return JSON.parse(window.AndroidAgent.executeAction(JSON.stringify(action)) || '{}');
  } catch (err) {
    return { ok: false, message: err.message || 'Action failed.' };
  }
}

async function nextAction(goal, observation, memory) {
  try {
    if (hasBridge('nextAction')) {
      return JSON.parse(window.AndroidAgent.nextAction(
        goal,
        JSON.stringify(observation),
        JSON.stringify(memory)
      ) || '{}');
    }
    const provider = state.providers.find((p) => p.active && p.kind !== 'on-device');
    if (!provider) return { ok: false, error: 'Add an AI provider to use the agent system.' };
    const plan = await providerApi.plan(
      `${goal}\n\nOBSERVATION:\n${JSON.stringify(observation)}\n\nMEMORY:\n${JSON.stringify(memory)}`,
      provider,
      state.history
    );
    const step = (plan.steps || [])[0];
    return {
      ok: true,
      observation: observation.foreground_app || '',
      reasoning: plan.final || '',
      action: step
        ? { type: step.tool, ...JSON.parse(step.args || '{}') }
        : { type: 'done', message: plan.final || 'Done.' },
    };
  } catch (err) {
    return { ok: false, error: err.message || 'Provider failed.' };
  }
}

function describeAction(action) {
  const a = action || {};
  switch (a.type) {
    case 'tap': return `tap ${a.text || `${a.x},${a.y}`}`;
    case 'tap_xy': return `tap ${a.x},${a.y}`;
    case 'long_press': return `long-press ${a.text || `${a.x},${a.y}`}`;
    case 'double_tap': return `double-tap ${a.text || `${a.x},${a.y}`}`;
    case 'swipe': return `swipe ${a.direction || 'up'}`;
    case 'scroll': return `scroll ${a.direction || 'up'}`;
    case 'type_text': return `type "${a.text || ''}"`;
    case 'clear_text': return 'clear text';
    case 'press_back': return 'back';
    case 'press_home': return 'home';
    case 'press_recents': return 'recents';
    case 'open_app': return `open ${a.app || a.package || 'app'}`;
    case 'open_url': return `open ${a.url || 'url'}`;
    case 'wait': return `wait ${a.ms || 800}ms`;
    default: return a.type || 'action';
  }
}

function isSensitive(action) {
  const text = `${action?.type || ''} ${action?.text || ''} ${action?.message || ''} ${action?.app || ''}`.toLowerCase();
  return /send|delete|remove|pay|buy|call|install|uninstall|erase|format/.test(text);
}

function typeLiveText(el, text) {
  const full = String(text || '');
  let i = 0;
  const timer = setInterval(() => {
    i += 1;
    el.textContent = full.slice(0, i);
    if (i >= full.length) clearInterval(timer);
  }, 14);
}

function createLiveScript(stack) {
  const el = document.createElement('div');
  el.className = 'live-run';
  el.innerHTML = `
    <div class="live-run__head">
      <span class="live-run__pulse"></span>
      <span class="live-run__title">Agent system</span>
      <span class="live-run__state">starting</span>
    </div>
    <div class="live-run__steps"></div>`;
  stack.appendChild(el);
  const steps = el.querySelector('.live-run__steps');
  const stateEl = el.querySelector('.live-run__state');
  const icons = { observe: 'eye', think: 'bolt', act: 'bolt', verify: 'check', done: 'check', ask: 'user', fail: 'info' };
  return {
    el,
    status(text) {
      stateEl.textContent = text;
    },
    step(kind, text, status = 'run') {
      const row = document.createElement('div');
      row.className = `live-run__step is-${kind} is-${status}`;
      row.innerHTML = `
        <span class="live-run__icon">${icon(icons[kind] || 'bolt')}</span>
        <span class="live-run__kind">${esc(kind)}</span>
        <span class="live-run__text"></span>
        <span class="live-run__badge">${status === 'run' ? '<span class="spinner"></span>' : status === 'fail' ? '!' : '✓'}</span>`;
      steps.appendChild(row);
      typeLiveText(row.querySelector('.live-run__text'), text);
      scrollChat();
      return row;
    },
    finish(text) {
      el.classList.add('is-done');
      stateEl.textContent = text || 'done';
    },
    fail(text) {
      el.classList.add('is-failed');
      stateEl.textContent = text || 'failed';
    },
  };
}

async function runSystemAgent(prompt) {
  const token = ++state.runToken;
  state.running = true;
  state.paused = false;
  state.killed = false;
  setWorking(true);
  setAgentStatus('Agent system · observing');
  $('#suggestions').hidden = true;
  const assistant = addAssistantMessage();
  const live = createLiveScript(assistant.stack);
  const memory = state.memory || defaultMemory();
  const task = {
    goal: prompt,
    current_app: '',
    current_screen: '',
    completed_steps: [],
    pending_steps: [],
    failed_attempts: {},
    last_action: null,
    task_status: 'running',
  };
  memory.current_goal = prompt;
  memory.task_status = 'active';
  let finalText = '';
  let outcome = 'failed';
  let needsUser = false;
  const startedAt = Date.now();
  try {
    for (let i = 0; i < 12; i++) {
      if (state.killed || state.runToken !== token) {
        live.fail('stopped');
        break;
      }
      live.status('observing');
      const obs = await observe();
      if (!obs.ok) {
        live.fail('accessibility');
        finalText = obs.error || 'Accessibility is not connected. Enable it in Settings.';
        break;
      }
      task.current_app = obs.foreground_app || '';
      task.current_screen = `${obs.foreground_app || 'screen'} · ${(obs.ui_tree || []).length} nodes`;
      memory.last_verified_screen = task.current_screen;
      live.step('observe', `${obs.foreground_app || 'screen'} · ${(obs.ui_tree || []).length} nodes`);
      live.status('thinking');
      const next = await nextAction(prompt, obs, { ...memory, ...task, history: state.history.slice(-12) });
      if (!next.ok) {
        live.fail('provider');
        finalText = next.error || 'Provider failed.';
        break;
      }
      live.step('think', next.reasoning || next.observation || '');
      const action = next.action || {};
      const type = action.type || '';
      if (type === 'done') {
        outcome = 'success';
        finalText = action.message || next.observation || 'Done.';
        live.step('done', finalText);
        break;
      }
      if (type === 'ask_user') {
        needsUser = true;
        finalText = action.message || '...';
        live.step('ask', finalText);
        break;
      }
      if (type === 'fail') {
        finalText = action.message || '...';
        live.step('fail', finalText);
        break;
      }
      if (isSensitive(action) && state.settings.confirmDangerous) {
        const ok = window.confirm(`Confirm: ${describeAction(action)}?`);
        if (!ok) {
          live.step('verify', 'cancelled by user', 'fail');
          finalText = 'Cancelled.';
          break;
        }
      }
      live.status('acting');
      live.step('act', describeAction(action));
      const result = await executeAction(action);
      live.step('verify', result.message || (result.ok ? 'ok' : 'failed'), result.ok ? 'done' : 'fail');
      task.completed_steps.push({ action, result });
      task.last_action = action;
      if (action.type === 'open_app') {
        memory.selected_application = action.app || action.package || memory.selected_application;
      }
      if (!result.ok && result.needsUser) {
        needsUser = true;
        outcome = 'needs_user';
        finalText = result.message || 'I need you to continue manually.';
        break;
      }
      await sleep(type === 'wait' ? Math.min(action.ms || 800, 3000) : 700);
    }
  } finally {
    if (finalText) assistant.addBubble(finalText);
    live.finish(finalText ? 'done' : 'stopped');
    const status = state.killed ? 'cancelled' : needsUser ? 'needs_user' : outcome;
    const record = {
      id: `t-${Date.now()}`,
      title: prompt,
      status,
      at: shortTime(),
      duration: `${Math.max(1, Math.round((Date.now() - startedAt) / 1000))}s`,
      cost: 0,
      steps: task.completed_steps.map((item) => ({
        name: item.action.type,
        status: item.result && item.result.ok ? 'done' : 'failed',
      })),
      startedAt,
    };
    state.tasks.unshift(record);
    renderTasks();
    memory.completed_steps = task.completed_steps;
    memory.task_status = status;
    saveAgentMemory(memory);
    saveChatHistory();
    state.running = false;
    setWorking(false);
    setAgentStatus('Ready');
    $('#suggestions').hidden = false;
    scrollChat();
  }
}
