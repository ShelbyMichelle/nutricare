"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type ProgrammeOption = {
  id: string;
  name: string;
  district?: string | null;
  clinic_id?: string | null;
};

export type ClinicOption = {
  id: string;
  name: string;
  district?: string | null;
};

export type ProgrammeFilterValues = {
  programmeId: string;
  clinicId: string;
  district: string;
  from: string;
  to: string;
};

type ProgrammeFiltersProps = {
  values: ProgrammeFilterValues;
  onChange: (patch: Partial<ProgrammeFilterValues>) => void;
  programmes: ProgrammeOption[];
  clinics: ClinicOption[];
  districts: string[];
};

export default function ProgrammeFilters({
  values,
  onChange,
  programmes,
  clinics,
  districts,
}: ProgrammeFiltersProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="space-y-1">
        <Label>Programme</Label>
        <Select
          value={values.programmeId || "none"}
          onValueChange={(value) =>
            onChange({ programmeId: value === "none" ? "" : value })
          }
        >
          <SelectTrigger className="soft-input">
            <SelectValue placeholder="All caseload" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">All caseload (no programme)</SelectItem>
            {programmes.map((programme) => (
              <SelectItem key={programme.id} value={programme.id}>
                {programme.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label>Facility</Label>
        <Select
          value={values.clinicId || "none"}
          onValueChange={(value) =>
            onChange({ clinicId: value === "none" ? "" : value })
          }
        >
          <SelectTrigger className="soft-input">
            <SelectValue placeholder="All facilities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">All facilities</SelectItem>
            {clinics.map((clinic) => (
              <SelectItem key={clinic.id} value={clinic.id}>
                {clinic.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label>District</Label>
        <Select
          value={values.district || "none"}
          onValueChange={(value) =>
            onChange({ district: value === "none" ? "" : value })
          }
        >
          <SelectTrigger className="soft-input">
            <SelectValue placeholder="All districts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">All districts</SelectItem>
            {districts.map((district) => (
              <SelectItem key={district} value={district}>
                {district}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label>From</Label>
        <Input
          type="date"
          className="soft-input"
          value={values.from}
          onChange={(event) => onChange({ from: event.target.value })}
        />
      </div>
      <div className="space-y-1">
        <Label>To</Label>
        <Input
          type="date"
          className="soft-input"
          value={values.to}
          onChange={(event) => onChange({ to: event.target.value })}
        />
      </div>
    </div>
  );
}
