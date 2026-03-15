import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const dataDir = path.join(rootDir, 'data');

const app = express();
const PORT = process.env.PORT || 3310;
const COMFY_BASE_URL = (process.env.COMFYUI_BASE_URL || 'http://127.0.0.1:8188').replace(/\/$/, '');

app.use(express.json({ limit: '2mb' }));
app.use(express.static(publicDir));

async function readJson(fileName) {
  const raw = await fs.readFile(path.join(dataDir, fileName), 'utf8');
  return JSON.parse(raw);
}

function setDeep(obj, pathStr, value) {
  const pathParts = pathStr.split('.');
  let current = obj;
  for (let i = 0; i < pathParts.length - 1; i += 1) {
    current = current[pathParts[i]];
  }
  current[pathParts[pathParts.length - 1]] = value;
}

async function buildWorkflow({ positive, negative, width, height, steps, cfg, seed, sampler, model }) {
  const [workflow, workflowMap] = await Promise.all([
    readJson('default-workflow.json'),
    readJson('workflow-map.json')
  ]);

  const samplerNode = workflowMap.nodes.sampler;
  const positiveNode = workflowMap.nodes.positive;
  const negativeNode = workflowMap.nodes.negative;
  const latentNode = workflowMap.nodes.latent;
  const unetNode = workflowMap.nodes.unet;
  const defaults = workflowMap.defaults || {};

  setDeep(workflow, `${positiveNode}.inputs.text`, positive || '');
  setDeep(workflow, `${negativeNode}.inputs.text`, negative || '');
  setDeep(workflow, `${latentNode}.inputs.width`, Number(width) || defaults.width || 1024);
  setDeep(workflow, `${latentNode}.inputs.height`, Number(height) || defaults.height || 1536);
  setDeep(workflow, `${samplerNode}.inputs.steps`, Number(steps) || defaults.steps || 10);
  setDeep(workflow, `${samplerNode}.inputs.cfg`, Number(cfg) || defaults.cfg || 1);

  const normalizedSeed = typeof seed === 'string' ? seed.trim() : seed;
  const resolvedSeed = (normalizedSeed === '' || normalizedSeed === null || normalizedSeed === undefined)
    ? Math.floor(Math.random() * 100000000000000)
    : Number(normalizedSeed);
  setDeep(workflow, `${samplerNode}.inputs.seed`, Number.isFinite(resolvedSeed) ? resolvedSeed : Math.floor(Math.random() * 100000000000000));

  setDeep(workflow, `${samplerNode}.inputs.sampler_name`, sampler || defaults.sampler_name || 'res_multistep');
  if (defaults.scheduler || workflow[samplerNode]?.inputs?.scheduler) {
    setDeep(workflow, `${samplerNode}.inputs.scheduler`, defaults.scheduler || workflow[samplerNode].inputs.scheduler);
  }
  if (model) setDeep(workflow, `${unetNode}.inputs.unet_name`, model);
  return workflow;
}

async function comfyFetch(endpoint, options = {}) {
  const res = await fetch(`${COMFY_BASE_URL}${endpoint}`, options);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`ComfyUI ${endpoint} failed: ${res.status} ${text}`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return res.json();
  return res.arrayBuffer();
}

app.get('/api/schema', async (req, res) => {
  const schema = await readJson('prompt-schema.json');
  res.json(schema);
});

app.get('/api/reference-analysis', async (req, res) => {
  res.json({
    uiStructure: [
      '上方正向/負向輸出區',
      '分類 tab + tag 按鈕區',
      '操作工具列（重置/匯入匯出/預設）',
      '預設 Prompt 套餐/魔導書',
      '隨機抽卡/快速靈感功能'
    ],
    assemblyLogic: [
      'tag 依勾選狀態進入正向或負向 prompt',
      'tag 順序需要固定，避免輸出亂序',
      '支援單 tag 權重調整',
      '支援 localStorage 持久化與自定義 tag'
    ],
    userFlow: [
      '選分類 → 點選 tag / 自訂輸入 → 即時產出 prompt',
      '必要時調整權重與參數',
      '複製 prompt 或直接送生成'
    ],
    borrowableExperience: [
      '快速點選拼裝，降低空白 prompt 焦慮',
      '正負 prompt 分離顯示',
      '以分類縮短搜尋成本',
      '預設套餐加速出圖'
    ],
    notToCopy: [
      'NovelAI 專屬翻譯包',
      '瀏覽器插件自動注入 webui 的做法',
      '過度綁定單一網站或單一 tag 表'
    ]
  });
});

app.get('/api/config', async (req, res) => {
  const workflowMap = await readJson('workflow-map.json');
  res.json({
    comfyBaseUrl: COMFY_BASE_URL,
    workflowTemplate: 'default-workflow.json',
    workflowName: workflowMap.name,
    workflowSource: workflowMap.source,
    defaults: workflowMap.defaults
  });
});

app.get('/api/health', async (req, res) => {
  try {
    const queue = await comfyFetch('/queue');
    res.json({ ok: true, comfy: 'reachable', queue });
  } catch (error) {
    res.status(200).json({ ok: false, comfy: 'unreachable', error: error.message });
  }
});

app.post('/api/generate', async (req, res) => {
  try {
    const { positive, negative, width, height, steps, cfg, seed, sampler, model } = req.body || {};
    const prompt = await buildWorkflow({ positive, negative, width, height, steps, cfg, seed, sampler, model });
    const response = await comfyFetch('/prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });
    res.json({
      ok: true,
      promptId: response.prompt_id,
      number: response.number,
      workflow: prompt,
      params: { positive, negative, width, height, steps, cfg, seed, sampler, model }
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get('/api/result/:promptId', async (req, res) => {
  const { promptId } = req.params;
  try {
    const history = await comfyFetch(`/history/${promptId}`);
    const entry = history[promptId];
    if (!entry) {
      return res.json({ ok: true, state: 'queued', images: [] });
    }

    const images = [];
    const outputs = entry.outputs || {};
    Object.values(outputs).forEach((nodeOutput) => {
      (nodeOutput.images || []).forEach((image) => {
        const query = new URLSearchParams({
          filename: image.filename,
          subfolder: image.subfolder || '',
          type: image.type || 'output'
        });
        images.push({
          ...image,
          url: `/api/comfy-view?${query.toString()}`
        });
      });
    });

    const messages = entry.status?.messages || [];
    const executionError = messages.find((item) => item[0] === 'execution_error');
    if (executionError) {
      return res.status(200).json({
        ok: false,
        state: 'failed',
        images: [],
        error: executionError[1]?.exception_message || 'ComfyUI execution error',
        raw: entry
      });
    }

    return res.json({
      ok: true,
      state: images.length > 0 ? 'completed' : 'processing',
      images,
      raw: entry
    });
  } catch (error) {
    return res.status(500).json({ ok: false, state: 'failed', error: error.message });
  }
});

app.get('/api/comfy-view', async (req, res) => {
  try {
    const query = new URLSearchParams(req.query).toString();
    const arrayBuffer = await comfyFetch(`/view?${query}`);
    res.setHeader('Content-Type', 'image/png');
    res.send(Buffer.from(arrayBuffer));
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`ComfyUI Prompt Builder Web running on http://localhost:${PORT}`);
  console.log(`ComfyUI API target: ${COMFY_BASE_URL}`);
});
