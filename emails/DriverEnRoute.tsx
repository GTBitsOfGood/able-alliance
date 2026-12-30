import RideEmail, { type RideEmailProps } from "./_components/RideEmail";
import { ridePreview } from "./_components/preview";
import { Text } from "react-email";

export default function DriverEnRouteEmail(props: RideEmailProps) {
  return (
    <RideEmail {...props} heading={`${props.name}, your driver is on the way`}>
      <Text className="text-mobile-paragraph-2 leading-5">
        Please be ready at your pickup location at {props.pickupTime}.
      </Text>
    </RideEmail>
  );
}

DriverEnRouteEmail.PreviewProps = ridePreview;
