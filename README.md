# Pi Plugins

| 目录 | 功能 |
| --- | --- |
| [Pi Welcome](pi-plugins/pi-welcome/) | Pi CLI 全屏欢迎页、会话选择与主题预览 |
| [Pi Roam 插件集](pi-roam-plugins/) | 侧边栏、聊天界面、多智能体协作、终端与研究看板等 21 个插件 |
| [Pi Roam Emphasis](pi-roam-plugins/pi-roam-emphasis/) | 为助手回复添加中英文状态标签和标题图标，支持柔和、描边、实色（默认）和极简四种样式 |
| [Pi Roam Plan](pi-roam-plugins/pi-roam-plan/) | 按会话切换只读规划模式，使用 Plannotator 审阅，批准后恢复执行 |
| [Sidebar · 目录](pi-roam-plugins/sidebar/) | 浏览本机和 SSH 远端工作区，预览文件与图片，管理文件和文件夹 |
| [Pi Roam Remote](pi-roam-plugins/pi-roam-remote/) | 远程控制、扫码配对与会话接续，包含 [Android 和 iOS 客户端](pi-roam-plugins/pi-roam-remote/mobile/) |

## 目录工作区

在 Sidebar 的「目录」页选择设备，点击「添加工作区」并填写该设备上的绝对路径。仅使用本机时无需配置 SSH。远端设备使用 `remote-1` 和 `remote-2` 两个 SSH 别名，需在运行 Pi Roam 的主机上配置。

## 来源

Pi Roam 插件集中的 19 个插件来自 [wangyePHD/pi-roam-plugins](https://github.com/wangyePHD/pi-roam-plugins/tree/55232ab8dde47cd8d112f6d1c2ca4f9840e034fa/plugins)，其中 Sidebar 增加了目录工作区。远程控制插件及客户端来自 [gcy-hub/pi-roam-remote](pi-roam-plugins/pi-roam-remote/)。
