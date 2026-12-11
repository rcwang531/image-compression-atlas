# 图像压缩图谱 · Image Compression Atlas

沿时间轴学习图像压缩，从信息熵、JPEG 和整数小波到近无损与神经压缩。方法页附有原论文和标准，交互实验涵盖 DCT 量化、PNG 预测、整数 Haar 小波、逐点误差上限和熵。

Explore the history of image compression through a timeline, primary sources, and interactive demonstrations. The lessons are written in Chinese.

## 本地运行

直接在浏览器中打开 `index.html`，也可以从仓库根目录启动静态服务器。

```sh
python3 -m http.server 8000
```

## 更新内容

- `content.js` 保存时间轴、方法页和参考案例。
- `labs.js` 实现交互实验。
- `index.html`、`app.js` 和 `style.css` 负责页面、路由和样式。

GitHub Pages 可以直接从 `main` 分支根目录发布。
