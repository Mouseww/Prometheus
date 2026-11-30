# Connectors 连接器插件设计

> English: [docs/en/connectors.md](en/connectors.md)

让 Agent 通过「连接器」安全地使用第三方服务（GitHub、Jira/Confluence、Bitbucket、Microsoft 365 的 Outlook/Teams/OneDrive、数据库等）。用户在 **设置 → 连接器** 中完成授权，Agent 通过少量通用工具调用已授权的服务。

## 1. 目标与非目标

目标
- 统一的「提供方（Provider）」抽象：声明认证方式 + 一组带读/写标记的操作（Operation）。
- 多种授权：OAuth2 授权码 + PKCE（本机回调）、OAuth2 设备码（无浏览器/远程服务器场景）、个人访问令牌/API Token/Basic、连接串。
- 凭据静态加密，永不进入模型上下文、日志与 RPC 返回值。
- 写操作默认受控：每个连接可设为「只读 / 写前确认 / 允许写」。
- 增加新服务只需新增一个 Provider 文件，不改工具与 UI。

非目标
- 不重新实现 MCP。已有 MCP 服务器的服务继续走 MCP；连接器面向「需要统一授权管理、无现成 MCP」的场景。
- 首版不做 Webhook/事件订阅。

## 2. 架构

```
Settings → 连接器 (ConnectorsView)
        │ plugin.call(connectors.*)
        ▼
plugins/connectors
  registry  ── Provider 目录（github / atlassian / bitbucket / microsoft / database）
  vault     ── AES-256-GCM 加密的连接记录（<dataDir>/vault.json + vault.key，均 0600）
  oauth     ── PKCE 授权码、设备码、refresh、并发安全的 token 刷新
  tools     ── connector_list / connector_describe / connector_call
  routes    ── GET /plugins/connectors/oauth/callback
```

### Agent 工具（刻意保持 3 个，避免撑爆上下文）
| 工具 | 作用 |
|---|---|
| `connector_list` | 列出已连接账户（id、provider、权限模式），不含任何凭据 |
| `connector_describe` | 查看某 provider 的操作清单与参数 schema |
| `connector_call` | `{ connection, operation, params }` 执行操作，结果截断到上限 |

提示词中仅注入一行「已连接：github(work), jira(acme)」，详细 schema 按需通过 describe 获取。

### 权限模型
每个 Operation 带 `access: "read" | "write"`。每个连接有 `policy`：
- `read-only`：写操作直接拒绝；
- `confirm`（默认）：写操作经 `ctx.ui.confirm` 向用户确认；无 UI（自动化无人值守）时拒绝；
- `allow`：直接执行。

数据库提供方额外对 SQL 做只读校验（read-only 策略下只允许单条 SELECT/WITH/EXPLAIN/SHOW/PRAGMA 读语句）。

### 凭据安全
- 凭据仅在 vault 中以密文存放；RPC `list` 返回脱敏视图（`hasSecret`、过期时间）。
- 主密钥为随机 32 字节文件，0600。这能防止备份/误提交泄露明文，但**不能**防御同机同用户的恶意进程；若需要更强保证应接入系统钥匙串（见 §6）。
- 发往第三方的 HTTP 只使用 https（数据库除外），并强制超时与响应大小上限。
- OAuth `state` 一次性、10 分钟过期；回调只在本机监听时可用。

### OAuth 策略
- 首选设备码（GitHub、Microsoft）：不需要回调地址，对 Web/Android/远程服务器都适用。
- 授权码 + PKCE（Atlassian、Bitbucket、飞书、Microsoft 可选）：回调到 `/plugins/connectors/oauth/callback`。
- 固定回调端口（`src/callback-server.ts`）：桌面版服务端口每次随机（`PROMETHEUS_PORT=0`），而 Atlassian、飞书、Bitbucket 要求回调地址完全一致。所以本机使用时，浏览器授权统一回到 `http://localhost:47420/plugins/connectors/oauth/callback`，该端口只在有授权进行时监听，空闲 10 分钟后关闭。端口可用 `PROMETHEUS_OAUTH_CALLBACK_PORT` 改。远程部署（浏览器不在服务器本机）仍回调到服务器自己的地址。
- 内置应用：有内置应用时用户只需点按钮授权，不用填 Client ID。来源按优先级：
  1. 部署方注册的应用，用环境变量注入（`src/builtin-apps.ts`）：`PROMETHEUS_OAUTH_<PROVIDER>_CLIENT_ID` 和 `PROMETHEUS_OAUTH_<PROVIDER>_CLIENT_SECRET`，`<PROVIDER>` 为 `GITHUB` / `ATLASSIAN` / `BITBUCKET` / `MICROSOFT` / `FEISHU`。对该提供方的所有 OAuth 方式生效。Secret 只存在于服务端环境和加密保险库，绝不进源码，也不下发给客户端。
  2. 源码里的公开 Client ID（`builtinClientIds`）：目前只有 GitHub 设备码应用。
  3. 都没有时，用户自己填 Client ID/Secret。
- 注册各平台应用的设置见下方「注册内置 OAuth 应用」。

### 注册内置 OAuth 应用
下表中「回调地址」指 `http://localhost:47420/plugins/connectors/oauth/callback`（改过 `PROMETHEUS_OAUTH_CALLBACK_PORT` 则用对应端口；远程部署填服务器地址加同样路径）。

| 平台 | 在哪注册 | 关键设置 | 需要 Secret |
| --- | --- | --- | --- |
| GitHub | 组织 Settings → Developer settings → OAuth Apps | 勾选 Enable Device Flow；Callback URL 填回调地址 | 设备码不需要（已内置） |
| Microsoft 365 | Entra → 应用注册（需租户允许注册应用，或由管理员操作） | 受众：任何组织目录（多租户）；平台：移动和桌面应用程序，重定向 URI `http://localhost/plugins/connectors/oauth/callback` 与 `http://127.0.0.1/plugins/connectors/oauth/callback`（端口会被忽略）；允许公共客户端流：是；Graph 委托权限：`offline_access User.Read Mail.ReadWrite Mail.Send Calendars.Read Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Send Files.Read.All`（均无需管理员同意）。建议完成发布者验证，否则很多租户默认禁止用户同意未验证的多租户应用 | 否 |
| Atlassian | developer.atlassian.com → Console → Create → OAuth 2.0 integration | Permissions 加 Jira API（`read:jira-work` `write:jira-work`）、Confluence API（`read:confluence-content.all` `search:confluence`）、User identity API（`read:me`）；Authorization 的 Callback URL 填回调地址（必须完全一致，含端口）；Distribution 设为 Sharing 才能给其他站点使用 | 是 |
| Bitbucket | Bitbucket → Workspace settings → OAuth consumers → Add consumer | Callback URL 填回调地址；勾选 Account Read、Repositories Read/Write、Pull requests Read/Write；不要勾 This is a private consumer | 是 |
| 飞书 | open.feishu.cn → 开发者后台 → 创建企业自建应用 | 权限管理开通 `offline_access` `im:chat:readonly` `im:message.group_msg:get_as_user` `im:message.p2p_msg:get_as_user` `im:message.send_as_user` `docx:document:readonly` `drive:drive:readonly`（少开任何一个，授权都会报 20027）；安全设置 → 重定向 URL 加回调地址；创建版本并发布。企业自建应用只能给本企业成员用，给其他企业用需上架应用商店 | 是 |

### 网盘
- OneDrive：走 Microsoft 365 连接器。
- 坚果云、Nextcloud、群晖、Alist：走「网盘 (WebDAV)」连接器，账号 + 应用密码，不需要注册应用。Alist 可挂载阿里云盘、百度网盘、115 等，再通过 WebDAV 接入。出于安全只允许 https（本机回环地址除外），局域网 NAS 需开启 https。
- 未直接接入：Google Drive（读取全部文件的权限属于受限权限，上架需要 Google 安全评估）、百度网盘和阿里云盘开放平台（需企业开发者资质审核）、Dropbox（可做，需注册应用）。

### 个人账号注册应用
- GitHub、Atlassian、Bitbucket、飞书：个人账号都能注册，能给其他用户用（Atlassian 需把 Distribution 设为 Sharing；飞书个人可免费创建一个企业来建应用，但企业自建应用只能给该企业成员用）。
- Microsoft：个人 Microsoft 账号需先开通免费的 Azure 账户得到一个目录才能注册应用。受众选「任何组织目录 + 个人 Microsoft 账户」后个人邮箱也能登录（Teams 相关权限对个人账号无效）。未做发布者验证（需企业的 Microsoft 合作伙伴账号）时，很多公司租户会拦住用户同意，需要对方管理员同意。
- 风险：应用归属个人账号，人员变动时应用和 Secret 跟着走。环境变量注入的方式下，日后换成公司账号注册的应用只需改环境变量；已有连接仍用旧应用刷新令牌，旧应用删除后需重新授权。

## 3. 数据模型

```ts
interface ConnectionRecord {
  id: string; provider: string; label: string;
  policy: "read-only" | "confirm" | "allow";
  config: Record<string, string>;        // 非机密：站点域名、workspace、host 等
  secret: string;                        // 密文(JSON)：token / refresh / client secret / 密码
  expiresAt?: number; createdAt: string;
}
```

## 4. 扩展新 Provider
实现 `ConnectorProvider`（`src/types.ts`），在 `src/providers/index.ts` 注册：声明 `auth`、`fields`、`operations`，并实现 `test()`。

## 5. 首版内置
- GitHub：仓库/Issue/PR/代码搜索/创建 Issue/评论
- Atlassian：Jira 搜索/查看/创建/评论/流转；Confluence 搜索/读页
- Bitbucket：仓库/PR/Issue 列表、PR 评论
- Microsoft 365：Outlook 邮件列表/读取/发送、日历、Teams 团队/频道/发消息、OneDrive 搜索
- Database：PostgreSQL（可选依赖 `pg`）、SQLite（`node:sqlite`），schema 查看与查询

## 6. 后续
系统钥匙串、webhook、MySQL/MSSQL、连接健康检查与到期提醒、按操作粒度的允许列表。
