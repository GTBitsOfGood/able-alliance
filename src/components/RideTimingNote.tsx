import InfoNote from "@/components/ui/InfoNote";

export function RideTimingNote({
  className,
  inline = false,
}: {
  className?: string;
  inline?: boolean;
}) {
  return (
    <InfoNote className={className} inline={inline}>
      <p>
        Please allow <strong>20–30 minutes</strong> of travel time within your
        trip window.
      </p>
      <p>
        Rides during class transitions may be adjusted or shared due to demand.
      </p>
    </InfoNote>
  );
}
