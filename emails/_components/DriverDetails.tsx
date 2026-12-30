import { Section, Row, Column, Text } from "react-email";

export type DriverDetailsProps = {
  name: string;
  vehicleId: string;
  licensePlate: string;
  description?: string;
};

export default function DriverDetails({
  driverDetails,
}: {
  driverDetails?: DriverDetailsProps;
}) {
  return (
    <Section className="mb-4 rounded-[8px] border border-solid border-grey-off-state p-4">
      <Row className="m-0">
        <Column align="left">
          <Text className="m-0 text-desktop-paragraph-2 leading-6 font-bold">
            Driver Information
          </Text>
        </Column>
        <Column align="right">
          <table cellPadding={0} cellSpacing={0} role="presentation">
            <tr>
              <td className="rounded-full bg-[#E4E4E4] px-3 py-1">
                <Text className="m-0 text-desktop-small leading-4 text-grey-text-strong">
                  {driverDetails ? "Confirmed" : "Pending"}
                </Text>
              </td>
            </tr>
          </table>
        </Column>
      </Row>

      {[
        { label: "Vehicle ID", value: driverDetails?.vehicleId },
        { label: "License Plate", value: driverDetails?.licensePlate },
        { label: "Description", value: driverDetails?.description },
        { label: "Driver", value: driverDetails?.name },
      ].map((row) => (
        <Row key={row.label} className="m-0 mt-4">
          <Column align="left">
            <Text className="m-0 text-mobile-paragraph-2 leading-5 text-grey-text-weak">
              {row.label}
            </Text>
          </Column>
          <Column align="right">
            <Text className="m-0 text-mobile-paragraph-2 leading-5">
              {row.value ?? "--"}
            </Text>
          </Column>
        </Row>
      ))}
    </Section>
  );
}
