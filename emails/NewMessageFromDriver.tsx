import RideDetails from "./_components/RideDetails";
import EmailButton from "./_components/EmailButton";
import { ridePreview } from "./_components/preview";
import {
  Html,
  Head,
  Text,
  Tailwind,
  Heading,
  Row,
  Column,
  Font,
  Section,
} from "react-email";

type Props = {
  dropoffTime: string;
  pickupTime: string;
  pickupLocation: string;
  destination: string;
  date: string;
  messages: string[];
  rideUrl: string;
  chatUrl: string;
};

export default function NewMessageFromDriverEmail({
  date,
  dropoffTime,
  pickupTime,
  pickupLocation,
  destination,
  messages,
  rideUrl,
  chatUrl,
}: Props) {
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
          There&apos;s a new message about your scheduled ride on {date} at{" "}
          {pickupTime}
        </Heading>
        <Text className="m-0 text-mobile-paragraph-2 leading-7">
          Chat History
        </Text>
        <Section className="mb-4 [border:1px_solid_#DEDADB]">
          <Row>
            <Column className="p-4">
              <Row className="m-0">
                <Column width={40} valign="top">
                  <table
                    role="presentation"
                    width={24}
                    cellPadding={0}
                    cellSpacing={0}
                  >
                    <tbody>
                      <tr>
                        <td
                          align="center"
                          className="p-1 text-desktop-small leading-4 [border:1px_solid_#DEDADB]"
                        >
                          D
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </Column>
                <Column>
                  {messages.map((message, index) => (
                    <table
                      key={index}
                      cellPadding={0}
                      cellSpacing={0}
                      role="presentation"
                      width="100%"
                    >
                      <tbody>
                        <tr>
                          <td className={index > 0 ? "pt-[10px]" : "pt-0"}>
                            <table
                              role="presentation"
                              cellPadding={0}
                              cellSpacing={0}
                              width="100%"
                            >
                              <tbody>
                                <tr>
                                  <td className="bg-status-grey p-3">
                                    <Text className="m-0 text-mobile-paragraph-2 leading-5">
                                      {message}
                                    </Text>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  ))}
                </Column>
              </Row>
            </Column>
          </Row>
        </Section>

        <Text className="m-0 text-mobile-paragraph-2 leading-7">
          Ride Details
        </Text>
        <RideDetails
          {...{ date, pickupTime, dropoffTime, pickupLocation, destination }}
        />

        <Row>
          <Column width="50%" valign="top" className="pr-2">
            <EmailButton href={chatUrl}>Chat with driver</EmailButton>
          </Column>
          <Column width="50%" valign="top" className="pl-2">
            <EmailButton href={rideUrl} secondary>
              View ride details
            </EmailButton>
          </Column>
        </Row>
      </Tailwind>
    </Html>
  );
}

NewMessageFromDriverEmail.PreviewProps = {
  ...ridePreview,
  messages: [
    "This is a message.",
    "This is a longer message because I have arrived at your location.",
  ],
};
