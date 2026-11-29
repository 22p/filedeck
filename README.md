# FileDeck

FileDeck 是一个为 nginx 原生 JSON 目录索引（`autoindex_format json`）设计的前端主题。它把原始 JSON 变成可浏览、可搜索、可播放音乐的文件面板，并且不依赖任何外部 CDN、字体或图标库。

| 深色列表 | 浅色列表 |
| --- | --- |
| ![深色列表](docs/desktop-dark.png) | ![浅色列表](docs/desktop-light.png) |

| 音乐播放器 | 移动端 |
| --- | --- |
| ![播放器](docs/player.png) | ![移动端](docs/mobile.png) |

## 特性

- 中文界面，深色 / 浅色两套纯色主题
- 列表视图与网格视图，支持搜索、筛选、排序
- 面包屑、上一层、空目录与错误状态
- 图片自动加载缩略图，音频显示播放按钮
- 目录中存在 `README.md` 时自动加载并渲染在文件列表上方
- 音乐目录自带播放器：进度、音量、随机、循环、队列、歌词
- 播放器在目录间跳转时不会消失，音频继续播放
- 自适应桌面、平板、手机，支持 320px 宽度与横屏歌词
- 所有文件名均做 HTML 转义，不执行目录中的任何脚本
- 无外部资源请求，可打包为单个 `filedeck.html`

## 目录结构

```text
.
├── theme/                 主题源文件
│   ├── index.html
│   ├── style.css
│   └── app.js
├── build.js               单文件构建脚本
├── filedeck.html          单文件构建产物
├── filedeck.html.gz       gzip 预压缩版本
├── filedeck.html.br       brotli 预压缩版本
├── nginx.conf.example     nginx 配置示例
├── docs/                  README 截图
├── preview/               功能测试与截图脚本
├── site/                  本地演示目录
├── package.json
└── package-lock.json
```

## 环境要求

- nginx >= 1.7.5（需要 `autoindex_format json`）
- 支持 ES2020、`color-mix()` 的现代浏览器

## 快速开始

### 1. 放置主题文件

```bash
sudo mkdir -p /srv/www/filedeck
sudo cp -r theme/. /srv/www/filedeck/
```

假设要浏览的文件位于 `/srv/www/files`。

### 2. 配置 nginx

完整示例见 [`nginx.conf.example`](nginx.conf.example)，核心配置如下：

```nginx
server {
    listen 80;
    server_name _;

    root /srv/www/files;
    charset utf-8;
    charset_types text/css application/javascript application/json;

    # 主题静态资源
    location ^~ /_filedeck/ {
        alias /srv/www/filedeck/;
        index index.html;
    }

    # 保留 nginx 原生 JSON 输出，供页面读取
    location ^~ /_filedeck_json/ {
        alias /srv/www/files/;

        # 目录里有 index.html 时，避免其覆盖 JSON 列表
        index .filedeck-no-index;

        autoindex on;
        autoindex_format json;
        autoindex_exact_size off;
        autoindex_localtime on;

        add_header Cache-Control "no-store";
    }

    # 目录请求交给主题页面
    location ~ /$ {
        rewrite ^ /_filedeck/index.html last;
    }

    # 真实文件正常访问
    location / {
        try_files $uri $uri/ =404;
    }
}
```

需要注意：nginx 原生 `autoindex` 返回 JSON 时，浏览器无法同时拿到 HTML 页面，因此主题使用两个内部路径：

- `/_filedeck/`：主题的 HTML / CSS / JS
- `/_filedeck_json/`：保持原生 JSON 输出的接口

`autoindex on; autoindex_format json; autoindex_exact_size off; autoindex_localtime on;` 这四行需要原样保留在 JSON 接口中。主题会把 JSON 里的字节数格式化成易读大小。`index .filedeck-no-index;` 指向一个不存在的文件，用来跳过目录里的 `index.html`，否则 nginx 会把 HTML 当作目录列表返回，页面将无法解析。

### 3. 重载 nginx

```bash
sudo nginx -t && sudo nginx -s reload
```

打开 `http://你的域名/music/` 即可查看效果。

## 单文件版

需要把整站主题合并为一个 HTML 时：

```bash
npm install
npm run build
```

会生成：

- `filedeck.html`：内联并压缩后的单文件
- `filedeck.html.gz`：gzip 版本
- `filedeck.html.br`：brotli 版本

单文件版仍然需要 JSON 接口。把 `filedeck.html` 放入主题目录，并把目录重写改成：

```nginx
location ~ /$ {
    rewrite ^ /_filedeck/filedeck.html last;
}
```

如启用 `gzip_static on;` 或 `brotli_static on;`，nginx 会直接使用预压缩文件。

## 音乐播放器

目录中存在音频时，点击任意音频文件即可开始播放并显示底部播放器；未播放时播放器保持隐藏。

支持的行为：

- 播放 / 暂停、上一首 / 下一首、进度拖动、音量调节
- 随机播放与列表循环 / 单曲循环
- 播放队列
- 同名 `.lrc` 歌词自动匹配并滚动高亮
- 浏览器标签页与系统媒体控制（Media Session）
- 目录内跳转、切换目录时播放不中断
- 关闭播放器后，再次点击音频文件可重新唤起

歌词文件需与音频同名、使用 UTF-8 编码，例如：

```text
Annie Lennox - Leep On Loving You.mp3
Annie Lennox - Leep On Loving You.lrc
```

播放器使用音频标题生成纯色封面，不依赖外部封面图片。整页刷新会重新加载页面，浏览器会停止音频，这是正常行为。

## 自定义

主要样式变量位于 `theme/style.css` 顶部：

```css
:root {
  --accent: #8b7bff;
  --accent-2: #43e6c8;
  --bg: #0a0b10;
  --panel: #101219;
}
```

- 修改字体可调整 `--sans` / `--mono`
- 如果更改了 `/_filedeck/` 或 `/_filedeck_json/` 路径，需要同步修改 `theme/index.html` 中的 CSS/JS 引用、`theme/app.js` 顶部的 `JSON_BASE` 与 `ASSET_BASE`，以及 nginx 配置
- 单文件构建使用 `esbuild` 压缩 CSS/JS，构建前先执行 `npm install`

## 本地开发与验证

`preview/` 中包含功能测试与截图脚本：

```bash
node preview/test.js     # 功能检查
node preview/shot.js dark
node preview/shot.js light
```

这些脚本默认访问 `http://127.0.0.1:8080`，并依赖本机的 Chromium 路径，运行前请根据实际环境修改脚本顶部的 `BASE` 与 `CHROME` 常量。截图输出到 `/tmp/filedeck-shots/`，不会写入项目目录。

## 常见问题

**打开目录返回 JSON，而不是页面？**

检查目录重写配置是否存在，并确认访问的 URL 以 `/` 结尾。

**目录里有 index.html 时无法读取？**

在 JSON 接口中加入 `index .filedeck-no-index;`，让 nginx 跳过首页文件并继续输出 JSON 目录列表。不要创建名为 `.filedeck-no-index` 的文件。

**页面能打开但列表为空或 403？**

检查 `/_filedeck_json/` 的 `alias` 是否以 `/` 结尾、目录权限是否正确。

**主题样式或脚本 404？**

检查 `/_filedeck/` 的 `alias` 是否指向包含 `index.html`、`style.css`、`app.js` 的目录。

## 演示数据

`site/` 中的文件、配置、音频、歌词、图片和封面均为生成内容，不对应任何真实作品、艺人或服务。

## 许可证

ISC
