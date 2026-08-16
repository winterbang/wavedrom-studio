# wavedrom 上游版本追踪

上游仓库：https://github.com/wavedrom/wavedrom  
锁定版本：v3.6.2（npm 最新稳定版）  
引入日期：2026-08-16  
引入方式：复制 node_modules/wavedrom 核心渲染逻辑，转换为 TypeScript

## 本地修改清单

| 文件 | 修改类型 | 说明 |
|------|---------|------|
| index.ts | 新增 | 对外暴露统一 API，包装 wavedrom 渲染函数 |
| renderer.ts | 功能增强 | renderWaveLane 中给每个周期 `<g>` 元素注入 data-signal-name / data-cycle-source / data-cycle-visual |

## 渲染引擎工作原理（简要）

wavedrom 渲染流程：
1. `parseConfig` → 解析全局配置（hscale 等）
2. `parseWaveLane` → 将 wave 字符串转为"brick"数组（半周期图形引用列表）
3. `renderWaveLane` → 将 brick 数组转为 `<use>` 元素（引用 `<defs>` 中的路径）
4. `insertSvgTemplate` → 插入完整 SVG 框架（包含 `<defs>`）

**关键修改点：** 在步骤 3 的 `renderLaneUses` 函数中，
给每个 `<use>` 元素的父 `<g>` 注入 data-* 属性。

## 如何同步上游 bug fix

1. 查看 https://github.com/wavedrom/wavedrom/releases 的更新
2. 手动对比并应用需要的 fix（不要直接覆盖源文件）
3. 更新本文件的「锁定版本」和「修改清单」
