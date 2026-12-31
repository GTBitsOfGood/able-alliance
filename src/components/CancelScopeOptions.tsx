"use client";

import RadioGroup from "@/components/ui/RadioGroup";
import RadioItem from "@/components/ui/RadioItem";

import { CancelScope } from "@/types/rideSeries";

type CancelScopeOptionsProps = {
  value: CancelScope;
  onChange: (scope: CancelScope) => void;
  disabled?: boolean;
};

/** Picks whether cancelling a recurring ride also cancels the rest of its series. */
export default function CancelScopeOptions({
  value,
  onChange,
  disabled = false,
}: CancelScopeOptionsProps) {
  return (
    <RadioGroup
      aria-label="Which rides to cancel"
      value={value}
      onValueChange={(next) => onChange(next as CancelScope)}
      disabled={disabled}
      className="gap-[1.2rem]"
    >
      <RadioItem
        value={CancelScope.Single}
        label="Only this ride"
        disabled={disabled}
      />
      <RadioItem
        value={CancelScope.Series}
        label="This ride and all future rides in the series (stops the recurring schedule)"
        disabled={disabled}
      />
    </RadioGroup>
  );
}
