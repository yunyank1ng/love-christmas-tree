# Love Christmas Tree · 3D 粒子星河圣诞树纪念册模板

基于 **Vite + Three.js** 从零打造的纯前端交互式 3D 粒子星河圣诞树与回忆纪念相册模板，适配电脑端与手机竖屏浏览器，纯静态构建，无需后端即可直接部署为访问链接。

> 本仓库为**纯净公开模板**：内置 12 张程序生成的星空照片占位图与示例配置，不含任何真实个人照片、视频、音乐或密钥，克隆后即可直接运行预览。

---

## 核心效果一览

- **浪漫 3D 星海封面**：慢速旋转的 3D 粉金倾斜星云与双星轨道，自动计算相爱天数。
- **双星绕轨揭幕 & 回忆连播秀**：点击进入后由双星光轨引出回忆舞台，支持单图、同站多图并排拼贴与静音短视频循环，支持全屏缩放、暂停与时光轴跳看。
- **5 秒星空过渡句 & 三段式粒子画树**：底起星火 → 螺旋点亮光带/枝叶/雪花/同色星脉树干 → 冲顶点亮五角星。
- **丰富 3D 互动场景**：
  - 4 套一键切换星河配色（粉金玫瑰星河 / 冰蓝极光 / 经典绿金 / 紫罗兰星云）
  - 树上随机 12 张原比例暖金水晶照片挂件（点击丝滑推镜查看大图，支持「换一批挂件」）
  - 树下发光礼物盒（拆开阅读专属长信）与互动小雪人（点击或按空格靠拢贴贴）
  - **星云散开**：将圣诞树粒子与全部照片化作 3D 环绕星河画廊
  - **圣诞星愿放飞**：写下心愿后，3D 蜡封信笺长出光翼飞向树顶星，绽放爱心星群与金色烟花
  - 空白星空轻点星尘涟漪 + Web Audio 轻柔风铃音效

---

## 快速开始

需要 Node.js 18+：

```bash
npm install
npm run dev
```

打包生产静态文件（输出到 `dist/`，支持任意静态托管平台直接部署，已配置 `base: './'`）：

```bash
npm run build
npm run preview
```

---

## 如何替换为你自己的照片、音乐与信件

### 1. 替换照片与短视频

目录结构如下：

```text
public/
├── backgrounds/
│   └── bg-4.png              # 深空背景图（可保留或自行替换）
├── data/
│   └── memories.json         # 核心清单：日期、标题、照片列表、配文、长信、音乐
├── media/
│   ├── full/                 # 高清展示图（建议长边 <= 1600px）
│   ├── thumb/                # 缩略图（建议长边 <= 512px，用于 3D 挂件提升流畅度）
│   ├── video/                # 可选：H.264 静音 MP4 短视频
│   └── audio/                # 可选：背景音乐 MP3
├── posters/                  # 可选：视频封面图（命名为 <视频id>.webp）
└── gallery/                  # 可选：仅在「星云散开」画廊额外展示的照片
    ├── full/
    └── thumb/
```

最简替换法：直接把你的照片按同名覆盖 `public/media/full/sample_01.png` ～ `sample_12.png` 和对应的 `thumb/`，或者放入自定义文件名后同步更新 `public/data/memories.json`。

### 2. 编辑日期、文案、背景音乐与树下长信

打开 `public/data/memories.json`：

- `anniversaryStart` / `anniversaryEnd`：起止日期（页面自动计算相爱天数并显示在封面、角落与信笺邮戳上）
- `title` / `subtitle`：封面日期文字与大标题
- `music`：把 MP3 放进 `public/media/audio/` 并将 `src` 设为例如 `"./media/audio/bgm.mp3"` 即可自动启用播放胶囊（`src` 留空时自动隐藏音乐按钮）
- `letter`：修改 `title`、`date`、`paragraphs`（数组，每项为一段）、`signature`，点击树下礼物盒即可拆信阅读
- `chapters` 与 `items`：填写每站回忆的 `src`、`thumb`、`width`、`height`、`aspect`（宽高比）与 `caption`

### 3. 可选：仅在「星云散开」中追加照片

如果想在「星云散开」画廊里多放几张照片，把图片放到 `public/gallery/full/` 与 `public/gallery/thumb/`，再按下面格式填入 `src/gallery.json`：

```json
[
  {
    "id": "extra_01",
    "type": "image",
    "width": 1200,
    "height": 1600,
    "aspect": 0.75,
    "src": "./gallery/full/extra_01.webp",
    "thumb": "./gallery/thumb/extra_01.webp"
  }
]
```

---

## 隐私与部署提醒

- 本项目为纯前端静态应用，**不依赖任何第三方 API Key**。
- 如果你替换了个人照片、私密信件或有版权的背景音乐，建议在本地打包 `dist/` 后部署至私人托管空间（如 Cloudflare Pages Direct Upload / 私有仓库），**切勿直接把个人隐私素材或任何密钥推送到公开仓库**。
