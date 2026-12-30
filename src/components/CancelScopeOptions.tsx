"use client";

import React from "react";
import RadioGroup from "@/components/ui/RadioGroup";
import RadioItem from "@/components/ui/RadioItem";

export type CancelScope = "single" | "series";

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
      <RadioItem value="single" label="Only this ride" disabled={disabled} />
      <RadioItem
        value="series"
        label="This ride and all future rides in the series (stops the recurring schedule)"
        disabled={disabled}
      />
    </RadioGroup>
  );
}
