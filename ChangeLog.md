# Change Log

## 2026-10-19 Web 阶段十一发布安全与运维收口（待 Git 批准）

- 目的：完成 Web 最终发布边界，增加短期 Bearer 会话、用户/项目资源所有权、并发/每日/请求体/运行时间限制、管理权限、状态/结果/下载审计和安全响应头。
- 代码与数据：新增安全模型、发布模型和 Alembic `0004_security_ownership`；旧任务无损归属禁用的 `legacy-system`；前端登录、会话失效、退出清理和带授权 Blob 下载已接入；API/Worker/Recovery、Windows NSSM 和 Compose 共享限制及发布 revision。
- 发布保护：后端容器以非 root 用户运行；Nginx/IIS 限制请求、路径、CSP、frame/MIME/referrer；CORS 默认关闭并仅支持精确 allowlist；运行时 `/api/v1/release` 暴露代码、迁移、Pipeline、前端、Python 和关键依赖版本，不含秘密。
- 运维：新增 `docs/web-release-runbook.md`，覆盖管理员引导、启动、升级、恢复、清理、数据库与 artifact 备份、故障排查和目标机验收；Windows/Compose/恢复 smoke 均改为认证调用。
- 验证：Web/Windows pytest `118 passed, 5 skipped`；Playwright `16 passed`；GUI/API Buck parity 比较 `184` 个叶字段、`0` 差异；React production build、Python `compileall`、PowerShell 全脚本语法、Compose config、authenticated eager smoke、`git diff --check` 通过。跳过项为 4 个需隔离 PostgreSQL URL 的真实数据库用例和 1 个需 Windows Developer Mode 的 symlink 用例。
- 全仓库附加门禁发现 6 个既有 AC-DC artifact 契约失败：实现 `e16be0a4` 明确仅公开两张 PNG，测试 `c8eccee9` 仍要求公开 CSV；未通过修改无关合同或弱化断言隐藏该问题。Docker 引擎及 IIS/HTTPS 目标机验收不可用，分别记录为 blocked。
- Git：分支 `Development-of-Web`；commit、push、merge 均待用户明确批准，本条不填写不存在的提交 ID。备份：未执行生产备份，本地更改未触及生产数据库、artifact 根或 `outputs/` 用户结果。

## 2026-09-21 Web 计划与部署计划重组

- 合并 `Plan/Active/plan.md` 与 `student_web_migration_plan.md` 为统一的 `web_migration_plan.md`，保留 Web 架构、执行阶段、学生交付规则和验收边界。
- 新建 `Plan/Deployment/`，增加 Windows 原生部署计划，将服务注册、IIS/HTTPS、恢复和最终集成验收从 Web 功能开发计划中独立管理。
- 不恢复已删除的 NPC 计划、Web 源码或部署资产；本次只调整计划文档结构。

## 2026-09-21 NPC MOSFET 器件选择 GUI 修复

- 修复 NPC 选择通用 `MOSFET` 器件类型时，通用库预筛选误删独立钳位二极管，导致损耗摘要出现 `NoneType is not iterable` 的问题。
- NPC 有源开关继续按 MOSFET/IGBT 类型筛选，钳位二极管改为从完整库按二极管角色筛选；增加不完整方案的损耗聚合保护。
- 新增 NPC MOSFET 选择与 GUI 损耗摘要回归测试；未改变逐事件开关损耗模型或其他拓扑逻辑。

## 2026-09-07 三相三电平 NPC 损耗一致性计划第五步

- 新增统一的 NPC 半导体损耗聚合契约：单器件 `p_total_W` 只在角色聚合层乘一次物理器件数量，方案总损耗只求各角色总损耗之和。
- Efficiency Sweep、器件方案汇总和硬件概览统一复用该聚合路径，覆盖外管、内管和钳位二极管三个角色。
- 修复硬件概览组级与子项级损耗口径可能分叉的问题，避免出现组级损耗与角色明细相差 6 倍。
- 新增真实硬件概览 payload 数量/损耗守恒测试；验证：NPC 定向测试 `27 passed`。

## 2026-09-07 三相三电平 NPC 损耗一致性计划第四步

- 修复 NPC Efficiency Sweep 完成后的报告传递：控制器现在使用固定已选硬件刷新最终用户工况报告，再将 Efficiency Sweep 结果挂接到该报告。
- 器件页、损耗页和硬件概览使用同一份最终报告状态，不再只保存扫描前的设计点波形和器件损耗。
- 未改变器件、磁件、电容或散热器选型；新增 GUI 控制器合同断言，验证最终报告仍复用原 run、原 candidate 和已选硬件。
- 验证：NPC 定向测试 `26 passed`。

## 2026-09-07 三相三电平 NPC 损耗一致性计划第三步

- NPC Efficiency Sweep 现在只接受当前工况且三类角色完整的半导体损耗结果。
- 当前工况刷新失败时，禁止回退到 `active_scheme.total_scheme_loss_w` 或设计点损耗；该负载点的半导体损耗、总损耗和效率均标记为不可用，并保留 warning。
- 新增 NPC 效率扫描失败传播测试；验证：NPC 定向测试 `26 passed`，未改变其他拓扑的既有回退行为。

## 2026-09-07 三相三电平 NPC 损耗一致性计划第二步

- 修复 NPC 当前工况半导体损耗刷新：当前报告必须包含匹配的波形、开关事件、active scheme 和全部三类已选器件。
- 刷新过程现在按当前报告解析已选器件，内管、外管和钳位二极管缺失或评估失败时明确记录 warning，不再静默生成部分结果或回退到设计点损耗。
- `_apply_design_sink_reference` 继续只复用设计点热设计参数，当前工况的导通、开关和总电气损耗保持由当前 stress 计算。
- 新增 NPC 当前工况刷新成功/失败合同测试；验证：NPC 定向测试 `24 passed`，未新增用户输入或触发器件重新选型。

## 2026-09-07 三相三电平 NPC 损耗一致性计划第一步

- 固化半导体损耗数据契约：`DeviceLossResult.p_total_W` 为单个物理器件损耗，角色总损耗按物理器件数汇总，方案总损耗为各角色总损耗之和。
- 为 NPC 外管、内管和钳位二极管分别锁定 6 个拓扑位置，并记录独立钳位二极管模型不得重复计数的约束。
- 新增 5%、50%、100% 负载基线脚本和专项测试，记录实际事件电流范围、当前工况损耗、角色损耗和半导体总损耗。
- 当前基线结果：事件电流峰值随负载变化，半导体损耗约为 3.219 W、12.588 W、25.936 W；报告半导体损耗与按角色物理数量汇总值一致。
- 未改变现有损耗计算、器件选型或用户输入；验证：NPC 定向测试 `23 passed`，基线文件位于 `pytest_temp/npc-loss-consistency-step1/baseline.json`。

## 2026-09-06 新建三相两电平 VSI 逐事件开关损耗修正计划

- 新增 `Plan/Active/three_phase_two_level_vsi_switching_loss_plan.md`。
- 计划将三相两电平 VSI 的开关损耗修正为基于完整工频周期实际门极事件、实际事件电流和实际 DC-link 电压的逐事件计算。
- 计划包含 6 个步骤：基线、事件数据结构、门极边沿提取、公共损耗模型接入、运行点/效率扫描验证和最终专项验收。
- 明确保持用户输入、公共损耗模型接口、器件选择和 NPC 逻辑不变；每一步必须测试、commit 和 push。

## 2026-09-06 单相全桥 TCM 第七步状态问题修复（阶段性）

- 定位并修复单相全桥设计 manifest 一直为 `running` 的原因：总状态错误依赖 `validation = succeeded`，且 selection-only 提前返回未收尾阶段状态。
- 增加 `not_applicable` 终态；单相全桥器件选择完成后标记半导体阶段成功，未执行的后续阶段明确标记为不适用，validation 不伪造成功。
- 增加状态闭合合同测试；验证 `25 passed`，并通过 `compileall` 与 `git diff --check`。
- 状态修复实现提交：`9a41075`（`fix: close full-bridge TCM design run status`）已推送到 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-06 单相全桥 TCM 核实计划第七步完成

- 在当前设计 run 的 `validation/tcm_diagnostic.json` 写入 TCM 可审计诊断证据，包含输入快照、工频时间范围、开关频率范围、事件统计、损耗摘要、Other loss、warning 和 failure 信息。
- 诊断文件与 manifest 使用同一 run 根目录，避免跨设计结果混淆；未新增用户输入。
- 验证：`25 passed`；`compileall` 和 `git diff --check` 通过。
- 诊断实现提交：`aaf9f44`（`fix: finalize full-bridge TCM output status and evidence`）已推送到 `origin/codex/npc-output-run-isolation-step1`；计划回执提交将在本次文档更新后生成。

## 2026-09-06 单相全桥 TCM 核实计划第八步完成

- 完成 TCM 最终专项验收，并执行 NPC 定向合同测试；未扩大到其他拓扑全量回归。
- 验证：`54 passed in 197.69s`；`compileall` 和 `git diff --check` 通过。
- 测试证据位于 `pytest_temp/single-phase-full-bridge-tcm-step8/final-tests.xml`。
- 本计划完成后归档到 `Plan/completed/`。

## 2026-09-06 单相全桥 TCM 核实计划第六步

- TCM 电感磁件请求现在优先使用完整工频周期的详细三角电流时间轴，通过梯形积分计算 RMS 和峰值，并保留候选包络数据作为兼容回退。
- TCM 电容选择继续使用详细 DC-link 电流时间轴；新增合同测试确认时间轴、电流数组等长并覆盖完整工频周期。
- 未新增用户输入，未修改器件/磁件选择算法的无关部分，也未扩大到 NPC 或其他拓扑。
- 验证：专项测试 `29 passed`；`compileall` 和 `git diff --check` 通过。
- 实现提交：`535a4d9`（`fix: align TCM magnetic and capacitor loss waveforms`）已推送到 `origin/codex/npc-output-run-isolation-step1`；计划回执提交将在本次文档更新后生成。

## 2026-09-06 单相全桥 TCM 核实计划第五步

- 为 TCM 每个实际重构周期建立逐事件开关损耗输入，开通使用谷值电流、关断使用峰值电流，阻断电压使用周期起点 DC-link 实际值。
- 负电流开通沿用公共事件模型的软开通判据，SiC 反向恢复损耗保持为零；TCM 事件接入全桥公共 `evaluate_switching_events()` 路径。
- 每个 TCM 周期仅生成活动桥臂的 4 个换相事件，避免复制到 S1-S4 造成重复计数；平均损耗继续按四个物理位置和一个工频周期汇总。
- 验证：TCM/全桥专项测试 `28 passed`；`compileall` 和 `git diff --check` 通过。
- 实现提交：`e320ce4`（`fix: calculate full-bridge TCM switching loss per event`）已推送到 `origin/codex/npc-output-run-isolation-step1`；计划回执提交将在本次文档更新后生成。

## 2026-09-06 单相全桥 TCM 核实计划第一步

- 固化最新 TCM 输出 `outputs/20260906_sp_fbi_b48dd62b` 的输入、manifest、效率扫描和 TCM 波形诊断。
- 新增 `pytest_temp/single-phase-full-bridge-tcm-step1/baseline.json`：确认完整工频周期 `0–20 ms`、详细 TCM 周期数 `508`、开关频率范围约 `8.705–39.153 kHz`。
- 确认当前效率扫描 20 个负载点的半导体损耗均为 `19.993834 W`，作为后续步骤的待定位基线。
- 新增 TCM 基线合同测试；验证 `12 passed`、`compileall` 和 `git diff --check` 通过。

## 2026-09-06 单相全桥 TCM 核实计划第二步

- 增加 TCM GUI 渲染 smoke 测试，确认四个子图均覆盖完整 `0–20 ms` 工频周期。
- 验证详细 TCM 电流/频率使用 `detail_time_s`，包络电压/DC-link 数据使用 `time_s`，避免数组长度不一致。
- 验证：专项测试 `13 passed`；`compileall` 和 `git diff --check` 通过；未修改 TCM 计算、损耗或 NPC 代码。

## 2026-09-06 单相全桥 TCM 核实计划第三步

- 核实 efficiency sweep 为每个负载点创建并传递独立的 TCM `OperatingPoint`，未发现运行点复用问题。
- 增加 5%、50%、100% 负载的 TCM 波形刷新合同测试，确认电流幅值和详细开关频率随负载变化。
- 验证：专项测试 `19 passed`；`compileall` 和 `git diff --check` 通过；半导体固定损耗问题留待后续开关事件路径核实。

## 2026-09-06 单相全桥 TCM 核实计划第四步

- 定位 TCM 半导体损耗固定的根因：全桥事件级损耗入口只读取 CCM 的 `single_phase_inverter_refined_waveforms.switching_events`，TCM 当前没有该事件源，因此回退到设计点代表性损耗。
- 确认 TCM 已有逐周期 `detail_cycle_fsw_hz`，但尚未转换为事件级电流/电压记录；第 5 步将建立最小事件源并接入公共损耗模型。
- 新增 TCM 事件源审计测试；本步骤不修改生产计算和公共损耗公式。

## 2026-09-06 修正单相全桥 TCM 波形显示时间轴

- GUI 现在优先使用 TCM 详细三角电流波形，而不是回退到通用平均值波形。
- TCM 图表显示范围固定为完整工频周期 `[0, 1/f_line]`；默认 50 Hz 时为 `0–20 ms`。
- 增加 TCM 波形首尾时间点和详细采样数量合同测试。
- 验证：单相全桥合同与开关损耗专项测试 `24 passed`；`compileall` 和 `git diff --check` 通过。

## 2026-09-06 单相全桥电流波形修正计划第七步

- 将单相全桥开关事件来源切换为连续积分段的真实门极边界，不再从预览采样数组推断事件时间和事件电流。
- 事件电流取切换前积分段的连续状态终点，直流母线电压取同一积分边界的实际端点；记录积分段索引、区间时间、评估时间和周期边界回绕信息。
- 增加 S1-S4 分项事件审计，保留原有公共事件能量模型接口及负电流软开通判据。
- 验证：单相全桥开关损耗与周期电流专项测试 `20 passed`；`git diff --check` 通过；未扩大到 NPC 或其他拓扑回归。
- 实现提交：`8ed7f63` (`feat: attach integrated current to full-bridge events`) 已推送；本条计划回执随后单独提交。

## 2026-09-06 单相全桥电流波形修正计划第八步

- 完成最终单相全桥专项验收、单相全桥合同、运行点刷新链路和 NPC 定向合同测试，共 `47 passed`。
- 完成 `compileall` 和 `git diff --check`；默认工况事件数 `3200`，硬/软开通各 `800`，周期电流残差约 `2.51e-12 A`。
- 确认事件电流来自连续积分段边界，损耗汇总合同闭合，`Other loss = 0` 断言通过；未新增用户输入，未扩大其他拓扑修改范围。
- 测试证据位于 `pytest_temp/single-phase-full-bridge-current-step8/`，未纳入提交。

## 2026-09-06 单相全桥开关损耗计划归档

- 确认第 1 至第 7 步均已完成，并已完成专项验证、独立 commit 和远端 push。
- 将 `Plan/Active/single_phase_full_bridge_switching_loss_plan.md` 归档到 `Plan/completed/`。
- 归档动作不修改生产代码；保留现有未跟踪输出、缓存和其他历史计划变更不纳入本次提交。
- 本次归档提交和远端 HEAD 核对待本次操作完成后补录。

## 2026-09-06 单相全桥开关损耗计划第七步

- 新增单相全桥运行点刷新验收：确认固定 `main_switch` 硬件不变，刷新后的损耗仍使用 `full_bridge_unipolar_spwm_event_line_cycle_average`，事件数保持 `3200`，总损耗字段闭合。
- 完成单相全桥专项、单相全桥合同、DC-AC运行点刷新链路和 NPC 事件级合同定向回归；未执行无关拓扑全量回归。
- 验证：指定测试集合 `44 passed`；`python -m compileall -q src tests` 通过；`git diff --check` 通过；未将 `outputs/`、`pytest_temp/` 或缓存加入提交。
- 第 1 至第 7 步的实现和回执均已按计划独立提交并推送；本计划内容保持在 `Plan/Active`，待后续按计划单独归档。
- Git：第七步实现 commit `d05c6f32d6bcb82e6dd7c85db4e593fca0a3cf68`（`test: close single-phase full-bridge switching-loss plan`）已推送至 `origin/codex/npc-output-run-isolation-step1`；本条回执提交随后单独生成并推送，远端 HEAD 已核对为 `d05c6f32d6bcb82e6dd7c85db4e593fca0a3cf68`。

## 2026-09-06 单相全桥开关损耗计划第六步

- 在 `run_device_pipeline.py` 中将单相全桥 `main_switch` 从旧 20 段准静态模型切换到工频周期逐事件开关损耗模型。
- 使用四个物理开关位置汇总事件 Eon/Eoff/Err，并按 `sum(Eevent)/(4*Tline)` 换算平均功率；先扣除旧代表性开关/反向恢复损耗，再写回新值，避免重复计入。
- 保持导通、Eoss、栅极损耗、器件选型和用户输入不变；NPC 分支继续使用原有事件级路径。
- 增加单相全桥报告审计 notes，包含事件数、硬/软开通次数、电流/阻断电压范围和事件级计算来源。
- 更新第一步基线测试，使其明确区分旧模型基线与当前生产报告。
- 验证：单相全桥专项+原有合同测试 `20 passed`；`compileall` 和 `git diff --check` 通过。
- Git：第六步实现 commit `ad9dcbcb6f26c1a496ed12f1d811b9dc137e9082`（`feat: route full-bridge device loss through event model`）已推送至 `origin/codex/npc-output-run-isolation-step1`；本条回执提交随后单独生成并推送，远端 HEAD 已核对为 `ad9dcbcb6f26c1a496ed12f1d811b9dc137e9082`。

## 2026-09-06 单相全桥开关损耗计划第五步

- 在 `loss_evaluator.py` 中新增拓扑中立的 `evaluate_switching_event_energy()` 和 `evaluate_switching_events()`，复用现有厂商 Eon/Eoff 模型、结温、栅极参数及并联器件电流分配。
- 统一执行实际有符号事件电流判据：负电流开通 `Eon=0`，非负电流开通按实际绝对电流计算，关断按实际绝对电流计算；SiC 反向恢复能量保持为 `0`。
- 新增 `summarize_switching_event_energy()`，将工频周期事件总能量按 `Tline` 和物理位置数换算为 `p_sw_on_W`、`p_sw_off_W`、`p_rr_W`。
- 保留 `evaluate_npc_switching_event_energy()` 和 `evaluate_npc_switching_events()` 作为兼容入口，NPC 调用行为不变；尚未替换单相全桥生产调用链，留给第六步。
- 验证：单相全桥专项 + NPC 事件合同测试 `26 passed`；`git diff --check` 通过。
- Git：第五步实现 commit `84546ccb3763b50bf828e92185f1d3a6c12ef044`（`feat: evaluate full-bridge switching loss per event`）已推送至 `origin/codex/npc-output-run-isolation-step1`；本条回执提交随后单独生成并推送，远端 HEAD 已核对为 `84546ccb3763b50bf828e92185f1d3a6c12ef044`。

## 2026-09-06 单相全桥开关损耗计划第四步

- 为单相全桥每个门极事件接入连续积分电流：电流取门极变化前的积分状态，门极状态取变化后的状态，明确边界合同为 `current_before_transition_gate_after_transition`。
- 事件保留有符号 `signed_current_A` 和 `absolute_current_A`，并根据实际有符号电流生成 `soft_turn_on`/`hard_turn_on` 审计标记；未调用器件开关能量模型。
- 阻断电压取事件采样时刻的实际 DC-link 电压，并记录事件所在积分区间和来源字段。
- 新增事件数量、硬/软开通、事件电流范围、电压范围及周期稳态残差审计 metadata。
- 验证：单相全桥专项+原有合同测试 `17 passed`；`git diff --check` 通过。
- Git：第四步实现 commit `9449588d6742969cf195e6c02499359af19e7dff`（`feat: attach actual current and voltage to full-bridge events`）已推送至 `origin/codex/npc-output-run-isolation-step1`；本条回执提交随后单独生成并推送，远端 HEAD 已核对为 `9449588d6742969cf195e6c02499359af19e7dff`。

## 2026-09-06 单相全桥开关损耗计划第三步

- 在 `src/pe_claw_gui/topologies/dc_ac/single_phase_full_bridge_inverter/waveform.py` 中将单相全桥 PWM 电感电流改为跨完整工频周期连续积分：`di/dt=(v_ab-v_ac)/L`，状态跨越所有开关周期传递。
- 使用理想电感周期状态的一次 shooting 求解首始电流，并以既有正弦电流参考均值固定自由 DC 偏置；记录周期残差、初始/末端电流、迭代次数和收敛状态，不执行工频末端人工修正。
- 将开关事件的电流来源标记更新为连续分段积分结果；未修改事件电流提取、器件开关损耗调用、用户输入、调制策略或 NPC 逻辑。
- 验证：单相全桥专项+原有合同测试 `17 passed`；`git diff --check` 通过。
- Git：第三步实现 commit `36a4aad0164c3535f9235ba8f248f971e5d4cc6e`（`feat: simulate continuous full-bridge inductor current`）已推送至 `origin/codex/npc-output-run-isolation-step1`；本条回执提交随后单独生成并推送，远端 HEAD 已核对为 `36a4aad0164c3535f9235ba8f248f971e5d4cc6e`。

## 2026-09-05 单相全桥开关损耗计划第二步

- 在 `src/pe_claw_gui/topologies/dc_ac/single_phase_full_bridge_inverter/waveform.py` 中新增基于现有单极性 SPWM 门极状态的统一开关事件时间轴。
- 事件按半开区间 `[0, Tline)` 提取并稳定排序，记录 `S1` 至 `S4`、桥臂、开通/关断类型、采样边界、桥输出状态和阻断电压来源；默认工况生成 `3200` 个事件，四个开关各 `800` 个，均包含开通和关断。
- 本步骤仅建立时序，事件电流字段明确标记为第三步待接入的连续分段积分电流，未接入损耗计算，也未修改用户输入、调制策略或 NPC 逻辑。
- 验证：单相全桥专项+原有合同测试 `16 passed`；`compileall` 通过；`git diff --check` 通过。
- Git：本步骤实现 commit `0915933750655ad56aca9490632e50eb10ac12cd`（`feat: add single-phase full-bridge switching event timeline`）已推送至 `origin/codex/npc-output-run-isolation-step1`；独立回执 commit `dd6ef4a27ad27ff0bcdb3baa1cef4bad483e7900`（`docs: record full-bridge switching timeline step2 receipt`）亦已推送，远端 HEAD 已核对一致。

## 2026-09-05 单相全桥开关损耗计划第一步

- 新增 `scripts/record_single_phase_full_bridge_step1_baseline.py` 和 `tests/test_single_phase_full_bridge_switching_loss.py`，建立默认单相全桥 CCM/单极性 SPWM 的开关损耗基线。
- 基线记录当前 20 个工频分段、选中主开关、分段正负电流、详细 PWM 预览以及 `p_sw_on=1.1432272798753493 W`、`p_sw_off=0.02562835862477436 W`、`p_rr=0 W`、`p_total=1.4005308859697716 W`；仅用于锁定改造前行为，未修改生产计算逻辑。
- 测试输出写入 `pytest_temp/single-phase-full-bridge-step1`，未写入或提交 `outputs/`。
- 验证：新增基线测试 `3 passed`；既有单相全桥合同测试 `11 passed`；基线 JSON 生成成功；`compileall` 和 `git diff --check` 待本步骤提交前复核。
- Git：本步骤实现 commit `18b04258a7040737a048e72f4c9c2542316769a6`（`test: establish single-phase full-bridge switching-loss baseline`）已推送至 `origin/codex/npc-output-run-isolation-step1`；独立回执 commit `a7f63f65707a4e7ed5023678a314aaa597f3045c`（`docs: record full-bridge switching-loss step1 receipt`）亦已推送，远端 HEAD 已核对一致。

## 2026-09-05 单相全桥逆变器精确开关损耗计划

- 新建 `Plan/Active/single_phase_full_bridge_switching_loss_plan.md`，将单相全桥开关损耗从 20 段准静态代表电流改造为 NPC 兼容的逐开关事件、连续电感电流和工频周期能量汇总方案，细化为 7 个步骤。
- 明确保持现有用户输入、单极性 SPWM、器件模型和 NPC 已完成逻辑不变；负实际电流开通为软开通并令 `Eon=0`，正/非负实际电流开通按实际事件电流计算，SiC 反向恢复为 0。
- 明确每一步必须专项验证、更新 plan 和 ChangeLog、独立 commit、push 并核对远端 HEAD；本次只新增计划和日志，未修改生产代码或测试代码。

## 2026-09-05 NPC Efficiency Sweep 性能优化计划第六步

- 锁定 GUI Efficiency Sweep 控制器复用当前 NPC 设计报告、运行上下文和已选硬件，不重新触发设计、器件选型或磁性搜索。
- 新增 GUI 控制器专项回归，验证当前运行 ID、候选和输出目录保持一致，效率结果正确回写 GUI 状态。
- 最终验证：NPC 步骤/合同/打包 GUI 测试 `46 passed`；`py_compile`、`git diff --check` 通过。固定硬件两点扫描约 `17.19 s`，每点约 `8.60 s`，PF 点数 `20`，每个负载点 `4800` 个事件。
- 第 1 至第 6 步全部完成，精确开关损耗语义、无 `other` 损耗和无新增 GUI 输入约束保持。

## 2026-09-05 NPC Efficiency Sweep 性能优化计划第五步

- NPC efficiency sweep 增加固定硬件运行点刷新模式：每个点只评估已选磁性件，复用其余磁性候选和选型结果；不再逐点运行 NPC 热流水线。
- 保留每个点的实际 NPC 波形、开关事件、事件级器件损耗、当前磁性铜损/磁芯损耗和分裂直流链电容损耗刷新；没有恢复 `other` 损耗或增加 GUI 输入。
- 新增契约测试，验证选中磁性件 ID、候选集合不变，且 NPC 效率点不重复调用热流水线。
- 验证：NPC 专项/合同/GUI 测试 `45 passed`；`py_compile`、`git diff --check` 通过。代表性两点扫描约 `18.62 s`，效率约 `99.61%`、`99.60%`。

## 2026-09-05 NPC Efficiency Sweep 性能优化计划第四步

- NPC efficiency sweep 复用相邻运行点的周期稳态初值；负载扫描顺序传递，PF 扫描按正负功率方向隔离缓存，单独设计和 GUI 调用保持冷启动。
- warm-start 先做一次周期残差校验，失败立即回退原有冷启动；审计字段记录 warm-start、回退、迭代次数和残差，未改变实际事件电流、阻断电压和开关损耗语义。
- 验证：warm-start/NPC 合同 `25 passed`，性能基线 `3 passed`；代表性 sweep 负载点 `[False, True, True]`，PF 点 17 次复用、17 次快速回退，收敛残差最大 `2.96e-9 A`。
- Git 提交和推送随后完成，测试生成物均留在 `pytest_temp`，未提交。

## 2026-09-05 NPC Efficiency Sweep 性能优化计划第三步

- 为 NPC 统一事件分段建立有序时间索引，使用 `bisect` 定位采样状态和事件电流所在分段；事件提取直接遍历相邻分段，消除每个事件的全量线性搜索。
- 保持事件电流取切换前段精确积分值、状态取切换后段、阻断电压和事件审计来源不变；`4800` 个事件、`1199` 个软开通事件和周期残差 `2.94e-9 A` 均保持。
- 性能：单次波形 `0.3383 s`，代表性扫描点 `0.4137 s`，完整 40 点估算 `16.5475 s`，相较第二步代表性点约提升 `20.1` 倍。
- 验证：NPC 分段测试 `8 passed`，NPC 合同/性能基线/基线测试 `21 passed`；`py_compile`、`git diff --check` 通过。生成物均留在 `pytest_temp`，未提交。

## 2026-09-05 NPC Efficiency Sweep 性能优化计划第二步

- 将 NPC `SAMPLES_PER_SWITCHING_PERIOD` 从 `24` 调整为 `8`，默认工频周期采样点从 `9601` 降至 `3201`；同步 NPC 采样契约测试。
- 保持精确统一事件分段、实际分段积分电流、事件时刻分裂直流母线阻断电压、负电流软开通和 SiC 反向恢复为零的逻辑不变；代表性运行点仍为 `4800` 个事件。
- 修正性能测量脚本从 waveform metadata 读取实际采样参数。实测单次波形 `8.1643 s`、代表性扫描点 `8.3109 s`、完整 40 点估算 `332.4342 s`，较第一步约降低 `54%`。
- 验证：NPC 步骤、性能基线和合同测试 `43 passed`；`py_compile`、`git diff --check` 通过。测试临时文件写入 `pytest_temp/npc-efficiency-step2`，未提交生成物。

## 2026-09-05 NPC Efficiency Sweep 性能优化计划第一步

- 新增 NPC 专用性能基线脚本和测试，仅测量单次波形、单负载点、单 PF 点，并按固定 20+20 网格估算完整 sweep，避免基线测试重复执行长时间全扫描。
- 基线：`SAMPLES_PER_SWITCHING_PERIOD=24`，`9601` 个工频采样点，`4800` 个开关事件；单次波形约 `18.07 s`，单负载点约 `17.92 s`，单 PF 点约 `18.26 s`，完整 40 点估算约 `723.58 s`。
- 结果不变量保持：周期稳态最大首尾残差约 `2.95e-9 A`，事件使用精确统一分段边界、精确分段积分电流和事件时刻阻断电压，存在负电流软开通事件。
- 验证：NPC 基线测试 `3 passed`；`py_compile`、`git diff --check` 通过。基线 JSON 写入 `pytest_temp`，未提交生成物。
- Git：第一步代码提交 `628e420`（`test: add NPC efficiency performance baseline`）已推送至 `origin/codex/npc-output-run-isolation-step1`；本条计划与日志为独立回执提交。

## 2026-09-05 NPC 精确开关损耗最小实现计划第九步

- 增加结构化报告中的 NPC 电流验证信息，包括三相参考/实际平均电流、平均误差、开关纹波、周期稳态残差、三相电流和及精确开关事件来源。
- 增加 GUI 打包运行时回归，确认 NPC 曲线显示实际 `ia_a`、`ib_a`、`ic_a`，保持原有输入窗口和字段不变。
- 验证：NPC 效率扫描 `1 passed`；NPC 结构化报告 `1 passed`；GUI 打包运行时 `3 passed`；NPC/DC-AC 相关回归 `47 passed`；流程和输出隔离 `10 passed`；`py_compile`、`git diff --check` 通过。
- 全量回归按任务范围停止，不作为本步骤验收依据；测试临时文件均使用 `pytest_temp`，生成的 `outputs/` 和缓存目录未提交。
- Git：第九步功能提交 `748e559`（`test: complete NPC waveform validation`）已推送至 `origin/codex/npc-output-run-isolation-step1`；本条计划与日志为独立回执提交。

## 2026-09-05 NPC 精确开关损耗最小实现计划第八步

- 将 NPC 开关事件改为直接从统一精确事件分段边界生成，不再从粗采样门极波形反向插值事件时刻和电流。
- 事件级损耗继续使用实际有符号电流、绝对电流和事件时刻的分裂直流母线阻断电压；保留负电流软开通、SiC 反向恢复为零及工频周期汇总规则。
- 增加事件来源、电流来源和阻断电压来源审计字段及边界一致性测试，保持原有 GUI 输入不变。
- 验证：第八步专项与 NPC 合同回归 `22 passed`；默认工况 `4800` 个事件、`2801` 个统一事件边界；`py_compile`、`git diff --check` 通过。
- Git：第八步功能提交 `bbde84e` (`feat: use exact NPC switching event currents`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`；本条计划与日志回执随后单独提交。

## 2026-09-04 NPC 电感电流波形修正计划第七步

- 通过周期射击法求解三相三电平 NPC 工频周期稳态初始电流，使用阻尼固定点迭代，并将初值投影到三相三线制约束 `ia + ib + ic = 0`。
- 求解后以最终初值重新执行完整统一事件时间轴仿真，周期首尾不再依赖工频末端人工线性修正。
- 删除旧的 legacy 事件仿真副本和 `_integrate_phase_current_by_cycle()` 人工端点修正函数，避免旧路径重新被调用。
- 新增周期稳态求解 metadata 和专项测试；默认工况最大首尾残差约 `2.95e-9 A`，重复运行初值一致；低 `Vdc` 工况明确报告迭代未收敛及调制饱和。
- 验证：第七步专项 `7 passed`；NPC 专项与合同回归 `22 passed`；`py_compile`、`git diff --check` 通过。
- Git：第七步功能提交 `c0325a8` (`feat: solve NPC periodic steady-state current`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`；本条计划与日志回执随后单独提交。

## 2026-09-04 NPC 电感电流波形修正计划第六步

- 将 NPC 电流仿真改为逐开关周期的实际平均电流反馈校正：先生成三相电压候选序列，再在统一事件分段上积分实际电流。
- 使用每个周期的时间积分平均电流与正弦参考平均值比较，并按理想电感灵敏度 `2L/Tsw` 修正目标平均电压，最多执行 4 次内部迭代。
- 保持目标电压在 `+/-Vdc/2` 范围内，累计记录电压限幅、周期平均误差、迭代次数和剩余不可跟踪误差；没有增加 GUI 用户输入。
- 新增波形字段和 metadata：实际周期平均电流、平均误差及第六步校正审计信息。
- 验证：第六步专项测试 `5 passed`；默认工况最大周期平均电流误差约 `4.04e-11 A`，无调制饱和。

## 2026-09-04 NPC 电感电流波形修正计划第五步

- 将 NPC 候选三电平序列接入统一三相事件时间轴，按合并后的事件区间确定三相状态和公共模式相电压。
- 使用理想电感模型逐段积分，并对正弦电网电压使用解析积分；显示波形仍映射到既有时间轴和字段。
- 取消本路径的工频末端人工线性修正，新增统一事件时间轴、区间数量和分段积分方法 metadata。
- 新增正弦积分、统一事件时间轴、实际电流数组和无末端修正测试；更新旧合同测试以匹配第五步语义。
- 数值验收：默认输入下三相电流均值接近 `0 A`，三相电流和最大误差约 `2.61e-12 A`，周期首尾误差约 `1.18e-11 A`，默认工况无调制饱和。
- 验证：第五步及前四步、NPC 合同专项 `35 passed`；`compileall`、`git diff --check` 通过。
- Git：步骤 5 commit `fa01342` (`feat: integrate NPC current on unified event timeline`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-04 NPC 电感电流波形修正计划第四步

- 将第三步的 NPC 平均相电压目标转换为 `D+、D0、D-` 三电平作用时间。
- 新增以零电平为起止的中心对称候选序列：正电压为 `0 -> +1 -> 0`，负电压为 `0 -> -1 -> 0`。
- 保持现有实际 PWM 波形和电流积分路径不变，候选序列通过 waveform metadata 提供给后续统一事件时间轴实现。
- 新增电平占空比、序列合法性、周期作用时间和无新增输入测试。
- 验证：第四步专项测试 `6 passed`；`compileall`、`git diff --check` 通过。
- Git：步骤 4 commit `9c49fbb` (`feat: add NPC three-level duty sequences`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-04 NPC 电感电流波形修正计划第三步

- 按无电阻电感方程新增每相每个开关周期的平均逆变器电压目标：`v_grid_avg + 2L*(i_ref_avg-i_start)/Tsw`。
- 目标电压按 NPC `+Vdc/2` 和 `-Vdc/2` 范围限幅，并记录限幅状态、目标数组和计算方法 metadata。
- 保持当前实际 PWM 状态、电流积分逻辑、GUI 输入和损耗逻辑不变。
- 新增目标电压公式、时间平均电网电压、NPC 电压限幅及无新增输入测试。
- 验证：第三步及前两步、NPC 合同专项 `26 passed`；`compileall`、`git diff --check` 通过。
- Git：步骤 3 commit `d75b3aa` (`feat: calculate NPC average inverter voltage targets`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-04 NPC 电感电流波形修正计划第二步

- 在 NPC waveform metadata 中保留三相瞬时正弦电流参考，并新增每个完整开关周期的时间加权梯形平均参考。
- 新增参考定义、平均方法、平均时间轴和周期平均数组，供后续平均电流控制及电压计算步骤复用。
- 保持原有 GUI 输入、PF 正负方向约定和实际 PWM 电流积分行为不变。
- 新增正负 PF、三相参考和为零及时间加权平均测试。
- 验证：第二步、NPC 合同和第一步基线专项 `22 passed`；`compileall`、`git diff --check` 通过。
- Git：步骤 2 commit `d3c8310` (`feat: add NPC switching-period current references`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-04 NPC 电感电流波形修正计划第一步基线

- 新增 `scripts/record_npc_step1_baseline.py`，采集当前三相三电平 NPC 默认输入下的接口、波形、周期修正和开关事件基线。
- 新增 `tests/test_npc_step1_baseline.py`，验证基线可重复、NPC 波形字段完整且 JSON 可序列化。
- 测试临时输出约束为工程根目录 `pytest_temp`；设计结果目录 `outputs/` 不写入基线工具。
- 未修改 NPC 电流计算、GUI 输入或损耗公式。
- 验证：NPC 基线和合同专项 `18 passed`；`compileall`、`git diff --check` 通过。
- Git：步骤 1 commit `4d100f5` (`test: establish NPC current waveform baseline`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-04 NPC 计划全量回归与收口

- 更新 NPC 目标集成测试，使连续工频电流波形的角色最大应力成为测试依据，不再使用连续积分修复前的历史开关峰值。
- 完成三相三电平 NPC 精确开关损耗六步计划的全量验收：`495 passed, 1 skipped`；步骤 6 DC-AC/NPC 回归 `28 passed`。
- `compileall`、`git diff --check` 和生成文件边界检查通过；未提交 `outputs/`、`pytest_temp/` 或缓存文件。
- Git：步骤 6 主 commit `2d91bb0` (`test: close NPC switching loss plan`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`；本条最终回执随后的记录提交完成。

## 2026-09-04 NPC 运行点、效率扫描和报告审计

- 为 `EfficiencySweepPoint` 增加可选的 `switching_loss_audit`，NPC 负载扫描和 PF 扫描的每个运行点都保存当前波形事件数、事件电流/阻断电压范围、软硬开通计数及工频平均公式。
- 将 NPC 事件审计摘要写入效率 CSV 和结构化报告；结构化报告同时保留负载点和 PF 点的同源摘要。
- 更新 GUI 损耗视图，显示实际事件电流、阻断电压、负电流软开通、`Psw=sum(Eon+Eoff)/Tline` 以及 SiC 反向恢复为零的计算依据。
- 保持原有 GUI 输入字段不变，开关频率仍来自 `fsw_hz`。
- 验证：NPC 扫描/报告专项 `16 passed`；结构化输出和 GUI 效率回归 `6 passed`；`compileall` 和 `git diff --check` 通过。
- Git：步骤 5 主 commit `bb76778` (`feat: audit NPC switching loss across sweeps`) 已成功推送至 `origin/codex/npc-output-run-isolation-step1`；本条回执随后的记录提交待完成。

## 2026-09-04 NPC 精确开关损耗最小实现计划

- 新建 `Plan/Active/three_phase_three_level_npc_switching_loss_plan.md`，将三相三电平 NPC 精确开关损耗收敛为 6 个实施步骤。
- 删除已被替代的 `Plan/Active/three_phase_three_level_npc_revision_plan.md`。
- 明确保持原有 GUI 用户输入，不新增字段；开关频率继续使用既有 `fsw_hz`。
- 明确每个步骤必须验证、更新计划和 ChangeLog、独立 commit 并 push 后才可完成。
- 本次仅变更计划文档，未修改计算代码，未删除 `outputs/` 或其他用户生成结果。
- 验证：计划文件切换和工作区边界检查通过；待本计划切换提交后记录 commit/push 回执。

## 2026-09-04 NPC 连续工频电流波形

- 修正 `src/pe_claw_gui/topologies/dc_ac/three_phase_three_level_npc_inverter/waveform.py`，使 NPC 相电感电流在整个工频周期连续积分，不再在每个 PWM 周期重新锚定基波电流。
- 增加周期稳态线性修正及其 metadata 审计字段，保留开关纹波和原有用户输入契约。
- 增加 NPC 连续积分边界测试。
- 验证：NPC 契约测试 `11 passed`；受影响 DC-AC 回归 `20 passed`；`compileall` 和 `git diff --check` 通过。
- Git：本步骤 commit `12f1180da9bde5193ad8a944bc0f8fc00497a314` 已成功推送至 `origin/codex/npc-output-run-isolation-step1`，远端 HEAD 已核对一致。

## 2026-09-04 NPC 实际开关事件提取

- 在 `src/pe_claw_gui/topologies/dc_ac/three_phase_three_level_npc_inverter/waveform.py` 增加 12 路有源开关的门极边沿提取。
- 对事件时间、三相有符号电感电流和上下分裂母线阻断电压进行线性插值，写入现有 waveform metadata。
- 保持 GUI 用户输入不变，未新增字段。
- 验证：NPC 契约测试 `12 passed`；受影响 DC-AC 回归 `21 passed`；`compileall` 和 `git diff --check` 通过。
- Git：本步骤 commit `0334142b64030c9e472c12cadff6713e7161d6e5` 已成功推送至 `origin/codex/npc-output-run-isolation-step1`，远端 HEAD 已核对一致。

## 2026-09-04 NPC 事件级器件开关能量入口

- 在 `src/pe_claw_gui/engines/devices/loss_evaluator.py` 增加 NPC 单事件和事件列表能量计算入口。
- 负电流开通事件按软开关处理并令 `Eon=0`；正电流开通和关断使用事件实际电流、阻断电压及现有器件模型。
- SiC 器件反向恢复事件能量置零；其他拓扑的既有损耗入口保持不变。
- 增加 NPC 事件级极性、电流和 SiC 反向恢复测试。
- 验证：相关专项与器件回归 `27 passed`；受影响 DC-AC/器件回归 `38 passed`；`compileall` 和 `git diff --check` 通过。
- Git：本步骤 commit `0a63c2187133b6177be27941fbb1ce11f7e4c54e` 已成功推送至 `origin/codex/npc-output-run-isolation-step1`，远端 HEAD 已核对一致。

## 2026-09-04 NPC 工频事件损耗汇总接入

- 在 `src/pe_claw_gui/engines/devices/stress_adapter.py` 中使用 NPC 事件电流更新开通/关断代表值。
- 在 `src/pe_claw_gui/pipeline/run_device_pipeline.py` 中将 NPC 事件 Eon/Eoff 按 6 个物理位置和工频周期汇总到每位置损耗；并联方案先分摊事件电流，SiC 反向恢复损耗置零并保留正向导通损耗。
- 增加公式级测试，核对报告损耗与事件能量汇总一致且没有额外乘 6。
- 保持 GUI 用户输入和其他拓扑损耗逻辑不变。
- 验证：NPC 契约 `15 passed`；其余受影响 DC-AC/器件回归 `24 passed`；此前完整效率扫描回归 `55 passed`；公式级事件汇总断言通过；`compileall` 和 `git diff --check` 通过。
- Git：本步骤 commit `80026241d31fe5a3129fdfab9fad5200428fe324` 已成功推送至 `origin/codex/npc-output-run-isolation-step1`，远端 HEAD 已核对一致。
## 2026-09-03 Remove NPC Fixed Auxiliary Losses

- What changed:
  - Removed the fixed NPC gate-driver, control-power, balancing-resistor, and fan loss assumptions.
  - NPC efficiency calculations no longer add an `Other` loss component or include those values in total loss.
  - Kept the generic `other_loss_w` result field for compatibility; NPC values are now `None`.
  - Updated NPC contract and efficiency regression expectations.
- Validation:
  - NPC contract and loss regression: `25 passed`.
  - `python -B -m compileall -q src tests` and `git diff --check`: passed.

## 2026-09-03 NPC Capacitor PF GUI Mapping

- What changed:
  - Mapped NPC PF view input/output display sides to the generated upper/lower split-link capacitor artifacts.
  - Updated NPC tab labels and artifact summaries to use upper/lower DC-link terminology.
  - Added regressions for NPC artifact loading and non-NPC input/output compatibility.
- Validation:
  - NPC PF view: `2 passed`.
  - NPC split-link capacitor regression: `2 passed`.
  - `python -B -m compileall -q src tests` and `git diff --check`: passed.

## 2026-09-03 NPC Switching Loss Event Model

- What changed:
  - NPC switching loss now uses actual gate-edge current and actual upper/lower half-link event voltage.
  - Negative turn-on current is treated as soft switching with `Eon=0`; positive turn-on and turn-off use the sampled event current.
  - NPC SiC diode reverse-recovery loss is set to zero; switching frequency continues to come from the original `fsw_hz` input.
  - Added event stress fields, parallel event-current scaling, and focused regression tests.

This file records meaningful repository changes. Entries are chronological and
append-only. Generated caches and ordinary runtime output generation are not
listed here.

## 2026-09-04 Pytest Temporary Output Verification

- Fixed the GUI end-to-end test's isolated subprocess cleanup and updated its
  assertions for date/alias/short-ID run directories under `pytest_temp`.
- Fixed hardware-overview hotspot extraction when efficiency is run before
  thermal design has produced a recommended estimate.
- Updated the LLC efficiency artifact test to use the current run-scoped CSV
  location.
- Validation: the two previously failing tests passed; syntax and diff checks
  passed; focused regression passed (`36 passed`); full regression passed
  (`489 passed, 1 skipped`).

## 2026-09-03 All-Topology Design Output Isolation

- Added an active `DesignRunContext` resolver so topology internals, operating-point refresh, device stress refresh, capacitor refresh, efficiency sweep, loss refresh, and full-pipeline execution share one isolated run directory.
- Routed AC-DC rectifier synthesis and refresh waveform artifacts into the current run's `validation` directory.
- Prevented GUI capacitor, inductor, and hardware-overview views from loading public legacy artifacts for reports that carry a run context.
- Added cross-topology isolation tests for single-phase and three-phase AC-DC rectifier synthesis.
- Required future topologies to use the shared run context and documented the commit/push rule in the active NPC plan.
- Validation: focused output-isolation, LLC context, AC-DC topology, and AC-DC efficiency tests passed; full-suite execution was affected by the host pytest temporary-directory permission conflict.

## 2026-09-03 Short Run Directory Names

- Changed new run directories to `YYYYMMDD_<topology_alias>_<run_id_8>`.
- Kept the full topology ID and full run ID in the manifest and design request for traceability.
- Added explicit aliases for registered topologies and a generic abbreviation fallback for future topology plugins.
- Existing output directories are intentionally left unchanged.
- Validation: output-isolation tests cover date-only naming, eight-character run IDs, and future-topology fallback naming.

## 2026-09-03 Repository-Local Pytest Temporary Directory

- Added `pytest_temp/` to `.gitignore` so pytest-generated files and caches are not committed.
- Recorded the repository-local pytest temporary-directory rule in the active NPC plan.

## 2026-09-03 Pytest Temporary Path Cleanup

- Updated LLC and GUI tests that created temporary files directly under the repository root to use pytest `tmp_path` fixtures.
- Kept read-only historical evidence and existing user design outputs unchanged.
- The affected tests now place generated files below the configured `pytest_temp/` base directory.

## 2026-09-03 Pytest Temporary Path Boundary Scan

- Updated the AC-DC GUI end-to-end test to use its pytest `tmp_path` as the subprocess output root.
- Scanned tests for repository-root temporary output paths; remaining `outputs` and `migration` references are read-only historical evidence.
## 2026-09-03 NPC Restore Original Input Form

- What changed:
  - Removed the expanded NPC design-basis field block from the GUI form.
  - Restored the original 10 user-facing NPC design inputs.
  - Kept semiconductor filters, waveform operating-point controls, and the
    efficiency-sweep action unchanged.
  - Kept the expanded voltage, thermal, loss, and validation basis in the
    backend defaults; 10-input calls use nominal Vdc for hidden minimum and
    maximum bus values.
  - Added a regression proving the original form contract and backend default
    normalization.
- Validation:
  - NPC input contract: `20 passed`.
  - NPC Step 5-Step 9 and output-isolation regression: `20 passed`.
  - `python -B -m compileall -q src tests` and `git diff --check`: passed.
- Git:
  - Branch: `codex/npc-output-run-isolation-step1`.
  - Implementation commit: `a7f1db19e1ed07885ea1d78fa1b6fef1767ffd5a`
    (`fix: restore NPC original input form`).
  - Push passed; local HEAD and
    `origin/codex/npc-output-run-isolation-step1` were identical.

## 2026-09-02 NPC Step 9 System Validation and Result Regeneration

- What changed:
  - Added the complete NPC Step-9 pipeline that runs design, semiconductor,
    capacitor, magnetic, loss, thermal, geometry, efficiency, Hardware Overview,
    and system-validation stages in one isolated run.
  - Added a deterministic 72-point validation matrix for minimum/nominal/maximum
    DC bus, 5%/25%/50%/75%/100%/110% load, and PF -1/-0.8/0.8/1.
  - Added cross-stage checks for modulation, CCM/ripple, current limit, NPC
    voltage rating, thermal result, split-link midpoint proxy, output filter,
    efficiency completeness, switch-state paths, dead-time, and run artifact
    containment.
  - Added `system_validation` to the design report and structured report output.
  - Made Hardware Overview tolerate an NPC thermal result without a generic
    recommended estimate.
- Validation:
  - Step-9 focused tests: `4 passed`.
  - Step-9 plus NPC/topology, loss, thermal, capacitor, inductor/filter,
    run-isolation, and structured-output regression: `42 passed`.
  - `python -B -m compileall -q src tests` and `git diff --check`: passed.
  - Regenerated result root:
    `outputs/20260902_step9_npc_system_validation`.
- Engineering conclusion:
  - Final status is `fail` for the default design because the 650 V minimum-bus
    modulation index is `1.0049188688`, above the declared `1.0` limit.
  - The 72-point matrix and all other implemented hard checks are retained as
    auditable evidence. Short-circuit protection, double-pulse/busbar
    overvoltage, and EMI remain explicitly `unverified`.
- Git:
  - Implementation commit `f26b0665fc5f5cdd87eb4fbe189847314d004f4a` was pushed
    to `origin/codex/npc-output-run-isolation-step1` and verified equal to the
    remote branch HEAD.

## 2026-09-02 NPC Step 7 Split-Link Capacitor and Midpoint Balance

- What changed:
  - Enforced the NPC split-link capacitor bank baseline as at least 2S and
    retained `B43705A9568M600` as the reference design.
  - Added structured equalizing/discharge resistor, high-frequency film
    decoupling, conservative ESR, hotspot/life, ripple-current, surge-current,
    and precharge checks.
  - Added deterministic midpoint-balance scenarios for load, PF, modulation,
    capacitor mismatch, and three-phase imbalance.
  - Added run-scoped JSON and CSV artifacts under `capacitor_design` and exposed
    the result through the structured report capacitor payload.
- Validation:
  - Step 7 plus NPC contract, loss, thermal, and output-isolation regression:
    `32 passed`.
  - Structured-output and Step 7 regression: `5 passed`.
  - Compileall and `git diff --check`: passed.
  - Default audit: 2S/1P split banks, 100 kOhm equalizers, 56.4 C hotspot,
    approximately 36,263 h estimated life, 0.8% worst midpoint deviation,
    1.86 L capacitor body volume and 1.92 L including film decoupling.
- Engineering boundary:
  - Midpoint results are an analytical proxy, not closed-loop or hardware
    validation. B43705 ESRmax/endurance normalization, film pulse rating,
    resistor pulse SOA, precharge contactor/fuse, and surge control remain
    sample-stage validation items.
- Git:
  - Implementation commit `8c98962` was pushed to
    `origin/codex/npc-output-run-isolation-step1`.
  - Separate documentation receipt commit `dd533ca` was pushed and verified
    equal to the remote branch HEAD.

## 2026-08-28 AC-DC Efficiency Sweep Step 12 Real GUI Delivery

- What changed:
  - Replaced the synthetic AC-DC GUI result test with a real isolated
    `PEClawMainWindow` five-topology button-chain test.
  - Drove real design, capacitor, required magnetics, waveform, and efficiency
    controllers without mocking `run_efficiency_sweep`.
  - Retained ten production-generated GUI efficiency artifacts and recorded
    their sizes and SHA-256 values.
  - Added the Step 12 delivery report and machine-readable manifest.
- Validation:
  - Final real GUI chain: `3 passed` in `404.71s`.
  - AC-DC: `32 passed`; DC-AC: `64 passed`; DC-DC/PSFB: `25 passed`.
  - GUI/packaging: `14 passed`.
  - Full suite: `343 passed, 1 skipped`; no failures or errors.
  - Compileall and `git diff --check`: passed.
- Git:
  - Steps 10 and 11 are present on `origin/codex/sync-gui-backend-from-2`.
  - Step 12 subject commit `4af87e6fa93711f00d83017a7f33825b1d1dc9a1`
    is present on `origin/codex/sync-gui-backend-from-2`.
  - This independent receipt archives the completed plan and records remote
    containment.
  - Merge, tag, release, and `master` push are outside this step.

## 2026-08-28 AC-DC Step 12 Closeout Correction

- What changed:
  - Added explicit real-GUI assertions for stress and topology results.
  - Added a real GUI partial-load-failure check proving that a failed point
    does not discard the valid point, warning text, Efficiency page, or plots.
  - Recorded the Step 12 receipt commit and final receipt remote HEAD in the
    delivery manifest, report, and completed plan.
  - Clarified that the plan's earlier "steps 10-12 pending" text is a historical
    Step 9 state rather than the current final status.
- Validation:
  - Corrected real GUI module: `3 passed in 402.08s`.
  - Corrected AC-DC focused group: `32 passed in 766.79s`.

## 2026-08-27 DC-AC Migration Step 10 Packaged GUI Runtime

- What changed:
  - Restored the shared `BaseTopologyForm` numeric parsing helpers required by
    DC-AC operating-point controls.
  - Added packaged GUI runtime coverage for editable installation, target
    package/resource resolution, Windows launcher startup, and the three DC-AC
    design-to-waveform GUI flows.
  - Recorded Step 10 startup and GUI smoke evidence.
- Why:
  - The first packaged GUI smoke exposed an `AttributeError` when the single-phase
    full-bridge form read its default operating point. The missing shared helper
    also affected both three-phase inverter forms.
- Files:
  - `src/pe_claw_gui/app/topology_forms/base_form.py`
  - `tests/test_dc_ac_packaged_gui_runtime.py`
  - `migration/evidence/20260827/step10_dc_ac/packaged_gui_runtime_validation.json`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
- Validation:
  - Editable install in isolated `.step10-venv`: passed.
  - Packaged runtime: 19 registered topologies, 3 DC-AC topologies, 3 DC-AC
    resources, and Windows launcher startup check passed.
  - GUI/package regression: `26 passed`.
  - `python -m compileall -q src tests`: passed.
  - `git diff --check`: passed.

## 2026-08-27 DC-AC Migration Step 6 Three-Phase Three-Level NPC Contract

- What changed:
  - Added target-engineering contract coverage for the three-phase three-level NPC inverter.
  - Covered PD level-shifted SPWM, 12 active-switch positions, six clamp-diode positions,
    split upper/lower DC-link capacitor data, NPC role stress, operating-point refresh, and GUI controls.
  - Preserved first-pass limitations for neutral-point balancing, dead-time, Coss, commutation overlap,
    and parasitic transients.
  - Marked Step 6 completed in the active migration plan after remote push verification.
- Why:
  - The target NPC runtime and form already match the source implementation; this step locks the
    migrated behavior with target-local deterministic acceptance tests.
- Files:
  - `tests/test_dc_ac_three_phase_three_level_npc_contract.py`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
- Validation:
  - `python -m pytest -q tests/test_dc_ac_three_phase_three_level_npc_contract.py tests/test_phase9_dc_ac_topologies.py tests/test_phase10_gui_integration.py`: 16 passed.
  - Implementation commit: `2ebc79fc08e8df0d1bb81dc726d1eb3f710a5b98`.
  - Push: verified on `origin/codex/sync-gui-backend-from-2`.

## 2026-08-27 DC-AC Migration Step 5 Three-Phase Two-Level VSI Contract

- What changed:
  - Added target-engineering contract coverage for the three-phase two-level voltage-source inverter.
  - Covered line-line RMS input normalization, six-switch SPWM metadata, phase voltage/current and
    DC-link current waveforms, waveform-backed stress, operating-point refresh, and GUI controls.
  - Marked Step 5 completed in the active migration plan after remote push verification.
- Why:
  - The target three-phase two-level VSI runtime and form already match the source implementation;
    this step locks the migrated behavior with target-local deterministic acceptance tests.
- Files:
  - `tests/test_dc_ac_three_phase_two_level_contract.py`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
- Validation:
  - `python -m pytest -q tests/test_dc_ac_three_phase_two_level_contract.py tests/test_phase9_dc_ac_topologies.py tests/test_phase10_gui_integration.py`: 16 passed.
  - Implementation commit: `209807872d3095cc464b45c194c01933b3704837`.
  - Push: verified on `origin/codex/sync-gui-backend-from-2`.

## 2026-08-27 DC-AC Migration Step 4 Single-Phase Full-Bridge Contract

- What changed:
  - Added target-engineering contract coverage for the single-phase full-bridge inverter.
  - Covered CCM and TCM input boundaries, unipolar-SPWM/refined waveform metadata, switch stress,
    full-pipeline report assembly, operating-point refresh, and GUI form fields.
  - Marked Step 4 completed in the active migration plan after remote push verification.
- Why:
  - The target single-phase full-bridge runtime and form already match the source implementation;
    this step locks the migrated behavior with target-local deterministic acceptance tests.
- Files:
  - `tests/test_dc_ac_single_phase_full_bridge_contract.py`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
- Validation:
  - `python -m pytest -q tests/test_dc_ac_single_phase_full_bridge_contract.py tests/test_phase9_dc_ac_topologies.py tests/test_phase10_gui_integration.py`: 17 passed.
  - Implementation commit: `3fe828f5cdbd64dfbacf0bd0ecca6f0b0690ee16`.
  - Push: verified on `origin/codex/sync-gui-backend-from-2`.

## 2026-08-27 DC-AC Migration Step 0 Baseline

- What changed:
  - Recorded the source/target repository baseline and dedicated DC-AC Step 0 evidence.
  - Created the weekly target backup and documented preserved untracked outputs.
  - Made `scripts/backup_weekly.ps1` compatible with the active Windows PowerShell runtime.
- Why:
  - Establish a recoverable, independently auditable starting point before runtime migration.
- Files:
  - `migration/phase0/dc_ac_step0_baseline.md`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
  - `scripts/backup_weekly.ps1`
  - `ChangeLog.md`
- Validation:
  - DC-AC registry: 3 implemented topologies.
  - `python -B -m compileall -q src/pe_claw_gui`: passed.
  - DC-AC migration, topology, GUI integration, and GUI bootstrap tests: 12 passed.
  - GUI startup smoke: passed.
  - Full pytest collection: 267 tests collected.
  - Weekly ZIP opened and manifest read; SHA-256 `3E3395A51F3EF47505899887480C27A2B6CE6C2C8D7099BF3AB209CB374C7A2A`.
- Git:
  - Branch: `codex/sync-gui-backend-from-2`.
  - Step commit: `faf5e3f06f2874a25d106a68144c5cc78eeb6032` (`chore: record dc-ac migration baseline`).
  - Push: passed to `origin/codex/sync-gui-backend-from-2`; remote hash verified.

## 2026-08-27 DC-AC Migration Step 1 Dependency Matrix

- What changed:
  - Added the current-baseline DC-AC file, import, static-resource, test, and exclusion matrix.
  - Added the matrix summary with explicit ownership, merge/adapt steps, and prohibited dependency audit.
  - Updated the active migration plan to mark Step 1 in progress.
- Why:
  - Freeze the migration boundary before changing shared runtime contracts or copying implementation files.
- Files:
  - `migration/phase1/dc_ac_dependency_matrix.csv`
  - `migration/phase1/dc_ac_dependency_matrix_summary.md`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
  - `ChangeLog.md`
- Validation:
  - CSV parsed with 58 rows, 11 columns, and 0 malformed rows.
  - Classification counts: keep 24, merge 11, adapt 12, add 3, exclude 8.
  - No `review_required` rows.
  - Source/target hash and file-ownership scans completed.
  - Deterministic DC-AC runtime prohibited-import scan found no agentic/AI/skills imports.
  - `git diff --check`: passed before commit.
- Git:
  - Branch: `codex/sync-gui-backend-from-2`.
  - Step commit: `f9c85d58c38d86b4d4d3bc410879ce7333ddf097` (`docs: add dc-ac migration dependency matrix`).
  - Push: passed to `origin/codex/sync-gui-backend-from-2`; remote hash verified.

## 2026-08-27 DC-AC Migration Step 2 Shared Contracts

- What changed:
  - Exported `TopologyCapability` and `get_topology_capability` from the public topology package.
  - Added DC-AC shared-contract tests for registry, capabilities, models, and package data.
  - Updated the active migration plan to mark Step 2 in progress.
- Why:
  - Make the DC-AC runtime contract explicit and testable before topology registry and GUI routing changes.
- Files:
  - `src/pe_claw_gui/topologies/__init__.py`
  - `tests/test_dc_ac_shared_contracts.py`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
  - `ChangeLog.md`
- Validation:
  - Shared-contract, Phase 2 packaging, Phase 3 shared-contract, and Phase 4 topology tests: 33 passed.
  - DC-AC topology and GUI bootstrap regression: 7 passed.
  - `python -B -m compileall -q src/pe_claw_gui tests/test_dc_ac_shared_contracts.py`: passed.
  - Deterministic runtime prohibited-import scan: passed.
  - `git diff --check`: passed before commit.
- Git:
  - Branch: `codex/sync-gui-backend-from-2`.
  - Step commit: `01a2d1fa76a36d448ccf7826b61d30dd58e41612` (`refactor: merge shared dc-ac runtime contracts`).
  - Push: passed to `origin/codex/sync-gui-backend-from-2`; remote hash verified.

## 2026-08-27 DC-AC Migration Step 3 Registry And Category

- What changed:
  - Removed placeholder wording from the DC-AC category page and fallback label.
  - Added registry, form, category hint, packaged-image, and source-path contract tests.
  - Updated the active migration plan to mark Step 3 in progress.
- Why:
  - Lock the three implemented DC-AC topology entries and package-resource boundary before controller migration.
- Files:
  - `src/pe_claw_gui/app/category_views/dc_ac_page.py`
  - `tests/test_dc_ac_registry_category.py`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
  - `ChangeLog.md`
- Validation:
  - Registry/category/resource, shared-contract, topology, and GUI integration tests: 33 passed.
  - `python -B -m compileall -q src/pe_claw_gui tests/test_dc_ac_registry_category.py`: passed.
  - Source absolute-path scan for registry/category/resource runtime: passed.
  - `git diff --check`: passed before commit.
- Git:
  - Branch: `codex/sync-gui-backend-from-2`.
  - Step commit: `00b408aad6afac72f12d95c8a4ca43f9c1e1b33c` (`feat: register dc-ac topology family`).
  - Push: passed to `origin/codex/sync-gui-backend-from-2`; remote hash verified.

## 2026-08-26

- What changed:
  - Added repository-wide `AGENTS.md` rules for LLM-assisted development.
  - Added the append-only `ChangeLog.md` policy and initial entry.
  - Added `scripts/backup_weekly.ps1` for dated weekly ZIP backups.
- Why:
  - Establish consistent engineering, validation, backup, and documentation
    rules for future changes.
- Files:
  - `AGENTS.md`
  - `ChangeLog.md`
  - `scripts/backup_weekly.ps1`
- Validation:
  - Reviewed the repository layout, migration evidence authority, Git rules,
    test configuration, and generated-output policy.
- Git:
  - Implementation commit: `20da8cc` (`docs: add agent rules changelog and weekly backup`).
  - This metadata update is committed separately after the implementation commit.
- Backup:
  - No weekly archive was generated by this documentation change.
## 2026-08-27

- What changed:
  - Connected DC-AC Generate Waveforms to current-form synchronization and operating-point refresh.
  - Added topology-specific DC-AC waveform renderers and summary/stress readback for the single-phase full bridge, three-phase two-level VSI, and three-level NPC inverter.
  - Added focused tests for redesign-on-input-change, fixed-hardware refresh, and topology-specific result labels.
- Validation:
  - `tests/test_dc_ac_operating_refresh_gui_chain.py`: 5 passed.
  - DC-AC registry/shared/topology contract suite: 37 passed.
  - `tests/test_phase7_dc_ac_migration.py tests/test_phase9_dc_ac_topologies.py`: 7 passed.
  - `python -B -m compileall -q src tests`: passed.
  - `git diff --check`: passed.
- Git:
  - Step implementation commit: `342ebf8f973089b94e14e957d56fd29b54646701` (`feat: connect dc-ac waveform refresh and result views`).
  - Push: passed to `origin/codex/sync-gui-backend-from-2`; remote hash verified.

## 2026-08-27 DC-AC Migration Step 11 Final Acceptance

- What changed:
  - Added a reproducible Step 11 evidence builder for source/target DC-AC probes,
    field-level comparison, acceptance matrix, changed-file inventory, and
    runtime path/dependency scans.
  - Added the final DC-AC acceptance evidence under
    `migration/evidence/20260827/step11_dc_ac/`.
  - Updated the active plan with the final validation classifications and
    evidence paths while leaving the remote receipt pending until push.
- Why:
  - Close the DC-AC migration with auditable evidence for all three topologies
    and classify full-suite failures, errors, skips, and warnings explicitly.
- Files:
  - `scripts/build_dc_ac_step11_evidence.py`
  - `migration/evidence/20260827/step11_dc_ac/`
  - `Plan/active/dc_ac_implementation_migration_plan.md`
  - `ChangeLog.md`
- Validation:
  - Focused DC-AC, operating refresh, GUI, device, capacitor, magnetic, loss,
    and efficiency regression: `183 passed, 1 skipped`.
  - Full suite with repository-local basetemp: `323 passed, 1 skipped` in
    `1018.49s`; `0 failures`, `0 errors`, and `0 warnings`.
  - The one skip is the optional legacy external OpenMagnetics reference path;
    the packaged normalized production magnetic chain passed.
  - Source/target deterministic comparison: 3 topologies, 45 fields,
    0 differences at 1e-9 relative tolerance or exact nonnumeric equality.
  - Runtime source-workspace absolute-path scan: 0 hits.
  - Runtime AI/agentic/skills import and package-directory scan: 0 hits.
  - `python -B -m py_compile scripts/build_dc_ac_step11_evidence.py`: passed.
- Git:
  - Branch: `codex/sync-gui-backend-from-2`.
  - Planned step commit: `docs: finalize dc-ac migration evidence and acceptance`.
  - Commit and push receipt are recorded in a separate plan update after the
    implementation push succeeds.

## 2026-08-27 DC-AC Migration Step 12 Delivery Archive

- What changed:
  - Added a reproducible DC-AC delivery manifest and user-acceptance checklist.
  - Verified the Step 0 through Step 11 commit chain and checksummed the focused
    Step 9 through Step 11 evidence set.
  - Documented the dedicated 2026-08-27 DC-AC evidence authority and release
    boundary in `migration/README.md`.
  - Moved the DC-AC migration plan from `Plan/active` to `Plan/completed` with
    Step 12 kept in progress until the subject commit is pushed and verified.
- Why:
  - Close the dedicated migration as an auditable delivery without treating
    plan completion as permission to merge, tag, release, or push to `master`.
- Files:
  - `scripts/build_dc_ac_step12_delivery.py`
  - `migration/evidence/20260827/step12_dc_ac/`
  - `migration/README.md`
  - `Plan/completed/dc_ac_implementation_migration_plan.md`
  - `ChangeLog.md`
- Validation:
  - Delivery manifest generator verifies the pre-Step-12 local/remote commit
    `9268813a6e7d8a0e86b31c3afb47577075b63ef4` and the expected migration
    commit chain.
  - DC-AC registry, target integration, packaged GUI, and AI-isolation smoke
    tests are rerun before the Step 12 commit.
  - Compileall, runtime source-path scan, agentic/AI import scan, plan archive
    checks, and `git diff --check` are required before commit.
- Git:
  - Branch: `codex/sync-gui-backend-from-2`.
  - Planned step commit: `docs: archive dc-ac migration delivery`.
  - Merge, tag, release, and `master` push are not part of this step.

## 2026-08-27 DC-AC Step 12 Manifest Reproducibility Repair

- What changed:
  - Updated the Step 12 delivery generator to validate the final archived
    `completed` plan instead of the temporary pre-receipt state.
  - Added the Step 12 subject and receipt commits to the verified chain, for a
    total of 26 migration subject/receipt commits through delivery closure.
  - Regenerated the final manifest with the current archived-plan SHA-256 and
    explicit Step 12 closure commits.
- Why:
  - The original generator intentionally targeted the pre-push state and could
    not be rerun after the plan and remote branch reached their final state.
- Validation:
  - Two consecutive generator runs produced byte-identical manifest SHA-256
    `D08CDD2D3B353FF3112C3E05588E279D0395E71C2348CB1677319CCE2AFA5614`.
  - Manifest contract `dc_ac_step12_delivery_manifest_v2` records 26 commits,
    Step 12 subject/receipt hashes, and the current archived-plan SHA-256.
  - The generator verifies local and remote ancestry from the Step 12 receipt;
    `origin/master` does not contain Step 12 and no containing tag exists.
  - DC-AC delivery smoke: `23 passed`.
  - Manifest evidence hashes: 0 mismatches; runtime source-path and AI/agentic
    import scans: 0 hits; compileall and `git diff --check`: passed.

## 2026-08-28 AC-DC Efficiency Sweep Final Delivery

- What changed:
  - Added the final AC-DC efficiency-sweep repair report and machine-readable
    delivery manifest.
  - Recorded the before/after failure matrix, fixed-hardware prerequisites,
    evaluator dispatch, included loss paths, artifacts, validation results,
    commit chain, push state, and remaining modeling limits.
  - Archived the completed nine-step plan under `Plan/completed/` and updated
    the migration evidence index.
- Validation:
  - AC-DC focused regression: `27 passed`.
  - DC-AC regression: `64 passed`.
  - DC-DC and PSFB regression: `25 passed`.
  - GUI and packaging chain: `13 passed`.
  - Full suite: `338 passed, 1 skipped`; no failures or errors.
  - JSON parsing, commit-chain ancestry, remote-head, artifact inventory,
    syntax, and whitespace checks are required before the delivery commit.
- Git:
  - Branch: `codex/sync-gui-backend-from-2`.
  - Step 9 subject commit: `e95183924f871745bfec624ad4857faa24744c91`
    (`docs: finalize AC-DC efficiency sweep delivery`).
  - Subject push passed and the remote branch containment check succeeded; this
    metadata update is the independent push receipt.
  - Merge, tag, release, and `master` push are outside this step.
## 2026-09-06 Single-Phase Full-Bridge Current Waveform Step 1

- Added a reproducible pre-change baseline for the single-phase full-bridge inductor-current waveform.
- Recorded reference/current RMS and peak values, correlation, PWM ripple, bridge-voltage fundamental error, periodic residual, and output power.
- Baseline artifacts are generated under `pytest_temp/single-phase-full-bridge-current-step1/`.
- Production waveform logic was not changed.
- Implementation commit: `4247065`; receipt commit: `de6f78e`; remote HEAD verified on `codex/npc-output-run-isolation-step1`.

## 2026-09-06 Single-Phase Full-Bridge Current Waveform Step 2

- Replaced sampled gate-transition timestamps with deterministic linear interpolation of unipolar-SPWM comparator crossings.
- Added the unified switching-cycle boundary axis and event-time axis while preserving GUI waveform samples.
- Production current integration and loss formulas were not changed in this step.
- Implementation commit: `02c8a90`; receipt commit: `065f1d7`; remote HEAD verified on `codex/npc-output-run-isolation-step1`.

## 2026-09-06 Single-Phase Full-Bridge Current Waveform Step 3

- Added per-switching-period average bridge-voltage target calculation from average AC voltage, reference current, actual period-start current, and inductance.
- Added bounded/unclamped target and saturation diagnostics without changing user inputs or the existing PWM sequence.
- Implementation commit: `f55e145`; receipt commit: `4368196`; remote HEAD verified on `codex/npc-output-run-isolation-step1`.

## 2026-09-06 Single-Phase Full-Bridge Current Waveform Step 4

- Rebuilt the single-phase bridge gate sequence from the bounded per-period voltage targets using complementary unipolar SPWM.
- Added actual period-average bridge-voltage, target-error, state-interval, and three-level voltage diagnostics.
- Preserved the existing user-input contract and DC-link voltage ripple in bridge voltage generation.
- Implementation commit: `996a595`; receipt commit: `906e374`; remote HEAD verified on `codex/npc-output-run-isolation-step1`.

## 2026-09-06 Single-Phase Full-Bridge Current Waveform Step 5

- Added bounded per-switching-period average-current feedback with up to three correction iterations.
- Recorded reference and actual current averages, errors, iteration counts, saturation flags, and voltage targets before and after correction.
- Non-converged or voltage-saturated default periods remain explicitly diagnosed for Step 6 periodic-state refinement.
- Implementation commit: `da0c64a`; receipt commit: `f1d034c`; remote HEAD verified on `codex/npc-output-run-isolation-step1`.

## 2026-09-06 Single-Phase Full-Bridge Current Waveform Step 6

- Replaced the stale open-loop residual with closed-loop periodic shooting over continuous event-segmented current integration.
- Resolved prerequisites missed by Steps 4/5: quantized PWM integration, stale period voltage targets, and an unevaluated last feedback update. Kept true unclamped targets and final-state diagnostics.
- Used the candidate output filter inductance in (Vbridge - Vac) / Lout; the previous validation load inductance double-counted the reactive load at low PF.
- Recorded exact segment peak/RMS, periodic and period-average errors, voltage saturation, and missing physical inductor saturation rating. Precise event-current lookup remains Step 7.
- Added independent segment, average-current, RMS, load/PF, saturation and fractional-cycle checks in `tests/test_single_phase_full_bridge_periodic_current.py`; strengthened waveform and switching-loss tests.
- Evidence: `pytest_temp/single-phase-full-bridge-current-step6/`. Branch: `codex/npc-output-run-isolation-step1`. No NPC or other-topology changes.
- Validation: 34 focused tests passed in 56.98s; `git diff --check` passed. Default peak/RMS: 6.52305/4.35638 A, periodic residual 2.51e-12 A, mean-current error below 1e-6 A, zero voltage-saturated cycles.
- Implementation `aab6c68041de3b64c305eb19dd848d43b480f933` pushed and remote HEAD verified; independent receipt: `docs: record full-bridge periodic current step6 receipt` (this commit).
## 2026-09-06 三相两电平 VSI 逐事件开关损耗计划第 1 步

- 建立三相两电平 VSI 当前开关损耗基线和代码边界；未修改生产计算逻辑、NPC 逻辑或公共损耗模型。
- 确认默认波形覆盖一个工频周期 `0.02 s`，采样点 `38401`，`fsw=20 kHz`、`fline=50 Hz`。
- 确认当前应力使用波形支持的相电流峰值/RMS，而非逐开关事件电流；当前尚无 VSI 专用逐事件列表和损耗入口。
- 基线设计点默认六个主开关位置，器件 `SCT4018KR`，半导体总损耗 `87.3178 W`。
- 定向测试：`tests/test_dc_ac_three_phase_two_level_contract.py` 与 `tests/test_dc_ac_operating_refresh_gui_chain.py` 共 `15 passed`。
- 证据写入 `pytest_temp/three-phase-two-level-vsi-step1/`，未提交 `outputs/`、缓存或临时生成物。
- 本步骤实现提交和计划回执提交将在验证后分别完成并推送。
- Git：第 1 步提交 `e63152d`（`test: establish three-phase VSI switching-loss baseline`）已推送至 `origin/codex/npc-output-run-isolation-step1`；计划状态表已记录该回执。

## 2026-09-06 三相两电平 VSI 逐事件开关损耗计划第 2 步

- 建立 VSI 六开关逐事件数据结构、字段 schema 和审计字段；未接入门极边沿提取或损耗计算。
- 事件字段覆盖相别、开关名/编号、桥臂、事件类型、事件时间、带符号电流、绝对电流、阻断电压、门极前后状态及三个来源字段。
- 当前列表保持 `schema_only` 空列表，实际事件生成安排在第 3 步。
- 定向测试共 `17 passed`；`compileall` 和 `git diff --check` 通过；证据位于 `pytest_temp/three-phase-two-level-vsi-step2/`。
- Git：第 2 步实现提交 `1e307cd`（`feat: add three-phase VSI switching event contract`）已推送至 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-06 三相两电平 VSI 逐事件开关损耗计划第 3 步

- 从三相两电平 VSI 实际采样门极边沿提取 S1-S6 开关事件，并同步生成互补下管事件。
- 事件电流取对应相实际电感电流边沿采样值，阻断电压取同一时刻实际 DC-link 电压；事件范围采用 `[0, Tline)`。
- 默认工况得到 `4800` 个事件，S1-S6 各 `800` 个，开通/关断各 `2400` 个；事件电流范围约 `-20.5821 A` 至 `20.5874 A`。
- 定向测试共 `13 passed`；`compileall` 和 `git diff --check` 通过；证据位于 `pytest_temp/three-phase-two-level-vsi-step3-rerun/`。
- Git：第 3 步实现提交 `c23123d`（`feat: extract three-phase VSI switching events`）已推送至 `origin/codex/npc-output-run-isolation-step1`；计划状态和第 2 步文档回执在本次提交中补齐。

## 2026-09-06 三相两电平 VSI 逐事件开关损耗计划第 4 步

- 将 VSI 实际事件列表接入公共逐事件开关损耗模型，新增 VSI 专用损耗替换入口，不影响 NPC 和其他拓扑。
- 开通按事件电流极性区分硬/软开通，关断使用实际事件电流，阻断电压使用实际事件电压；SiC 反向恢复为零。
- 先扣除代表性开关损耗后按 `6*Tline` 重算，保持导通损耗、Eoss、栅极损耗和器件选择不变，避免重复计数。
- 默认验证结果：`Psw_on=3.1644 W`、`Psw_off=1.1443 W`、`Prr=0 W`、半导体总损耗 `6.2728 W`。
- 定向测试共 `20 passed`；`compileall` 和 `git diff --check` 通过；证据位于 `pytest_temp/three-phase-two-level-vsi-step4/`。
- Git：第 4 步实现提交 `c8cc644`（`fix: calculate three-phase VSI switching loss per event`）已推送至 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-06 三相两电平 VSI 逐事件开关损耗计划第 5 步

- 增加 VSI 专用效率扫描事件审计，确保负载/PF 扫描点使用重新生成的事件列表，而不是设计点缓存。
- 负载 `0.5/1.0 p.u.` 的事件电流峰值约为 `10.38/20.59 A`，半导体损耗约为 `16.08/37.64 W`，`Other loss=0`。
- PF 扫描 `20` 个点均有事件审计，事件电流和半导体损耗随 PF 变化；固定器件选择不变。
- 定向测试共 `21 passed`；`compileall` 和 `git diff --check` 通过；证据位于 `pytest_temp/three-phase-two-level-vsi-step5/`。
- Git：第 5 步实现提交 `9c2f71d`（`test: verify three-phase VSI operating-point event-loss refresh`）已推送至 `origin/codex/npc-output-run-isolation-step1`。

## 2026-09-06 三相两电平 VSI 逐事件开关损耗计划第 6 步

- 完成 VSI 最终专项验收，覆盖默认工况、负载/PF、DC-link 电压、GUI 波形链路、六开关事件、损耗闭合和 NPC 防回归。
- 最终测试 `31 passed`；`compileall` 和 `git diff --check` 通过。
- 证据位于 `pytest_temp/three-phase-two-level-vsi-step6-rerun/final-tests.xml` 和 `pytest_temp/three-phase-two-level-vsi-step6/final-acceptance.json`。
- Git：第 6 步实现提交 `d67f861`（`test: complete three-phase VSI validation`）已推送至 `origin/codex/npc-output-run-isolation-step1`；计划随后归档。

## 2026-09-07 三相三电平 NPC 损耗一致性计划第 6 步

- 统一器件页、损耗页和硬件概览页的 NPC 损耗来源：完整当前工况优先，缺失角色时统一回退到设计点并显示 warning。
- 器件页明确区分单物理器件损耗、角色总损耗和半导体方案总损耗；损耗页与硬件概览复用共享 NPC 角色聚合，避免重复乘数量。
- 硬件概览补充组级/角色级 `loss_scope`、损耗 basis、当前工况完整性 metadata 和 notes。
- NPC 定向测试：`10 passed`；`compileall` 和 `git diff --check` 通过。
- 未修改器件选型规则、开关事件损耗模型和其他拓扑；未提交 `outputs/`、`pytest_temp/` 和缓存。

## 2026-09-07 三相三电平 NPC 损耗一致性计划第 7 步

- 修复 NPC 开关频率审计字段的来源回退，默认结果可输出 `20000 Hz` 和实际来源。
- 反向恢复审计按器件角色和器件类型区分 SiC 零损耗、MOSFET 内部二极管模型及独立二极管模型。
- 补齐 NPC 设计 run manifest 的阶段状态；未启用阶段使用 `not_applicable`，效率扫描和硬件概览完成后才关闭验证阶段。
- NPC 定向测试：`37 passed`；`compileall` 和 `git diff --check` 通过。
- 未提交 `outputs/`、`pytest_temp/` 和缓存。

## 2026-09-07 三相三电平 NPC 损耗一致性计划第 8 步

- 新增 NPC 最终定向验收脚本 `scripts/validate_npc_loss_consistency_step8.py`，覆盖 5%、50%、100% 负载、逐事件开关损耗、器件数量、页面/硬件概览一致性、开关频率、反向恢复损耗和 run manifest。
- 修复 Efficiency Sweep 完成后 NPC 最终报告刷新未复用满载周期稳态初始电流的问题，消除 Efficiency 页面与 Hardware Overview 的满载半导体损耗差异。
- 最终验收 run：`outputs/20260907_3p_3l_npc_i_a4c3e60d`；证据：`pytest_temp/npc-loss-consistency-step8/final-acceptance.json`。
- 验收通过：5%/50%/100% 半导体损耗为 `3.2184/12.6488/25.9931 W`，`Other loss=0`；`4800` 个事件，硬开通 `1200`、软开通 `1200`，`fsw=20000 Hz`，反向恢复总损耗 `0 W`；NPC 三类角色位置均为 `6`，manifest 为 `succeeded`。
- NPC 定向测试：`31 passed`；`compileall` 和 `git diff --check` 通过。
- 剩余限制：死区、Coss、寄生参数和中点电压动态仍未建模。

## 2026-09-14 - Add Web migration implementation plan

- Purpose: define the staged FastAPI/Celery/Redis/React web migration for PE-Claw 1.0.
- Files: Plan/Active/plan.md.
- Validation: reviewed against AGENTS.md, PROJECT_ARCHITECTURE.md, existing pipeline layout, and current Tkinter entry points.
- Branch/commit: working tree; not committed.


## 2026-09-02 Run-Scoped Design Output Isolation

- What changed:
  - Added a generic `DesignRunContext` for every topology with a unique
    timestamp/topology/run-ID directory under `outputs/`.
  - Added root-level `manifest.json` generation with input hash, raw input
    snapshot, stage lifecycle state, software version, failure details, and a
    run-local artifact inventory.
  - Routed capacitor, inductor, magnetic thermal, efficiency-sweep, and
    hardware-overview artifacts to the active run root while preserving the
    existing LLC run contract.
  - Added controller lifecycle updates for design, capacitor, magnetic, loss,
    thermal, efficiency, and hardware-overview stages.
  - Archived the existing NPC result non-destructively under
    `outputs/20260902_151541_three_phase_three_level_npc_inverter_legacy_current_output`;
    the four copied artifact groups match the source file counts and byte
    totals.
- Why:
  - Prevent repeated converter designs from overwriting or mixing artifacts in
    shared `outputs/<stage>` directories and make every result traceable to one
    input snapshot and run identity.
- Validation:
  - New isolation plus LLC compatibility: `8 passed`.
  - NPC, LLC hardware overview, geometry, and thermal focused regression:
    `24 passed`.
  - Final NPC isolation and topology regression: `18 passed`.
  - Real NPC smoke generated efficiency CSV/plots and overview artifacts only
    inside the selected run root, with the same run ID recorded in the result.
  - Broader capacitor/LLC manifest/AC-DC efficiency regression: `54 passed,
    6 failed`. All six failures are pre-existing contract drift: tests expect
    only two efficiency artifact keys while current `HEAD` also returns the
    generated `csv` key; no output-isolation assertion failed.
  - `python -m compileall -q src tests` and `git diff --check`: passed.
- Git:
  - Branch: `codex/npc-output-run-isolation-step1`.
  - Implementation commit: `c5e748d` (`Add run-scoped design output isolation`).
  - Implementation commit pushed to the matching origin branch.

## 2026-09-02 NPC Plan Commit-and-Push Governance

- What changed:
  - Added a mandatory rule to the active NPC revision plan requiring every
    plan step and independently testable modification batch to be validated,
    committed, pushed, and verified against the remote branch before it can be
    marked complete.
  - Required each completion record to include scope, validation, branch,
    commit hash, and push status.
  - Explicitly kept runtime outputs, caches, bytecode, and local logs outside
    Git commits.
- Validation:
  - Markdown structure and `git diff --check` verified.
- Git:
  - Branch: `codex/npc-output-run-isolation-step1`.
  - Commit and push are recorded by the commit containing this entry.

## 2026-09-02 NPC Design-Basis Normalization

- What changed:
  - Added explicit NPC design-basis inputs for DC-link range, AC/grid frequency,
    PF range, modulation limit, operating range, thermal environment, cooling,
    ripple and neutral-point targets, efficiency target, and application notes.
  - Preserved legacy callers that provide only `vdc_nom` by normalizing a fixed
    nominal bus range.
  - Persisted the normalized basis as run-local JSON/Markdown design requests,
    registered with the run manifest by relative path and SHA-256.
  - Routed the same normalized basis into synthesis metadata and structured
    reports so later stages have one authoritative input contract.
- Validation:
  - NPC contract plus run-isolation regression: `18 passed`.
  - DC-AC topology/shared/operating-refresh regression: `12 passed`.
  - `python -m compileall -q src tests` and `git diff --check`: passed.
- Git:
  - Branch: `codex/npc-output-run-isolation-step1`.
  - Implementation commit: `d91e6d4613dc9bfaa7a9230ef14c477ca0a59f36`.
  - Implementation push and local/remote hash verification passed.

## 2026-09-02 NPC Topology Contract

- What changed:
  - Added an authoritative conventional diode-clamped NPC topology contract:
    three phases, three levels, 12 active-switch positions, and 6 independent
    clamp-diode positions.
  - Bound semiconductor role quantities, role kinds, position labels, state
    levels, conduction-state notes, and blocking-voltage basis to that contract.
  - Classified `npc_clamp_diode` as a physical clamp-diode role and kept it
    independent from internal module-diode binding.
  - Added cross-stage count validation for device selection and Hardware
    Overview, plus contract data in synthesis, waveform, stress, and structured
    report outputs.
- Validation:
  - NPC topology/device/overview contract: `18 passed`.
  - DC-AC topology/shared/operating-refresh regression: `12 passed`.
  - Device selector and semiconductor geometry regression: `14 passed`.
  - `python -m compileall -q src tests` and `git diff --check`: passed.
- Git:
  - Branch: `codex/npc-output-run-isolation-step1`.
  - Implementation commit: `062bbeae2b77ff73ee1928672c44ba021e26677c`.
  - Implementation push and local/remote hash verification passed.
## 2026-09-02 NPC Semiconductor Voltage-Margin Redesign

- What changed:
  - Added explicit NPC voltage-stress inputs for neutral-point stress factor,
    switching overvoltage, overvoltage source/status, and static voltage margin.
  - Replaced the NPC `Vdc_nom / 2` blocking basis with
    `Vdc_max / 2 * Kneutral + Vovershoot`.
  - Added independent voltage checks for NPC outer switches, inner switches,
    and clamp diodes, including worst-case stress, required rating, selected
    rating, static/dynamic margin, and validation status.
  - Applied the same required rating to the semiconductor hard filter and
    exposed the result in structured output, Stress View, and Hardware Overview.
  - Updated NPC regression coverage; the default 650 V-class comparison
    candidates cannot pass the new worst-case rating gate unless their rating
    satisfies the explicit margin requirement.
- Why:
  - Prevent device selection and reporting from using the nominal half-bus
    voltage while ignoring maximum bus voltage, neutral-point imbalance, and
    switching overshoot.
- Validation:
  - NPC, device-selection, structured-output, and Hardware Overview regression:
    `29 passed`.
  - `python -B -m compileall -q src tests`: passed.
  - `git diff --check`: passed.
- Git:
  - Branch: `codex/npc-output-run-isolation-step1`.
  - Implementation commit: `c66aa20ce9cd7bc58669ec1406ae86bdb7dab211`
    (`feat: redesign NPC semiconductor voltage margins`).
  - Push passed; local HEAD and
    `origin/codex/npc-output-run-isolation-step1` were identical.

## 2026-09-02 NPC Semiconductor Loss and Efficiency Model

- What changed:
  - Added shared semiconductor loss aggregation using each role's topology
    position count and parallel-device count.
  - Split reverse conduction from reverse-recovery loss and added explicit NPC
    dead-time loss for outer and inner switch positions.
  - Added NPC Eoss and gate-drive loss handling where the selected device data
    supports it, while keeping diode roles free of switch-only terms.
  - Recomputed semiconductor loss for every load/PF operating point using
    refreshed waveform and stress data instead of reusing a fixed design-point
    scalar.
  - Added explicit NPC auxiliary-loss inputs for gate drivers, control power,
    balancing resistors, and fan power; these now contribute to efficiency.
  - Added a `|PF| < 0.05` efficiency calculation boundary with an auditable
    warning and no meaningless efficiency value.
  - Aligned Hardware Overview, loss view, device scheme totals, and efficiency
    sweep totals; exported efficiency CSV remains the raw recomputation audit
    artifact.
  - Wrote the verified default NPC result set to
    `outputs/step5_npc_loss_model`.
- Validation:
  - Step-5 focused tests: `5 passed`.
  - NPC loss/topology/efficiency regression: `24 passed`.
  - Existing AC-DC efficiency regression: `17 passed`.
  - `python -B -m compileall -q src tests` and `git diff --check`: passed.
- Git:
  - Branch: `codex/npc-output-run-isolation-step1`.
  - Implementation commit: `c8eccee973341abee41c27f93a8a78e019340e56`
    (`fix: align NPC semiconductor loss and efficiency model`).
  - Implementation push and local/remote hash verification passed.
# 2026-09-02

## NPC Step 8: Output Inductor and Filter Audit

- Added a run-scoped NPC output-filter audit for the historical E 80/38/20,
  FT-3M, 34-turn, 6-parallel baseline and the same-core Litz 600x0.08,
  34-turn, 2-parallel comparison.
- Reproduced the baseline at 271.102 uH, 0.468 T, and 4.8096 W per inductor;
  the Litz comparison is 3.9393 W per inductor with the larger winding-volume
  tradeoff retained.
- Added five operating cases covering rated, maximum bus, minimum PF, declared
  overload, and maximum ambient temperature with saturation margin, Bsat(100 C),
  hot copper resistance, skin, proximity, fringing, core-loss, copper-loss, and
  hotspot estimates.
- Added three-phase LC resonance, series-RC damping, control-bandwidth ratio,
  and current-ripple checks.
- Exported `npc_output_filter_audit.json` and
  `npc_inductor_operating_cases.csv` under the active run's `inductor_design`
  directory and exposed the audit through structured output.
- Kept the result conditional because the normalized FT-3M record lacks a
  vendor DC-bias loss map and temperature loss coefficient; filter capacitor,
  grid impedance, and hardware thermal assumptions require later validation.
- Validation: Step-8 focused tests `3 passed`; NPC contract, loss, thermal,
  capacitor, and run-isolation regression `32 passed`; compileall and
  `git diff --check` passed.
- Git: implementation commit `f87f9da2868c8d27cf6379600f1a8b84071b2a95`
  pushed to `origin/codex/npc-output-run-isolation-step1`.

## NPC Step 6: Semiconductor Thermal Design

- Added NPC-specific five-scenario semiconductor thermal screening.
- Reused corrected Step 5 per-device losses and physical role counts for shared-sink sizing.
- Added structured junction, case, interface, heatsink Rth/volume, airflow, coupling, and worst-case results.
- Recorded TIM stack, installation-pressure, airflow-derating, and thermal-coupling assumptions.
- Exported run-scoped `npc_thermal_design.json` and `npc_thermal_scenarios.csv` artifacts.
- Added structured report and thermal-view readback for NPC scenarios.
- Allowed declared NPC overload points to reach waveform and loss evaluation.

## 2026-09-20 Merge NPC Rollback History Into Master

- User explicitly requested all branches, including the retired NPC and Web
  branches, to be merged into master. Backup pointer:
  `backup/master-before-unify-20260920` at `bcd3fe1`.
- Resolved NPC conflicts by retaining exact integrated switching events,
  short run-directory names, current-point loss completeness, and lifecycle
  handling while incorporating the historical voltage, capacitor, filter,
  thermal, and system-validation features. Preserved both changelog histories.
- Shared the exact event source with restored stress arrays and thermal
  scenarios. Replaced the obsolete thermal 80 W floor with role conservation,
  thermal-equation and current-operating-point equality checks. Updated the
  low-bus saturation fixture to declare consistent min/nominal/max voltage.
- Validation: Python AST parsing (733 files); NPC contract 28 passed; shared
  selector/full-bridge tests 15 passed; initial historical feature suite 23
  passed and one obsolete thermal assertion failed; corrected event/thermal
  suite 6 passed; segmented-current/system-validation suite 12 passed.
  Current-reference/loss-consistency run passed 31 tests before the low-bus
  fixture failure, which passed in the subsequent segmented-current run.
- Remaining branch merges and final validation are recorded separately.
  No database, output, cache, or generated package metadata is committed.
## 2026-09-14 - React Buck workspace and frontend/API contract validation

- Purpose: implement phase D's Buck web workflow against the existing Tkinter navigation, form and structured-result contracts.
- Files: web/frontend; src/pe_claw_web/api/catalog.py, main.py, runner.py; workers/tasks.py and celery_app.py; pyproject.toml; scripts/export_web_test_fixtures.py; tests/test_web_frontend_contract.py; .gitignore; Plan/Active/plan.md.
- Behavior: registry-driven category/topology selection, schema-bound Buck form, asynchronous submission/polling, task and draft recovery, field/unit/source tables, conditional efficiency chart, explicit unavailable-stage states and artifact download. Other topologies remain disabled pending phase E.
- Integration fixes: inherit GUI defaults, isolate job Pipeline output, use real job ID in downloaded result JSON, check successful job before file download, report queue outage as HTTP 503 and include Worker tasks at startup. Add missing Pydantic/Uvicorn and HTTP test dependencies.
- Validation: frontend TypeScript/production build passed; Playwright 9 passed, including downloaded file content and mobile layout; Python Web tests 10 passed, including a real Buck synchronous HTTP computation and fixture parity. Desktop/mobile screenshots inspected. Live Vite-to-FastAPI catalog proxy checked.
- Limits: browser task lifecycle is mocked; backend tests use temporary SQLite and invoke the Worker function. External Redis (localhost:6379 currently times out), PostgreSQL and separate Worker delivery are not claimed verified. No formulas, selection policy or existing GUI changed.
- Git: codex/react-buck-workspace; implementation and this record committed together; no push requested/performed. No master changes in this phase. Existing caches, database, node_modules and build/test outputs excluded from staging.
- Backup: no backup or result-cleanup operation performed in this phase.

## 2026-09-15 - Complete React web workspace (phase D)

- Purpose: deliver the browser workspace for the existing PE-Claw web API and deterministic Buck flow.
- Files: `web/frontend/`, `src/pe_claw_web/api/catalog.py`, `tests/test_web_frontend_contract.py`, `scripts/export_web_test_fixtures.py`, API/runner/worker configuration, Docker-related dependencies, `.gitignore`.
- Behavior: responsive category and topology navigation, registry-driven Buck form defaults/ranges, asynchronous task submit/poll/recovery, persisted draft/task identity, structured report tabs with explicit unavailable states, efficiency SVG when data exists, warnings and safe artifact download.
- Validation: `npm run build` passed; Playwright 9 passed including downloaded bytes, mobile layout, retry/failure/reload/missing-task cases; Python Web tests 10 passed including real Buck HTTP calculation, persistence across SQLAlchemy store instances, Worker result and artifact download. Browser visual review completed at desktop and 390px widths.
- Limits: browser task lifecycle uses route fixtures; external Redis/PostgreSQL/Celery process requires deployment environment. No authentication or additional topology algorithms changed.
- Git: branch `codex/react-buck-workspace`; local commit only, no push performed. Generated caches, `node_modules`, `dist`, screenshots, and local databases remain untracked/excluded.

## 2026-09-15 - Add follow-up button action plan

- Purpose: define backend, worker, frontend, and test steps for Capacitor, Magnetics, Waveforms, and Efficiency Sweep buttons.
- Files: Plan/Active/button_actions_plan.md.
- Validation: reviewed against Tkinter BaseTopologyForm actions and existing PE-Claw pipeline modules.
- Branch/commit: codex/react-buck-workspace; not committed.

## 2026-09-15 - Implement follow-up action contracts (E0, local)

- Purpose: establish versioned contracts before adding Capacitor, Magnetics, Waveforms and Efficiency Sweep endpoints.
- Files: `src/pe_claw_web/schemas/actions.py`, schema/package exports, `tests/test_web_action_contracts.py`, `Plan/Active/button_actions_plan.md`.
- Behavior: four post-design actions, finite operating-point validation, action-specific option allowlist, structured DesignError responses, base-design dependencies, stage names and validated lifecycle transitions. Retry creates a new action; queue failure and result expiration have explicit transitions. Runtime enforcement remains future work.
- Plan: separate existing base-design creation from action requests; define envelope/path consistency and require a resumable hardware snapshot before E1 Pipeline integration.
- Validation: `python -m pytest -q tests/test_web_action_contracts.py tests/test_web_schemas.py` — 63 passed; `git diff --check` passed. No API/Worker/UI integration is claimed in E0.
- Git: `codex/react-buck-workspace`; implementation and this record committed together, no push requested/performed. E0 milestone remains unmarked pending push under repository rules.
- Backup: no backup or cleanup performed; existing `outputs/` results excluded from staging.


## 2026-09-15 - E1 Run Capacitor initial integration

- Added persisted `design_actions` storage, capacitor POST/status/result endpoints, Celery action worker, and a guarded React Run Capacitor button.
- Validation: backend action/schema tests 63 passed; `npm run build` passed; `git diff --check` passed.
- Scope: endpoint currently runs the existing Buck pipeline as the execution adapter and returns the capacitor report projection; dedicated capacitor snapshot restoration, artifact manifests, idempotency, and full UI result polling remain E1 follow-up work.
- Git: `codex/react-buck-workspace`, commit `a8cad44`, local only; `outputs/` remains untracked.

## 2026-09-15 - E2 Run Magnetics integration

- Added magnetic action routing through the action Worker with explicit magnetic pipeline enablement and `llc_search_mode` forwarding.
- Added `POST /api/v1/design-jobs/{job_id}/actions/magnetics` with idempotency and base-design dependency checks.
- Added React Run Magnetics submission and polling beside the Capacitor action.
- Validation: 63 backend action/schema tests passed; `npm run build` passed; `git diff --check` passed.
- Scope: magnetic adapter currently uses the existing report runner with magnetic stage enabled; resumable typed hardware snapshots and dedicated magnetic artifact formats remain follow-up work.

## 2026-09-15 - Fix legacy action database compatibility

- Added a SQLite compatibility migration for existing E1 databases missing `design_actions.idempotency_key`, preventing action creation/status lookups from failing after the E2 schema change.
- Validation: 63 action/schema tests passed; `git diff --check` passed.

## 2026-09-15 - Consolidate Web design execution plan

- Consolidated `Plan/Active/button_actions_plan.md` into `Plan/Active/plan.md`.
- Replaced independent Capacitor/Magnetics/Waveforms/Efficiency buttons with a unified complete-design execution plan F1–F5: one confirmed request, fixed stage order, shared progress, resumable snapshots and unified artifacts.
- Preserved E0–E2 implementation history as compatibility work; future frontend work follows the unified task flow.

## 2026-09-15 - F1 unified complete-design request contract

- Added `execution_profile=complete` and optional validated operating point to `DesignJobCreate`.
- Persisted execution configuration with jobs, including SQLite compatibility migration for existing databases.
- Operating point defaults remain a Worker concern; explicit points must stay within Vin range and use non-negative load ratio.
- Validation: 64 focused Web schema/action tests passed; `git diff --check` passed.

## 2026-09-15 - F2 unified complete-design Worker

- The standard design job now advances through validate, topology, devices, capacitor, magnetics, operating_point, loss, thermal, efficiency_sweep and finalize stages with persisted progress.
- Buck execution enables magnetic selection and waveform generation in the single job pipeline, preserving one job artifact directory and report.
- Efficiency sweep is explicitly reported unavailable when the current Buck runtime does not produce sweep data; no synthetic curve is emitted.
- Validation: Web API/frontend/schema tests 10 passed; `git diff --check` passed.
- Scope: operating-point refresh and fixed-hardware efficiency adapter remain follow-up work before claiming full F2 parity.

## 2026-09-15 - F2 fixed-hardware operating point and efficiency adapter

- Added a complete Buck adapter that runs the existing operating-point refresh against the selected report hardware, then invokes the fixed-hardware efficiency sweep pipeline.
- The unified Worker now passes the persisted operating point (or documented default), stores efficiency results in the same report and artifact flow, and preserves unavailable/blocked statuses from the real pipeline.
- Validation: Web API/schema tests 5 passed; `git diff --check` passed.

## 2026-09-15 - F3 unified frontend confirmation flow

- Removed independent Capacitor and Magnetics action buttons and polling code from the React workspace.
- Design submission now sends `execution_profile: complete` with a default midpoint Vin and full-load operating point; one task drives all result tabs.
- Added user-facing explanation of the fixed complete-design stage sequence.
- Validation: `npm run build` passed; `git diff --check` passed.

## 2026-09-15 - F4 unified report exports and artifact downloads

- Files: Web runner, jobs/exports.py and artifacts.py, download API, React results/files views, Web tests, frontend README and Plan/Active/plan.md.
- Complete-job reports now include real final-operating-point waveform samples and explicit efficiency availability/reason. Core calculation/report contracts and selection policies are unchanged.
- Generate public JSON, available stage CSV, waveform PNG and efficiency PNG from the same result. Only freshly produced allowlisted files enter the manifest; no recursive exposure of private Pipeline output. CSV retains units/source, waveform CSV uses unit-bearing channel names, plots require actual numeric samples/points.
- Manifest entries include media type, size, SHA-256, schema version, stage and job-scoped download URL. The JSON report lists other artifacts; its own checksum is held externally in the API manifest. Download resolution verifies job state, manifest membership, path boundary and file bytes. Existing result-json downloads remain compatible.
- React handles blocked/unavailable sections and warnings, previews generated plots, shows manifest metadata, and clears old job results during recovery. Mobile download buttons and checksums fit the viewport.
- Tests: `python -m pytest -q tests/test_web_frontend_contract.py tests/test_web_api.py tests/test_web_schemas.py --basetemp pytest_temp/f4-final`: 13 passed, 1 skipped (Windows symlink creation permission). Covers real Buck waveform samples, fixture-derived efficiency exports, byte/hash checks, tampering, expiry and cross-job lookup. Old Worker tests now mock the current complete runner and isolate broker probing instead of accidentally executing full magnetic selection.
- Frontend: `npm run build` passed; `npm test -- --workers=2`: 11 passed. Real Buck waveform export and mobile Files screenshot visually inspected. `git diff --check` passed.
- Limits: Browser task responses and Worker computation use fixtures for transport tests; separate Redis/PostgreSQL/Worker deployment and full magnetic design are not revalidated here. Per-user authorization and recovery remain later stages; job-path isolation is not user authentication.
- Git: codex/react-buck-workspace; implementation and documentation committed together locally, no push requested/performed. Generated outputs and validation evidence excluded. No backup or user-result cleanup performed.

## 2026-09-15 - F5 durable complete-job recovery and integration validation

- Purpose: make complete Buck jobs resumable across Worker/broker failure, migrate existing databases safely, and protect active results during retention cleanup.
- Files: complete adapter, checkpoint codec, SQLAlchemy models/store, Alembic env and 0002/0003 revisions, Worker/recovery maintenance loop, retry/partial-result API, React recovery controls, cleanup, Dockerfile/Compose, recovery scripts/tests and docs/web-recovery.md; Plan/Active/plan.md records remaining environment gates.
- Behavior: real stage callbacks replace premature progress labels. Persist typed report snapshots with input/code version and checksum after safe boundaries. Resume skips completed hardware selection; fixed-hardware refresh computes loss/thermal and the sweep. Each attempt has an isolated directory, atomic lease/heartbeat, fenced checkpoint writes/final publication and bounded automatic recovery. Failed jobs preserve partial results; manual retry resumes the original job, explicit restart clears an incompatible snapshot.
- Persistence: lazy runtime connection avoids import-time DB mutation. SQLite auto-upgrades through the same Alembic revisions used explicitly for PostgreSQL. Legacy job/action tables are adopted without dropping records. Unique input/client keys deduplicate concurrent requests; aliases cannot be reused for different inputs. Pre-ping and durable recovery support reconnect; Redis outage leaves queued work for the independent recovery loop.
- Cleanup: only terminal jobs past completion-based retention are expired; queued/running jobs, active compatibility actions and unknown folders remain. Row locks fence retry during deletion; expired payloads/checkpoints and dedup keys are cleared. No real user results were cleaned during this work.
- Unit/HTTP/database tests: python -m pytest -q tests/test_web_recovery.py tests/test_web_postgres_recovery.py tests/test_web_frontend_contract.py tests/test_web_schemas.py tests/test_web_api.py tests/test_web_persistence.py tests/test_web_action_contracts.py --basetemp pytest_temp/f5-review — 85 passed, 2 skipped (PostgreSQL test URL not configured; Windows symlink privilege). Tests cover legacy migration, concurrent uniqueness/claims, stale-worker fencing, injected database failure, snapshot tampering, no-selection resume, retry, partial results, cleanup and HTTP artifacts.
- Frontend: npm run build passed; npm test -- --workers=2 — 13 passed, including same-job checkpoint recovery and idempotent same-ID result reload.
- Real isolated integration: scripts/verify_web_recovery.py started Redis/API/Celery on test-only ports and SQLite. Job c683c8e0-5295-4b6d-ac7b-7a5ff0bb66ed was interrupted after capacitor, Redis restarted, and attempt 2 resumed successfully with unchanged selected-hardware digest. Real HTTP result/download hashes passed for 11 files, 1200 waveform samples and 20 finite efficiency points; duplicate delivery did not create attempt 3. Evidence: pytest_temp/recovery-smoke-6cf2ed84/evidence.json. Earlier process smoke also passed at recovery-smoke-69fdcf82. Test subprocesses were stopped; user services were not restarted.
- Limits: no Docker/PostgreSQL runtime available locally; official PostgreSQL binary endpoint probe timed out. Optional real PostgreSQL migration/pool-reconnect tests and Compose migration/recovery services are provided but not claimed executed. Full production deployment acceptance remains pending. Snapshots retain full reports (capacitor checkpoint approximately 35 MB); production storage/concurrency sizing and library-version pinning remain deployment considerations.
- Git: codex/react-buck-workspace; implementation and docs committed together locally; no push requested/performed. git diff --check passed. Existing outputs/ and test evidence excluded. No backup or production cleanup performed.

## 2026-09-15 - F5 real PostgreSQL acceptance and Docker environment gate

- Purpose/files: validate the remaining deployment contracts using scripts/verify_web_postgres_deployment.py, strengthened scripts/verify_web_recovery.py, expanded tests/test_web_postgres_recovery.py, and scripts/verify_web_docker_deployment.py; update jobs/store.py, docker-compose.web.yml, web/frontend/.dockerignore, recovery docs and the active plan.
- Real PostgreSQL 16.14 temporary cluster on a random loopback port with generated SCRAM credentials: 4 tests passed covering migration, terminated pooled connection/reconnect, concurrent deduplication/claims, stale lease fencing, client aliases and old managed/unmanaged job-table upgrades retaining successful results. No existing PostgreSQL service/database was touched. Installed the already-declared psycopg dependency locally.
- Found an actual outage defect: runtime PostgreSQL connections had no connect timeout and could stall recovery on network retries. Added a five-second libpq connect timeout while preserving pre-ping. The final stop/start test observed an outage error in 5.09 seconds and reconnected through the existing pool. Earlier failed attempts remain in pytest_temp as diagnostic evidence, not successful acceptance.
- Real HTTP/Redis/Celery/PostgreSQL recovery passed: initial broker outage retained a deduplicated queued job; the independent recovery process dispatched it. Worker was killed after capacitor; owned Redis and PostgreSQL were stopped/restarted; the recovery process republished and attempt 2 finished all stages with the same already-selected hardware digest. All 11 artifact downloads matched SHA-256; results contained 1200 waveform samples and 20 efficiency points. Late duplicate delivery did not create attempt 3.
- Evidence: pytest_temp/postgres-deployment-65b9fe78/evidence.json and pytest_temp/recovery-smoke-8864a620/evidence.json; job 1768513f-9196-4d73-b37e-8054585e1d43. All test subprocesses and the owned database cluster stopped afterward. User outputs and existing local services were preserved.
- Regression after the timeout fix: python -m pytest -q tests/test_web_recovery.py tests/test_web_frontend_contract.py tests/test_web_schemas.py tests/test_web_api.py tests/test_web_persistence.py tests/test_web_action_contracts.py --basetemp pytest_temp/f5-deployment-timeout-regression — 85 passed, 1 skipped (Windows symlink privilege). PostgreSQL's 4 tests were separately executed against the real cluster. React code did not change; browser tests were not repeated.
- Docker preflight: official Compose v5.5.1 standalone binary checksum verified; Compose configuration passed. Engine connection failed because docker_engine named pipe is absent. Current Windows 11 Home build 22621 is below current Docker documentation's 22631 requirement, virtualization platform is not running, and enabling system components needs administrator rights. No unsupported Docker install or OS reboot was attempted.
- Docker acceptance script prepares an isolated project/volumes/port and checks frontend/API, Worker/PostgreSQL/Redis recovery, artifact hashes and persistence across stack restart when an engine exists. Only preflight executed locally; evidence pytest_temp/pe-claw-f5-d3548325/evidence.json records blocked/container_acceptance=false. No image build or container acceptance is claimed.
- Compose allows PE_CLAW_WEB_PORT (default 5173); frontend .dockerignore prevents host Windows node_modules and local build/env files entering its build context. Deployment instructions document exact commands and remaining host prerequisites. F5 remains pending container runtime acceptance and remote delivery.
- Git: codex/react-buck-workspace, coherent local commit; no push requested/performed. git diff --check passed. Generated logs, downloaded tools, temporary databases, user outputs and prior test evidence excluded. No production cleanup or backup operation performed.

## 2026-09-15 - Replace Docker deployment gate with F5-W Windows native acceptance plan

- Updated Plan/Active/plan.md and docs/web-recovery.md for Windows-only deployment. F5-W covers native PostgreSQL, Redis/Memurai, NSSM/WinSW API/Worker/Recovery services, explicit Alembic migration, IIS URL Rewrite/ARR HTTPS proxy, permissions, backup/restore, service/machine restarts and full Buck integration evidence.
- Docker/WSL is optional development infrastructure and cannot satisfy F5-W acceptance. Existing Docker files remain available for Docker-capable hosts.
- F5-W is planned but not executed; it requires native Windows dependencies, IIS URL Rewrite/ARR and administrator rights for service registration and certificates.

## 2026-09-15 - F5-W Windows deployment assets and preflight

- Added `deployment/windows/` assets: native environment template, NSSM/WinSW service registration, IIS `web.config`, IIS setup helper, operator README and Windows acceptance preflight.
- Native Redis is present as an Automatic/Running Windows service. Frontend production build passed. PowerShell deployment files and IIS configuration were statically checked; no existing service or user output was modified.
- Existing isolated PostgreSQL/Redis/API/Worker recovery evidence remains valid for the runtime contract, including attempt-2 hardware-preserving recovery and artifact hashes.
- Full F5-W service registration, IIS/HTTPS proxy and machine-restart acceptance is pending because the current session lacks Administrator rights and IIS/URL Rewrite/ARR availability was not confirmed. No system feature, service, certificate or existing Redis configuration was changed.

## 2026-09-20 - Align local DC-AC event losses with remote completed baseline

- Request/baseline: align the local event switching-loss method with origin/master, verified at 646eb443dc7ad9cee927a7197a3e5a7967d0715b (26.09.08 DC-AC Completed). Historical merges had reintroduced a parallel NPC stress-array loss path and extra base losses that also changed the temperature supplied to event energy evaluation.
- Restored engines/devices/loss_evaluator.py, engines/devices/stress_adapter.py and the NPC waveform module to the baseline file contents. Restored run_device_pipeline.py context evaluation, parallel-current scaling and operating-point refresh functions. NPC, single-phase CCM/TCM and three-phase VSI use signed event current, gate-edge voltage, negative-current soft turn-on, SiC zero recovery energy and line-period energy averaging exactly as in the baseline.
- Restored the three DC-AC efficiency paths' excluded other_loss_w field to 0.0 without adding an Other breakdown component. This resolves the local merge's None-versus-zero contract mismatch; no auxiliary loss is added to the total. Other topology field behavior is preserved.
- Updated historical NPC tests to exercise the authoritative event API and assert the baseline's zero added deadtime and excluded auxiliary-loss contract. Added test_dc_ac_remote_event_loss_parity.py with frozen Git-source/function comparisons and runtime vendor energy, base-loss/temperature and waveform/event comparisons at light/full load, including single-phase TCM. These parity tests require the baseline Git object to be available.
- Validation: initial parity/event tests 18 passed. The seven-file DC-AC regression run completed with 84 passed and one VSI other_loss_w contract failure; the subsequent targeted check exposed the conflicting historical NPC None assertion. After restoring the remote field contract, the final parity/event, VSI sweep, NPC loss-model and TCM load-point suite passed all 25 tests in 108.74 s. XML evidence: pytest_temp/event-loss-regression.xml and pytest_temp/event-final.xml. No failures remain among the exercised cases after targeted reruns; the entire seven-file suite was not repeated. Python syntax checks and git diff --check passed. No Web or full-repository regression was run.
- Scope: this aligns the event-loss implementation for the same hardware and inputs, not the entire merged repository or all design-selection defaults. Existing NPC voltage/role audits and unrelated capacitor, magnetic and Web files remain. The restored NPC waveform also retains baseline nominal-bus and load-clamping behavior; this work does not claim new operating-boundary support. Generated outputs and test artifacts are excluded from the commit and were not deleted.
- Git: implementation, tests and this record form one commit on codex/align-dcac-event-loss-646eb44, pushed to the same origin branch. This branch descends from the existing local merges; origin/master is not updated. No backup or cleanup operation was performed.

## 2026-09-22 - LLC 波形工况轻量级修正计划

- 新增 Plan/Active/llc_waveform_operating_point_fix_plan.md，记录 Vout 输入被固定频率 LLC 波形计算忽略的根因，以及固定频率/目标 Vout 调频两种待确定的行为。
- 计划限定 GUI、LLC 波形及工况结果链，包含三个实施步骤、工况验证矩阵和拟执行命令；本次没有修改运行代码，未开始实施或运行实现测试。
- 文档验证：核对唯一目标路径 C:\Users\Lumia\Documents\PE_Claw\PE-Claw1.0、计划内容和 git diff --check。实施测试命令只列为计划，不记为通过。
- Git：计划和本条记录在 codex/llc-waveform-operating-point-plan 分支作为同一文档提交；未请求推送目标，未推送。保留工作区已有删除及未跟踪文件。未进行备份或清理操作。

## 2026-09-22 - LLC 波形工况修正步骤 1 基线

- 新增 scripts/build_llc_waveform_operating_point_baseline.py 及 Plan/Active/llc_waveform_operating_point_evidence/ 下生成 JSON 和核查记录，更新主计划。未修改 src 运行代码。
- 固化固定频率方向、负载电阻缩放定义、频率优先级、Vout 兼容行为及边界；6 桥型/114 直接场景/24 表单控制器绘图检查通过，完整数组证明 Vout 被忽略，而 Vin/负载/频率有效。
- SR 初次对象身份断言失败已定位为空 device 路径触发选型并更新审计 metadata/notes；改为严格检查电气参数及 llc_fha 不变并记录元数据变化，最终脚本重跑通过。此缺省路径问题及过时提示列入后续，不在本步骤修正。
- 验证：FHA 缓存与 LLC 既有边界定向测试 6 passed in 24.50s，无跳过；LLC 收集 141/714 项，不声称全量已运行。具体命令见主计划，JSON 保存完整数组散列及逐数组差值，XML 在本地 pytest_temp/llc-waveform-step1-tests.xml。git diff --check 通过。
- Git：本步骤在 codex/llc-waveform-operating-point-plan 提交，按用户要求推送 origin 同名分支；推送成功后另记完成回执。未执行步骤 2/3；用户原始工况参数未提供，使用默认重建案例。保留已有工作区删除及输出，未执行备份或清理。

### LLC 波形步骤 1 推送回执

- 基线、证据及计划提交 ead8279 已成功推送至 origin/codex/llc-waveform-operating-point-plan，包含此前计划提交 0e59ef6；主计划据此将步骤 1 标记完成。
- 此回执只更新计划状态和 ChangeLog，git diff --check 通过；随独立文档提交推送同一分支。步骤 2/3 未执行。

## 2026-09-22 - LLC 波形工况修正步骤 2

- LLC 二极管/SR 共用表单取消无效目标 Vout，新增实际 Vout/频率标签，输入变化及空报告清空旧值；waveform_view 标题显示实际值、频率及负载。两类 evaluator 区分设计覆盖和固定频率刷新，SR 旧 timing/loss 标签明确为设计点。
- 修复 SR stress 忽略当前波形及 LLC 损耗适配频率取候选设计值的问题。当前支路电流、电压、频率进入应力/损耗；设计选型保留原有覆盖电压和 SR 角点电流依据。LLC 空 device 报告不再隐式选型，缺少选型时明确跳过当前器件损耗。
- 固定频率公式、公共 OperatingPoint 和报告 schema 未变；更正越界诊断文字，新增 tests/test_llc_waveform_operating_point.py、使用说明及步骤 2 JSON/核查记录。更新基线脚本兼容取消 Vout 的表单，保留步骤 1 证据。
- 验证：新增定向测试 32 passed；最终 LLC 全量 173 passed / 573 deselected (160.99s)，无失败/跳过；共享报告/刷新/NPC/迁移定向 15 passed (104.94s)。6 桥型、114 直接场景与 24 次 GUI 数据链路检查通过，波形完整数组与原基线一致；图表预览目视检查通过，git diff --check 通过。命令/XML 本地路径见计划。
- 初次回归暴露三个旧效率测试替身缺少 npc_periodic_initial_current_a 关键字；仅对齐签名，未改生产效率扫描或原断言。新测试报告字段名错误已纠正；一次 Tk 初始化失败通过模块共用 Tk、销毁单个表单解决，最终 GUI 测试全部运行通过。未运行全仓库测试。
- Git：在 codex/llc-waveform-operating-point-plan 提交并按用户授权推送 origin 同名分支，成功后另记回执。步骤 3 尚未执行；保留无关工作区删除/未跟踪文件，未执行备份或清理。

### LLC 波形步骤 2 推送回执

- 实现、回归、说明及证据提交 85d1da8 已成功推送至 origin/codex/llc-waveform-operating-point-plan，主计划据此标记步骤 2 完成；步骤 3 未执行。
- 本回执仅更新计划和 ChangeLog，git diff --check 通过，随独立文档提交推送同一分支。

## 2026-09-22 - LLC 波形工况修正步骤 3 验收与归档

- 新增 scripts/verify_llc_waveform_gui.py，通过真实 MainWindow、Entry 编辑、ttk 按钮 invoke、TkAgg 及实际设计/器件/刷新管线验收。6 桥型、84 次波形回调（72 成功、12 预期非法输入拒绝）通过；完整数组、实际值、坐标、报告、应力及当前损耗一致，候选/已选器件不变，每种仅一次 Run Design。
- 验收发现默认 1400×860 窗口中 LLC 波形按钮位于 y=984 被截断。workspace.py 为 LLC 左侧表单增加纵向滚动；新增 GUI 回归，默认和最小 1240×760 尺寸均可操作。更新 docs/llc_waveform_operating_point.md；不更改计算公式和选型策略。
- 测试：布局定向 1 passed (5.96s)；全部 LLC 174 passed / 573 deselected (172.50s)；共享 GUI/结构化报告/DC-AC 刷新/NPC/迁移 21 passed (130.32s)，均无失败、错误或跳过。真实 Tk 图表额定/半载 PNG 已检查；完整命令、数值、边界和 JSON 见归档的 step3_findings.md、step3_gui_acceptance.json。
- 计划和证据移至 Plan/completed/llc_waveform_operating_point_fix_plan.md 及同级 evidence 目录，测试基线路径同步更新，步骤 1/2 JSON 原样保留。未宣称人工鼠标验收或用户未提供的原始项目验收；未运行全仓库测试，按钮验收不包含 Run Magnetics/Run Capacitor，其现有 LLC 测试纳入回归。
- Git：本步骤在 codex/llc-waveform-operating-point-plan 提交并按持续授权推送 origin 同名分支，推送成功后另记完成回执。只暂存本任务文件，保留用户已有 Web/deployment 删除及 outputs 等未跟踪内容；未执行备份或清理操作。
- 归档后路径验证：32 项工况定向测试再次全部通过 (43.50s)，无失败或跳过；原始步骤 1/2 文件散列未变，git diff --check 通过。

### LLC 波形步骤 3 推送回执

- 验收、滚动修正和归档提交 e955e2e 已成功推送至 origin/codex/llc-waveform-operating-point-plan；归档计划据此标记全部三步完成。
- 本回执只更新计划状态和 ChangeLog，git diff --check 通过；随独立文档提交推送同一分支。

## 2026-09-22 - 按用户要求将 LLC 波形改为目标电压自动调频

- 用户明确要求以 Vin、目标 Vout 和负载求频率，取代先前三步计划的固定频率 GUI 选择。共用 LLC/SR 表单恢复目标 Vout，保留实际输出/计算频率读数；图标题显示目标、实际值和频率。默认 400 V/48 V/满载求得 132.492085 kHz，360/420 V 对应 101.077769/148.075898 kHz，半载 134.107080 kHz。
- fha_design.py 复用原增益公式，按唯一增益峰值划分单调区间并二分求所有范围内的根，包含端点和切点；waveform.py 选择最高频率解并按求得频率生成波形。原设计覆盖扫描、谐振参数和选型依据不变。目标模式拒绝无解、非有限输入和零/负负载；主窗口错误路径清除旧结果显示，保留内部硬件供恢复。
- 显式 switching_frequency_hz 优先及无 Vout 的旧后端调用保持固定频率兼容；GUI 总是提供目标 Vout。负载仍为 Rnom/load_ratio，未改变功率定义。电容刷新读实际波形频率，效率扫描保留目标/显式频率。报告沿用 v1 目标/实际字段及单位，更新说明、字段字典和两类 evaluator。
- 新增 tests/test_llc_automatic_frequency.py，更新原工况测试及可复现脚本。定向 57 passed (65.53s)；全部 LLC 199 passed / 573 deselected (204.11s)；共享 GUI/报告/刷新/NPC/迁移 21 passed (139.27s)，均无失败、错误或跳过。真实 GUI 6 桥型、144 次波形回调通过（102 次成功、42 次预期拒绝与恢复）；114 个显式固定频率场景及 24 次表单链路通过。实际 Tk 图表额定/半载排版检查通过，git diff --check 通过。
- 验收、求解公式和 JSON 归档到 Plan/completed/llc_automatic_frequency_correction.md 及 llc_automatic_frequency_evidence/。旧计划新增后续修正链接，旧 JSON 原样保留。测试独立用复阻抗模型和增益方程多项式根校验，无需改写历史证据满足新契约。
- 限制：默认重建案例，无用户原始项目参数；程序化真实控件验收，未宣称人工鼠标验收；未运行全仓库测试或重做磁件损耗模型。求根精度不代表实物 FHA 精度或 ZVS 保证。
- Git：在 codex/llc-waveform-operating-point-plan 提交并按用户持续授权推送 origin 同名分支，成功后记录回执。保留用户已有 Web/deployment 删除及 outputs 等未跟踪文件；未备份或清理。

### LLC 自动调频推送回执

- 实现、回归与验收证据提交 54c6b99 已成功推送至 origin/codex/llc-waveform-operating-point-plan；自动调频修正计划据此标记完成。
- 本回执仅更新归档计划与 ChangeLog，git diff --check 通过，随独立文档提交推送同一分支。

## 2026-09-29 - GitHub Pages multi-case design gallery

- Purpose: replace the single 5 kW synchronous-Buck website example with seven current PE-Claw design cases covering AC-DC, DC-AC and DC-DC converters.
- Files: updated `docs/index.html`, `docs/static/css/style.css` and `docs/static/js/main.js`; added 34 curated result images under `docs/assets/images/cases/` without modifying or deleting the source artifacts in `outputs/`.
- Behavior: the Design Cases section now provides accessible tabs for Three-Level TZCM, Flyback, LLC, Three-Phase Two-Level VSI, Three-Phase Three-Level NPC, Boost PFC and Totem-Pole PFC. Each case presents the GUI-input/waveform image first, followed by capacitor Pareto, magnetic Pareto, efficiency and volume results. Flyback intentionally omits the magnetic Pareto card and contains four images, per the current presentation requirement.
- Presentation notes: the page labels the three-phase three-level case as NPC rather than T-type; it records current artifact boundaries for the TZCM load sweep, Flyback magnetic gallery, LLC volume scope and Boost-PFC volume scope. Desktop uses a featured full-width GUI image and two-column result cards; narrow screens use a two-column case selector and single-column figures without horizontal overflow.
- Validation: UTF-8 HTML audit passed with seven tabs, seven panels, 34 case figures, expected per-case counts and zero missing local assets or duplicate IDs. `node --check docs/static/js/main.js` passed. Chrome verification exercised all seven tabs, confirmed exactly one visible/selected panel, loaded all four Flyback images, found no Flyback magnetic caption, opened/closed the image lightbox, found no console errors, and verified the 375 px viewport has no horizontal overflow.
- Git/publication: prepared on feature branch `codex/multi-case-design-gallery-20260929` for deliberate merge to `master`, the configured GitHub Pages source (`/docs`). Exact publication commits and live-build verification are reported in the task completion response. No user outputs were deleted, and no backup operation was required for this documentation-only change.

## 2026-09-29 - Remove release-boundary website copy

- Removed the `Current release boundary` notice and its AI/future-product statement from `docs/index.html` at the user's request. No engineering behavior, design-case content or image assets changed.
- Validation: confirmed the removed heading and sentence no longer occur in the page source. Publication uses a dedicated feature branch merged deliberately into `master`; no user outputs were modified or deleted.

## 2026-09-30 - Add NTU LEAP laboratory identity to the homepage

- Added a first-screen laboratory affiliation card to the PE-Claw hero using the official LEAP logo and the laboratory information published at `https://ntu-leap.github.io/`: Laboratory for Electrification & Advanced Power Conversion, School of Electrical and Electronic Engineering, Nanyang Technological University, Singapore.
- Added the official logo as `docs/assets/images/leap-logo.png` and linked the complete card to the NTU LEAP website. The asset is stored locally so the PE-Claw homepage does not depend on cross-site image loading.
- Updated `docs/index.html` and `docs/static/css/style.css` only; design calculations, Design Case content and existing images are unchanged.
- Validation: HTML audit confirmed one accessible affiliation link with the official URL and local logo. Browser checks confirmed the 768×225 logo loads, the card is visible in the first viewport on desktop and 375 px mobile layouts, and neither layout has horizontal overflow or console errors.
- Git/publication: prepared on a dedicated feature branch for deliberate merge into `master`, the configured GitHub Pages source. No user outputs were modified or deleted, and no backup operation was required for this documentation-only change.

## 2026-09-30 - Consolidate website typography scale

- Standardized `docs/static/css/style.css` around one existing system sans-serif family and a compact shared type scale for small labels, metadata, body text, lead text, card headings, section headings and display text.
- Reduced the homepage hero maximum from 5.15 rem to 3.8 rem, reduced section/display extremes, and mapped previously scattered 0.70–1.45 rem values onto reusable CSS variables. Icon-only sizes remain independent.
- Page wording, HTML structure, images, links, Design Case data and JavaScript behavior are unchanged.
- Validation: computed-style checks confirmed the representative page text now resolves to eight rendered sizes from 13.12 px through 56.32 px at the desktop test viewport, versus the previous scattered range. Desktop and 375 px mobile browser checks found no horizontal overflow or console errors; homepage and Design Case layouts were visually inspected.
- Git/publication: prepared on a dedicated feature branch for deliberate merge into `master`, the configured GitHub Pages source. No user outputs were modified or deleted, and no backup operation was required for this CSS-only presentation change.

## 2026-10-13 - Inventory the Tkinter-to-pipeline contract for Web migration

- Purpose: document the current desktop GUI input, validation, pipeline, dependency, report, and reuse boundaries before further Web migration work.
- Files: completed `docs/web-pipeline-inventory.md`; no production formulas, units, status meanings, selection policies, generated evidence, or runtime outputs changed.
- Behavior documented: all 19 registered topology IDs and form classes; GUI navigation and result tabs; every registered GUI design field with type, unit, default and schema-backed bounds/choices; operating-point inputs; staged Run Design/Capacitor/Magnetics/Waveforms/Efficiency call chains; result dependencies; `DesignReport` and structured-output entry points; and the boundary between Tkinter-only code and reusable pure Python modules.
- Validation: registry audit found 19 definitions and 243 topology/`get_design_fields()` occurrences with zero missing IDs/keys; an independent AST audit found 179 literal `TopologyField` declarations (59 unique keys) with zero missing keys in the document. GUI bootstrap, structured-output and Web-schema tests passed (`10 passed in 9.86s`); source-independent topology registry/router/input-contract tests passed (`3 passed, 18 deselected in 3.09s`). The full topology-contract invocation additionally exposed 18 environment/data failures because its configured external migration-source request directories are absent from this checkout; these failures were not hidden or reclassified. `git diff --check` passed before the final commit.
- Git/backup: prepared on branch `Development-of-Web` for a coherent documentation commit. No push was requested, and no backup or cleanup operation was required.

## 2026-10-15 - Freeze the versioned Pydantic Web contract (Step 5)

- Purpose: complete Web migration Step 5 by defining the stable request, job, result, error, operating-point, and artifact-manifest boundary before further FastAPI expansion.
- Files: expanded `src/pe_claw_web/schemas/design.py` and public exports; reused the typed operating-point request from the action contract; adapted Buck runners, durable job storage, artifact publication, and the synchronous Buck route; added `docs/web-api-v1-contract.md`, the directly executable `docs/web-api-v1-buck-request.json`, and contract/HTTP regression coverage.
- Behavior: all named public contracts carry schema version `1.0`; Buck inputs expose explicit unit metadata, positive ranges, `vin_max >= vin_min`, and `vout < vin_min`; topology, semiconductor selections, temperatures, client identifiers, filenames, hashes, and download URLs are constrained. Unknown request fields—including paths, module names, expressions, and internal-object placeholders—are rejected. Artifacts are validated as `ArtifactManifestEntry` objects before publication, while the core pipeline continues to receive only its existing allowlisted raw fields.
- API: retained `GET /api/v1/health`, `GET /api/v1/topologies`, and `POST /api/v1/design/buck`; the Buck route now declares `DesignResultResponse`. The documented Buck JSON example is submitted directly by the real HTTP pipeline test. Missing fields and unsupported topologies retain field-level FastAPI validation locations.
- Validation: focused schema/HTTP suite passed `21 passed, 1 skipped in 11.92s`; the real Buck synchronous HTTP case separately passed in `24.36s`; all Python Web modules passed `92 passed, 5 skipped in 12.81s`. Skips were environment-specific: one Windows symlink test requires Developer Mode and four PostgreSQL checks require `PE_CLAW_TEST_POSTGRES_URL`. The earlier system Python lacked pytest; dependencies were installed into the repository `.venv`. AnyIO thread helpers cannot run inside the managed Windows sandbox, so FastAPI tests were run with the approved out-of-sandbox test command. No formula, unit conversion, topology algorithm, report-field meaning, or selection policy changed.
- Git/backup: retained as uncommitted work on `Development-of-Web` pending explicit user approval for any future commit or push. No backup was required and no user-generated output was deleted.

## 2026-10-15 - Implement the synchronous FastAPI Buck route (Step 6 / Phase 3)

- Purpose: complete the first executable Web migration slice with one versioned Buck request, one synchronous core-pipeline calculation, and one structured JSON response while proving parity with the desktop GUI `Run Design` path.
- Files: aligned `src/pe_claw_web/api/runner.py` with the GUI stage gates; added the synchronous route error boundary in `src/pe_claw_web/api/main.py`; expanded `tests/test_web_frontend_contract.py`; added `scripts/compare_sync_buck_gui_api.py` and `docs/web-sync-buck-api.md`.
- Behavior: `POST /api/v1/design/buck` now runs with capacitor and magnetic design disabled just like the GUI `Run Design` action, while preserving the core formulas, units, selection logic, and structured report. Internal synchronous-run files use an automatically removed temporary directory. Unexpected pipeline failures return HTTP 500 as a versioned, correlation-tagged `DesignError` without exposing exception text, traceback, source paths, environment values, or input dumps; validation failures remain field-level HTTP 422 responses.
- Parity evidence: the independent script exercised `RunDesignController.run_active_topology` and the actual in-process HTTP endpoint from `docs/web-api-v1-buck-request.json`, compared the complete structured report with `1e-12` absolute/relative numeric tolerances and exact nonnumeric equality, and passed with 184 leaves compared and zero differences. The script left no Step 6 directories under `outputs/`.
- Validation: focused success/validation/failure HTTP coverage passed `3 passed, 9 deselected in 7.22s`; the full Python Web suite passed `93 passed, 5 skipped in 9.03s`. Skips remain environment-specific: one Windows symlink test requires Developer Mode and four PostgreSQL tests require `PE_CLAW_TEST_POSTGRES_URL`. FastAPI tests ran outside the managed Windows sandbox because AnyIO thread startup hangs inside it. Final diff/status checks are recorded in the task completion response.
- Git/backup: retained as uncommitted work on `Development-of-Web` because the user requires separate explicit approval before any commit, push, or merge. No backup was required. Two task-generated Buck directories from the initial parity probe and the Web suite's ten files under its newly created `outputs/web_jobs/` were inspected and removed; no pre-existing or user-generated output was deleted.

## 2026-10-16 - Validate persistent design jobs (Step 7 / Phase 4)

- Purpose: complete the persistence-stage acceptance gate for durable design requests, task state, result references, SQLite development storage, Alembic upgrades, and create/query/result HTTP behavior before treating queue execution as the next-stage concern.
- Files: expanded `tests/test_web_persistence.py`, added `docs/web-persistence.md`, and recorded this ChangeLog entry. The existing `design_jobs` ORM, `JobStore`, SQLite initialization, Alembic revisions `0001` through `0003`, and job HTTP routes already met the production behavior, so no formula, Pipeline, schema meaning, ORM, migration history, or API implementation was changed.
- Persistence evidence: two identical-shape requests received distinct UUIDs; `queued → running → succeeded` and `queued → running → failed` were persisted; a separate Python process reopened the same SQLite database and read both terminal states and the structured result. Repeated `upgrade head` calls retained the existing row and revision, while the existing legacy-adoption test proved a pre-Alembic row survives migration. HTTP POST/GET/result checks proved repeated queries neither execute the synchronous design path nor enqueue another task.
- Documentation: recorded the `design_jobs` fields, state ownership, result URL behavior, local SQLite URL, Alembic command/revisions, repeatability and rollback policy, Stage 4 endpoints, and the boundary between persistence acceptance and later real Redis/Celery/PostgreSQL validation.
- Validation: focused Stage 4 persistence and legacy-migration checks passed `5 passed in 5.30s`; the final Python Web regression suite passed `96 passed, 5 skipped in 9.15s`. Skips remain environment-specific: one Windows symlink test requires Developer Mode and four PostgreSQL tests require `PE_CLAW_TEST_POSTGRES_URL`. FastAPI/cross-process tests ran outside the managed Windows sandbox. `git diff --check` and final status are recorded in the task completion response.
- Git/backup: retained as uncommitted work on `Development-of-Web` because commit, push, and merge require separate explicit user approval. No backup was required. The newly generated `outputs/web_jobs/` test directory (10 files, 24,514 bytes) and Step 7 pytest temporary directories were inspected and removed; the two pre-existing `outputs/20261012_*` directories and all other user output were preserved.

## 2026-10-16 - Harden Redis/Celery asynchronous jobs (Step 8 / Phase 5)

- Purpose: complete the asynchronous-job implementation around the durable Stage 4 store, including fast HTTP 202 submission, Redis outage behavior, idempotent republishing, controlled Worker concurrency, real Buck task execution, polling, and structured task failures.
- Files: updated `src/pe_claw_web/api/main.py`, `src/pe_claw_web/jobs/store.py`, `src/pe_claw_web/jobs/exports.py`, `src/pe_claw_web/workers/celery_app.py`, and `scripts/verify_web_recovery.py`; added `tests/test_web_celery.py` and `docs/web-celery.md`.
- Behavior: a first broker failure now returns a versioned `QUEUE_UNAVAILABLE` `DesignError` whose correlation ID is the durable job ID. Resubmitting the identical request after Redis recovers republishes that same queued job and clears its queue error; later duplicates do not publish another task. The atomic database claim remains the concurrent-execution fence. Celery continues to accept JSON only, prefetches one task, and now defaults `PE_CLAW_WORKER_CONCURRENCY` to one with positive-integer validation. Windows instructions explicitly use `--pool=solo --concurrency=1`.
- Real-Worker repair: the new non-mocked Worker test exposed efficiency-sweep tuple metadata that violated `DesignResultResponse` JSON validation. The Web export boundary now converts nested tuples to JSON lists without changing GUI models, formulas, units, loss composition, or report meanings. The complete Buck Worker then reached `succeeded`, persisted the structured result, and published artifacts.
- Validation: the Stage 5 suite passed `6 passed in 69.80s`, including real complete-Buck task execution, API 202/polling, outage/retry idempotency, JSON-only Celery configuration, controlled concurrency, and sanitized Worker failure. The final Python Web regression passed `100 passed, 5 skipped in 68.08s`. Skips remain one Windows symlink test requiring Developer Mode and four PostgreSQL tests requiring `PE_CLAW_TEST_POSTGRES_URL`. `scripts/verify_web_recovery.py --help` passed after its queue-outage scenario was updated.
- Environment limitation: a real Redis/API/Celery process-boundary smoke was not run. No native Redis or Memurai executable was present, the Docker CLI had no running engine, and WSL access was denied. Mocked broker tests and direct Celery task execution are not reported as real Redis acceptance; the exact isolated smoke command is documented for a host with Redis.
- Git/backup: retained as uncommitted Step 8 work on `Development-of-Web`; local HEAD is the existing unpushed Step 7 commit and commit, push, and merge still require separate explicit user approval. No backup was required. The newly generated `outputs/web_jobs/` directory (5 test files, 12,257 bytes) and Step 8 pytest temporary directories were inspected and removed; the two pre-existing `outputs/20261012_*` directories and all other user output were preserved.

## 2026-10-17 - Implement the complete sequential Worker (Step 9 / Phase 6)

- Purpose: replace the dependent complete-design operations with one truthfully tracked Worker sequence: `validate → topology → devices → capacitor → magnetics → operating_point → loss → thermal → efficiency_sweep → report → finalize`.
- Files: split explicit Web loss/thermal orchestration in `src/pe_claw_web/api/complete.py` while retaining the desktop refresh default in `src/pe_claw_gui/pipeline/run_operating_point_refresh.py`; added a shared fixed-stage definition and expanded Worker/store/schema stage tracking; added `tests/test_web_complete_worker.py`; updated recovery and API-contract documentation; added `docs/web-complete-worker.md`.
- Behavior: capacitor and magnetic selection remain single-pass. Operating point, loss, thermal, geometry, and efficiency reuse the selected report hardware. Every stage records running and terminal state, local progress, warnings, sanitized error, and timestamps. A failed active stage marks pending successors blocked. Atomic claims and lease fencing continue to reject duplicate concurrent execution, and finalization publishes one unified result.
- Compatibility: `DesignJobResponse.stages` remains a simple status map; the additive `stage_details` field carries typed details. Existing string-only `stages_json` rows are normalized when read. The desktop operating-point path still refreshes loss and thermal by default; only the complete Web adapter requests explicit staging.
- Validation: focused stage/schema/recovery tests passed `15 passed in 5.57s`; the real complete Buck Worker plus desktop operating-point compatibility tests passed `38 passed in 118.23s`; the full Web regression passed `102 passed, 5 skipped in 74.78s`. Skips were the existing Windows symlink limitation and four tests requiring `PE_CLAW_TEST_POSTGRES_URL`. Final contract rechecks, diff checks, and workspace cleanup are recorded in the task completion response.
- Git/backup: changes remain uncommitted on `Development-of-Web`; commit, push, and merge require separate explicit user approval. No backup was required and no pre-existing user output was modified.

## 2026-10-19 - Complete the React core design flow (Step 10 / Phase 7)

- Purpose: let a browser user complete the Web-enabled Buck design journey without launching the Tkinter `.bat`, while keeping API schemas and the complete Worker authoritative.
- Files: updated `web/frontend/src/App.tsx`, `api.ts`, and `style.css`; expanded `web/frontend/tests/workspace.spec.ts`; repaired and security-refreshed `package-lock.json`; updated the frontend README; added `docs/web-react-workspace.md`.
- Behavior: Categories and Topologies lead to the API-driven seven-field Buck form, API-aligned local validation, a separate value/unit/operating-point confirmation view, and one “确认并运行完整设计” submission control. A synchronous client lock prevents duplicate clicks. Job ID recovery now works through both localStorage and `?job=` URL state without resubmission. The task view renders Step 9 stage details, warnings, public errors and retry behavior; unified results and downloads retain their existing structured-report boundary.
- State/security: localStorage contains only the job ID and string-valued draft. No `DesignReport`, hardware object, path, Python type, expression or callable is saved in browser state. The API client now displays top-level versioned `DesignError.message` as well as FastAPI field errors. The existing lock file had three empty Rollup platform entries that npm 11 could not parse; npm regenerated their pinned `4.63.3` metadata without changing declared dependency ranges. The vulnerable transitive development dependency `source-map-js` was updated from `1.2.1` to compatible patch `1.2.2`, after which `npm audit` reported zero vulnerabilities.
- Validation: `npm run build` passed TypeScript checking and the production Vite build; Playwright passed `15 passed` in real Chromium, including double-click fencing, confirmation-before-submit, URL reload recovery, service failures, stage details, desktop output and 390 px confirmation/results layouts with no horizontal overflow. The desktop result, mobile confirmation, and mobile files screenshots were visually inspected. Backend schema/catalog/HTTP regression passed `22 passed, 1 skipped in 20.71s`; the skip is the existing Windows symlink limitation. `npm audit` reported zero vulnerabilities after the patch update, and `git diff --check` passed.
- Git/backup: changes remain uncommitted on `Development-of-Web`; commit, push, and merge require separate explicit user approval. No backup was required and no user output was changed.

## 2026-10-19 - Validate durable checkpoint recovery and cleanup (Step 12 / Phase 9)

- Purpose: complete the recovery-stage contract for versioned checkpoints, Worker lease fencing and heartbeats, stale-job requeue, explicit retry/restart, terminal artifact retention, and SQLite/PostgreSQL migrations after the Step 10 and Step 11 changes.
- Existing implementation: the versioned JSON checkpoint codec, fixed-hardware resume path, attempt-scoped Worker output, lease-token writes, heartbeat recovery, independent durable-job republisher, retry API, terminal cleanup, and Alembic revisions `0001` through `0003` already existed in the current branch history and remained compatible with the current complete Worker.
- Behavior clarified: an incompatible checkpoint now reports that the same job must be explicitly restarted from the beginning instead of incorrectly instructing the user to create a different design. Ordinary resume remains rejected; only `POST /api/v1/design-jobs/{job_id}/retry?restart=true` clears the incompatible checkpoint, partial result, stage state, and progress before requeueing.
- Coverage added: proved the incompatible-checkpoint failure is sanitized and non-retryable as a resume, proved an explicit restart preserves the job identity while clearing stale recovery state, and proved retention cleanup protects a terminal job while it has a queued/running compatibility action and expires it only after that action becomes terminal. Corrected `outputs/.gitignore` so newly generated runtime results remain local and cannot be accidentally staged by routine Git operations.
- Validation: focused checkpoint/retry/cleanup/Worker regression passed `14 passed in 4.96s`; the complete Python Web regression passed `104 passed, 5 skipped in 71.85s`. The skips are one Windows symlink test requiring Developer Mode and four isolated PostgreSQL tests requiring `PE_CLAW_TEST_POSTGRES_URL`.
- Environment boundary: this host has no Redis/Memurai executable or PostgreSQL binaries/configured test URL, and its installed Docker CLI cannot reach a running engine. Therefore the repository's isolated real Redis/PostgreSQL recovery scripts remain the required deployment-host acceptance and are not represented as passed by the local deterministic tests.
- Git/backup: changes remain uncommitted on `Development-of-Web`; commit, push, and merge require separate explicit user approval. Step 11 commit `13313a1` already contains one generated `outputs/web_jobs` result set; it was not rewritten or removed because changing that user-created commit requires separate authorization. No backup was required and no user-generated output was modified or deleted.

## 2026-10-19 - Prepare Windows-native deployment and recovery acceptance (Step 13 / Phase 10)

- Purpose: complete the repository deliverables for native Windows deployment of the React frontend, FastAPI, Celery Worker, independent Recovery loop, PostgreSQL, Redis/Memurai and IIS without treating configuration files as proof of a live deployment.
- Files: hardened the Git-ignored environment template and ignore rules; added dependency/TLS preflight and verified PostgreSQL backup scripts; expanded NSSM service registration, IIS/HTTPS configuration and `web.config`; replaced the basic health probe with a controlled restart/recovery acceptance script; added the selected-hardware checkpoint evidence helper and Windows deployment contract tests; updated both deployment plans and the operator guide.
- Behavior: preflight records executable paths/versions and blocks on missing administrator access, production connection schemes, isolated artifact storage, frontend build, NSSM/PostgreSQL/Redis tooling, IIS Rewrite/ARR and a LocalMachine certificate. API, Worker and Recovery use the same accepted Python executable, checkout, environment and automatic restart policy. IIS serves only `dist`, proxies `/api`, redirects HTTPS, limits requests, adds security headers and rejects source, library, configuration, database and output paths. PostgreSQL backups use custom format plus `pg_restore --list`, byte size and SHA-256 without accepting a password parameter.
- Recovery acceptance: the administrator-only exercise submits a real complete Buck job, stops the Worker at the capacitor checkpoint, restarts the named PostgreSQL and Redis services, waits beyond the lease, restores Recovery/API/Worker/IIS, requires exactly two stable attempts, compares the topology/device/capacitor digest at the same recovery boundary, and verifies job-scoped artifact sizes and hashes. It also checks automatic startup, one code revision/configuration, frontend/API proxying, internal-path denial and logs for configured URL passwords or full Python tracebacks. Evidence contains types, IDs, statuses and hashes rather than secrets.
- Validation: all scripts passed Windows PowerShell 5.1 AST parsing and `web.config` passed XML parsing; focused deployment contracts passed `8 passed`; `npm ci` and `npm run build` succeeded with zero audit vulnerabilities; the final Python Web/deployment regression passed `112 passed, 5 skipped in 73.89s`. The skips remain one Windows symlink case requiring Developer Mode and four isolated PostgreSQL cases requiring `PE_CLAW_TEST_POSTGRES_URL`.
- Environment gate: the final real preflight returned `blocked`. This host lacks administrator access, NSSM, PostgreSQL tools, Redis/Memurai, IIS/Rewrite/ARR, a LocalMachine certificate and the populated Git-ignored production environment file. The frontend build check passed. Therefore the Step 13 repository outputs are complete, while D1-D6 service registration, HTTPS and restart evidence must still run on an isolated equipped Windows target and are not reported as passed.
- Git/backup: changes remain uncommitted on `Development-of-Web`; commit, push and merge require separate explicit user approval. Generated `node_modules` and `dist` remain ignored. Three full-regression jobs added 15 ignored files (36,771 bytes) under `outputs/web_jobs/`; they were not staged or deleted because repository rules require explicit confirmation before removing design results. The four pre-existing Web-job directories and all other `outputs/` content were preserved. No backup was required.

## 2026-10-19 - Prepare final Web release and code-protection boundary (Step 15 / Phase 12)

- Purpose: add a verifiable release handoff, paired database/artifact backup procedure, explicit start/stop/upgrade/rollback operations, security scan record and final acceptance accounting without representing this development host as a production Windows deployment.
- Files: added `scripts/build_web_release.py`, `deployment/windows/backup-artifacts.ps1`, `tests/test_web_release_contract.py`, `docs/web-security-scan-report.md` and `docs/web-final-acceptance-report.md`; updated the Windows guide, release runbook, release-output ignore rules and Python dependency security floor.
- Release behavior: the builder refuses a dirty final release, emits separately classified server and public-frontend ZIPs, embeds file manifests, records archive SHA-256 values and rejects secrets, runtime outputs, Git metadata, traversal, source maps and server-side files from the public archive. The server package retains Python and frontend build sources only for a controlled backend. The generated uncommitted candidate is based on `e8bdd2f`: server 13,407,230 bytes / SHA-256 `9de183c05e00184cd4019b95ff6a71c6b9f33932576af40b51496c5e452192cf`; frontend 84,064 bytes / SHA-256 `d44080e839fa19bbda3cedfdccebdafcccaec8acc94f472d24e4d5ae39567d75`.
- Backup/operations: artifact backup now refuses checkout-local storage and links, verifies ZIP entries, preserves the source and emits per-file plus archive hashes. It is paired with the existing verified PostgreSQL dump. The runbook defines service order, clean versioned upgrades, old-job restore verification and non-destructive rollback using matched database/artifact/code revisions.
- Security: the first Python dependency audit found `PYSEC-2026-4024` and `PYSEC-2026-4025` in AnyIO 4.9.0. `pyproject.toml` now requires `anyio>=4.14.2,<5`; the test environment used 4.15.1 and the repeat audit found no known vulnerabilities. `npm audit` reported zero vulnerabilities. Bandit scanned 2,253 Web/release lines with zero medium/high findings and three reviewed low findings for fixed-argv Git subprocess use. The documentation states that server-only source reduces client leakage but cannot promise absolute irreversibility or security.
- Validation: frontend production build passed; PowerShell AST parse and a real temporary artifact ZIP/hash/source-preservation round trip passed; focused security/deployment/release tests passed `20 passed`; complete Web/Windows regression passed `124 passed, 5 skipped`; `pip check` passed. Skips remain one Windows symlink capability case and four tests requiring `PE_CLAW_TEST_POSTGRES_URL`. A supplemental repository-wide run was stopped at 8% because it projected to take several hours; it emitted the same six pre-existing AC-DC CSV `artifact_paths` contract failures recorded before Step 15, and no Step 15 test failed.
- Environment gate: final new-machine IIS/HTTPS/PostgreSQL/Redis, backup/restore, firewall, certificate, ACL and restart evidence remains `blocked` until run on an equipped isolated Windows target. The current archives are deliberately marked `candidate`; after an approved commit they must be rebuilt from the clean committed revision before production use.
- Git/backup: changes remain uncommitted on `Development-of-Web`; the branch was already one commit ahead of origin at `e8bdd2f`. Commit, push and merge were not performed because they require the user's separate explicit approval. No production database or artifact backup was created on this development host, and no user output was deleted. Regression execution expanded ignored `outputs/web_jobs/` from 1 directory at turn start to 12 directories / 60 files / 147,084 bytes; these generated results were preserved because cleanup requires explicit user confirmation.

## 2026-10-22 - Add switchable Chinese and English Web interfaces

- Purpose/files: localize the Web UI through new `web/frontend/src/i18n.tsx`, `messages.ts` and `catalogMessages.ts`; update `App.tsx`, `Results.tsx`, `style.css`, `tests/workspace.spec.ts` and the frontend README.
- Behavior: default to Chinese and allow immediate Chinese/English switching on the login page and authenticated header, including mobile. Persist the preference separately from design drafts, synchronize same-origin tabs, and support switching when browser storage is unavailable. Cover navigation, all 19 topology names and their form labels/options, confirmation, job and stage status, result controls, downloads, account settings and user administration. Document the administrator entry point.
- Contract: switching preserves draft values, confirmation, active jobs, result tabs and filters without submitting calculations. API identifiers, option values, numeric results, units, device names, report paths/provenance and downloaded file content remain unchanged. Unknown backend free-text warnings retain their original text.
- Validation: `npm.cmd run build` passed (TypeScript and Vite). All 32 Playwright tests passed in 12.7 seconds, including eight added language/preference/mobile cases; Chinese and English mobile screenshots were visually checked. The normal Playwright command completed all assertions but hung during managed server shutdown on Windows; the final successful run used the same suite with independently started test servers and a temporary configuration disabling only Playwright's server lifecycle (`npm.cmd test -- --config .playwright-i18n.config.ts --workers=4`, exit 0). Temporary configuration and migration helpers were removed afterward. `git diff --check` passed.
- Environment limitation: Python backend contract validation (`python -B -m pytest -q tests/test_web_frontend_contract.py --basetemp .pytest-tmp-i18n-contract`) could not start: the existing virtual environment references an unavailable Python installation, and the available bundled Python has no pytest. This is not recorded as a passed or skipped test. No backend calculation or report contract was changed.
- Git/backup: changes remain uncommitted on `Development-of-Web`, based on `9493dd1`. Staging failed because `.git/index.lock` could not be created under the filesystem permissions; the requested escalation was not executed because the automatic approval service returned HTTP 404 (no available model channel). No remote push or merge was requested. No backup archive was created and no user outputs or migration evidence were removed.

## 2026-10-22 - Recover transient complete-design submission failures

- Purpose/files: fix intermittent Run Design transport failures in `web/frontend/src/api.ts` and `App.tsx`; add a bilingual timeout message in `messages.ts`, regression coverage in `tests/api.spec.ts` and `tests/workspace.spec.ts`, and submission recovery documentation in the frontend README. Preserve the preceding uncommitted Chinese/English UI work.
- Diagnosis: the shared client previously aborted all requests after 15 seconds, reported timeouts as service disconnections, and did not recover a lost submission response. Controlled browser reproductions failed against the old code for both an initial connection reset and a successful response arriving after 16 seconds. The store permits a SQLite write-lock wait of 30 seconds, longer than the old frontend deadline. No server log establishes whether the user's specific incident was a timeout or a real connection loss.
- Behavior: complete-design creation now allows 45 seconds per attempt and retries once after 500 ms only for transport failures, timeouts, and gateway 502/504. It reuses the exact serialized payload and existing backend input deduplication, retaining the submission lock throughout recovery. A persistent error preserves confirmation inputs for manual retry. Successful-response body transport failures are handled as well as failures before headers; timeout and connection failures have distinct Chinese/English messages. Authentication, validation, quota, queue 503, other HTTP errors, malformed successful JSON and unrelated mutations are not automatically retried. Calculations, API payload fields, task identities and engineering data are unchanged.
- Validation: both targeted pre-fix regression cases failed as expected. After the fix, five submission browser cases passed, six API transport/error cases passed, and the complete Chromium suite passed `43 passed (25.6s)`. `npm.cmd run build` passed TypeScript checking and the production build. Tests include slow responses, identical retry payloads, disabled submission during recovery, bounded failures/manual recovery, mid-body disconnects, timeouts before headers/during body, caller cancellation and explicit non-retryable errors. The full suite used independently started test servers with `npm.cmd test -- --config .playwright-recovery.config.ts --workers=4` to avoid the previously observed Windows managed-server teardown hang; the temporary configuration was removed afterward. `git diff --check` passed.
- Environment/Git: existing Python backend idempotency tests could not be rerun: the virtual environment cannot launch its interpreter and direct installed-Python execution was denied. Escalation for interpreter validation was not executed because automatic approval review returned HTTP 404 (no available model channel); no backend test pass or skip is claimed. Changes remain uncommitted on `Development-of-Web`, based on `9493dd1`; the earlier `.git/index.lock` permissions and approval-service failure remain unresolved. No push was requested. No backup, user-output cleanup or migration-evidence change was performed.

## 2026-10-22 - Display Web timestamps in the viewer's detected local time zone

- Purpose/files: correct historical job times and unify user/admin timestamp display with new `web/frontend/src/dateTime.ts`; update `App.tsx`, `messages.ts`, the frontend README and new `tests/timezone.spec.ts`. Preserve the existing uncommitted language and submission-recovery changes.
- Diagnosis: jobs, users and audit events are written in UTC, but SQLite round-trips omit timezone information. The browser previously parsed these naive timestamps as local time. A read-only database query returned `2026-10-22 04:44:53.391495` and `2026-10-22 02:01:14.107148`, matching the unconverted times in the user's screenshot. In Asia/Kuala_Lumpur the former must display as 12:44:53 GMT+8.
- Behavior: normalize legacy naive UTC timestamps while respecting explicit Z/offset timestamps, and consistently format job history, user creation and audit events in the viewer's browser/device IANA time zone. Show the detected zone and each event's applicable GMT offset, including daylight saving time and date rollover. Refresh detection on window focus or document visibility changes; language switching preserves the instant and zone. No geolocation permission, account setting, database rewrite, API/report schema or engineering change is required. Invalid dates display an em dash.
- Validation: focused Chromium timezone suite passed `7 passed (2.9s)`; complete frontend regression passed `50 passed (27.7s)` using `npm.cmd test -- --config .playwright-timezone.config.ts --workers=4`. The temporary config disables only Playwright's Windows server lifecycle; independent test servers use the unchanged standard fixtures. Tests cover user/admin roles, Chinese/English, Kuala Lumpur/New York, naive/Z/offset equivalence, SQLite space-separated values, invalid dates, year rollover, historical daylight-saving offsets, and detecting a changed device zone without another history request. `npm.cmd run build` passed TypeScript checking and the Vite production build. The temporary config and owned test servers were removed/stopped after validation; `git diff --check` passed.
- Git/backup: based on `9493dd1` on `Development-of-Web`; changes remain uncommitted because the previously established `.git/index.lock` write restriction and automatic approval-service HTTP 404 prevent staging. No push was requested. No backend files, user outputs or migration evidence were changed, and no backup archive was created.

## 2026-10-22 - Keep timestamp formatting identical across Web languages

- Purpose/files: address the administrator screenshot's differing Chinese/English date ordering in `web/frontend/src/dateTime.ts` and its `App.tsx` call sites; remove the standalone time-zone notice and unused translation from `messages.ts`; update `tests/timezone.spec.ts` and the frontend README.
- Behavior: job history, administrator user creation and audit event times now share `YYYY-MM-DD HH:mm:ss GMT±offset` in both languages (zero offset is `GMT`). Build the display from Intl date parts using fixed ordering, digits and a 24-hour clock. Retain browser/device zone detection, naive-UTC compatibility, event-specific daylight-saving offsets and focus/visibility refresh. Remove the page-title time-zone notice in both history and administration while retaining the timestamp's offset. No backend, database, formula, unit, component-selection or report contract changes.
- Validation: `npm.cmd test -- --config .playwright-time-format.config.ts --workers=4 tests/timezone.spec.ts` passed `7 passed (3.5s)`; full frontend regression using the same config passed `50 passed (27.1s)`. Existing tests now require the exact same timestamp in both languages and the absence of either notice, while preserving conversion, DST, midnight and automatic-refresh assertions. `npm.cmd run build` passed TypeScript checking and the Vite production build. Used independent fixture/Vite servers to avoid the previously observed Windows Playwright server teardown hang; removed the temporary config and stopped only those test servers afterward. `git diff --check` passed.
- Git/backup: retained on `Development-of-Web`, based on `9493dd1`, with preceding uncommitted work preserved. The established Git index write restriction and failed automatic approval service still prevent committing; no push or deployment was requested or performed. No user services, outputs, migration evidence or historical baselines were removed. No backup archive was created.

## 2026-10-22 - Lower Web password minimum to eight characters

- Purpose/files: accept 8-character registration passwords in `src/pe_claw_web/security.py`, `schemas/security.py`, `web/frontend/src/App.tsx` and bilingual `messages.ts`. Align password change, administrator creation/reset and the `scripts/create_web_user.py` prompt with the shared 8–256 character policy; document it in the frontend README and extend `tests/test_web_security.py` and `web/frontend/tests/workspace.spec.ts`.
- Behavior: registration and password management accept eight characters and reject seven; the 256-character maximum, password hashing, existing login verification, session revocation and API JSON field contracts remain unchanged. Existing accounts require no password reset. No calculation, library data, database migration or report change.
- Validation: after the focused four Chromium registration/password-management cases passed, the complete browser suite passed `52 passed (27.6s)` with `npm.cmd test -- --config .playwright-password.config.ts --workers=4`; TypeScript and Vite passed `npm.cmd run build`. Backend `tests/test_web_security.py tests/test_web_schemas.py` passed `28 passed, 12 warnings in 14.06s` using `.venv/Scripts/python.exe -B -m pytest -q ... --basetemp .pytest-tmp-password` outside the restricted sandbox. Coverage includes 7/8/256/257-character validation across all four request models, hash verification, real HTTP registration/login/password change/admin reset, session revocation, Chinese/English registration and browser confirmation validation. Warnings are existing SQLite datetime-adapter deprecations and an artifact fixture serializer warning; no tests failed or skipped. The initial restricted interpreter launch failed; the approved run succeeded. `git diff --check` passed. Temporary Playwright config was removed and only owned fixture/Vite test servers stopped.
- Git/backup: work is on `Development-of-Web` based on `9493dd1`, preserving earlier uncommitted UI/timezone/submission changes; commit status is reported in the task response. No push or deployment is authorized. No outputs, databases, migration evidence, historical baselines or user services were removed; isolated pytest temporary files remain local. No backup archive was created.
- Git permission follow-up: staging initially failed with `.git/index.lock: Permission denied`, but the approved elevated staging succeeded during this task. The local implementation commit includes this password policy and the preceding validated, interdependent language/timezone/submission-recovery changes from this conversation. No remote operation is included.

## 2026-12-12 - Refresh Web visual design and add light/dark appearance

- Purpose/files: create a first-review visual redesign limited to `web/frontend`; add `src/theme.css` for the new responsive visual system and motion, `src/theme.tsx` for appearance state, and small integration changes in `App.tsx`, `main.tsx`, bilingual `messages.ts`, frontend tests, and the frontend README.
- Behavior: preserve all API, calculation, authentication, task and report contracts while introducing a minimal technology/art direction, smoother page and content transitions, responsive glass-like panels, card feedback, sticky workspace navigation, and reduced-motion accessibility. Add light/dark switching on both the sign-in and authenticated headers; persist the independent `pe-claw-theme-v1` preference across refresh/sign-in and synchronize it across same-origin tabs without resetting language, forms, jobs or result tabs.
- Contrast follow-up: explicitly style the native Chinese/English selector options and its hover/focus states so light mode uses dark text on a light option background and dark mode uses light text on a dark option background; this prevents white-on-white language choices.
- Validation: `npm.cmd run build` passed TypeScript checking and the Vite production build after both the theme implementation and language-selector contrast fix. Two focused Chromium assertions passed for persistence and same-origin tab synchronization; the known Windows Playwright managed-server teardown then hung and only the test-owned processes were interrupted. A computed-style regression assertion now covers language-option foreground/background colors in both modes; full browser regression and visual QA remain in progress and are not yet claimed as complete.
- Scope/Git/backup: changes are uncommitted on `Development-of-Web`; no push, production deployment, database mutation/deletion, user-service stop, output cleanup or backup was performed. The frontend-only scope requested by the user is preserved.

## 2026-12-14 - Improve Web result visuals and default authenticated home

- Purpose/files: improve the Web results experience and align its navigation with Tkinter in `web/frontend/src/Results.tsx`; add bilingual labels and responsive light/dark styling in `messages.ts` and `theme.css`; set successful login and registration to the Categories home in `App.tsx`; extend browser coverage in `tests/workspace.spec.ts`; document the behavior in `web/frontend/README.md`.
- Behavior: order result sections as Summary, Waveforms, Stress, Devices, Capacitor PF, Capacitors, Inductor PF, Inductor, Magnetic, Loss, Thermal, Geometry, Efficiency, Hardware Overview and Files. Build the hardware volume chart and 2D/3D shared-scale engineering overview from public selected-device, capacitor representative and magnetic geometry data. Missing package dimensions are explicitly illustrative; no calculation, report contract, units, or selection policy changes. Successful login/registration opens Categories; task URLs continue restoring the requested task.
- Validation: `npm.cmd run build` passed on 2026-12-14. The focused Playwright cases could not start because the configured Chromium headless executable is absent; no browser assertions are claimed as passed. Local Vite at `http://127.0.0.1:5173`, its `/api` proxy, API health and topology catalog returned HTTP 200. API runs from isolated `.venv-web-local` with `PE_CLAW_CELERY_EAGER=1`; Celery configuration reports `task_always_eager=True`, so tasks execute synchronously in the API process without Redis or a separate Worker. `git diff --check` passed.
- Git/backup: changes remain uncommitted on `Development-of-Web`; no push, production deployment, database deletion/recreation, existing service stop or backup was performed. The reused `pe_claw_jobs.db` remained 193,093,632 bytes with its original 2026-12-13 00:17:37 modification time during startup.

## 2026-12-14 - Add one-click local Web startup

- Purpose/files: add the repository-root `run_web.bat` launcher and document it in `web/frontend/README.md`.
- Behavior: check Python Web dependencies and Node.js; install frontend packages from the lock file when absent; reuse a healthy local Redis or start an installed Redis/Memurai executable bound to loopback; start or reuse the API, Celery Worker, recovery loop and Vite frontend in separate windows with the same SQLite, Redis and artifact settings; wait for API/frontend health before opening the browser.
- Validation: elevated launcher execution reused the already running API, Worker, recovery loop and frontend and completed successfully; API health and frontend health checks both returned success. `git diff --check` passed. No automated tests were added or run.
- Git/backup: uncommitted on `Development-of-Web`; no commit, push, backup, database/output cleanup or existing service shutdown performed.

## 2026-12-14 - Redesign the Web converter design workspace

- Purpose and files. Refresh the converter home, topology selection and design workspace in `web/frontend/src/App.tsx`, `Results.tsx`, `WorkspaceArt.tsx`, `workspace.css`, `theme.css`, `main.tsx` and `messages.ts`. Update the frontend README and browser tests in `web/frontend/tests/workspace.spec.ts`.
- Behavior. The bilingual home uses a CSS circuit-board illustration and input/output symbols on catalog-driven category cards. The design workspace places the report after task status and warnings, followed by fixed-hardware and independent stage controls. Navigation and confirmation orient keyboard focus, and the workspace uses one column on narrow screens. Request schemas, calculations, engineering units, component selection and report data retain their existing contracts.
- Validation. `npm.cmd run build` passed. Three focused Playwright cases covering homepage keyboard navigation and mobile results passed. The complete Playwright suite passed with 55 tests using installed Chrome and isolated Vite and download fixture servers. Desktop and dark mobile home screenshots and the Buck results rendering were inspected. `.venv/Scripts/python.exe -B -m pytest -q tests/test_web_schemas.py tests/test_web_frontend_contract.py tests/test_web_security.py --basetemp .pytest-tmp-web-workspace-redesign` yielded 49 passed, one Windows symlink privilege skip and 28 existing dependency and fixture warnings. `git diff --check` passed.
- Git and backup. Recorded with the implementation in the same local commit on `Development-of-Web`, based on `c975dd2`. Testing used an isolated database and artifact directory. No backup, push, deployment or existing service changes were part of this redesign.

## 2026-12-14 - Redesign Web sign-in and registration

- Update `web/frontend/src/App.tsx`, `main.tsx`, `auth.css`, `style.css` and `theme.css` to give sign-in, registration and session checking a shared layout. Reuse the circuit-board illustration beside the form on desktop and above it on mobile. Retain accessible form labels, inline errors and browser credential autofill across both languages and themes.
- Add desktop and narrow mobile coverage in `web/frontend/tests/workspace.spec.ts`. The production build and seven focused Chrome tests passed. The full Playwright suite passed all 56 tests in 52.7 seconds using installed Chrome and isolated fixture servers. Inspected the desktop sign-in and dark mobile registration screenshots. `git diff --check` passed.
- Recorded with the implementation in the same local commit on `Development-of-Web`, based on `07ba970`.

## 2026-12-14 - Align Web result views with Tkinter engineering readouts

- Update `web/frontend/src/Results.tsx`, `main.tsx` and `messages.ts` with new `ResultReadouts.tsx`, `ResultCharts.tsx`, `reportValues.ts` and `results.css`. Document the views in `web/frontend/README.md` and extend `web/frontend/tests/workspace.spec.ts`.
- Separate design, operating inputs and waveform readbacks. Show topology-specific stress roles, device and candidate comparisons, loss and thermal readings, aligned waveform channels with a sample cursor, and load and power-factor sweeps. Preserve missing efficiency points as gaps. Compare available magnetic envelopes on a common scale in 2D or 3D. Only public report data is used. The API, Worker, engineering calculations, units and selection policies are unchanged.
- Validation. The initial browser run found stale comparison rows after switching sections. Fixed duplicate React keys and retested. Restored mobile table headings and sources after screenshot inspection. `npm.cmd run build`, four final focused Playwright cases and all 58 Chrome tests passed with isolated Vite and download fixtures. Inspected desktop summary, waveform and dark mobile efficiency screenshots. `.venv/Scripts/python.exe -B -m pytest -q -rs tests/test_web_schemas.py tests/test_web_frontend_contract.py tests/test_web_complete_worker.py tests/test_web_security.py --basetemp .pytest-tmp-report-readouts` returned 51 passed, one Windows symlink privilege skip and 29 SQLite adapter and Pydantic serialization warnings. `git diff --check` passed.
- Recorded with the implementation in the same local commit on `Development-of-Web`, based on `669d40c`. No push, deployment, service changes, output cleanup or backup.

## 2026-12-21 - Add dimensioned interactive topology geometry output

- Extend the Web public report projection in `src/pe_claw_web/jobs/exports.py` with an explicit allowlist of semiconductor package and heatsink dimensions. Update `web/frontend/src/GeometryViews.tsx`, `Results.tsx`, `results.css`, bilingual messages, README and `tests/test_web_frontend_contract.py` and `web/frontend/tests/workspace.spec.ts`.
- Draw reported magnetic and semiconductor package/heatsink envelope dimensions directly on 2D views. Add a rotatable 3D envelope with edge dimensions, mouse/touch drag, keyboard arrow controls and reset. Continue to distinguish unavailable physical dimensions and omit internal paths and renderer identifiers from the public projection.
- Validation. `npm.cmd run build` passed. The focused Playwright geometry cases rendered and passed their assertions for stacked magnetic dimensions, 3D rotation and reset, multiple device roles sharing one heatsink, and the hardware overview. Inspected the dimensioned 2D and 3D views. The 59-test Playwright suite had 58 passes and one timeout in the existing status-connection retry test, where its retry button was detached while clicked. The Web backend test command could not start because the repository virtual environment points to a missing Python 3.13 installation. The earlier results on this branch for the four Web backend suites remain 51 passed, one Windows symlink privilege skip and 29 SQLite adapter/Pydantic serialization warnings. `git diff --check` passed.
- Cleanup. Removed the two repository-root `.pytest-tmp-*` directories and `pytest_temp/.pytest_cache`. Kept outputs, migration evidence, screenshots and user results.
- Branch and implementation commit. `Development-of-Web`, `af1895a`. This ChangeLog verification record is a follow-up local commit. No push, deployment or user-service changes.

## 2026-12-22 - Align Web 3D dimensions with model edges

- Updated `web/frontend/src/DimensionDrawing.tsx` and `web/frontend/src/results.css` to replace fixed boxes and dashed leaders with solid dimension lines, end ticks and aligned text. Labels follow the silhouette during rotation. An axis seen end-on shows its value below the model. The 2D drawings and reported values are unchanged.
- Extended `web/frontend/tests/workspace.spec.ts` to check the edge markings, rotating label positions, viewport bounds and hardware overview. The frontend build, two focused Chrome tests and all 59 Playwright tests passed. Inspected the stacked magnetic and hardware overview screenshots.
- Changes remain unstaged on `Development-of-Web` for manual commit by the user.

## 2026-12-22 - Restore workspace panel borders and spacing

- Updated `web/frontend/src/style.css` and `web/frontend/src/workspace.css` to keep header backgrounds inside rounded cards, apply a consistent surface to workspace panels and preserve warning styling. Both workspace columns now separate cards by 16px. Stage actions and operating controls use the available column width to avoid clipped buttons.
- Added a regression case to `web/frontend/tests/workspace.spec.ts`. The original layout reproduced covered corners and adjoining borders at four viewport widths. Inspected the corrected light and dark layouts at 1440, 1024, 768, 721, 390 and 320px. The frontend build, four focused Chrome tests and all 60 Playwright tests passed.
- Branch `Development-of-Web`, based on `80adb1e`. Changes left unstaged for manual commit.

## 2026-12-22 - Follow and pin the waveform cursor in the plot

- Updated `web/frontend/src/ResultCharts.tsx`, `results.css`, `messages.ts` and the frontend README. All channels share the closest reported time sample under the pointer. Click or tap to pin the cursor and repeat to resume following. Keyboard sample selection and the current time remain available. Waveform data, engineering units and the API are unchanged.
- Extended `web/frontend/tests/workspace.spec.ts` to cover uneven sample intervals, synchronized readouts, click and keyboard controls, and touch after horizontal scrolling. The frontend build, three focused Chrome tests and all 61 Playwright tests passed. Inspected the pinned waveform screenshot.
- Branch `Development-of-Web`, based on `8d4fb80`. Changes left unstaged for manual commit.

## 2026-12-22 - Refine Web scrollbars

- Updated `web/frontend/src/theme.css`, `style.css` and `results.css` to share a muted rounded scrollbar across the page and nested scroll regions. Chromium and Safari desktop styles use a transparent track and omit the end buttons. Touch-only and forced-colors modes retain system styling.
- Added coverage in `web/frontend/tests/workspace.spec.ts` for the page and results table colors, wheel scrolling, and forced-colors fallback. Inspected light and dark screenshots with scrollbars enabled. The frontend build, three focused Chrome tests and all 62 Playwright tests passed.
- Branch `Development-of-Web`, based on `8d4fb80` with the waveform cursor changes also present in the working tree. Changes left unstaged for manual commit.

## 2026-12-22 - Unify the Web secondary palette

- Introduced a muted indigo secondary color in `web/frontend/src/theme.css` and applied it across `workspace.css`, `auth.css` and `results.css`. The light and dark themes share the same visual hierarchy across forms, auxiliary controls, navigation cards, progress and report tabs. Main actions retain cobalt blue.
- Updated `web/frontend/src/App.tsx`, `ResultCharts.tsx` and `Results.tsx` to distinguish information badges from success states and apply the new palette to selected plot series and hardware illustrations. Success, warning and error colors retain their distinct meanings. Engineering values, formulas, units, selection policies, reports and API contracts are unchanged.
- Extended `web/frontend/tests/workspace.spec.ts` to verify colors in both themes. `npm.cmd run build` passed. The six focused Playwright tests and the full suite of 63 tests passed in Chrome. Inspected homepage, authentication, report and 3D hardware screenshots. Sampled secondary text and background pairs exceeded a contrast ratio of 4.5 to 1.
- Branch `Development-of-Web`, based on `8d4fb80`. Existing working-tree edits were preserved. Changes were left unstaged for manual commit. No push or deployment.

## 2026-12-23 - Refresh the Web palette with brighter blue and cyan

- Updated `web/frontend/src/theme.css`, `workspace.css`, `auth.css` and `results.css` with brighter blue actions and cyan accents in both appearance modes. Added soft blue lighting behind the shared circuit-board illustration and carried the palette through navigation, category cards, the workspace and reports. Success, warning and error states retain separate colors. Engineering behavior, report values and API contracts are unchanged.
- Updated `web/frontend/tests/workspace.spec.ts` to cover the revised colors, gradients and state indicators. The frontend build, seven focused tests and all 63 Playwright tests passed in Chrome. Re-ran the homepage test after adjusting the desktop screenshot capture and verified the mobile preview. Inspected homepage, login and report screenshots. Sampled foreground and background pairs for the new accents and primary actions exceeded a contrast ratio of 4.5 to 1.
- Branch `Development-of-Web`, based on `8d4fb80`. Existing uncommitted changes were preserved. No staging, commit, push or deployment.

## 2026-12-23 - Illustrate the Web hero with a synchronous buck converter

- Added `web/frontend/src/ConverterBoard.tsx` and updated `WorkspaceArt.tsx`, `workspace.css` and `auth.css` to share a projected SVG converter board between the homepage and sign-in screens. The artwork includes screw terminals, four filter capacitors, two MOSFETs, a heat sink, a copper-wound toroid and labeled traces. The decorative sweep finishes within five seconds and is disabled for reduced motion. The illustration is independent of design calculations, API data and reports.
- Extended `web/frontend/tests/workspace.spec.ts` to verify component details, animation duration and reduced motion. The frontend build, six focused tests and all 64 Playwright tests passed in Chrome. Inspected desktop and mobile artwork screenshots.
- Branch `Development-of-Web`, based on `8d4fb80`. Existing working-tree changes were preserved. No staging, commit, push or deployment.

## 2026-12-23 - Keep Web parameters accessible and reset results on topology changes

- Updated `web/frontend/src/App.tsx` to detach the previous task from the workspace when switching topologies. The new workspace starts with topology defaults and waits for a design. Existing tasks remain accessible through history and continue running. Late responses from the previous task cannot update the active workspace. The browser associates the draft with its topology and clears the active task link on a switch.
- Updated `web/frontend/src/workspace.css`, `theme.css`, `messages.ts` and the frontend README. Core parameters and design options are grouped, and desktop inputs scroll independently while the title and action buttons stay visible. On narrow screens the navigation opens a keyboard-accessible editor and closing it preserves the report position. Design formulas, units, option contracts, selection, the API and report semantics are unchanged.
- Updated `web/frontend/tests/workspace.spec.ts`. The original layout and state issues were reproduced, then verified with `npm.cmd run build`, eight focused Playwright tests and all 68 Playwright tests in Chrome. The tests cover task switching, history, late responses, scrolling, narrow screens and the focus colors. Inspected desktop and mobile screenshots under `web/frontend/test-results/topology-editor-verified-focus/`.
- Branch `Development-of-Web`, based on `fe2bdef`. Changes left unstaged for manual commit. No push or deployment.

## 2026-12-23 - Fit Web package and heatsink drawings to their cards

- Updated `web/frontend/src/GeometryViews.tsx`, `results.css`, `messages.ts` and the frontend README. Semiconductor packages and heatsinks now scale individually in 2D and 3D. Cards wrap to fit the report width and align drawings within each row. The 2D labels use the same legible typeface as the 3D labels. Model proportions, reported millimeter values, rotation and the shared scale for magnetic comparisons are preserved. Design calculations, device selection, report semantics and API contracts are unchanged.
- Added coverage in `web/frontend/tests/workspace.spec.ts` using the dimensions from the Totem-Pole examples. Verified card layouts from 320 to 1600 pixels, model proportions, label bounds and 3D reset. The frontend build, four focused tests and all 69 Playwright tests passed in Chrome. Inspected the desktop and mobile captures in `web/frontend/test-results/device-fit-release-focus/`.
- Branch `Development-of-Web`, based on `a32ea75`. Changes left unstaged for manual commit. No push or deployment.

## 2026-12-23 - Clarify heatsink profiles, scheme borders and dense scatter plots

- Updated `web/frontend/src/DimensionDrawing.tsx`, `GeometryViews.tsx`, `results.css` and `messages.ts`. Each semiconductor scheme has its own themed card and spacing. Long, thin heatsinks retain their original outlines and show a separately scaled and labeled end view in 2D and 3D.
- Updated `web/frontend/src/ResultCharts.tsx` and the frontend README. Scatter markers shrink with density. A separate pointer hit area reads the nearest original coordinate, and keyboard navigation can inspect candidates occupying the same position. Report values, units, selection, design calculations, line-series gaps and API contracts are unchanged.
- Added browser cases in `web/frontend/tests/workspace.spec.ts`. The old layout reproduced touching scheme cards and oversized markers. The frontend build, seven focused tests and all 71 Playwright tests passed in Chrome. Coverage includes the narrow heatsink dimensions, light and dark cards from 320 to 1600 pixels and a 423-point scatter plot. Inspected captures in `web/frontend/test-results/report-detail-verified-focus/`.
- Branch `Development-of-Web`, based on `a32ea75`. Previous working-tree changes preserved. No staging, commit, push or deployment.

## 2026-12-23 - Zoom Web scatter plots and remove gaps around chart surfaces

- Existing commit `95e0dee` on `Development-of-Web` updated `web/frontend/src/ResultCharts.tsx`, `plotViewport.ts`, `results.css`, `messages.ts`, the frontend README and `web/frontend/tests/workspace.spec.ts`. Plot surfaces meet the rounded card edges. Pareto and dense scatter plots support proportional zoom, pointer-centered wheel input, dragging and reset. Both axes recompute ticks from the visible range. Original data points, engineering units and report semantics are preserved.
- Follow-up review reproduced the browser's black focus outline after dragging. Updated `web/frontend/src/results.css` and `web/frontend/tests/workspace.spec.ts` to suppress the pointer-only outline and retain keyboard focus styling.
- Verified with `npm.cmd run build`, five focused Playwright tests and all 71 Chrome tests. Inspected the zoom and efficiency captures and confirmed the revised pointer styling in `web/frontend/test-results/plot-focus-review-verified/`. Follow-up changes left unstaged for manual commit. No new commit, push or deployment.

## 2026-12-23 - Start isolated public beta validation

- Started a temporary HTTPS beta for external testers with a detached source snapshot, separate SQLite database, password-protected loopback queue, artifact store, and API process. No existing service or database was reused.
- Restricted the beta gateway to the built frontend, health and topology catalog, authentication, and owner-scoped design-job APIs. Kept administrator, release diagnostics, documentation, and source-file routes private.
- Verified all 19 topology definitions load. Completed Buck design through all 11 workflow stages over HTTPS and checked all 11 artifact sizes and SHA-256 digests. Checked registration, login, result access, and HTTPS delivery. The isolated web security, release-contract, and Windows deployment suite passed 29 tests. Twelve dependency or serialization warnings were reported separately.
- No application code was changed or committed for this beta. Nothing was pushed or deployed to production. This operational run uses a temporary tunnel and depends on this test host remaining online.

## 2026-12-23 - Accept mixed-case usernames

- Registration and login now accept uppercase and lowercase letters in username input. Account identifiers remain normalized case-insensitively for uniqueness and authentication, and responses continue to use the canonical lowercase form.
- Updated authentication validation, Chinese and English guidance, and browser and API regression coverage.
