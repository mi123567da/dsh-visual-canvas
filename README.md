# 见微画布 · DSH Visual Canvas

在 DeepSeek Harness 对话里使用交互图表、模拟实验和页面原型。模型调用 `show_visual` 后，画布会出现在回复下方。你可以拖动控件、改源码、按手机宽度预览，最后下载独立的 HTML 文件。

[下载安装包](https://github.com/mi123567da/dsh-visual-canvas/releases/download/v1.0.0/dsh-visual-canvas-1.0.0.tgz) · [观看演示 MP4](https://github.com/mi123567da/dsh-visual-canvas/releases/download/v1.0.0/dsh-visual-canvas-demo.mp4) · [发布记录](https://github.com/mi123567da/dsh-visual-canvas/releases)

[![交互演示节选，点击下载完整 MP4](docs/demo.webp)](https://github.com/mi123567da/dsh-visual-canvas/releases/download/v1.0.0/dsh-visual-canvas-demo.mp4)

<details>
<summary>查看对话、分栏编辑与山谷日照的完整截图</summary>

![对话中的画布](docs/preview.png)

![分栏编辑](docs/editor.png)

![山谷日照](docs/sun.png)

</details>

## 安装

从 [Releases](https://github.com/mi123567da/dsh-visual-canvas/releases) 下载 `dsh-visual-canvas-1.0.0.tgz`。在 DSH 终端里运行以下命令，将路径改为本地文件的实际位置。使用 DSH Desktop 时，默认配置名通常为 `desktop`。如果使用其他配置，请换成正在使用的名称。

```powershell
dsh plugin --profile desktop add "file:E:/Downloads/dsh-visual-canvas-1.0.0.tgz"
```

使用独立的 Web 版时，运行下面的命令。

```powershell
dsh plugin --profile web add "file:E:/Downloads/dsh-visual-canvas-1.0.0.tgz"
```

重新打开对应的 DSH 配置，进入工作区并新建会话。输入框下方出现「画布」按钮即说明前端已加载。窄屏时按钮只显示图层图标。安装包包含构建产物，无需单独安装前端依赖。

## 使用

- **让模型绘制**。点击「画布」里的「让 AI 绘制」，或直接在对话中输入下面的示例。模型需要支持工具调用。
- **运行交互**。生成的页面默认以静态方式预览。确认信任源码后点击「启用交互」。如果页面完全由 JavaScript 构建，静态预览可能为空。
- **继续修改**。点「让 AI 修改」把修改提示插入输入框，补完要求后自行发送。模型依据原对话生成新版。按钮不会自动提交，也不会上传你在编辑器里改过的源码。
- **本地编辑**。打开「源码」后可以复制、修改，按 Ctrl + Enter 或 ⌘ + Enter 运行。放大后在宽屏上可并排查看源码与预览。可切换自适应、768 像素和 390 像素三种预览宽度。
- **导出**。右上角的下载按钮保存当前源码，包括未运行的本地编辑。滑块等运行时状态不会自动写回源码。刷新或离开会话前请下载需要保留的改动。

> 请调用 show_visual，画两列同频正弦波和它们的合成波。给我相位差、振幅比两个滑块和播放按钮，让我观察什么时候会完全抵消。

> 请调用 show_visual，生成一个响应式周客流图。使用明确标注的示例数据，支持切换工作日、周末，点击柱子查看当天占比。

如果模型只给出了完整的 Markdown `html`、`htm` 或 `svg` 代码块，回复末尾也会出现预览入口。没有接入模型时，可以直接打开「画布」，试用[波的叠加](examples/waves.html)、[山谷日照](examples/sun.html)、[一周客流](examples/shop.html)，或者用「空白画布」运行自己的 HTML。

## 数据与运行边界

- 插件使用 DSH 的模型工具、消息事件和 UI 插槽。源码保存在 DSH 原有的调用参数或回复中。插件没有独立账户、遥测、存储服务或 API 密钥。
- 单个画布接受最多 262144 个 UTF-16 代码单元，建议预览高度为 200 至 900 像素。使用内联 CSS、JavaScript、SVG 或 Canvas。预览没有 npm 构建步骤，不支持直接编译 JSX、TypeScript 或加载外部 CDN。
- 对话预览使用独立的 sandbox iframe。启用交互时仅增加 `allow-scripts`，不授予同源、弹窗、表单提交或顶层导航权限。CSP 限制外部资源和网络连接。沙箱不能保证阻止所有导航、资源消耗或恶意代码。仅运行可信内容。
- 下载的 HTML 不带插件的沙箱。用浏览器直接打开文件时，其中的脚本将按普通网页规则执行。

## 兼容与验证

测试使用 Windows 上 DSH Desktop 2.0.18 随附的 DeepSeek Harness `0.2.1-rc.2`，在独立 Web 配置和 Chromium 中完成。录屏使用本地演示适配器返回固定示例，演示真实 DSH 工具调用、消息渲染和浏览器操作。第三方桌面外壳的下载策略、其他版本的插槽和不同模型的工具选择可能有差异。

## 开发

使用 Node.js 22 或更高版本。宿主入口在 `lib/index.js`，客户端源文件在 `src/`。修改源文件或示例后重新构建并提交 `lib/client.js`，以便直接从源码目录加载。

```sh
npm run build
npm test
npm pack
dsh plugin --profile web add "link:/absolute/path/to/dsh-visual-canvas"
```

卸载时将配置名换成安装时使用的名称。

```sh
dsh plugin --profile web remove dsh-visual-canvas
```

[MIT 许可证](LICENSE)
