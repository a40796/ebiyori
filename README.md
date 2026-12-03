# 絵日和

[![Live Demo](https://img.shields.io/badge/demo-draw.kansoapp.org-FF5B2E?style=flat-square)](https://draw.kansoapp.org)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js&logoColor=white)](package.json)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](package.json)
[![Three.js](https://img.shields.io/badge/Three.js-React%20Three%20Fiber-000000?style=flat-square&logo=three.js&logoColor=white)](src/app/3d)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-13%2B-4169E1?style=flat-square&logo=postgresql&logoColor=white)](src/lib/db.ts)

「絵日和」是「適合畫畫的好日子」。一套把 **UI 設計**、**插畫**、**3D** 放在同一個工作區的繪圖工具：淺色暖紙色畫布、浮在畫布上的白色卡片面板、左側直立的模式 Dock，主色是珊瑚橘。刻意不走常見設計工具的深灰介面，讓畫畫的地方更像一張桌子。

**🔗 線上體驗：[draw.kansoapp.org](https://draw.kansoapp.org)**

| 部分 | 技術 |
|---|---|
| 前端 | Next.js 16（App Router）+ React 19 + TypeScript，純 CSS 變數 |
| 插畫 | Canvas 2D：多圖層、壓感、平滑、油漆桶、滴管 |
| 3D | three.js + React Three Fiber + drei |
| 後端 | Next.js Route Handlers + node-postgres |
| 登入 | JWT（jsonwebtoken）+ bcrypt，httpOnly cookie 或 `Authorization: Bearer` |
| 資料庫 | PostgreSQL 13+ |

---

## 三種模式

### UI 設計
- 框架、矩形、橢圓、文字、留言工具；拖曳移動、四角縮放
- 選取物件時浮出深色小工具列（上下層、複製、刪除），尺寸標籤顯示在下方
- 留言以泡泡直接顯示在畫布上
- 右側面板調整位置、尺寸、圓角、填色、不透明度、陰影、字級
- 一鍵 **產生 Next.js 程式碼**

### 插畫
- 多圖層：混合模式、不透明度、鎖定、顯示/隱藏
- 筆刷庫：圓頭筆、鉛筆、水彩、噴槍、馬克筆；大小、流量、平滑、壓感（繪圖板 / Apple Pencil）
- 快速色環、色相環 + 飽和度/明度面板、色碼輸入
- 復原 / 重做、旋轉畫布、縮放、匯出 PNG

### 3D
- 暖色攝影棚背景（不是黑底）、地面接觸陰影
- 新增立方體、球體、圓柱、平面、圓環；移動 / 旋轉 / 縮放控制軸
- 材質球卡片：亮面塑膠、金屬、玻璃、布料，金屬度與粗糙度滑桿
- 轉台動畫時間軸、透視 / 正交、線框模式、匯出 `.glb`

## 帳號與登入

- Email + 密碼註冊、登入，密碼用 bcrypt 雜湊後存進 `users` 資料表
- 登入成功會發一組 JWT：網頁存在 httpOnly cookie，其他 App 可用回傳的 `token` 帶 `Authorization: Bearer <token>`
- 每個作品都屬於一個帳號，只看得到、改得到自己的作品；未登入呼叫 API 會回 401，頁面會導到登入頁
- 新帳號會自動放入三個範例作品

| API | 說明 |
|---|---|
| `POST /api/auth/register` | `{ name, email, password }`，回傳 `{ token, user }` |
| `POST /api/auth/login` | `{ email, password }`，回傳 `{ token, user }` |
| `POST /api/auth/logout` | 清除登入 cookie |
| `GET /api/auth/me` | 目前登入的使用者 |

## 存檔

作品會自動存進 PostgreSQL（停手約一秒後儲存），首頁列出所有作品與縮圖。

- 第一次連線時會自動建立 `users` 與 `documents` 資料表
- UI 設計與 3D 以 JSON 儲存；插畫的每個圖層存成 PNG

## 本機執行

```bash
npm install
cp .env.example .env.local   # 改成你的 PostgreSQL 連線字串，並換一組 JWT_SECRET
createdb ebiyori
npm run dev
```

打開 http://localhost:3000 註冊帳號即可使用。

升級前就存在、還沒有擁有者的作品，可以在註冊後指派給自己：

```bash
npm run claim -- you@example.com
```

### 正式版

```bash
npm run build
npm start
```

## 快捷鍵

| 模式 | 按鍵 |
|---|---|
| UI 設計 | `V` 選取、`F` 框架、`R` 矩形、`O` 橢圓、`T` 文字、`H` 平移、`C` 留言、`Delete` 刪除 |
| 插畫 | `B` 筆刷、`P` 鉛筆、`E` 橡皮擦、`G` 油漆桶、`I` 滴管、`[` `]` 筆刷大小、`⌘Z` 復原、`⇧⌘Z` 重做 |
| 3D | `Q` 選取、`W` 移動、`E` 旋轉、`R` 縮放、空白鍵 播放轉台 |
