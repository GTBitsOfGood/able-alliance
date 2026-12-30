import { Section, Row, Column, Text, Hr } from "react-email";

export type RideDetailsProps = {
  date: string;
  pickupTime: string;
  dropoffTime: string;
  pickupLocation: string;
  destination: string;
  oldPickupTime?: string;
  oldDropoffTime?: string;
};

export default function RideDetails({
  date,
  pickupTime,
  dropoffTime,
  pickupLocation,
  destination,
  oldPickupTime,
  oldDropoffTime,
}: RideDetailsProps) {
  const timeClass = `m-0 font-bold text-[18px] leading-[24px] ${oldPickupTime || oldDropoffTime ? "text-[#C73A3A]" : ""}`;

  return (
    <Section className="mb-4 border border-solid border-[#DEDADB] p-4">
      <Row className="m-0">
        <Column align="left">
          <Text className="m-0 text-mobile-paragraph-2 leading-5 font-bold">
            {date}
          </Text>
        </Column>
      </Row>

      <Row className="m-0 mt-3">
        <Column className="w-1/2" align="left">
          <Text className="m-0 text-desktop-small leading-[18px] text-grey-stroke-strong">
            Pickup
          </Text>
        </Column>
        <Column className="w-1/2" align="right">
          <Text className="m-0 text-desktop-small leading-[18px] text-grey-stroke-strong">
            Dropoff
          </Text>
        </Column>
      </Row>

      <Row className="m-0 mt-1">
        <Column className="w-1/3" align="left">
          <Text className={timeClass}>{pickupTime}</Text>
        </Column>
        <Column className="w-1/3" align="center">
          <Hr className="border border-solid border-grey-off-state" />
        </Column>
        <Column className="w-1/3" align="right">
          <Text className={timeClass}>{dropoffTime}</Text>
        </Column>
      </Row>

      {(oldPickupTime || oldDropoffTime) && (
        <Row className="m-0 mt-1">
          <Column className="w-1/2" align="left">
            <Text className="m-0 text-mobile-paragraph-2 leading-6 text-grey-text-weak [text-decoration:line-through]">
              {oldPickupTime}
            </Text>
          </Column>
          <Column className="w-1/2" align="right">
            <Text className="m-0 text-mobile-paragraph-2 leading-6 text-grey-text-weak [text-decoration:line-through]">
              {oldDropoffTime}
            </Text>
          </Column>
        </Row>
      )}

      <Row className="m-0 mt-1">
        <Column className="w-1/2" align="left">
          <Text className="m-0 text-mobile-paragraph-2 leading-5 text-grey-text-strong">
            {pickupLocation}
          </Text>
        </Column>
        <Column className="w-1/2" align="right">
          <Text className="m-0 text-mobile-paragraph-2 leading-5 text-grey-text-strong">
            {destination}
          </Text>
        </Column>
      </Row>
    </Section>
  );
}
