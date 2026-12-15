import {
  REPORT_TYPES,
  type ProgrammeKpiSnapshot,
  type ReportType,
} from "@/lib/programme-metrics";

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function cell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  return `<Cell><Data ss:Type="String">${escapeXml(text)}</Data></Cell>`;
}

function row(values: Array<string | number | null | undefined>) {
  return `<Row>${values.map(cell).join("")}</Row>`;
}

/** Build an Excel-compatible SpreadsheetML (.xls) workbook from a KPI snapshot. */
export function buildProgrammeExcelXml(
  snapshot: ProgrammeKpiSnapshot,
  reportType: ReportType = "donor_pack",
) {
  const reportLabel =
    REPORT_TYPES.find((item) => item.value === reportType)?.label ?? reportType;
  const sheets: string[] = [];

  const summaryRows = [
    row(["NutriCare NGO programme report"]),
    row(["Report type", reportLabel]),
    row(["Generated", snapshot.as_of]),
    row(["Period from", snapshot.period.from]),
    row(["Period to", snapshot.period.to]),
    row(["Programme", snapshot.programme?.name]),
    row(["Organisation", snapshot.programme?.organization_name]),
    row(["District", snapshot.filters.district]),
    row(["Facility / clinic id", snapshot.filters.clinic_id]),
    row([]),
    row(["Indicator", "Actual", "Target", "Achievement %", "Unit"]),
    ...snapshot.kpis.map((kpi) =>
      row([
        kpi.label,
        kpi.actual,
        kpi.target,
        kpi.achievement_percent,
        kpi.unit,
      ]),
    ),
  ];
  sheets.push(worksheet("Summary", summaryRows));

  if (reportType === "donor_pack" || reportType === "screening_nutrition") {
    sheets.push(
      worksheet("Nutrition indicators", [
        row(["MUAC SAM screening events", snapshot.malnutrition_breakdown.sam_muac]),
        row(["MUAC MAM screening events", snapshot.malnutrition_breakdown.mam_muac]),
        row([
          "Additional cases via diagnosis/conditions",
          snapshot.malnutrition_breakdown.diagnosis_or_condition,
        ]),
        row([]),
        row(["Month", "Children screened"]),
        ...snapshot.charts.monthly_screenings.map((point) =>
          row([point.date, point.count]),
        ),
      ]),
    );
  }

  if (reportType === "donor_pack" || reportType === "activities_followup") {
    sheets.push(
      worksheet("Activities", [
        row(["Assessments completed", snapshot.activities.assessments_completed]),
        row(["Interventions logged", snapshot.activities.interventions_logged]),
        row(["Appointments completed", snapshot.activities.appointments_completed]),
        row(["Appointments scheduled", snapshot.activities.appointments_scheduled]),
        row([]),
        row(["Month", "Beneficiaries registered"]),
        ...snapshot.charts.monthly_registrations.map((point) =>
          row([point.date, point.count]),
        ),
      ]),
    );
  }

  const disaggHeader = [
    "Group",
    "Registered",
    "Screened",
    "Malnutrition",
    "Interventions",
  ];
  sheets.push(
    worksheet("Disaggregation", [
      row(["By sex"]),
      row(disaggHeader),
      ...snapshot.disaggregation.by_sex.map((item) =>
        row([
          item.label,
          item.beneficiaries,
          item.children_screened,
          item.malnutrition_cases,
          item.interventions,
        ]),
      ),
      row([]),
      row(["By age band"]),
      row(disaggHeader),
      ...snapshot.disaggregation.by_age.map((item) =>
        row([
          item.label,
          item.beneficiaries,
          item.children_screened,
          item.malnutrition_cases,
          item.interventions,
        ]),
      ),
      row([]),
      row(["By district"]),
      row(disaggHeader),
      ...snapshot.disaggregation.by_district.map((item) =>
        row([
          item.label,
          item.beneficiaries,
          item.children_screened,
          item.malnutrition_cases,
          item.interventions,
        ]),
      ),
    ]),
  );

  if (snapshot.programme?.challenges || snapshot.programme?.recommendations) {
    sheets.push(
      worksheet("Narrative", [
        row(["Challenges", snapshot.programme?.challenges]),
        row(["Recommendations", snapshot.programme?.recommendations]),
      ]),
    );
  }

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
${sheets.join("\n")}
</Workbook>`;
}

function worksheet(name: string, rowsXml: string[]) {
  return `<Worksheet ss:Name="${escapeXml(name.slice(0, 31))}"><Table>
${rowsXml.join("\n")}
</Table></Worksheet>`;
}

export function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
