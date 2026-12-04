"use client";

import { useQuery } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { asArray } from "@/hooks/usePatientRecords";
import { api } from "@/lib/entities";

export type ClinicOption = {
  id: string;
  name: string;
  district?: string | null;
  active?: boolean | null;
};

type ClinicPickerProps = {
  id?: string;
  label?: string;
  value?: string | null;
  onChange: (clinicId: string | null, clinic?: ClinicOption | null) => void;
  allowEmpty?: boolean;
  emptyLabel?: string;
  disabled?: boolean;
};

export default function ClinicPicker({
  id = "clinic-picker",
  label = "Clinic / institution",
  value,
  onChange,
  allowEmpty = true,
  emptyLabel = "No clinic selected",
  disabled,
}: ClinicPickerProps) {
  const clinicsQuery = useQuery({
    queryKey: ["clinics-active"],
    queryFn: async () =>
      asArray(await api.entities.Clinic.list()) as ClinicOption[],
  });

  const clinics = (clinicsQuery.data ?? []).filter((c) => c.active !== false);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value || (allowEmpty ? "__none__" : undefined)}
        onValueChange={(next) => {
          if (next === "__none__") {
            onChange(null, null);
            return;
          }
          const clinic = clinics.find((c) => c.id === next) ?? null;
          onChange(next, clinic);
        }}
        disabled={disabled || clinicsQuery.isLoading}
      >
        <SelectTrigger id={id} className="soft-input">
          <SelectValue
            placeholder={
              clinicsQuery.isLoading ? "Loading clinics…" : "Select clinic"
            }
          />
        </SelectTrigger>
        <SelectContent>
          {allowEmpty ? (
            <SelectItem value="__none__">{emptyLabel}</SelectItem>
          ) : null}
          {clinics.map((clinic) => (
            <SelectItem key={clinic.id} value={clinic.id}>
              {clinic.name}
              {clinic.district ? ` · ${clinic.district}` : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
