export default function ChatSystemMessage({
  text,
  time,
}: {
  text: string;
  time: string;
}) {
  return (
    <div className="w-full self-center px-[1.6rem] py-[0.8rem] text-center font-paragraph text-mobile-paragraph-2 text-grey-text-weak [&_p]:mx-0 [&_p]:my-[0.2rem] [&_p]:wrap-anywhere [&_time]:text-desktop-small">
      <span className="text-desktop-small font-semibold">System</span>
      <p>{text}</p>
      <time dateTime={time}>
        {new Date(time).toLocaleString("en-US", {
          timeZone: "America/New_York",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })}
      </time>
    </div>
  );
}
