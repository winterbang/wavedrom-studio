# WaveDrom Studio — 产品需求文档（PRD）

**版本：** v1.3  
**日期：** 2026-08-16  
**定位：** 面向芯片/FPGA 工程师的专业时序图编辑工具

> **决策记录（v1.1）**
> - 输入格式：同时支持严格 JSON 和 JS 对象写法（含单引号字符串、无引号键名）
> - 交付策略：Web 版优先，桌面端（Tauri）列入后续规划
>
> **决策记录（v1.2）**
> - 引擎策略：wavedrom.js 源码内嵌到项目中，而非作为外部 npm 依赖
>
> **决策记录（v1.3）**
> - 引擎存放与格式：WaveDrom 引擎源码直接存放于与 `src` 同级的 `lib/` 目录下（`lib/wavedrom/`），**直接使用 GitHub 上的原生 JavaScript 源码（无需转换为 TypeScript）**，通过 Vite/TS（`allowJs: true`）在 `src/engine/wavedrom/` 中进行模块化封装与调用。

---

## 一、产品概述

### 1.1 一句话定位

> WaveDrom Studio 是一款专为芯片工程师设计的时序图编辑器，通过**双向实时高亮同步**，让 WaveJSON 源码与波形预览之间的对应关系一目了然，大幅提升时序文档编写效率。

### 1.2 核心差异化

| 对比项 | 原版 WaveDrom | GTKWave / Verdi | **WaveDrom Studio** |
|--------|--------------|-----------------|---------------------|
| 使用场景 | 文档编写 | 仿真波形查看 | **文档编写（做到极致）** |
| 双向高亮 | ❌ | ❌ | ✅ 精确到单字符 |
| 智能补全 | ❌ | ❌ | ✅ WaveJSON 语言服务 |
| 模板库 | ❌ | ❌ | ✅ 常用协议模板 |
| 导出格式 | SVG | 截图 | ✅ SVG/PNG/HTML/复制 |
| 学习曲线 | 高 | 高 | **低（内置文档）** |

### 1.3 目标用户

**主要用户：** 数字 IC / FPGA 工程师，编写接口时序文档（设计文档、代码注释、技术 Review）

**次要用户：** 技术博主、EDA 培训教师、开源硬件社区贡献者

---

## 二、整体布局与界面结构

### 2.1 主界面布局（上下分栏）

```
┌─────────────────────────────────────────────────────────────┐
│  标题栏：WaveDrom Studio  [文件名.json]  [●未保存]  [菜单]  │
├─────────────────────────────────────────────────────────────┤
│  工具栏：[新建] [打开] [保存] [模板库] [导出▾] [设置]       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│                   ▲ 波形预览区（上）                         │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐  │
│   │   CLK   │‾|_|‾|_|‾|_|‾|_|                          │  │
│   │   DATA  │‾‾‾‾‾|_______|‾‾‾‾‾                        │  │
│   │   VALID │_____|‾‾‾‾‾‾‾|___                          │  │
│   └─────────────────────────────────────────────────────┘  │
│                                                             │
├─────────────────────[ 分隔条（可拖拽）]─────────────────────┤
│                                                             │
│                   ▼ 代码编辑区（下）                         │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐  │
│   │  1  {                                               │  │
│   │  2    "signal": [                                   │  │
│   │  3      { "name": "CLK",   "wave": "p......." },   │  │
│   │  4      { "name": "DATA",  "wave": "x.=...x." },   │  │
│   │  5      { "name": "VALID", "wave": "0..1...0." }   │  │
│   │  6    ]                                             │  │
│   │  7  }                                               │  │
│   └─────────────────────────────────────────────────────┘  │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│  状态栏：[第3行, 第21列] [5个信号] [8个周期] [UTF-8]        │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 布局规则

- **默认比例：** 预览区 45% / 编辑区 55%
- **最小高度：** 预览区不低于 200px，编辑区不低于 150px
- **分隔条：** 8px 高度，鼠标 hover 变色，拖拽改变比例
- **全屏模式：** `F11` 切换，隐藏所有面板只保留核心区域
- **预览/编辑专注模式：** 双击分隔条最大化某一侧

---

## 三、功能详细说明

### 3.1 核心功能：双向实时高亮同步

#### 3.1.1 编辑器 → 预览图（Editor to Preview）

**触发条件：** 光标移动到代码中的 `wave` 字段值内

**行为描述：**
1. 解析光标所在位置对应的信号名和周期索引
2. 在波形预览图中，对应的波形周期块添加高亮蒙层
3. 高亮效果为蓝色外发光，不遮挡波形本身颜色
4. 预览图自动水平滚动，确保高亮周期在可视区域内

**精度要求：**
- 光标在 `"p......."` 的第 3 个字符 → 高亮第 3 个时钟周期
- 光标在 `name` 字段 → 高亮整条信号波形（整行高亮）

**防抖：** 50ms（光标移动不触发重渲染，只触发高亮更新）

#### 3.1.2 预览图 → 编辑器（Preview to Editor）

**触发条件（Hover）：** 鼠标悬停在某个波形周期块上超过 100ms

**行为描述：**
1. 预览图对应周期显示 tooltip：`信号名 · 第 N 周期 · 字符 "x"`
2. 编辑器中对应的 WaveJSON 字符高亮（黄色背景）
3. 编辑器自动滚动到对应行，但**不移动光标**（避免干扰输入）

**触发条件（Click）：** 点击某个波形周期块

**行为描述：**
1. 编辑器光标移动到对应 wave 字符位置
2. 编辑器获得焦点
3. 高亮效果持续显示（直到下次点击其他位置）

#### 3.1.3 高亮视觉规范

```
编辑器高亮（来自预览）：
  - 背景色：rgba(251, 191, 36, 0.3)  // 琥珀黄，半透明
  - 边框：1px solid rgba(251, 191, 36, 0.8)
  - 持续：hover 期间 / click 后永久

预览图高亮（来自编辑器）：
  - 效果：drop-shadow(0 0 4px rgba(59, 130, 246, 0.9))
  - 周期块边框：2px solid rgba(59, 130, 246, 0.7)
  - 持续：光标在 wave 字段内期间
```

---

### 3.2 代码编辑器（Monaco Editor）

#### 3.2.1 WaveJSON 语言服务

**语法高亮（TextMate Grammar）：**

| Token 类型 | 颜色 |
|-----------|------|
| 字段名（name/wave/node） | 蓝色 |
| 波形字符（0/1/p/n/x/z/=） | 橙色 |
| 字符串值 | 绿色 |
| 数字 | 紫色 |
| 注释 | 灰色 |

**智能补全（IntelliSense）：**

- 输入 `"wave": "` 后，弹出波形字符选择面板（图形化）
- 输入字段名时，补全 `name`/`wave`/`node`/`phase`/`period` 等合法字段
- 输入 `"signal"` 后，提示整个信号对象的结构模板

**Hover 文档：**

鼠标悬停在 wave 字符上，弹出：

```
┌────────────────────────────────┐
│  波形字符: "p"                  │
│  含义: 正时钟脉冲（上升沿触发） │
│  预览: ‾|_|‾                   │
│  别名: 与 "P" 相同，但无标注    │
└────────────────────────────────┘
```

#### 3.2.2 实时语法校验

**校验规则：**

| 规则 | 错误级别 | 提示信息 |
|------|---------|---------|
| wave 字段包含非法字符 | Error | `"@" 不是有效的波形字符` |
| 信号周期数不一致 | Warning | `CLK 有 8 周期，DATA 只有 5 周期` |
| 缺少必填字段 name | Warning | `信号对象缺少 "name" 字段` |
| period/phase 值非数字 | Error | `period 必须是正数` |
| JSON 语法错误 | Error | 显示具体 JSON 解析错误 |

**容错行为：**
- JSON 语法错误时，预览区保留**上一次成功渲染的结果**（不清空）
- 错误以内联方式显示在编辑器行号右侧（红色波浪线）
- 右下角状态栏显示错误数量

#### 3.2.3 编辑器配置

| 配置项 | 默认值 | 用户可调 |
|--------|--------|---------|
| 字体 | JetBrains Mono | ✅ |
| 字号 | 14px | ✅ |
| 主题 | 深色（One Dark） | ✅ |
| Tab 宽度 | 2 | ✅ |
| 自动格式化（保存时） | 开启 | ✅ |
| 折叠级别 | 展开所有 | ✅ |
| 行号 | 显示 | ✅ |

---

### 3.3 波形预览区

#### 3.3.1 渲染引擎

- 基于 **wavedrom.js**（官方 JS 版本）
- 渲染输出为 SVG，后处理注入 `data-signal` / `data-cycle` 属性
- 渲染触发：编辑器内容变化后 **300ms 防抖**

#### 3.3.2 预览区交互

| 交互 | 行为 |
|------|------|
| 鼠标悬停周期块 | 显示 tooltip，反向高亮编辑器 |
| 单击周期块 | 编辑器光标跳转到对应字符 |
| 滚轮 | 水平滚动（长波形） |
| Ctrl + 滚轮 | 缩放预览（50% ~ 200%） |
| 双击空白区 | 重置缩放到 100% |
| 右键菜单 | 复制为 SVG / PNG / 导出选项 |

#### 3.3.3 工具栏（预览区顶部悬浮）

```
[缩小 −] [100%] [放大 +]  [适应宽度]  [深色/浅色主题]  [全屏预览]
```

---

### 3.4 模板库

#### 3.4.1 内置模板（按协议分类）

**时钟与基础信号：**
- 单时钟系统
- 双时钟域（CDC 示意）
- 复位时序

**片上总线协议：**
- AXI4-Full 读事务
- AXI4-Full 写事务
- AXI4-Lite 读/写
- AHB 基础传输
- APB 读/写事务

**串行接口：**
- SPI 模式 0/1/2/3
- I2C 单字节读/写
- UART 帧格式
- JTAG 基础时序

**存储接口：**
- DDR 读命令时序（简化版）
- SRAM 读/写使能时序

#### 3.4.2 模板库 UI

```
┌─ 模板库 ────────────────────────────────┐
│  搜索: [________________]               │
│                                         │
│  ▼ 常用                                 │
│    ★ SPI 模式 0                         │
│    ★ AXI4 写事务                        │
│                                         │
│  ▼ 总线协议                             │
│    📄 AXI4-Full 读事务       [预览][插入]│
│    📄 AXI4-Full 写事务       [预览][插入]│
│    📄 AXI4-Lite 读/写        [预览][插入]│
│                                         │
│  ▼ 我的模板                             │
│    📌 自定义模板1            [预览][插入]│
│                          [新建模板]      │
└─────────────────────────────────────────┘
```

#### 3.4.3 用户自定义模板

- 当前编辑内容 → **另存为模板**（输入模板名 + 描述）
- 模板存储在本地（`localStorage` / 桌面端文件系统）
- 支持导入/导出模板包（`.wds` 格式，实为 ZIP）

---

### 3.5 导出功能

| 格式 | 说明 | 适用场景 |
|------|------|---------|
| **SVG** | 矢量图，无损缩放 | Word、Confluence、设计文档 |
| **PNG** | 位图，可设置分辨率（1x/2x/4x） | PPT、邮件、截图 |
| **交互式 HTML** | 独立 HTML 文件，含 JS 可在浏览器中查看 | 分享给无工具的同事 |
| **WaveJSON** | 导出当前源码 | 版本控制、代码注释 |
| **复制 SVG 代码** | 直接复制 SVG 标签 | 粘贴到 Markdown/HTML |

**导出设置面板：**
```
导出为 PNG：
  分辨率：[1x] [2x] [4x]
  背景：[● 透明] [○ 白色] [○ 深色]
  内边距：[ 16 ] px
  [ 导出 ]
```

---

### 3.6 信号管理辅助工具

#### 3.6.1 波形字符速查面板（常驻右侧/底部）

```
┌─ 波形字符 ──────────────────────┐
│  点击字符在光标位置插入          │
│                                 │
│  [0] 低电平    [1] 高电平        │
│  [p] 正时钟    [n] 负时钟        │
│  [P] 正时钟+↑  [N] 负时钟+↓     │
│  [x] 不定态    [z] 高阻态        │
│  [=] 数据有效  [u] 上拉          │
│  [d] 下拉      [.] 延续上个      │
│  [|] 间隔线    [''] 空           │
└─────────────────────────────────┘
```

#### 3.6.2 周期对齐检查器

状态栏实时显示：

```
[状态栏]  第 4 行 | CLK: 8周期  DATA: 5周期 ⚠️  VALID: 8周期 | ✅ JSON合法
```

点击警告标识，展开详细面板：
```
⚠️ 信号周期数不一致
  CLK   ████████  8 周期
  DATA  █████     5 周期  ← 少 3 个周期
  VALID ████████  8 周期
  
  [自动补全 DATA 到 8 周期]  [忽略]
```

---

### 3.7 快捷键系统

| 快捷键 | 功能 |
|--------|------|
| `Ctrl/⌘ + N` | 新建文件 |
| `Ctrl/⌘ + O` | 打开文件 |
| `Ctrl/⌘ + S` | 保存文件 |
| `Ctrl/⌘ + Shift + S` | 另存为 |
| `Ctrl/⌘ + Shift + F` | 格式化 JSON |
| `Ctrl/⌘ + E` | 导出（上次格式） |
| `Ctrl/⌘ + T` | 打开模板库 |
| `Ctrl/⌘ + /` | 切换注释 |
| `Ctrl/⌘ + Z` | 撤销 |
| `Ctrl/⌘ + Shift + Z` | 重做 |
| `F5` | 强制重新渲染 |
| `F11` | 全屏模式 |
| `Ctrl/⌘ + \` | 切换预览/编辑焦点 |
| `Alt + ↑/↓` | 移动当前信号行 |

---

## 四、状态栏设计

```
[左侧]                                              [右侧]
行 3, 列 21 | 信号: CLK · 第 5 周期 · 字符 "p"  |  5 信号 · 8 周期 · ⚠️ 1 警告 | UTF-8
```

| 区域 | 内容 |
|------|------|
| 左：光标位置 | `行 N, 列 M` |
| 中：当前波形上下文 | `信号名 · 第 N 周期 · 字符 "x"` |
| 右：文档统计 | `N 信号 · M 周期 · 错误/警告数` |
| 最右 | 文件编码 |

---

## 五、主题系统

### 5.1 内置主题

| 主题名 | 编辑器 | 波形背景 | 适用场景 |
|--------|--------|---------|---------|
| Dark（默认） | One Dark | 深灰 #1e2127 | 夜间开发 |
| Light | GitHub Light | 白色 #ffffff | 白天/截图 |
| High Contrast | 高对比黑 | 黑色 #000000 | 演示/无障碍 |
| Solarized Dark | Solarized | 深青 #002b36 | 护眼 |

### 5.2 波形颜色配置

用户可自定义每类波形字符的颜色（用于 `=` 数据总线等）：
```json
{
  "colors": {
    "clock": "#4fc3f7",
    "high": "#81c784",
    "low": "#ef5350",
    "data": "#ffb74d",
    "unknown": "#9e9e9e",
    "highz": "#ce93d8"
  }
}
```

---

## 六、引擎源码本地化（lib 目录）策略

### 6.1 为什么要本地 lib 源码而不是用 npm 包

| 对比维度 | 外部 npm 依赖 | **本地 lib 源码（本项目采用）** |
|---------|------------|------------------------|
| data-* 注入方式 | 后处理 SVG 字符串（脆弱，依赖结构假设） | **直接在本地 JS 源码中修改渲染循环**，在生成元素时注入 |
| 引擎版本控制 | 受 semver 约束，升级可能破坏 patch | 完全自控，可随时做任何修改 |
| 格式与语言 | 需依赖 npm 包发布格式 | **直接使用 GitHub 原生 JS 源码**，无需 TS 重构，降低迁移与同步成本 |
| 定制深度 | 仅能包装/后处理 | 可修改渲染逻辑、新增渲染钩子、扩展字符集 |
| 理解成本 | 黑盒 | 源码在项目中，AI 可直接读取和修改 |
| 维护成本 | 低（自动更新） | 中（手动同步上游 bug fix） |

### 6.2 本地 lib 存放与组织方案

**来源：** 从 [wavedrom/wavedrom](https://github.com/wavedrom/wavedrom) GitHub 仓库下载源码，完整存放于与 `src` 同级的 `lib/` 目录下，保持原生 JavaScript 代码不变。

**存放路径：**
```
lib/wavedrom/                 ← 与 src 同级的原生 JS 引擎源码目录
  ├── lib/                    ← 官方核心渲染模块（原生 JS）
  │   ├── render-wave-form.js
  │   ├── render-wave-lane.js
  │   ├── parse-wave-lane.js
  │   ├── gen-wave-brick.js
  │   └── ...
  ├── skins/                  ← 官方皮肤定义（原生 JS）
  │   ├── default.js
  │   ├── dark.js
  │   └── ...
  ├── package.json
  └── LICENSE

src/engine/wavedrom/          ← 项目内部的 TS 封装层（统一调用入口）
  ├── index.ts                ← 对外暴露的统一 API（直接 import lib/wavedrom 中的 JS）
  └── UPSTREAM.md             ← 记录上游版本号和本地修改摘要
```

### 6.3 核心修改点：在原生 JS 渲染循环内直接注入 data-*

**原始 wavedrom 逻辑（简化）：**
```javascript
// 原版：直接创建 SVG 元素，无任何标记
function renderCycle(signal, cycleIndex, x) {
  const use = document.createElementNS(SVG_NS, 'use')
  use.setAttribute('x', x)
  use.setAttribute('href', `#${charToShape(signal.wave[cycleIndex])}`)
  return use
}
```

**本地 JS 源码中修改为：**
```javascript
// 修改后：在原生 JS 渲染函数中直接注入 data-* 属性，零额外开销
function renderCycle(signal, cycleIndex, visualIndex, x) {
  const use = document.createElementNS(SVG_NS, 'use')
  use.setAttribute('x', String(x))
  use.setAttribute('href', `#${charToShape(signal.wave[cycleIndex])}`)
  // ★ 直接注入，无需后处理
  use.dataset.signalName  = signal.name
  use.dataset.cycleSource = String(cycleIndex)
  use.dataset.cycleVisual = String(visualIndex)
  return use
}
```

### 6.4 UPSTREAM.md 维护规范

每次对 `lib/wavedrom/` 原生源码做修改时，必须更新 `src/engine/wavedrom/UPSTREAM.md`：

```markdown
# wavedrom 上游版本追踪

上游仓库：https://github.com/wavedrom/wavedrom
锁定版本：v3.6.2（或指定 GitHub commit）
存放位置：lib/wavedrom/（原生 JavaScript 源码）
引入日期：2026-08-16

## 本地修改清单

| 文件 | 修改类型 | 说明 |
|------|---------|------|
| lib/render-wave-lane.js | 功能增强 | 周期元素生成时注入 data-* 属性 |
| lib/render-groups.js | 功能增强 | 信号组生成时注入 data-signal-* 属性 |
| skins/default.js | 配置扩展 | 新增自定义颜色变量支持 |

## 如何同步上游 bug fix

1. 查看上游 CHANGELOG，确认要同步的 commit
2. 手动对比并合并到 `lib/wavedrom/`（不要直接覆盖，否则会丢失本地修改）
3. 更新本文件中的「锁定版本」和「修改清单」
```

---

## 七、输入格式规范

### 6.1 支持的两种输入格式

WaveDrom Studio 同时支持以下两种格式，自动识别并解析：

**格式 A：严格 JSON（推荐用于版本控制）**
```json
{
  "signal": [
    { "name": "CLK",  "wave": "p......." },
    { "name": "DATA", "wave": "x.=...x." }
  ],
  "config": { "hscale": 2 }
}
```

**格式 B：JS 对象（兼容原版 WaveDrom 写法）**
```javascript
{ signal: [
  { name: 'CLK',  wave: 'p.......' },
  { name: 'DATA', wave: 'x.=...x.' }
],
  config: { hscale: 2 }
}
```

### 6.2 格式识别策略

```
用户输入内容
    │
    ▼
尝试 JSON.parse()（原生，最快）
    ├── 成功 → 走 json-source-map 路径（保留精确位置信息）
    └── 失败 → 走 acorn 路径（JS 解析器，同样保留位置信息）
                    │
                    ▼
             统一输出 PositionMap
```

### 6.3 两种格式的功能差异

| 能力 | 严格 JSON | JS 对象 |
|------|-----------|--------|
| 双向高亮精度 | ✅ 精确到字符 | ✅ 精确到字符（acorn 提供 loc） |
| 代码格式化 | ✅ 标准 JSON 格式化 | ⚠️ 保留原始风格，不强制格式化 |
| 注释支持 | ❌ JSON 不支持注释 | ✅ 支持 `//` 和 `/* */` 注释 |
| 版本控制友好度 | ✅ 标准，git diff 清晰 | ⚠️ 风格不统一，diff 可能混乱 |
| 智能补全 | ✅ 完整支持 | ✅ 完整支持 |

> **编辑器提示策略：** 当检测到 JS 对象格式时，状态栏显示 `[JS格式]` 标识，并提供一键转换为 JSON 格式的按钮。

---

## 八、技术架构

### 8.1 技术栈

| 层次 | 技术选型 | 说明 |
|------|---------|------|
| 框架 | Vue 3 + TypeScript + Vite | — |
| 状态管理 | Pinia | — |
| 代码编辑器 | Monaco Editor | v0.45+ |
| **波形渲染引擎** | **wavedrom（lib/wavedrom 目录原生 JS 源码）** | **直接在原生 JS 渲染循环中注入 data-*** |
| 解析器（JSON 格式） | json-source-map | 保留精确偏移量 |
| 解析器（JS 对象格式） | acorn（带 loc 选项） | AST 节点含行列信息 |
| 样式 | CSS Variables + 原生 CSS | 无 UI 框架 |
| 测试 | Vitest + Playwright | 单元 + E2E |
| 持久化（设置/模板） | IndexedDB（via idb 库） | 替代 localStorage，无 5MB 限制 |
| URL 分享 | LZ-String 压缩 + Base64 | 短波形可通过 URL 分享 |

### 8.2 核心模块

```
lib/
└── wavedrom/                  ← ★ 与 src 同级的原生 JS 引擎项目源码
    ├── lib/                   # 核心渲染与解析模块（原生 JS）
    ├── skins/                 # 主题与波形皮肤定义（原生 JS）
    └── package.json

src/
├── engine/
│   ├── wavedrom/              ← ★ 项目对 lib/wavedrom 的 TS 封装层
│   │   ├── index.ts           # 对外暴露统一 API，import 本地原生 JS 模块
│   │   └── UPSTREAM.md        # 上游版本记录 + 本地修改清单
│   │
│   ├── parser/
│   │   ├── index.ts           # 统一入口：自动识别格式并分发
│   │   ├── json-parser.ts     # 严格 JSON → PositionMap（json-source-map）
│   │   ├── js-parser.ts       # JS 对象 → PositionMap（acorn AST）
│   │   └── position-map.ts    # PositionMap 类型定义与构建工具函数
│   │
│   └── cycle-calculator.ts    # 处理 phase/period 字段的视觉周期换算
│
├── sync/
│   ├── editor-to-preview.ts  # Monaco 光标事件 → SVG 高亮
│   ├── preview-to-editor.ts  # SVG mouseover → Monaco Decoration
│   └── highlight-manager.ts  # 统一高亮状态管理，防止重入与状态竞争
│
├── language/
│   ├── wavejson-grammar.ts   # TextMate 语法定义（JSON + JS 对象双模式）
│   ├── completion.ts          # 智能补全 Provider
│   ├── hover.ts               # Hover 文档 Provider
│   ├── validation.ts          # 实时诊断 Provider
│   └── wave-chars.ts          # 波形字符知识库（含描述/图示/示例）
│
├── components/
│   ├── AppLayout.vue          # 上下分栏主布局（可拖拽分隔条）
│   ├── WavePreview.vue        # 波形预览区
│   ├── CodeEditor.vue         # Monaco 编辑器封装
│   ├── Toolbar.vue            # 顶部工具栏
│   ├── StatusBar.vue          # 底部状态栏
│   ├── TemplatePanel.vue      # 模板库面板
│   ├── WaveCharPanel.vue      # 波形字符速查面板
│   └── ExportDialog.vue       # 导出配置对话框
│
├── store/
│   ├── document.ts            # 文档内容、解析结果、错误状态
│   ├── highlight.ts           # 高亮状态
│   └── settings.ts            # 用户偏好（持久化到 IndexedDB）
│
└── utils/
    ├── debounce.ts
    ├── export.ts              # SVG/PNG/HTML 导出逻辑
    ├── share.ts               # URL 分享（LZ-String 压缩）
    └── file.ts                # 文件读写（File System Access API）
```

### 8.3 关键数据流

```
用户输入内容（JSON 或 JS 对象）
    │
    ▼ (300ms 防抖)
engine/parser/index.ts
    ├── 尝试 JSON.parse()
    │     ├── 成功 → json-parser.ts（json-source-map，字符级精度）
    │     └── 失败 → js-parser.ts（acorn，AST loc 信息）
    │
    ├── 输出 PositionMap（统一格式）
    │
    └── 同时调用 engine/wavedrom/index.ts 渲染
         │
         ▼
engine/wavedrom/renderer.ts（内嵌源码，已修改）
    └── 渲染循环中，每生成一个周期元素时直接写入：
        element.dataset.signalName  = "CLK"
        element.dataset.cycleSource = "3"   ← wave 字符串下标
        element.dataset.cycleVisual = "3"   ← 视觉周期索引
         │
         ▼
WavePreview.vue 展示最终 SVG
（无需任何 SVG 后处理步骤）

────────────────── 双向同步 ──────────────────

[编辑器光标变化]                [预览图 mouseover]
      │                               │
      ▼                               ▼
editor-to-preview.ts      preview-to-editor.ts
  查询 PositionMap              读取 dataset.cycleSource
  找到对应 SVG 元素             反查 PositionMap
  添加 CSS 高亮类               Monaco addDecoration()
```

### 8.4 PositionMap 数据结构

```typescript
interface PositionMap {
  sourceFormat: 'json' | 'js-object'   // 记录解析来源
  signals: SignalPosition[]
}

interface SignalPosition {
  signalName: string
  nameRange: TextRange          // name 字段值在源码中的位置
  waveRange: TextRange          // wave 字段值（整个字符串）在源码中的位置
  period: number                // 来自 period 字段，默认 1
  phase: number                 // 来自 phase 字段，默认 0
  cycles: CyclePosition[]
}

interface CyclePosition {
  sourceIndex: number           // 在 wave 字符串中的字符索引（0-based）
  visualIndex: number           // 在渲染 SVG 中的视觉周期索引（考虑 period 倍数）
  // 换算规则：visualIndex = sourceIndex * period + Math.floor(phase)
  char: string                  // 波形字符（"0"/"1"/"p"/"." 等）
  effectiveChar: string         // 实际生效字符（"." 会被解析为前一个字符）
  sourceOffset: number          // 在源码字符串中的绝对字节偏移量
  svgGroupId: string            // 对应 SVG <g> 元素的注入 ID
}

interface TextRange {
  startOffset: number           // 字节偏移（用于 Monaco Decoration）
  endOffset: number
  startLine: number             // 行号（1-based，Monaco 格式）
  startColumn: number           // 列号（1-based）
  endLine: number
  endColumn: number
}
```

> **`phase`/`period` 换算说明：**
> - `period: 2` 表示每个源码字符渲染为 2 个视觉周期宽度
> - `phase: 0.5` 表示整条波形向右偏移半个周期
> - PositionMap 需同时保存 `sourceIndex`（对应源码位置）和 `visualIndex`（对应 SVG 元素），两者用于不同方向的查询

---

## 八、平台规范（Web 版）

### 8.1 文件操作

| 操作 | API | 降级方案 |
|------|-----|--------|
| 打开文件 | File System Access API `showOpenFilePicker` | `<input type="file">` |
| 保存文件 | `showSaveFilePicker` / `createWritable` | 触发浏览器下载 |
| 拖拽打开 | `dragover` + `DataTransfer.files` | — |
| 支持格式 | `.json` / `.js` / `.wavejson` / `.wds` | — |

### 8.2 持久化策略

| 数据类型 | 存储方案 | 大小上限 |
|---------|---------|--------|
| 用户设置（主题/字号等） | IndexedDB | 无限制 |
| 用户自定义模板 | IndexedDB | 无限制 |
| 上次编辑内容（崩溃恢复） | IndexedDB（定时写入，间隔 30s） | — |
| 最近文件记录 | IndexedDB（仅文件名，不含内容） | — |

> ⚠️ **不使用 localStorage**：5MB 上限对多模板场景不够用，统一使用 IndexedDB（via `idb` 轻量封装库）。

### 8.3 URL 分享

```
分享格式：
https://wavedrom-studio.app/#/share?d=<LZ-String压缩后的Base64>

压缩流程：
原始 WaveJSON 字符串
  → LZ-String.compressToEncodedURIComponent()
  → URL hash 参数 d

解压流程（打开分享链接时）：
检测到 hash 参数 d
  → LZ-String.decompressFromEncodedURIComponent()
  → 自动填入编辑器并渲染

建议上限：原始内容 < 8KB（压缩后约 4KB，URL 总长约 6000 字符）
超出上限时：提示用户「内容过长，无法生成分享链接，请使用文件导出」
```

### 8.4 PWA 离线支持

- Service Worker 缓存策略：Cache First（wavedrom.js、Monaco 等静态资源）
- 离线状态下：可完整使用编辑、预览、导出功能（不依赖网络）
- 不支持离线的功能：URL 分享（需要网络访问分享链接）

### 8.5 浏览器兼容性

| 浏览器 | 最低版本 | 说明 |
|--------|---------|------|
| Chrome / Edge | 89+ | 完整支持（File System Access API）|
| Firefox | 90+ | 文件保存降级为下载 |
| Safari | 15.2+ | 部分 File API 有差异，需测试 |
| 移动端浏览器 | ❌ 不支持 | Monaco Editor 在移动端体验极差，不做适配 |

---

## 八、性能指标

| 指标 | 目标值 |
|------|--------|
| 首次渲染时间（20 个信号） | < 100ms |
| 编辑到预览更新延迟（含防抖） | < 350ms |
| 高亮响应延迟（光标→SVG） | < 60ms |
| 高亮响应延迟（SVG hover→编辑器） | < 100ms |
| 内存占用（正常使用） | < 150MB |
| 首屏加载时间（Web 版） | < 2s（CDN） |

---

## 十、开发里程碑（Web 版优先）

```
Week 1-2  ████████  阶段一：引擎内嵌 + 技术验证 + 核心引擎
Week 3-4  ████████  阶段二：编辑器体验
Week 5-6  ████████  阶段三：产品完善
Week 7    ████      阶段四：测试 + 发布
后续规划            桌面端（Tauri）
```

### 阶段一（Week 1-2）：引擎源码本地化 + 技术验证 + 核心引擎

> **首要任务：引擎源码放置在 lib 目录 + 原生 JS 模块化与 SVG 结构验证**

- [ ] **[引擎源码本地化]** 将 WaveDrom 原生 JS 源码完整放置于 `lib/wavedrom/`（与 `src` 同级，保留原生 JS，不转换 TS）
- [ ] **[引擎源码本地化]** 配置 Vite 与 TypeScript（`allowJs: true`），在 `src/engine/wavedrom/index.ts` 封装统一 API
- [ ] **[引擎源码本地化]** 创建 `src/engine/wavedrom/UPSTREAM.md`，记录上游版本和后续修改
- [ ] **[技术验证]** 分析本地引擎的渲染结构，定位 `renderWaveLane` / 周期元素生成点
- [ ] **[技术验证]** 验证 acorn 解析 WaveJSON JS 对象格式的 loc 精度
- [ ] 在本地 JS 渲染循环内直接注入 `data-signal-name` / `data-cycle-source` / `data-cycle-visual`
- [ ] 双格式解析器实现（json-parser.ts + js-parser.ts + 统一入口）
- [ ] PositionMap 数据结构实现（含 phase/period 换算）
- [ ] cycle-calculator.ts：视觉周期 ↔ 源码字符索引换算
- [ ] 基础双向高亮 MVP（无动画，无防抖优化）
- [ ] 单元测试：解析器 + PositionMap 构建 + 周期换算

### 阶段二（Week 3-4）：编辑器体验

- [ ] Monaco Editor 集成（Vite 配置 worker）
- [ ] WaveJSON TextMate 语法高亮（JSON + JS 对象双模式）
- [ ] 智能补全 Provider（字段名 + 波形字符图形化选择）
- [ ] Hover 文档 Provider（波形字符含义 + 小图示）
- [ ] 实时诊断 Provider（非法字符 + 周期不一致 + 缺失字段）
- [ ] 高亮防抖优化（editor→preview 50ms，parse 300ms）
- [ ] 格式检测状态栏标识（`[JSON]` / `[JS格式]`）+ 一键转换

### 阶段三（Week 5-6）：产品完善

- [ ] 上下分栏布局（可拖拽分隔条，比例持久化）
- [ ] 模板库 UI + 内置 10+ 协议模板
- [ ] 波形字符速查面板（点击插入）
- [ ] 周期对齐检查器（状态栏 + 详情面板 + 自动补全）
- [ ] 导出功能：SVG / PNG（2x/4x）/ 交互式 HTML
- [ ] 主题系统（Dark / Light / Solarized）
- [ ] IndexedDB 持久化（设置 + 模板 + 崩溃恢复）
- [ ] URL 分享（LZ-String 压缩）
- [ ] 文件操作（File System Access API + 降级方案）

### 阶段四（Week 7）：测试 + 发布

- [ ] Vitest 单元测试：覆盖率 > 80%（核心引擎）
- [ ] Playwright E2E：双向高亮主流程 + 文件读写
- [ ] 性能测试：20 信号 / 50 信号场景下各指标达标
- [ ] PWA Service Worker 配置
- [ ] 部署到 Vercel / GitHub Pages
- [ ] README + 快速上手文档

### 后续规划（Web 发布后）

- [ ] 桌面端（Tauri）：文件关联、多标签页、自动保存
- [ ] VS Code 插件
- [ ] 命令行工具

---

## 十、非功能性需求

### 10.1 无障碍（a11y）
- 所有交互元素支持键盘访问
- 高对比度主题内置
- SVG 波形添加 `aria-label` 描述

### 10.2 国际化
- 默认语言：中文（简体）
- 支持英文切换
- i18n 框架：vue-i18n

### 10.3 错误处理
- JSON 语法错误：内联提示 + 保留上次预览
- 渲染失败：Toast 提示 + 错误详情可展开
- 文件读写失败（桌面端）：对话框提示 + 自动备份

---

## 十一、未来规划（非本期范围）

| 功能 | 优先级 | 说明 |
|------|--------|------|
| 桌面端（Tauri） | 高 | Web 版发布后第一优先级 |
| VS Code 插件 | 中 | 复用 sync-engine，在 VS Code 中预览 |
| 命令行工具 | 中 | `wavedrom-studio export input.json -o output.svg` |
| VCD 文件导入 | 中 | 从仿真器导入波形，自动生成 WaveJSON |
| 动画导出 | 低 | 导出为 GIF/MP4，逐周期动画展示 |
| 协作编辑 | 低 | 基于 CRDTs 的多人实时编辑 |

---

## 附录 A：wavedrom.js SVG 结构分析（技术验证必读）

> ⚠️ 以下为基于 wavedrom.js 源码的预分析，**开发前必须通过实际运行验证**。

### A.1 wavedrom.js 输出的 SVG 骨架

```svg
<svg ...>
  <defs>...</defs>          <!-- 波形图形的 <path> 定义（上升沿/下降沿等） -->
  <g id="waves">
    <g id="signal_0">        <!-- 每个信号一个 <g> -->
      <text>CLK</text>       <!-- 信号名标签 -->
      <use xlink:href="#..." x="N"/>  <!-- 每个周期复用预定义图形 -->
      <use xlink:href="#..." x="N"/>
      ...
    </g>
    <g id="signal_1">...
  </g>
</svg>
```

### A.2 data-* 注入目标

| SVG 元素 | 注入属性 | 说明 |
|---------|---------|------|
| `<g id="signal_N">` | `data-signal-name="CLK"` `data-signal-index="0"` | 信号级高亮 |
| `<use>` 或周期容器 | `data-cycle-source="3"` `data-cycle-visual="3"` | 周期级高亮 |

### A.3 技术验证清单（Week 1 第一天必须完成）

```javascript
// 验证脚本：在浏览器控制台运行
const svg = WaveDrom.renderWaveForm(0, testData, 'container')
// 检查：
// 1. 周期元素是 <use> 还是 <path>？
// 2. 元素是否已有唯一 ID 可供定位？
// 3. 周期边界在 x 轴上的宽度是否固定？
// 4. phase/period 非默认值时，元素结构是否变化？
console.log(document.getElementById('container').innerHTML)
```

---

## 附录 B：依赖库版本锁定

| 库 | 版本 | 用途 | 风险 |
|----|------|------|------|
| ~~wavedrom~~ | ~~3.6.x~~ | ~~波形渲染~~ | **直接存放于 lib/wavedrom/ 目录（原生 JS 源码），不再作为 npm 依赖** |
| monaco-editor | 0.45.x | 代码编辑器 | Worker 配置复杂，升级需完整回归 |
| acorn | 8.x | JS 对象解析 | 稳定，低风险 |
| json-source-map | 0.6.x | JSON 位置映射 | 稳定，低风险 |
| idb | 7.x | IndexedDB 封装 | 稳定，低风险 |
| lz-string | 1.5.x | URL 压缩 | 稳定，低风险 |
| vue | 3.4.x | 框架 | — |
| pinia | 2.x | 状态管理 | — |
| vite | 5.x | 构建工具 | — |

> **关于本地 lib/wavedrom 源码：**
> - License：wavedrom 采用 MIT 协议，源码放入项目中合规
> - 格式：保持原生 JavaScript 代码，无需转换为 TypeScript
> - 同步策略：不追 npm 版本，仅在需要时手动 cherry-pick 上游关键 bug fix
> - 记录位置：`src/engine/wavedrom/UPSTREAM.md`

---

*文档版本：v1.3 | 最后更新：2026-08-16 | 变更：引擎源码本地化策略（放置于 lib/ 目录原生 JS，无需 TS 转换）*
