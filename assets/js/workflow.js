/* Agent workflow visualization engine — vanilla SVG + rAF.
   Consumes the `agent_activity` event protocol and renders nodes,
   directional arrows, particles, a timeline, and replay controls. */

const WF_STATES = {
  idle: { label: 'Idle' },
  thinking: { label: 'Thinking' },
  planning: { label: 'Planning' },
  searching: { label: 'Searching' },
  browsing: { label: 'Browsing' },
  reading: { label: 'Reading' },
  analyzing: { label: 'Analyzing' },
  executing: { label: 'Executing' },
  coding: { label: 'Coding' },
  processing: { label: 'Processing' },
  generating: { label: 'Generating' },
  completed: { label: 'Completed' },
  failed: { label: 'Failed' },
  stopped: { label: 'Stopped' },
};

const WF_KINDS = {
  brain: { icon: 'sparkle', label: 'AI Brain' },
  search: { icon: 'search', label: 'Search' },
  browser: { icon: 'globe', label: 'Browser' },
  tool: { icon: 'bolt', label: 'Tool' },
  database: { icon: 'folder', label: 'Database' },
  code: { icon: 'code', label: 'Code' },
  process: { icon: 'refresh', label: 'Processing' },
  output: { icon: 'play', label: 'Output' },
};

function toolKind(tool) {
  if (tool === 'open_app') return 'browser';
  if (tool === 'get_ui_tree' || tool === 'read_screen') return 'search';
  if (tool === 'get_notifications') return 'database';
  if (tool === 'summarize') return 'process';
  if (tool === 'create_project' || tool === 'write_file') return 'code';
  if (tool === 'preview_app' || tool === 'preview_animation') return 'output';
  if (tool === 'check_policy') return 'brain';
  return 'tool';
}

function toolAction(tool) {
  if (tool === 'open_app') return 'browsing';
  if (tool === 'get_ui_tree' || tool === 'get_notifications') return 'searching';
  if (tool === 'read_screen') return 'reading';
  if (tool === 'summarize' || tool === 'sync_audio') return 'processing';
  if (tool === 'create_project' || tool === 'write_file') return 'coding';
  if (tool === 'preview_app' || tool === 'preview_animation') return 'generating';
  if (tool === 'check_policy') return 'analyzing';
  return 'executing';
}

function humanTool(tool) {
  return {
    get_device_state: 'Device state',
    open_app: 'Open app',
    click_by_text: 'Click',
    click: 'Tap',
    type_text: 'Type',
    get_notifications: 'Notifications',
    summarize: 'Summarize',
    swipe: 'Swipe',
    set_timer: 'Timer',
    get_ui_tree: 'Read UI',
    read_screen: 'Read screen',
    check_policy: 'Policy check',
    create_project: 'Create project',
    write_file: 'Write file',
    preview_app: 'Preview',
    create_scene: 'Create scene',
    set_timeline: 'Timeline',
    add_keyframes: 'Keyframes',
    sync_audio: 'Audio sync',
    preview_animation: 'Preview',
    global_action: 'System action',
  }[tool] || tool;
}

function shortArgs(args) {
  return args && args.length > 26 ? `${args.slice(0, 26)}…` : args || '';
}

function emitAgentActivity(task, nodeId, action, status, progress = 0) {
  const detail = {
    event: 'agent_activity',
    task_id: task ? task.id : 'task',
    node_id: nodeId,
    action,
    status,
    progress,
    timestamp: new Date().toISOString(),
  };
  window.dispatchEvent(new CustomEvent('agent_activity', { detail }));
  return detail;
}

function connectAgentActivity(url, onEvent) {
  if (!url || typeof EventSource === 'undefined') return () => {};
  let source;
  let retry = 0;
  let timer;
  const open = () => {
    source = new EventSource(url);
    source.addEventListener('agent_activity', (event) => {
      try {
        onEvent(JSON.parse(event.data));
      } catch (err) {
        /* malformed event: keep the stream alive */
      }
    });
    source.onopen = () => { retry = 0; };
    source.onerror = () => {
      source.close();
      timer = setTimeout(open, Math.min(8000, 500 * 2 ** retry++));
    };
  };
  open();
  return () => {
    clearTimeout(timer);
    if (source) source.close();
  };
}

class AgentWorkflow {
  constructor(host, opts = {}) {
    this.host = host;
    this.compact = Boolean(opts.compact);
    this.plan = opts.plan || { steps: [] };
    this.taskId = opts.taskId || '';
    this.uid = `wf${(AgentWorkflow.seq = (AgentWorkflow.seq || 0) + 1)}`;
    this.nodes = [];
    this.history = [];
    this.subscribers = new Set();
    this.active = -1;
    this.state = 'idle';
    this.progress = 0;
    this.playing = true;
    this.done = false;
    this.failed = false;
    this.destroyed = false;
    this.raf = 0;
    this.lastTs = 0;
    this.particles = [];
    this.paths = [];
    this.replayTimer = 0;
    this.reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this._onResize = () => this.draw();
    this._onVisibility = () => {
      if (document.hidden) this.stopLoop();
      else if (this.playing && !this.done) this.startLoop();
    };
    window.addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibility);
    this.setPlan(this.plan, this.taskId);
  }

  setPlan(plan, taskId = this.taskId) {
    this.plan = plan || { steps: [] };
    this.taskId = taskId || '';
    const steps = this.plan.steps || [];
    this.total = steps.length;
    if (this.compact) {
      this.nodes = [
        { id: 'brain', kind: 'brain', label: 'AI Brain', sub: 'Planner' },
        { id: 'active', kind: 'tool', label: 'Waiting', sub: 'Next step' },
        { id: 'output', kind: 'output', label: 'Output', sub: 'Chat' },
      ];
    } else {
      this.nodes = [
        { id: 'brain', kind: 'brain', label: 'AI Brain', sub: 'Planner' },
        ...steps.map((step, index) => ({
          id: `step-${index}`,
          index,
          tool: step.tool,
          kind: toolKind(step.tool),
          label: humanTool(step.tool),
          sub: shortArgs(step.args),
        })),
        { id: 'output', kind: 'output', label: 'Output', sub: 'Chat' },
      ];
    }
    this.render();
  }

  render() {
    if (!this.host) return;
    this.host.innerHTML = `
      <div class="wf ${this.compact ? 'wf--mini' : 'wf--full'}" data-wf-root>
        <div class="wf__scroll">
          <div class="wf__canvas">
            <svg class="wf__edges" aria-hidden="true"></svg>
            <div class="wf__nodes">${this.nodes.map((node) => this.nodeHTML(node)).join('')}</div>
          </div>
        </div>
        <div class="wf__timeline" aria-hidden="true"><span class="wf__fill"></span></div>
        <div class="wf__bar">
          <span class="wf__state"><span class="wf__pulse"></span><span data-wf-state>Idle</span></span>
          <span class="wf__step" data-wf-step>0/${this.total}</span>
          ${this.compact ? '' : `
            <span class="wf__controls">
              <button type="button" class="wf__ctrl" data-wf="play" aria-label="Play workflow animation">${icon('play')}</button>
              <button type="button" class="wf__ctrl" data-wf="pause" aria-label="Pause workflow animation">${icon('pause')}</button>
              <button type="button" class="wf__ctrl" data-wf="replay" aria-label="Replay recorded workflow" disabled>${icon('refresh')}</button>
            </span>`}
        </div>
        ${this.compact ? '' : '<div class="wf__log" data-wf-log></div>'}
      </div>`;
    this.root = this.host.querySelector('[data-wf-root]');
    this.bindControls();
    this.updateControls();
    requestAnimationFrame(() => this.draw());
  }

  nodeHTML(node) {
    const kind = WF_KINDS[node.kind] || WF_KINDS.tool;
    return `<div class="wf-node ${this.compact ? 'wf-node--mini' : ''} is-idle" data-node="${node.id}" title="${esc(node.label)}">
      <span class="wf-node__icon">${icon(kind.icon)}</span>
      <span class="wf-node__text"><strong>${esc(node.label)}</strong><small>${esc(node.sub || kind.label)}</small></span>
      <span class="wf-node__state"><span class="wf-node__dot"></span><span data-node-state>Idle</span></span>
    </div>`;
  }

  bindControls() {
    if (!this.root) return;
    this.root.querySelectorAll('[data-wf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.wf === 'play') this.play();
        else if (btn.dataset.wf === 'pause') this.pause();
        else if (btn.dataset.wf === 'replay') this.replay();
      });
    });
    this.root.querySelectorAll('.wf-node').forEach((node) => {
      node.addEventListener('click', () => {
        const label = node.querySelector('strong')?.textContent || 'node';
        const state = node.querySelector('[data-node-state]')?.textContent || 'idle';
        toast(`${label} · ${state}`);
      });
    });
  }

  updateControls() {
    if (!this.root) return;
    const play = this.root.querySelector('[data-wf="play"]');
    const pause = this.root.querySelector('[data-wf="pause"]');
    const replay = this.root.querySelector('[data-wf="replay"]');
    if (play) play.classList.toggle('is-on', this.playing);
    if (pause) pause.classList.toggle('is-on', !this.playing);
    if (replay) replay.disabled = !this.done;
  }

  event(evt) {
    if (!evt || evt.event !== 'agent_activity' || this.destroyed) return;
    if (evt.node_id === 'output') {
      if (evt.status === 'failed') this.fail(evt.action || 'Failed');
      else if (evt.status === 'stopped') this.stop(evt.action || 'Stopped');
      else this.complete();
      return;
    }
    const match = /^step-(\d+)$/.exec(evt.node_id || '');
    if (!match) return;
    const index = Number(match[1]);
    const step = (this.plan.steps || [])[index];
    if (!step) return;
    const entry = {
      index,
      tool: step.tool,
      action: evt.action || toolAction(step.tool),
      status: evt.status || 'running',
      progress: typeof evt.progress === 'number' ? evt.progress : 0,
    };
    this.history = this.history.filter((h) => h.index !== index);
    this.history.push(entry);
    this.history.sort((a, b) => a.index - b.index);
    if (entry.status === 'failed') {
      this.done = true;
      this.failed = true;
      this.state = 'failed';
    }
    if (entry.status === 'stopped') {
      this.done = true;
      this.failed = false;
      this.state = 'stopped';
    }
    this.applyHistoryEntry(entry);
    this.logEvent(step.tool, entry.action, entry.status, entry.progress);
    this.broadcast();
    if (this.done) {
      this.updateControls();
      setTimeout(() => { if (!this.destroyed) this.pause(); }, 900);
    }
  }

  applyHistoryEntry(entry) {
    if (!this.root) return;
    const step = (this.plan.steps || [])[entry.index];
    const tool = entry.tool || (step && step.tool) || 'tool';
    const action = entry.action || toolAction(tool);
    const status = entry.status === 'done' ? 'done' : entry.status === 'failed' ? 'failed' : entry.status === 'stopped' ? 'stopped' : 'running';
    const nodeId = this.compact ? 'active' : `step-${entry.index}`;
    const node = this.nodes.find((n) => n.index === entry.index);
    const label = this.compact ? humanTool(tool) : (node ? node.label : humanTool(tool));
    const stateLabel = status === 'done' ? 'Completed' : status === 'failed' ? 'Failed' : status === 'stopped' ? 'Stopped' : (WF_STATES[action]?.label || action);
    const sub = this.compact ? stateLabel : (node && node.sub ? node.sub : stateLabel);
    this.updateNode(nodeId, toolKind(tool), label, sub, status, action);
    this.active = entry.index;
    this.state = status === 'done' ? 'processing' : status === 'failed' ? 'failed' : status === 'stopped' ? 'stopped' : action;
    const total = Math.max(1, this.total);
    const p = typeof entry.progress === 'number' ? entry.progress : status === 'done' ? 100 : 0;
    this.progress = status === 'done' ? (entry.index + 1) / total : (entry.index + Math.max(0, Math.min(100, p)) / 100) / total;
    this.setState('brain', this.done ? 'completed' : 'planning');
    this.setState('output', this.done ? (this.failed ? 'failed' : 'completed') : 'generating');
    this.updateTimeline();
    this.draw();
  }

  updateNode(id, kind, label, sub, status, action) {
    const el = this.root?.querySelector(`[data-node="${id}"]`);
    if (!el) return;
    const classes = ['wf-node'];
    if (this.compact) classes.push('wf-node--mini');
    classes.push(`is-${status}`);
    if (action) classes.push(`is-${action}`);
    el.className = classes.join(' ');
    el.setAttribute('title', `${label} · ${sub}`);
    const kindDef = WF_KINDS[kind] || WF_KINDS.tool;
    const iconEl = el.querySelector('.wf-node__icon');
    if (iconEl) iconEl.innerHTML = icon(kindDef.icon);
    const strong = el.querySelector('strong');
    if (strong) strong.textContent = label;
    const small = el.querySelector('small');
    if (small) small.textContent = sub;
    const stateEl = el.querySelector('[data-node-state]');
    if (stateEl) {
      stateEl.textContent = status === 'running'
        ? (WF_STATES[action]?.label || 'Running')
        : status === 'done' ? 'Completed' : status === 'failed' ? 'Failed' : status === 'stopped' ? 'Stopped' : 'Idle';
    }
  }

  setState(id, state) {
    const el = this.root?.querySelector(`[data-node="${id}"]`);
    if (!el) return;
    const classes = ['wf-node'];
    if (this.compact) classes.push('wf-node--mini');
    classes.push(`is-${state}`);
    el.className = classes.join(' ');
    const stateEl = el.querySelector('[data-node-state]');
    if (stateEl) stateEl.textContent = WF_STATES[state]?.label || state;
  }

  updateTimeline() {
    if (!this.root) return;
    const fill = this.root.querySelector('.wf__fill');
    if (fill) fill.style.width = `${Math.min(100, Math.max(0, this.progress * 100))}%`;
    const step = this.root.querySelector('[data-wf-step]');
    if (step) step.textContent = `${Math.min(this.total, Math.round(this.progress * this.total))}/${this.total}`;
    const state = this.root.querySelector('[data-wf-state]');
    if (state) state.textContent = WF_STATES[this.state]?.label || this.state;
  }

  draw() {
    if (!this.root || this.destroyed) return;
    const canvas = this.root.querySelector('.wf__canvas');
    const svg = this.root.querySelector('.wf__edges');
    if (!canvas || !svg) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.innerHTML = `<defs>
      <marker id="wf-arrow-${this.uid}" viewBox="0 0 8 8" refX="6.4" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0,0 L8,4 L0,8 z" fill="currentColor"></path>
      </marker>
      <filter id="wf-glow-${this.uid}" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="2" result="blur"></feGaussianBlur>
        <feMerge><feMergeNode in="blur"></feMergeNode><feMergeNode in="SourceGraphic"></feMergeNode></feMerge>
      </filter>
    </defs>`;
    this.paths = [];
    this.particles = [];
    const nodeEls = [...canvas.querySelectorAll('.wf-node')];
    const canvasRect = canvas.getBoundingClientRect();
    const activeNode = this.compact ? 1 : (this.active >= 0 ? this.active + 1 : -1);
    for (let i = 0; i < nodeEls.length - 1; i++) {
      const a = nodeEls[i].getBoundingClientRect();
      const b = nodeEls[i + 1].getBoundingClientRect();
      let x1;
      let y1;
      let x2;
      let y2;
      let d;
      if (this.compact) {
        x1 = a.right - canvasRect.left;
        y1 = a.top + a.height / 2 - canvasRect.top;
        x2 = b.left - canvasRect.left;
        y2 = b.top + b.height / 2 - canvasRect.top;
        d = `M${x1},${y1} C${x1 + 18},${y1} ${x2 - 18},${y2} ${x2},${y2}`;
      } else {
        x1 = a.left + a.width / 2 - canvasRect.left;
        y1 = a.bottom - canvasRect.top;
        x2 = b.left + b.width / 2 - canvasRect.left;
        y2 = b.top - canvasRect.top;
        d = `M${x1},${y1} C${x1},${y1 + 18} ${x2},${y2 - 18} ${x2},${y2}`;
      }
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', `wf-edge${i === activeNode - 1 ? ' is-active' : ''}`);
      path.setAttribute('marker-end', `url(#wf-arrow-${this.uid})`);
      path.setAttribute('filter', `url(#wf-glow-${this.uid})`);
      svg.appendChild(path);
      this.paths.push(path);
    }
    if (this.reduced) return;
    this.paths.forEach((path, index) => {
      const len = path.getTotalLength();
      for (let k = 0; k < 3; k++) {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('r', k === 0 ? '2.1' : '1.3');
        circle.setAttribute('class', 'wf-particle');
        svg.appendChild(circle);
        this.particles.push({ path, len, circle, t: (k / 3 + index * 0.13) % 1, speed: 0.2 + k * 0.05 });
      }
    });
    if (this.playing) this.startLoop();
  }

  startLoop() {
    if (this.reduced || this.destroyed || this.raf) return;
    this.lastTs = 0;
    const tick = (ts) => {
      if (this.destroyed || !this.playing) {
        this.raf = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (ts - (this.lastTs || ts)) / 1000));
      this.lastTs = ts;
      this.particles.forEach((particle) => {
        particle.t = (particle.t + dt * particle.speed) % 1;
        const point = particle.path.getPointAtLength(particle.t * particle.len);
        particle.circle.setAttribute('cx', point.x.toFixed(2));
        particle.circle.setAttribute('cy', point.y.toFixed(2));
        particle.circle.style.opacity = String(0.3 + 0.7 * Math.sin(particle.t * Math.PI));
      });
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.lastTs = 0;
  }

  play() {
    this.playing = true;
    this.updateControls();
    this.startLoop();
  }

  pause() {
    this.playing = false;
    this.stopLoop();
    this.updateControls();
  }

  complete() {
    this.done = true;
    this.failed = false;
    this.state = 'completed';
    this.progress = 1;
    this.setState('brain', 'completed');
    this.setState('output', 'completed');
    if (this.compact) {
      const last = this.history[this.history.length - 1];
      if (last) this.updateNode('active', toolKind(last.tool), humanTool(last.tool), 'Completed', 'done', 'completed');
    }
    this.updateTimeline();
    this.draw();
    this.broadcast();
    this.updateControls();
    setTimeout(() => { if (!this.destroyed) this.pause(); }, 900);
  }

  fail(label = 'Failed') {
    this.done = true;
    this.failed = true;
    this.state = 'failed';
    const last = this.history[this.history.length - 1];
    if (last) {
      this.updateNode(this.compact ? 'active' : `step-${last.index}`, toolKind(last.tool), humanTool(last.tool), label, 'failed', 'failed');
    }
    this.setState('output', 'failed');
    this.updateTimeline();
    this.draw();
    this.broadcast();
    this.updateControls();
    setTimeout(() => { if (!this.destroyed) this.pause(); }, 900);
  }

  stop(label = 'Stopped') {
    this.done = true;
    this.failed = false;
    this.state = 'stopped';
    const last = this.history[this.history.length - 1];
    if (last) {
      this.updateNode(this.compact ? 'active' : `step-${last.index}`, toolKind(last.tool), humanTool(last.tool), label, 'stopped', 'stopped');
    }
    this.setState('output', 'idle');
    this.updateTimeline();
    this.draw();
    this.broadcast();
    this.updateControls();
    setTimeout(() => { if (!this.destroyed) this.pause(); }, 900);
  }

  resetNodes() {
    this.nodes.forEach((node) => {
      const el = this.root?.querySelector(`[data-node="${node.id}"]`);
      if (!el) return;
      const classes = ['wf-node'];
      if (this.compact) classes.push('wf-node--mini');
      classes.push('is-idle');
      el.className = classes.join(' ');
      const kind = WF_KINDS[node.kind] || WF_KINDS.tool;
      const iconEl = el.querySelector('.wf-node__icon');
      if (iconEl) iconEl.innerHTML = icon(kind.icon);
      const strong = el.querySelector('strong');
      if (strong) strong.textContent = node.label;
      const small = el.querySelector('small');
      if (small) small.textContent = node.sub || kind.label;
      const stateEl = el.querySelector('[data-node-state]');
      if (stateEl) stateEl.textContent = 'Idle';
    });
    this.setState('brain', 'thinking');
    this.setState('output', 'idle');
  }

  replay() {
    if (!this.done || this.destroyed) return;
    const history = this.history.map((entry) => ({ ...entry }));
    this.resetNodes();
    this.done = false;
    this.failed = false;
    this.active = -1;
    this.progress = 0;
    this.state = 'thinking';
    this.updateTimeline();
    this.updateControls();
    this.play();
    let index = 0;
    const step = () => {
      if (this.destroyed) return;
      if (index >= history.length) {
        this.done = true;
        this.state = this.failed ? 'failed' : 'completed';
        this.progress = 1;
        this.setState('output', this.failed ? 'failed' : 'completed');
        this.setState('brain', 'completed');
        this.updateTimeline();
        this.updateControls();
        this.draw();
        setTimeout(() => { if (!this.destroyed) this.pause(); }, 900);
        return;
      }
      const entry = history[index++];
      this.applyHistoryEntry(entry);
      this.replayTimer = setTimeout(step, 700);
    };
    clearTimeout(this.replayTimer);
    this.replayTimer = setTimeout(step, 300);
  }

  logEvent(tool, action, status, progress) {
    if (this.compact || !this.root) return;
    const log = this.root.querySelector('[data-wf-log]');
    if (!log) return;
    const row = document.createElement('div');
    row.className = `wf-log__row is-${status}`;
    row.innerHTML = `<span>${esc(tool)}</span><span>${esc(action)}</span><span>${Math.round(progress || 0)}%</span>`;
    log.prepend(row);
    while (log.children.length > 4) log.lastChild.remove();
  }

  broadcast() {
    this.subscribers.forEach((workflow) => {
      if (workflow !== this && !workflow.destroyed) {
        workflow.applyHistory(this.history, this.done, this.failed, this.state, this.progress);
      }
    });
  }

  attach(workflow) {
    this.subscribers.add(workflow);
    workflow.applyHistory(this.history, this.done, this.failed, this.state, this.progress);
  }

  detach(workflow) {
    this.subscribers.delete(workflow);
  }

  applyHistory(history, done, failed, state, progress) {
    if (this.destroyed) return;
    this.history = (history || []).map((entry) => ({ ...entry }));
    this.done = Boolean(done);
    this.failed = Boolean(failed);
    this.state = state || 'idle';
    this.progress = typeof progress === 'number' ? progress : 0;
    this.resetNodes();
    const log = this.root?.querySelector('[data-wf-log]');
    if (log) log.innerHTML = '';
    this.history.forEach((entry) => {
      this.applyHistoryEntry(entry);
      this.logEvent(entry.tool, entry.action, entry.status, entry.progress);
    });
    if (this.done) {
      this.setState('brain', 'completed');
      this.setState('output', this.failed ? 'failed' : 'completed');
    } else if (this.history.length) {
      this.setState('brain', 'planning');
      this.setState('output', 'generating');
    }
    this.state = state || (this.done ? (this.failed ? 'failed' : 'completed') : this.state);
    this.updateTimeline();
    this.draw();
    this.updateControls();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.playing = false;
    this.stopLoop();
    clearTimeout(this.replayTimer);
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    this.subscribers.clear();
    if (typeof state !== 'undefined' && state.workflows) state.workflows.delete(this);
    if (this.host) this.host.innerHTML = '';
  }
}

AgentWorkflow.mount = (host, plan, taskId) => new AgentWorkflow(host, { plan, taskId });
window.AgentWorkflow = AgentWorkflow;
window.connectAgentActivity = connectAgentActivity;
