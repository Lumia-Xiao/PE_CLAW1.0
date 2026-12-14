import { useState } from "react";
import type { Json } from "./api";
import { t as tr } from "./i18n";
import { available, fields, object, reading, records, type Fields } from "./reportValues";

type Labels = Record<string, string>;
const operating = {
  input_voltage: "Vin", output_voltage: "Vout", load_ratio: "负载比例",
  power_factor: "功率因数", duty: "占空比", switching_frequency: "开关频率", mode: "工作模式",
};
const candidate = {
  inductance: "电感 L", capacitance: "电容 C", duty: "占空比", output_current: "输出电流",
  switching_frequency: "开关频率", inductor_ripple: "电感电流纹波", output_ripple_estimated: "估算输出纹波", mode: "支持模式",
};
const stress = { voltage_max: "最大电压", current_peak: "峰值电流", current_rms: "有效值电流", current_average: "平均电流" };
const metrics = {
  total_loss: "总损耗", recommended_volume: "推荐方案体积", ambient_temperature: "环境温度",
  hotspot_temperature: "热点温度", core_loss: "磁芯损耗", copper_loss: "铜损", status: "状态",
};
const roles: Labels = { min_volume: "最小体积", min_loss: "最低损耗", compromise: "折中方案", recommended: "推荐方案" };
export const roleLabel = (role: string) => tr(roles[role] ?? role);

export function Readout({ title, data, labels }: { title: string; data: Fields; labels: Labels }) {
  const keys = Object.keys(labels).filter(key => reading(data[key]) !== "—");
  if (!keys.length) return null;
  return <section className="readout">
    <h4>{tr(title)}</h4>
    <dl>{keys.map(key => <div key={key}>
      <dt>{tr(labels[key])}</dt>
      <dd title={String(fields(data[key]).source ?? key)}>{reading(data[key])}</dd>
    </div>)}</dl>
  </section>;
}

function Comparison({ title, rows, columns }: { title: string; rows: Fields[]; columns: Labels }) {
  const [limit, setLimit] = useState(20);
  const keys = Object.keys(columns).filter(key => rows.some(row => row[key] != null));
  if (!rows.length || !keys.length) return null;
  return <section className="comparison">
    <h4>{tr(title)}</h4>
    <div className="table-scroll">
      <table aria-label={tr(title)}>
        <thead><tr>{keys.map(key => <th key={key}>{tr(columns[key])}</th>)}</tr></thead>
        <tbody>{rows.slice(0, limit).map((row, i) =>
          <tr key={i} className={row.recommended === true || row.selected === true ? "highlight" : ""}>
            {keys.map(key => <td key={key} title={String(fields(row[key]).source ?? key)}>
              {reading(row[key])}
            </td>)}
          </tr>)}</tbody>
      </table>
    </div>
    {rows.length > limit && <button onClick={() => setLimit(limit + 50)}>{tr("显示更多（{0} / {1}）", limit, rows.length)}</button>}
  </section>;
}

function stressLabels(topology: string) {
  switch (topology) {
    case "three_level_tzcm_fixed_frequency": return ["一次侧等效开关路径", "二次侧等效开关路径"];
    case "four_switch_buck_boost_simplified_four_mode": return ["一次侧开关路径", "二次侧开关路径"];
    case "single_phase_full_bridge_inverter": return ["全桥开关", "反并联续流路径"];
    case "three_phase_two_level_voltage_source_inverter": return ["六开关桥", "反并联续流路径"];
    case "three_phase_three_level_npc_inverter": return ["NPC 有源开关", "NPC 箝位二极管"];
  }
  if (topology.includes("synchronous_rectified")) {
    return ["主开关", topology.startsWith("buck_") ? "低侧同步开关" : "同步整流开关"];
  }
  return ["主开关", "整流器"];
}

function Stress({ topology, data }: { topology: string; data: Json }) {
  if (!available(data)) return null;
  const labels = stressLabels(topology);
  return <Comparison title="半导体应力" columns={{ role: "器件角色", ...stress }}
    rows={["switch", "rectifier"].flatMap((key, i) => object(data[key])
      ? [{ role: tr(labels[i]), ...data[key] }] : [])} />;
}

export function OperatingReadout({ wave }: { wave: Fields }) {
  return <Readout title="波形运行点" data={{ ...fields(wave.operating), mode: wave.mode }} labels={operating} />;
}

export function DesignSummary({ summary, topology }: { summary: Fields; topology: string }) {
  const name = fields(summary.topology).display_name;
  const llc = fields(summary.llc_design_requirements);
  return <>
    <div className="report-identity">
      <strong>{typeof name === "string" ? tr(name) : topology}</strong>
      {name && <code>{topology}</code>}
    </div>
    <div className="readout-grid">
      <Readout title="电气参数" data={fields(summary.request)} labels={{
        input_voltage_min: "Vin min", input_voltage_max: "Vin max", output_voltage: "Vout", output_power: "Pout",
        switching_frequency: "开关频率", ripple_current_ratio: "电流纹波比", ripple_voltage_ratio: "电压纹波比",
      }} />
      {available(summary.candidate) && <Readout title="设计点综合" data={summary.candidate} labels={candidate} />}
      {available(summary.operating_point) && <Readout title="运行点输入" data={summary.operating_point} labels={operating} />}
      {available(summary.waveform) && <OperatingReadout wave={summary.waveform} />}
      <Readout title="LLC 谐振腔" data={fields(llc.tank)} labels={{
        lr_target: "Lr 目标", lr_actual: "Lr 实际", cr_target: "Cr 目标", cr_actual: "Cr 实际",
        lm_target: "Lm 目标", lm_actual: "Lm 实际", cr_error: "Cr 偏差",
      }} />
      <Readout title="纹波对照" data={fields(summary.ripple)} labels={{
        output_ripple_target: "输出目标", output_ripple_estimated: "设计估算",
        output_ripple_predicted: "选型预测", output_ripple_simulated: "波形仿真",
        dc_link_ripple_limit: "DC-link 限值", dc_link_ripple_predicted: "DC-link 预测",
      }} />
      <Readout title="设计判定" data={fields(summary.status)} labels={{
        feasible: "可行性", ccm_valid: "CCM 有效", zvs_status: "ZVS", pf_status: "PF", thermal_status: "热分析",
      }} />
    </div>
    <Stress topology={topology} data={summary.stress} />
  </>;
}

const capacitorColumns = {
  role: "方案", part_number: "型号", series_count: "串联", parallel_count: "并联", total_count: "总数",
  capacitance_f: "C (F)", volume_cm3: "V (cm³)", loss_w: "P (W)", ripple_v: "ΔV (V)", hotspot_temp_c: "T (degC)",
  manufacturer: "制造商", series: "系列", feasible: "可行性", recommended: "推荐",
};
const magneticColumns = {
  design_id: "设计编号", selected: "已选", core_name: "磁芯", material_name: "材料", turns: "匝数",
  volume_m3: "V (m³)", loss_w: "P (W)", inductance_h: "L (H)", gap_m: "气隙 (m)", wire_name: "导线",
  parallel_bundles: "并绕数", stack_count: "叠芯数", b_peak_t: "Bpk (T)", fill_factor: "填充系数", assembly_type: "组装方式",
};

export function StageReadout({ stage, data, topology }: { stage: string; data: Fields; topology: string }) {
  switch (stage) {
    case "stress": return <Stress topology={topology} data={data} />;
    case "waveform": return <Comparison title="波形统计" columns={{
      channel: "通道", average: "平均值", rms: "有效值", peak: "峰值", valley: "谷值", peak_to_peak: "峰峰值",
    }} rows={Object.entries(fields(data.series)).flatMap(([channel, entry]) =>
      object(entry) && Object.values(entry).some(v => reading(v) !== "—") ? [{ channel, ...entry }] : [])} />;
    case "devices": {
      const devices = Object.entries(fields(data.selected_devices));
      return <>
        <Readout title="半导体器件" data={data} labels={{ selection_status: "选型状态" }} />
        <Comparison title="已选器件" rows={devices.map(([role, part]) => ({
          role, part: object(part) ? part.part_number ?? part.model ?? part.name : part,
        }))} columns={{ role: "器件角色", part: "型号" }} />
      </>;
    }
    case "capacitor":
    case "capacitor_pf": {
      const sides = ["input", "output"];
      if (stage === "capacitor_pf" && !sides.some(key => available(data[key]) && records(data[key].pareto).length)) {
        return <p className="notice">{tr("报告未提供候选点。")}</p>;
      }
      return <>{sides.map((key, i) => {
        const side = data[key];
        if (!available(side)) return null;
        const reps = fields(side.representatives);
        const title = tr(i ? "输出电容" : "输入电容");
        return <div key={key}>
          {stage === "capacitor" && <Readout title={title} data={{ ...side, ...fields(side.metrics) }} labels={{
            part_number: "型号", selection_status: "选型状态", capacitance: "电容 C", ripple_total: "纹波峰峰值",
            current_rms: "有效值电流", hotspot_temperature: "热点温度",
          }} />}
          <Comparison title={title + " · " + tr(stage === "capacitor" ? "代表方案" : "候选对比")}
            rows={stage === "capacitor" ? Object.keys(roles).flatMap(role => object(reps[role])
              ? [{ ...reps[role], role: roleLabel(role) }] : []) : records(side.pareto)}
            columns={capacitorColumns} />
        </div>;
      })}</>;
    }
    case "magnetic":
    case "inductor":
    case "inductor_pf": {
      const magnetic = stage === "inductor" ? data.magnetic : data;
      if (!available(magnetic)) return null;
      const pf = stage === "inductor_pf";
      const rows = records(pf ? magnetic.candidate_comparison : magnetic.representatives);
      return <>
        <Readout title="磁件选型" data={{ ...magnetic, ...fields(magnetic.metrics) }} labels={{
          selected_design_id: "已选磁性设计", feasible_count: "可行方案数", pareto_count: "Pareto",
        }} />
        {pf && !rows.length && <p className="notice">{tr("报告未提供候选点。")}</p>}
        <Comparison title={pf ? "候选对比" : "代表方案"} columns={magneticColumns}
          rows={rows.map(row => ({ ...row, selected: magnetic.selected_design_id ? row.design_id === magnetic.selected_design_id : null }))} />
        {stage === "inductor" && <div className="readout-grid">{["loss", "thermal"].map(key => {
          const section = data[key];
          return available(section) && <StageReadout key={key} stage={key} data={section} topology={topology} />;
        })}</div>}
      </>;
    }
    case "loss":
    case "thermal": return <>
      {typeof fields(data.metadata).summary === "string" && <p>{String(fields(data.metadata).summary)}</p>}
      <Readout title={stage === "loss" ? "损耗评估" : "热评估"} data={{ ...data, ...fields(data.metrics), ...fields(data.metadata) }}
        labels={{ recommended_design_id: "推荐方案", ...metrics, core_loss_status: "磁芯损耗状态" }} />
      {Object.entries(fields(data.llc_components ?? data.llc)).map(([role, component]) =>
        object(component) && <Readout key={role} title={role} data={component} labels={metrics} />)}
      <Comparison title="NPC 热工况" rows={records(fields(data.npc_semiconductor).scenarios)} columns={{
        label: "工况", vdc: "Vdc", load_ratio: "负载比例", power_factor: "功率因数", ambient_temperature: "环境温度",
        total_semiconductor_loss: "半导体损耗", worst_role: "最热器件角色", worst_junction_temperature: "最高结温",
        minimum_junction_margin: "最小结温裕量", passed: "通过",
      }} />
    </>;
    case "efficiency_sweep": {
      const columns = { load_ratio: "负载比例", power_factor: "功率因数", output_power: "输出功率",
        semiconductor_loss: "半导体损耗", total_loss: "总损耗", efficiency: "效率" };
      return <>
        <Comparison title="负载扫描" rows={records(data.points)} columns={columns} />
        <Comparison title="功率因数扫描" rows={records(data.pf_points)} columns={columns} />
      </>;
    }
  }
  return null;
}
