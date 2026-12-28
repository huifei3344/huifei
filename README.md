# 陈墨的小窝 · 手账风静态网页

一个文艺、可爱的小窝：手写便签、贴纸拼贴、照片墙，还有一只会自己响的八音盒。
**纯 HTML + CSS + JS，零依赖、零构建**：没有 npm、没有框架、没有外部 CDN 和网络字体，双击 `index.html` 就能看，也可以原样上传到 GitHub Pages。

## 目录结构

```
.
├── index.html          # 页面结构与全部文案
├── css/
│   └── style.css       # 全部样式（手账配色、贴纸定位、响应式）
├── js/
│   └── main.js         # 全部交互（菜单、渐显、八音盒、纸条墙）
├── assets/             # 5 张透明底贴纸（webp）
│   ├── cat.webp        # 围巾小猫
│   ├── cloud.webp      # 打盹的云
│   ├── flower.webp     # 小雏菊
│   ├── cocoa.webp      # 热可可
│   └── moon.webp       # 月亮与星星
└── README.md
```

> 上传 GitHub 时**一定要把 `assets/` 一起传**，页面里写的是相对路径 `assets/xxx.webp`，丢了图片就会开天窗。

## 页面里有什么

| 区块 | 内容 |
| --- | --- |
| 首屏 `#home` | 「今天也要好好生活呀」+ 一张贴了胶带的信纸卡，四张贴纸绕着纸边 |
| 碎碎念 `#notes` | 四张彩色便签，日期 + 手写短句 + 小表情 |
| 音乐盒 `#music` | 粉色唱片、24 根频谱条、进度条、播放钮、音量滑块 |
| 照片墙 `#photos` | 三张拍立得：云、雏菊、热可可 |
| 小纸条 `#wall` | 左边写、右边贴，纸条存在浏览器本地 |

## 本地预览

直接双击 `index.html` 即可。想更接近线上效果，也可以起个本地服务器：

```bash
python -m http.server 8000
# 然后访问 http://localhost:8000
```

## 上传到 GitHub

### 方式一：网页上传（不用装 Git）

1. 打开 <https://github.com/new> 新建仓库（例如 `xiaowo`），**Public**，不要勾任何初始化文件。
2. 进仓库点 **Add file → Upload files**，把 `index.html`、`css/`、`js/`、`assets/`、`README.md` **一起拖进去**（拖文件夹会自动保留层级），Commit。
3. **Settings → Pages**：Source 选 **Deploy from a branch**，Branch 选 **main**，目录选 **/ (root)**，Save。
4. 等 1～2 分钟刷新，地址形如 `https://你的用户名.github.io/xiaowo/`。

### 方式二：命令行

```bash
git init
git add .
git commit -m "init: 手账风小窝"
git branch -M main
git remote add origin https://github.com/你的用户名/xiaowo.git
git push -u origin main
```

推送后同样去 Settings → Pages 开启即可。

## 换成你自己的内容

| 想改什么 | 去哪儿改 |
| --- | --- |
| 名字、标题、页签文字 | `index.html` 里的 `<title>`、`.logo__txt`、信纸签名，搜 `陈墨` 一次改完 |
| 首屏那句话 | `index.html` 的 `.hero__title`，`<em>` 里是高亮部分 |
| 四张便签 | `index.html` 的 `.note__date` 与 `.note__txt` |
| 三张拍立得标注 | `index.html` 三处 `<figcaption>` |
| 纸条墙初始三条 | `js/main.js` 里的 `SEEDS` 数组 |
| 配色 | `css/style.css` 顶部的 `:root` 变量（`--paper`、`--pink`、`--mint`、`--lilac`、`--cream`） |
| 贴纸图 | 直接替换 `assets/` 里同名文件，保持 400px 左右的透明底 PNG/WebP 最合适 |

中文标题和便签用的是系统楷体栈（`Kaiti SC / STKaiti / 楷体`），没有引网络字体，所以国内打开也不会卡。

## 关于背景音乐

页面默认**不加载任何音频文件**：点播放时用 Web Audio 现场合成八音盒音色（三角波 + 泛音 + 指数包络 + 一点回声），旋律是 32 拍的五声音阶小曲，约 20 秒循环。好处是没有版权问题、不吃流量、一定能响。

想换成自己的歌，两步：

1. 把 mp3 放进 `assets/`，例如 `assets/song.mp3`；
2. 打开 `js/main.js`，找到开头那行

```js
const AUDIO_SRC = '';   // 改成 'assets/song.mp3'
```

填上文件名就自动切换到 `<audio>` 播放：进度条和时长按真实歌曲走，音量滑块也跟着生效。留空则继续用八音盒。

> 浏览器不允许网页在用户操作前自动出声，所以音乐必须是访客点了播放钮之后才会响。

## 小细节

- 点页面空白处会冒出小星星、爱心、小花（排除按钮、输入框和链接）。
- 纸条墙写进 `localStorage`（键名 `cm-wall-notes`），只保存在访客自己的浏览器里，不会上传到任何服务器；点纸条右上角的 × 可以删掉。
- 滚动时区块渐显；唱片和右下角播放钮在播放时虚线环会转。
- 手机端自动单列排布，导航收进右上角的汉堡按钮。
- 系统开启「减少动效」时，动画会自动降级。

## 说明

- 全站图标都是内联 SVG，favicon 是内联 data URI，不依赖任何外部请求。
- 没有后端，也没有第三方统计，页面可以直接托管在任何静态空间上。
- 想绑自定义域名：Settings → Pages → Custom domain，按提示在域名商处加 CNAME 记录。
