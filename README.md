# Codex Radar

追踪 Codex 额度重置预告、公开确认和储备额度。打开首页就能看到最近一次确认时间、下一次预告和原帖。历史日历可按日期查看记录，支持简体中文、繁体中文和英文。

[资讯指南](#资讯指南) · [本地运行](#本地运行) · [数据说明](#数据说明)

## 资讯指南

站内指南涵盖倒计时、储备额度、浏览器提醒和消息时效。首页导航可进入指南，切换语言后会保留当前阅读的文章。

## 本地运行

使用 Node.js 24 和 pnpm，在项目根目录执行

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm start
```

打开 [简体中文首页](http://localhost:3000/zh-CN/)、[历史日历](http://localhost:3000/zh-CN/history/) 或 [资讯指南](http://localhost:3000/zh-CN/guides/)。英文入口为 `/`，繁体中文入口为 `/zh-TW/`。

服务启动时读取一次数据，之后每分钟检查一次。使用 `PORT` 和 `HOST` 调整监听地址，使用 `PUBLIC_ORIGIN` 设置浏览器实际访问的源。浏览器推送需要 HTTPS 或 localhost。自动生成的密钥、订阅和事件保存在本机 `.local/` 下的 SQLite 数据库中，重启时请保留该目录，勿将其公开。

## 数据说明

数据来自 [Codex Resets](https://codex-resets.com/) 收录的 Tibo 公开消息。系统校验作者、原帖链接、推文编号和时间，忽略预测信息。来源不可用时保留最近快照并提示同步延迟。首次同步不会补发旧消息。

- `/api/status` 提供当前状态、检查时间和最近动态。
- `/data/history.json` 提供预告及确认记录。

北京时间和台北时间按 UTC+8 显示，英文页面使用 UTC。倒计时结束只表示预告时间已到。个人额度以账户实际显示为准。

## 致谢

界面与历史档案基于 [Sunzenki 的 Codex Reset Watch](https://github.com/Sunzenki/codex-reset-watch) 改编。Codex Radar 为独立的非官方项目。
