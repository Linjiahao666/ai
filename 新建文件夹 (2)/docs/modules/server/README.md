---
module: vs/server
title: 远程服务端
scope: src/vs/server/
version: 1.0.0
lastUpdated: 2026-04-01
status: draft
tags: [server, remote, extension-host, websocket, ipc, channels]
---

# 远程服务端 (vs/server)

## 概述

`vs/server` 是 VS Code Remote 的**远程服务端层**，实现了多连接有状态网关，处理 WebSocket 客户端连接、认证握手、扩展宿主进程管理、以及通过 RPC 通道暴露平台服务。该层使 VS Code 能够在远程机器上运行工作环境，本地客户端通过网络连接使用远程资源。

本模块仅包含 `node/` 和 `test/` 目录，不涉及 UI 渲染（由客户端 workbench 层负责）。

## 架构设计

```
┌─────────────────────────────────────────────────────────────┐
│         Remote Server (server/node)                          │
├─────────────────────────────────────────────────────────────┤
│  server.main.ts (Entry Point)                                │
│  ├─ spawnCli() — CLI 操作入口                                │
│  └─ createServer() — 创建服务器                              │
│                     ↓                                        │
│  RemoteExtensionHostAgentServer (HTTP/WebSocket)             │
│  ├─ Auth 握手 (2-message protocol)                           │
│  └─ 路由到:                                                  │
│     ┌────────────┬──────────────┬──────────────┐            │
│     │ Management │ ExtensionHost│   Tunnel     │            │
│     │ Connection │ Connection   │  Connection  │            │
│     └────────────┴──────────────┴──────────────┘            │
│                     ↓                                        │
│  SocketServer<RemoteAgentConnectionContext>                   │
│  ├─ RPC Channels (8+)                                        │
│  └─ Service Registry (30+ services)                          │
└─────────────────────────────────────────────────────────────┘
```

1. **server.main.ts** — 入口点。解析 CLI 参数，创建远程目录结构，导出 `spawnCli()` 和 `createServer()`
2. **RemoteExtensionHostAgentServer** — 核心 WebSocket 服务器。处理认证握手、连接路由、会话管理
3. **ExtensionHostConnection** — 管理扩展宿主子进程的生成、Socket 中继、生命周期
4. **ManagementConnection** — 控制面连接，处理非扩展管理协议、重连 Grace Period
5. **serverServices.ts** — DI 容器初始化，30+ 服务注册，8+ RPC 通道注册

## 核心概念

**连接握手 (2-Phase Auth)**
: 客户端连接后经历两阶段认证。Phase 1：客户端发送 `{ type: 'auth', auth: token }`，服务端回复签名。Phase 2：客户端发送 `{ type: 'connectionType', signedData, commit }`，服务端验证后路由到对应连接类型。

**三种连接类型**
: **Management**（控制面，工作区/配置更新）、**ExtensionHost**（计算面，扩展执行）、**Tunnel**（代理，端口转发）。

**Extension Host 进程管理**
: `ExtensionHostConnection` 通过 `cp.fork()` 生成扩展宿主子进程，入口为 `vs/workbench/api/node/extensionHostProcess`。通过 `_sendSocketToExtensionHost()` 传递 IPC Socket，`_pipeSockets()` 作为回退数据中继。

**会话弹性 (Session Resilience)**
: 支持重连 Grace Period。每个连接有 `reconnectionToken`（UUID），断线后在 Grace Time 内使用相同 Token 重连可恢复会话。过期后清理连接资源。

**RPC 通道注册**
: `setupServerServices()` 在 `SocketServer` 上注册 8+ 个通道：`logger`、`remoteextensionsenvironment`、`extensions`、`request`、`telemetry`、`userDataProfiles` 等。客户端通过 ProxyChannel 透明调用。

**服务器生命周期管理**
: `ServerLifetimeService` 跟踪活跃消费者（扩展宿主、Agent 会话），当无活跃消费者时触发自动关闭。

## 模块依赖

| 依赖方向 | 目标模块                  | 依赖内容                                    | 耦合程度 |
| -------- | ------------------------- | ------------------------------------------- | -------- |
| 引用 ←   | vs/base/common            | Event, Disposable, URI, VSBuffer            | 强依赖   |
| 引用 ←   | vs/base/parts/ipc         | IPCServer, PersistentProtocol, SocketServer | 强依赖   |
| 引用 ←   | vs/base/node              | createRandomIPCHandle, ports                | 强依赖   |
| 引用 ←   | vs/platform/instantiation | IInstantiationService, ServiceCollection    | 强依赖   |
| 引用 ←   | vs/platform/files         | IFileService, DiskFileSystemProvider        | 强依赖   |
| 引用 ←   | vs/platform/configuration | IConfigurationService                       | 强依赖   |
| 引用 ←   | vs/platform/log           | ILogService, LoggerChannel                  | 强依赖   |
| 引用 ←   | vs/platform/terminal      | IPtyService, PtyHostService                 | 中依赖   |
| 引用 ←   | Node.js 原生              | fs, net, child_process, perf_hooks          | 强依赖   |
| 暴露 →   | 远程客户端                | RPC 通道（文件、扩展、环境、终端、遥测等）  | 接口契约 |

## 公共 API

### 核心类

| 名称                             | 位置                                | 用途                           |
| -------------------------------- | ----------------------------------- | ------------------------------ |
| `RemoteExtensionHostAgentServer` | `remoteExtensionHostAgentServer.ts` | 主服务器，WebSocket/Auth/路由  |
| `ExtensionHostConnection`        | `extensionHostConnection.ts`        | 扩展宿主进程管理与 Socket 中继 |
| `ManagementConnection`           | `remoteExtensionManagement.ts`      | 管理连接，重连 Grace Period    |
| `SocketServer<TContext>`         | `serverServices.ts`                 | IPC 服务器，通道注册           |
| `WebClientServer`                | `webClientServer.ts`                | Web UI 静态资源服务            |
| `ServerLifetimeService`          | `serverLifetimeService.ts`          | 消费者生命周期跟踪，自动关闭   |

### RPC 通道

| 名称                                   | 用途                        |
| -------------------------------------- | --------------------------- |
| `RemoteAgentEnvironmentChannel`        | 环境数据、诊断、退出信息    |
| `RemoteAgentFileSystemProviderChannel` | 磁盘文件系统抽象与 URI 转换 |
| `RemoteTerminalChannel`                | PTY 转发至客户端            |
| `RemoteExtensionsScannerService`       | 扩展扫描与安装管理          |

### 认证

| 名称                       | 用途                         |
| -------------------------- | ---------------------------- |
| `ServerConnectionToken`    | 认证令牌（None / Mandatory） |
| `ServerEnvironmentService` | CLI 参数解析与环境路径       |

## 设计模式

### Channel-Based RPC

- **应用场景**：`setupServerServices()` 注册 8+ 通道到 SocketServer
- **实现方式**：解耦客户端/服务端逻辑，客户端通过通道名调用远程方法。`RemoteAgentEnvironmentChannel` 处理 `getEnvironmentData` 等请求
- **代码示例**：参见 `serverServices.ts`

### Persistent Protocol with Reconnection

- **应用场景**：`ManagementConnection`、`ExtensionHostConnection` 封装 `PersistentProtocol`
- **实现方式**：容忍网络中断，`reconnectionGraceTime` 内使用 `reconnectionToken`（UUID）重连可恢复会话
- **代码示例**：参见 `remoteExtensionManagement.ts`

### URI Transformation

- **应用场景**：远程路径的 URI Authority 映射
- **实现方式**：`createURITransformer(remoteAuthority)` 将远程 Authority（如 `ssh://host`）编码到 URI scheme 中，缓存在 `_uriTransformerCache`
- **代码示例**：参见 `remoteFileSystemProviderServer.ts`

### Two-Phase Connection Auth

- **应用场景**：`_handleWebSocketConnection()` 状态机
- **实现方式**：WaitingForAuth → 验证令牌 → WaitingForConnectionType → 路由到 Management/ExtensionHost/Tunnel
- **代码示例**：参见 `remoteExtensionHostAgentServer.ts`

### Lazy Process Spawning

- **应用场景**：`ExtensionHostConnection.start(startParams)` 按需生成子进程
- **实现方式**：仅在连接实际使用时创建扩展宿主进程，减少空闲连接资源消耗

## 变更记录

- **2026-04-01** (v1.0.0): 初始版本，建立 vs/server 模块文档结构
