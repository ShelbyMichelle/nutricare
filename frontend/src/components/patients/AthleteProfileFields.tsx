"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  INTENSITY_OPTIONS,
  PRIMARY_GOAL_OPTIONS,
  SPORT_OPTIONS,
  type AthleteProfile,
  emptyAthleteProfile,
} from "@/lib/athlete-profile";

type AthleteProfileFieldsProps = {
  value?: AthleteProfile | null;
  onChange: (next: AthleteProfile) => void;
};

export default function AthleteProfileFields({
  value,
  onChange,
}: AthleteProfileFieldsProps) {
  const profile = { ...emptyAthleteProfile(), ...(value ?? {}) };

  const patch = (partial: Partial<AthleteProfile>) =>
    onChange({ ...profile, ...partial });

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3.5">
      <div>
        <p className="text-[12.5px] font-semibold">Athlete profile</p>
        <p className="text-[11px] text-muted-foreground">
          Stable training context for sports nutrition planning.
        </p>
      </div>
      <div className="field-grid">
        <div className="space-y-2">
          <Label>Sport</Label>
          <Select
            value={profile.sport ?? ""}
            onValueChange={(v) =>
              patch({ sport: v, sport_other: v === "other" ? profile.sport_other : null })
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue placeholder="Select sport" />
            </SelectTrigger>
            <SelectContent>
              {SPORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {profile.sport === "other" ? (
          <div className="space-y-2">
            <Label htmlFor="athlete-sport-other">Sport (other)</Label>
            <Input
              id="athlete-sport-other"
              className="soft-input"
              value={profile.sport_other ?? ""}
              onChange={(e) => patch({ sport_other: e.target.value })}
            />
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="athlete-days">Training days / week</Label>
          <Input
            id="athlete-days"
            type="number"
            min={0}
            max={14}
            step={1}
            className="soft-input"
            value={profile.training_days_per_week ?? ""}
            onChange={(e) =>
              patch({
                training_days_per_week:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="athlete-minutes">Typical session (min)</Label>
          <Input
            id="athlete-minutes"
            type="number"
            min={0}
            max={600}
            step={5}
            className="soft-input"
            value={profile.typical_session_minutes ?? ""}
            onChange={(e) =>
              patch({
                typical_session_minutes:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
          />
        </div>
        <div className="space-y-2">
          <Label>Intensity</Label>
          <Select
            value={profile.intensity ?? ""}
            onValueChange={(v) =>
              patch({ intensity: v as AthleteProfile["intensity"] })
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue placeholder="Select intensity" />
            </SelectTrigger>
            <SelectContent>
              {INTENSITY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Primary goal</Label>
          <Select
            value={profile.primary_goal ?? ""}
            onValueChange={(v) =>
              patch({ primary_goal: v as AthleteProfile["primary_goal"] })
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue placeholder="Select goal" />
            </SelectTrigger>
            <SelectContent>
              {PRIMARY_GOAL_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="athlete-comp">Competition / calendar notes</Label>
        <Textarea
          id="athlete-comp"
          className="min-h-[60px]"
          value={profile.competition_notes ?? ""}
          onChange={(e) => patch({ competition_notes: e.target.value })}
          placeholder="Season, fixtures, travel, exam periods"
        />
      </div>
      <label className="flex items-start gap-3 rounded-xl border border-border bg-white/70 p-3">
        <Checkbox
          checked={!!profile.disordered_eating_concern}
          onCheckedChange={(v) =>
            patch({ disordered_eating_concern: !!v })
          }
          className="mt-0.5"
        />
        <span className="text-[12px] leading-relaxed">
          Flag for body-composition pressure or disordered-eating concern —
          escalate with clinical safeguarding pathways as needed.
        </span>
      </label>
    </div>
  );
}
