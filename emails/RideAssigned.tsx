import RideEmail, { type RideEmailProps } from "./_components/RideEmail";
import { ridePreview } from "./_components/preview";
import { Text } from "react-email";

export default function RideAssignedEmail(props: RideEmailProps) {
  return (
    <RideEmail
      {...props}
      heading={`${props.name}, you have been assigned a ride`}
      showDriver={false}
      chatUrl={undefined}
    >
      <Text className="text-[14px] leading-5">
        Review the pickup and dropoff details for your assigned ride.
      </Text>
    </RideEmail>
  );
}

RideAssignedEmail.PreviewProps = ridePreview;
