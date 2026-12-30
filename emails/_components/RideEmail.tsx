import type { ReactNode } from "react";
import {
  Html,
  Head,
  Font,
  Tailwind,
  Heading,
  Row,
  Column,
  Button,
} from "react-email";
import RideDetails, { type RideDetailsProps } from "./RideDetails";
import DriverDetails, { type DriverDetailsProps } from "./DriverDetails";

export type RideEmailProps = RideDetailsProps & {
  name: string;
  driverDetails?: DriverDetailsProps;
  rideUrl: string;
  chatUrl?: string;
};

export default function RideEmail({
  heading,
  children,
  driverDetails,
  rideUrl,
  chatUrl,
  showDriver = true,
  actionLabel = "View ride details",
  ...ride
}: RideEmailProps & {
  heading: string;
  children?: ReactNode;
  showDriver?: boolean;
  actionLabel?: string;
}) {
  return (
    <Html lang="en">
      <Head>
        <Font
          fontFamily="Visby Bold"
          fallbackFontFamily="Verdana"
          fontWeight={700}
          fontStyle="normal"
        />
      </Head>
      <Tailwind>
        <Heading as="h3" className="text-desktop-heading-4 leading-7">
          {heading}
        </Heading>
        {children}
        <RideDetails {...ride} />
        {showDriver && <DriverDetails driverDetails={driverDetails} />}
        <Row>
          <Column align="center" className={chatUrl ? "w-1/2 pr-4" : ""}>
            <Button
              className="box-border w-full rounded-[4px] bg-brand-text px-5 py-3 text-center text-desktop-small leading-[19.6px] font-semibold text-white"

              href={rideUrl}
            >
              {actionLabel}
            </Button>
          </Column>
          {chatUrl && (
            <Column align="center" className="w-1/2">
              <Button
                className="box-border w-full rounded-[4px] border border-solid border-[#416EBC] bg-white px-5 py-3 text-center text-desktop-small leading-[19.6px] font-semibold text-brand-text"

                href={chatUrl}
              >
                Chat with driver
              </Button>
            </Column>
          )}
        </Row>
      </Tailwind>
    </Html>
  );
}
