# Backlog 小卡

## Card 01
- **title**: 拆解參考站可借鏡功能
- **project name**: ComfyUI Prompt Builder Web
- **description**: 分析參考站 UI、tag 拼裝邏輯、使用者流程與可借鏡設計，整理成本站需求輸入。
- **technical scope**: 站台觀察、功能分類、體驗抽象、文件整理
- **expected output**: `docs/reference-analysis.md`

## Card 02
- **title**: 定義 Prompt Builder 資料結構
- **project name**: ComfyUI Prompt Builder Web
- **description**: 依口訣建立主體、外觀、姿勢、場景、光線、風格、品質、負向等分類資料。
- **technical scope**: JSON schema、分類欄位、預設詞庫
- **expected output**: `data/prompt-schema.json`

## Card 03
- **title**: 建立 MVP Web UI 骨架
- **project name**: ComfyUI Prompt Builder Web
- **description**: 完成首頁版型、分類選項區、Prompt 輸出區、生成參數區與結果區。
- **technical scope**: HTML、CSS、前端初始化
- **expected output**: `public/index.html`, `public/styles.css`

## Card 04
- **title**: 完成 prompt 即時組裝邏輯
- **project name**: ComfyUI Prompt Builder Web
- **description**: 實作勾選/輸入後即時組合 positive / negative prompt。
- **technical scope**: 前端 state、事件處理、字串組裝、複製功能
- **expected output**: `public/app.js`

## Card 05
- **title**: 建立 ComfyUI API 代理服務
- **project name**: ComfyUI Prompt Builder Web
- **description**: 實作後端 API，將 prompt 與參數送入 ComfyUI 工作流。
- **technical scope**: Express server、workflow mapping、/prompt 代理
- **expected output**: `server/index.js`, `data/default-workflow.json`

## Card 06
- **title**: 顯示生成狀態與圖片結果
- **project name**: ComfyUI Prompt Builder Web
- **description**: 前端顯示送出中/生成中/完成/失敗，並輪詢 ComfyUI history 顯示圖片。
- **technical scope**: 前端輪詢、圖片代理顯示、狀態 UI
- **expected output**: `public/app.js`, `server/index.js`

## Card 07
- **title**: 補齊本機與 Docker 啟動方式
- **project name**: ComfyUI Prompt Builder Web
- **description**: 提供本機執行、Docker build/run、NAS 部署基礎檔。
- **technical scope**: package scripts、Dockerfile、docker-compose
- **expected output**: `package.json`, `Dockerfile`, `docker-compose.yml`

## Card 08
- **title**: 撰寫操作與測試文件
- **project name**: ComfyUI Prompt Builder Web
- **description**: 提供啟動步驟、操作流程與 MVP 手測項目。
- **technical scope**: README、測試清單、啟動說明
- **expected output**: `README.md`
