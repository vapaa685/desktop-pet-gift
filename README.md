# 桌面小伙伴

送给女朋友的 Electron 桌面宠物。内置低多边形 3D 小白熊，使用 Three.js 骨骼层级驱动表情和动作，鼠标跟随头部，保留原来的 2D 角色渲染作为 WebGL 不可用时的回退。

## 素材

已将 `bear_rig_assets.zip` 解压到 `assets/bear/`。后续角色放入 `assets/<角色名>/`，目录中需要包含 `rig.json` 和配置中声明的 PNG，程序会自动在托盘菜单扫描角色。

## 本地配置

编辑 `config.default.js`。

- `BUILTIN_API_CONFIG.baseUrl` 填写 OpenAI 兼容服务地址
- `BUILTIN_API_CONFIG.apiKey` 填写 API Key
- `BUILTIN_API_CONFIG.model` 填写模型名称
- `PERSONAS` 可分别编辑 bear、pig、rabbit 的人设

编辑 `package.json` 的 `build.publish`。

- `owner` 填 GitHub 用户名
- `repo` 填 GitHub 仓库名

## 运行

```bash
npm install
npm start
```

启动后会直接显示桌宠。聊天记录、窗口位置、角色选择、置顶和锁定偏好都保存在 Electron 的 `app.getPath('userData')` 目录中。更新只替换安装目录中的程序文件，不会覆盖这些数据。

## 打包

```bash
npm run dist
```

安装器输出在 `dist/desktop-pet-gift-setup-1.0.2.exe`。发布到 GitHub Releases 时，需要上传 `.exe`、`latest.yml` 和 `.blockmap`，文件名与更新清单保持一致。发布版本号需要高于已安装版本，`electron-updater` 才会下载更新。

GitHub 仓库：[https://github.com/vapaa685/desktop-pet-gift](https://github.com/vapaa685/desktop-pet-gift)
