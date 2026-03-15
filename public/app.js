const STORAGE_KEY = 'comfyui-prompt-builder-web-state';

const state = {
  schema: null,
  selections: {},
  customInputs: {},
  recentJobs: []
};

const $ = (selector) => document.querySelector(selector);

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  return res.json();
}

function dedupe(arr) {
  return [...new Set(arr.map((item) => item.trim()).filter(Boolean))];
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    selections: state.selections,
    customInputs: state.customInputs,
    recentJobs: state.recentJobs.slice(0, 6)
  }));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state.selections = parsed.selections || {};
    state.customInputs = parsed.customInputs || {};
    state.recentJobs = parsed.recentJobs || [];
  } catch {
    // ignore broken local state
  }
}

function buildPrompt(target) {
  const values = [];
  for (const section of state.schema.sections) {
    if (section.target !== target) continue;
    const selected = state.selections[section.id] || [];
    values.push(...selected);
    const custom = (state.customInputs[section.id] || '')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    values.push(...custom);
  }
  return dedupe(values).join(', ');
}

function renderPrompts() {
  $('#positivePrompt').value = buildPrompt('positive');
  $('#negativePrompt').value = buildPrompt('negative');
  saveState();
}

function toggleSelection(sectionId, value, checked) {
  state.selections[sectionId] ||= [];
  const set = new Set(state.selections[sectionId]);
  if (checked) set.add(value); else set.delete(value);
  state.selections[sectionId] = [...set];
  renderPrompts();
}

function renderSections() {
  const container = $('#sectionsContainer');
  container.innerHTML = '';
  state.schema.sections.forEach((section) => {
    const card = document.createElement('div');
    card.className = 'section-card';
    card.innerHTML = `
      <h3>${section.label}</h3>
      <div class="muted">${section.target === 'positive' ? '正向' : '負向'}片段，可勾選並補充自訂字詞</div>
      <div class="option-list"></div>
      <label class="muted">自訂補充（逗號分隔）</label>
      <input type="text" placeholder="例如：rim light, close-up" />
    `;
    const list = card.querySelector('.option-list');
    section.options.forEach((option) => {
      const label = document.createElement('label');
      label.className = 'option-chip';
      label.innerHTML = `<input type="checkbox" /> <span>${option.label}</span>`;
      const checkbox = label.querySelector('input');
      checkbox.checked = (state.selections[section.id] || []).includes(option.value);
      checkbox.addEventListener('change', (event) => toggleSelection(section.id, option.value, event.target.checked));
      list.appendChild(label);
    });
    const input = card.querySelector('input[type="text"]');
    input.value = state.customInputs[section.id] || '';
    input.addEventListener('input', (event) => {
      state.customInputs[section.id] = event.target.value;
      renderPrompts();
    });
    container.appendChild(card);
  });
}

function setJobStatus(status, text) {
  const el = $('#jobStatus');
  el.className = `job-status ${status}`;
  el.textContent = text;
}

function imageCardMarkup(image, extraMeta = '') {
  return `
    <img src="${image.url}" alt="generated" />
    <div class="meta">${image.filename || ''}<br/>${image.subfolder || ''}${extraMeta ? `<br/>${extraMeta}` : ''}</div>
  `;
}

function renderGallery(images = [], metaText = '') {
  $('#jobMeta').textContent = metaText;
  const gallery = $('#gallery');
  gallery.innerHTML = '';
  images.forEach((image) => {
    const item = document.createElement('div');
    item.className = 'gallery-item';
    item.innerHTML = imageCardMarkup(image);
    gallery.appendChild(item);
  });
}

function renderHistory() {
  const gallery = $('#historyGallery');
  gallery.innerHTML = '';
  state.recentJobs.forEach((job) => {
    job.images.forEach((image) => {
      const item = document.createElement('div');
      item.className = 'gallery-item';
      item.innerHTML = imageCardMarkup(image, `steps ${job.params.steps}｜cfg ${job.params.cfg}`);
      gallery.appendChild(item);
    });
  });
}

async function pollResult(promptId, params) {
  setJobStatus('processing', '生成中');
  const startedAt = Date.now();
  const timer = setInterval(async () => {
    try {
      const result = await fetchJson(`/api/result/${promptId}`);
      if (!result.ok) {
        clearInterval(timer);
        setJobStatus('failed', '生成失敗');
        const message = result.error || '未知錯誤';
        $('#jobMeta').textContent = message;
        const gallery = $('#gallery');
        gallery.innerHTML = `<div class="error-box">${message}</div>`;
        return;
      }
      if (result.state === 'completed') {
        clearInterval(timer);
        setJobStatus('completed', '生成完成');
        const metaText = `promptId: ${promptId}｜耗時約 ${Math.round((Date.now() - startedAt) / 1000)} 秒｜steps: ${params.steps}｜cfg: ${params.cfg}`;
        renderGallery(result.images, metaText);
        state.recentJobs.unshift({ promptId, params, images: result.images });
        state.recentJobs = state.recentJobs.slice(0, 6);
        saveState();
        renderHistory();
      } else {
        setJobStatus(result.state, result.state === 'queued' ? '排隊中' : '生成中');
      }
    } catch (error) {
      clearInterval(timer);
      setJobStatus('failed', '生成失敗');
      $('#jobMeta').textContent = error.message;
    }
  }, 3000);
}

async function generateImage() {
  const payload = {
    positive: $('#positivePrompt').value.trim(),
    negative: $('#negativePrompt').value.trim(),
    width: Number($('#width').value),
    height: Number($('#height').value),
    steps: Number($('#steps').value),
    cfg: Number($('#cfg').value),
    seed: $('#seed').value.trim(),
    sampler: $('#sampler').value.trim(),
    model: $('#model').value.trim()
  };
  setJobStatus('queued', '送出中');
  $('#jobMeta').textContent = '已送出至 ComfyUI，等待排隊與生成結果...';
  $('#gallery').innerHTML = '';
  const result = await fetchJson('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!result.ok) {
    setJobStatus('failed', '送出失敗');
    $('#jobMeta').textContent = result.error;
    return;
  }
  const seedText = payload.seed || 'random';
  $('#jobMeta').textContent = `promptId: ${result.promptId}｜seed: ${seedText}｜sampler: ${payload.sampler || '-'}｜model: ${payload.model || 'default-workflow model'}`;
  await pollResult(result.promptId, payload);
}

async function copyText(value) {
  await navigator.clipboard.writeText(value);
}

async function boot() {
  loadState();
  const [schema, config, health, analysis] = await Promise.all([
    fetchJson('/api/schema'),
    fetchJson('/api/config'),
    fetchJson('/api/health'),
    fetchJson('/api/reference-analysis')
  ]);
  state.schema = schema;
  $('#apiTarget').textContent = `${config.comfyBaseUrl}｜${config.workflowName || 'default workflow'}`;
  $('#healthStatus').textContent = health.ok ? '可連線' : '尚未連上';
  if (config.defaults) {
    $('#width').value = config.defaults.width || $('#width').value;
    $('#height').value = config.defaults.height || $('#height').value;
    $('#steps').value = config.defaults.steps || $('#steps').value;
    $('#cfg').value = config.defaults.cfg || $('#cfg').value;
    $('#sampler').value = config.defaults.sampler_name || $('#sampler').value;
    $('#model').value = config.defaults.model || $('#model').value;
  }
  $('#healthStatus').style.color = health.ok ? '#22c55e' : '#f59e0b';

  const summary = $('#referenceSummary');
  [...analysis.uiStructure, ...analysis.borrowableExperience].forEach((item) => {
    const li = document.createElement('li');
    li.textContent = item;
    summary.appendChild(li);
  });

  renderSections();
  renderPrompts();
  renderHistory();

  $('#generateBtn').addEventListener('click', generateImage);
  $('#copyPositiveBtn').addEventListener('click', () => copyText($('#positivePrompt').value));
  $('#copyNegativeBtn').addEventListener('click', () => copyText($('#negativePrompt').value));
  $('#clearSelectionsBtn').addEventListener('click', () => {
    state.selections = {};
    state.customInputs = {};
    saveState();
    renderSections();
    renderPrompts();
  });
  $('#clearHistoryBtn').addEventListener('click', () => {
    state.recentJobs = [];
    saveState();
    renderHistory();
  });
}

boot();
