# PE-Claw React 工作区

Web 工作台复用桌面版的分类 → 拓扑 → 参数输入 → 设计确认 → 任务进度 → 结果流程。分类和拓扑来自 API 目录，只有目录标记为可用的拓扑可以进入设计。

## 本地启动

要求 Node.js 22.12+、Python 3.11+（现有 Web schema 使用 StrEnum）、Redis 4/5 或 Redis on Windows 3.0，以及与 API 使用同一数据库/文件目录的 Celery Worker。本项目当前没有登录鉴权，开发服务只绑定 localhost。Redis on Windows 3.0 使用项目锁定的 `redis-py<5` 依赖。

Windows 可在仓库根目录双击 `run_web.bat` 一键启动 API、Redis（已安装时）、Celery Worker、独立恢复循环和前端；健康检查通过后会自动打开浏览器。脚本会复用已运行的服务；首次运行缺少前端 `node_modules` 时会按锁文件执行 `npm ci`。需要先安装 Python 3.11+、Node.js 22.12+ 和 Redis/Memurai，并在仓库中安装 Python 依赖。各服务日志显示在单独窗口，使用时不要关闭。

在仓库根目录安装 Python 依赖：

```powershell
python -m pip install -e ".[web-test]"
```

API 和 Worker 的两个终端都先进入仓库根目录，并设置相同的配置。以下默认配置使用 SQLite 文件与 Redis 0 号库：

```powershell
$env:PE_CLAW_DATABASE_URL = 'sqlite:///pe_claw_jobs.db'
$env:PE_CLAW_REDIS_URL = 'redis://127.0.0.1:6379/0'
$env:PE_CLAW_ARTIFACT_ROOT = 'outputs/web_jobs'
```

终端 1（API）：

```powershell
python -m uvicorn pe_claw_web.api.main:app --host 127.0.0.1 --port 8000
```

终端 2（Worker，Windows 开发使用 solo；生产部署建议 Linux）：

```powershell
python -m celery -A pe_claw_web.workers.celery_app:celery_app worker --pool=solo --loglevel=info
```

终端 3（前端）：

```powershell
cd web/frontend
npm ci
npm run dev
```

打开 http://127.0.0.1:5173。选择 DC-DC，再选择 Buck Diode Rectified Unidirectional。
开发服务器将 `/api` 转发到 `http://127.0.0.1:8000`；如需修改目标，在启动 Vite 前设置 `PE_CLAW_API_URL`。
浏览器不直接访问数据库、Redis 或 Python 源码。

## 使用与结果边界

### 中英文界面

- 注册密码为 8–256 个字符；账户修改密码、管理员创建用户和重置密码采用相同长度要求。中英文注册提示与前后端校验一致，已有账户无需重设密码。
- 登录页和登录后的右上角均提供“语言 / Language”选择框，可随时选择“中文”或“English”，默认中文。手机端同样保留语言、账户和退出入口。
- 切换立即更新导航、19 种拓扑名称、设计字段与选项、确认页、任务状态、结果标签、下载操作以及账户和用户管理界面；日期时间使用中英文一致的固定格式。
- 语言偏好独立保存在当前站点的 localStorage（`pe-claw-language-v1`），刷新和重新登录后沿用，并同步到同源的其他标签页。存储不可用时仍可在当前页面切换。
- 切换保留表单草稿、确认页、运行任务、当前结果标签和筛选条件，不会重新提交计算。字段标识、提交值、数值、单位、器件型号、报告字段路径、来源和下载文件内容保留原始工程契约。后端自由文本警告及未识别的信息保留原文；常见界面和认证错误提供中英文显示。
- 管理员登录后点击右上角“管理 / Administration”进入用户与审计管理；普通用户没有此入口。
- 登录或注册成功后默认进入 Categories（转换器分类）首页；通过 URL 任务编号恢复时仍直接打开对应任务。

### 白天与夜间模式

- 登录页和登录后的顶栏均提供白天/夜间模式切换；切换不会重载页面，也不会影响表单草稿、任务、结果标签或语言选择。
- 外观偏好独立保存在当前站点的 localStorage（`pe-claw-theme-v1`），刷新和重新登录后沿用，并同步到同源的其他标签页。存储不可用时仍可在当前页面切换。
- 夜间模式使用独立的深色面板、表格、表单、状态和图表配色，而非简单反色；两种模式均保留键盘焦点和状态辨识度。系统启用“减少动态效果”时，页面自动停用非必要过渡动画。

### 本地时间与时区

- 历史任务、管理员用户创建时间和审计时间统一使用当前浏览器/设备检测到的 IANA 时区，固定显示为 `YYYY-MM-DD HH:mm:ss GMT±偏移`（零偏移为 `GMT`），中英文切换后格式不变。每条时间附带该事件发生时适用的 GMT 偏移，自动处理夏令时和跨日；页面标题下不再显示独立的时区提示。
- 不需要定位权限。用户或管理员更改设备时区后，返回页面或重新聚焦窗口即可更新显示；不同地区的访问者各自看到当地时间，无需修改账户配置。
- 后端按 UTC 保存时间。兼容 SQLite 返回的无时区时间以及带 `Z` 或显式偏移的时间，不改写数据库、API 或下载报告。例如 `2026-10-22 04:44:53` 在 `Asia/Kuala_Lumpur` 显示为当天 `12:44:53 GMT+8`。

### 设计与任务

- 首页提供转换器分类卡片及任务恢复入口。桌面端滚动查看报告时，左侧参数面板留在视口内，表单内容独立滚动，检查和确认按钮保持可见。窄屏可从顶部导航打开“编辑参数”，关闭后继续查看原位置的报告。固定硬件刷新和独立阶段操作位于报告之后。
- 选中另一种拓扑时，工作区使用该拓扑的默认值，结果区重新显示“等待设计”。已经提交的任务继续运行，可从“我的任务”或任务编号恢复。
- 七个设计参数的默认值来自 `GET /api/v1/topologies`；该接口从注册表、Buck 默认输入和 Pydantic 字段范围生成元数据。
- 输入页先按 API 的正数、`vin_max >= vin_min`、`vout < vin_min` 规则校验，再进入带单位和额定运行点的确认页。只有“确认并运行完整设计”会提交 `POST /api/v1/design-jobs`；同步提交锁和禁用状态共同防止重复点击。
- 当前任务编号、草稿所属拓扑和表单字符串草稿保存在浏览器 localStorage。任务编号也写入同源 URL 的 `job` 查询参数，切换到另一种拓扑时清除该参数。刷新或清除 localStorage 后仍可按保留的任务链接恢复。分类页也支持手动输入任务编号。浏览器不保存 `DesignReport`、候选器件或其他后端内部对象。
- 任务页轮询总体进度，并展示 Step 9 的逐阶段状态、警告和公开错误；失败任务可按后端 `retryable` 状态恢复或从头运行。
- 遇到网络错误可重试查询；队列不可用、设计失败、任务不存在有不同提示。
- 提交完整设计时，每次请求最多等待 45 秒；短暂断连、响应体传输中断、超时或网关 502/504 会在 0.5 秒后自动重试一次。两次使用完全相同的输入，复用后端已有的任务去重机制；恢复期间提交按钮保持禁用。持续失败后保留确认参数供手动重试。超时与连接失败有独立的中英文提示；认证、校验、配额、队列 503 等明确错误直接显示，不自动重试，其他写操作也不自动重试。
- 设计摘要按电气参数、设计点综合、运行点输入、波形运行点、纹波、状态和半导体应力分组。报告提供 LLC 谐振腔或 NPC 热工况数据时，可分别在摘要和热分析中查看。展开“报告参数与来源”可核对报告字段、单位和来源。
- 波形页将有效通道对齐到同一时间轴。指针在绘图区移动时，虚线和各通道读数跟随最近的实际采样点。单击或轻触固定，再次单击或轻触恢复跟随。聚焦游标按钮或点击图表后，可用方向键逐点读取，Home 和 End 跳到首尾，Esc 解除固定。时域采样缺失时仅展示已有统计或未提供状态。效率页分别展示负载和功率因数扫描，报告中缺少效率的点保留断线。
- 电容和磁件可按报告给出的候选、代表方案和推荐或已选标记对照，点选散点可查看对应读数。2D 几何图在轮廓上标注报告提供的宽、高、深度。3D 外形模型支持鼠标或触屏拖动旋转、键盘方向键微调和重置视角，标注随模型显示三向尺寸。器件页和几何页按拓扑报告所提供的器件角色展示半导体封装及散热器尺寸。尺寸投影采用字段白名单，不返回文件路径和内部模板标识；缺失尺寸会显示未提供，不推断缺失几何。
- 封装与散热器的 2D/3D 图各自适应卡片宽度，在窄屏自动换行。实际尺寸以毫米标注为准。用于比较方案大小的磁件外形视图仍采用统一比例。
- 各半导体方案分卡显示。散热器端面在主体图中太小时，2D 和 3D 视图会另附按独立比例放大的端面图，主体仍按原始比例绘制。密集散点以细点呈现，可在点附近悬停或点击读取，也可聚焦图表后用方向键逐点查看。
- Pareto 图和密集散点图支持按相同倍数缩放横纵轴，刻度随可见范围更新。点击绘图区后可用滚轮围绕指针缩放，放大后可拖动平移。工具栏支持放大、缩小与恢复全图，聚焦图表后也可用 +、− 和 Esc 操作。读数沿用报告中的原始坐标与单位。
- 完整任务在后端选择硬件后刷新运行点并执行效率扫描；某阶段 blocked/unavailable 时展示原因和警告，不绘制旧数据。
- Files 提供同一任务的 JSON 报告、可用阶段 CSV、真实波形和效率 PNG。CSV 普通分区列为 parameter/value/unit/source；波形采样 CSV 按 time_s、inductor_current_a 等带单位列名导出，不从统计量推算采样。
- 结果标签顺序与 Tkinter 设计工具一致：Summary、Waveforms、Stress、Devices、Capacitor PF、Capacitors、Inductor PF、Inductor、Magnetic、Loss、Thermal、Geometry、Efficiency、Hardware Overview；Web 专属 Files 位于最后。Hardware Overview 使用公开的已选器件、电容代表项和磁件几何生成体积分解及 2D/3D 工程概览；未知封装尺寸标为示意尺寸，不表示 PCB 布局。
- 下载清单包含 id/name/media_type/size/sha256/schema_version/stage/download_url。结果 JSON 包含其他文件的清单，自身校验和仅保存在 API 清单中，避免自引用；GET result 与下载报告的 summary 一致。
- 下载只解析固定 artifact ID，不使用客户端路径或递归暴露内部 Pipeline 目录。过期任务、未登记文件和校验不一致文件返回 404。旧任务仅保留已有下载，需新任务才能生成新增文件。用户归属鉴权尚待生产认证阶段。
- 编辑同一拓扑的参数时，原报告仍带任务编号显示，直到提交新的设计。结果中的 request 表格为计算时实际输入。

## 验证

```powershell
# 仓库根目录：真实 Buck 计算 + HTTP/数据库/下载契约
python -m pytest -q tests/test_web_schemas.py tests/test_web_api.py tests/test_web_persistence.py tests/test_web_frontend_contract.py

# 前端目录：类型、构建、浏览器流程
npm run build
npx playwright install chromium
npm test
```

浏览器测试使用拦截的任务 HTTP 响应，覆盖确认前零提交、双击防重、提交/轮询、URL 刷新恢复、逐阶段错误、结构化 API 故障、下载和 390 px 窄屏。fixture 由真实 Buck 拓扑流水线生成，可在仓库根目录执行 `python -B scripts/export_web_test_fixtures.py` 更新。
后端集成测试使用临时 SQLite、临时输出目录；运行真实 Buck 同步计算，对照 fixture，并测试任务 Worker 函数与文件下载。它不等同于外部 PostgreSQL、Redis 和独立 Celery 进程的部署验收。

F4 扩展字段仅在 Web 结果投影增加：`summary.waveform.samples` 为最终运行点真实采样；`summary.efficiency_sweep.blocked_reason` 为阻塞原因，无扫描点或非 available 状态时 available 为 false。核心报告、计算公式与选型规则保持原有契约。

## F5 恢复与升级

失败任务现在可显示已保存阶段结果，并通过“从已保存阶段恢复”重试同一个任务。相同完整输入复用已有任务；不兼容快照可选择从头运行。启动和迁移步骤见仓库 `docs/web-recovery.md`；本地需要额外运行 `python -m pe_claw_web.jobs.maintenance recover --loop`，才能在进程/Redis 故障后自动重新投递。PostgreSQL/Docker 部署验收尚待可用环境。

## 发布

`npm run build` 生成 `dist/`，仅包含前端资源。正式部署需反向代理将同源 `/api` 转发给 FastAPI；鉴权、配额、迁移修复和生产部署验收另行实施。不要将仓库根目录或 Python 文件目录作为静态文件根目录发布。
