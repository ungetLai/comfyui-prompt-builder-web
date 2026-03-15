# ComfyUI Prompt Builder Web

可在本機或 NAS 執行的 Web 站台，用來快速拼裝 ComfyUI 圖片 prompt，並直接送到 ComfyUI API 出圖。

## 目前 MVP 已完成
- 參考站功能拆解摘要
- Prompt Builder 分類與資料 schema
- Web UI 骨架
- Positive / Negative prompt 即時組裝
- 一鍵複製 prompt
- ComfyUI API 送單
- 輪詢生成結果
- 圖片結果顯示
- Docker / docker-compose 基礎檔

## 技術選型
- 前端：原生 HTML / CSS / JavaScript
- 後端：Node.js + Express
- 資料：JSON schema / workflow template
- 部署：本機 Node 啟動，後續可 Docker / NAS

選這條路是因為最容易今晚落地、最好維護、最少框架阻力。

## 目前預設 Workflow
- 預設主力：`z image turbo v1`
- workflow 對應：`data/default-workflow.json`
- mapping 設定：`data/workflow-map.json`
- 注意：環境專屬的 NAS / 本機路徑不直接寫死在版本庫內，部署時請依實際環境調整。

## 目錄結構

```text
comfyui-prompt-builder-web/
├─ data/
│  ├─ prompt-schema.json
│  └─ default-workflow.json
├─ docs/
│  ├─ backlog.md
│  └─ reference-analysis.md
├─ public/
│  ├─ app.js
│  ├─ index.html
│  └─ styles.css
├─ server/
│  └─ index.js
├─ Dockerfile
├─ docker-compose.yml
├─ package.json
└─ README.md
```

## 啟動方式（本機）

### 1. 安裝依賴
```bash
cd comfyui-prompt-builder-web
npm install
```

### 2. 指定 ComfyUI API 位置（可選）
預設：`http://127.0.0.1:8188`

若 ComfyUI 不在預設位置：
```bash
export COMFYUI_BASE_URL=http://192.168.0.100:8188
```

### 3. 啟動
```bash
npm start
```

### 4. 打開站台
- <http://127.0.0.1:3310>

## 啟動方式（Docker）
```bash
docker compose up --build
```

若在 Docker 中要連宿主機 ComfyUI，compose 內預設使用：
- `http://host.docker.internal:8188`

## ComfyUI API 串接方式

### 送出生成
- `POST /prompt`
- 本站後端 API：`POST /api/generate`

送出內容包含：
- positive prompt
- negative prompt
- width
- height
- steps
- cfg
- seed
- sampler
- model

### 輪詢結果
- ComfyUI：`GET /history/:promptId`
- 本站後端 API：`GET /api/result/:promptId`

### 取圖
- ComfyUI：`GET /view?filename=...&subfolder=...&type=output`
- 本站後端 API：`GET /api/comfy-view?...`

## 預設 Workflow Mapping
目前採最小 MVP workflow：
- CheckpointLoaderSimple
- CLIPTextEncode (positive)
- CLIPTextEncode (negative)
- EmptyLatentImage
- KSampler
- VAEDecode
- SaveImage

若你的 ComfyUI workflow 節點編號不同，可直接修改：
- `data/default-workflow.json`

## 使用流程
1. 在各分類勾選 prompt 片段
2. 視需要補自訂詞彙
3. 檢查 positive / negative prompt
4. 設定 width / height / steps / cfg / sampler / model
5. 按下「生成圖片」
6. 等待狀態從送出中 → 生成中 → 完成
7. 直接查看結果圖

## MVP 手動測試清單
- [ ] 頁面可正常開啟
- [ ] schema 可載入並顯示分類卡片
- [ ] 勾選正向詞時，positive prompt 立即更新
- [ ] 勾選負向詞時，negative prompt 立即更新
- [ ] 輸入自訂詞時，prompt 可即時更新
- [ ] 可複製正向 / 負向 prompt
- [ ] 送出生成時可看到「送出中 / 生成中」狀態
- [ ] ComfyUI 有回圖時能顯示圖片
- [ ] ComfyUI 不可用時能顯示錯誤

## 下一步建議
- 預設 Prompt 套餐（類似魔導書）
- 最近生成歷史
- localStorage 保存使用狀態
- 多 workflow mapping
- 模型 / sampler 下拉選單動態讀取
- Prompt pack 匯入匯出
- 權重調整 UI
