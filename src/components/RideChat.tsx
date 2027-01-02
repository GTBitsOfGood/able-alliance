"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import {
  PaperPlaneRightIcon,
  UserCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useEffect, useRef, type ReactNode } from "react";
import ChatSystemMessage from "@/components/ChatSystemMessage";
import type { useRideChat } from "@/hooks/useRideChat";
import { formatEstTime } from "@/utils/dateEst";
import type { ChatMessageResponse, RouteResponse } from "@/types/api";
import { getChatSenderType, isOwnChatMessage } from "@/utils/chat";
import { UserType } from "@db/generated/enums";

type RideChatProps = {
  title: string;
  subtitle?: string;
  presentation?: "dialog" | "inline" | "panel";
  headerAccessory?: ReactNode;
  messages: ChatMessageResponse[];
  failedMessages: { id: number; text: string; retry: () => void }[];
  currentUserId: string;
  currentUserType: UserType;
  studentId: string;
  driverId: string | null;
  input: string;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onClose: () => void;
  connected: boolean;
  readOnly: boolean;
  loading?: boolean;
  error?: string | null;
};

/** The same transcript and composer for students, drivers, and admins. */
export default function RideChat({
  title,
  subtitle,
  presentation = "inline",
  headerAccessory,
  messages,
  failedMessages,
  currentUserId,
  currentUserType,
  studentId,
  driverId,
  input,
  onInputChange,
  onSend,
  onClose,
  connected,
  readOnly,
  loading = false,
  error,
}: RideChatProps) {
  const transcriptRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [messages, failedMessages.length]);

  useEffect(() => {
    if (presentation !== "dialog") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [presentation, onClose]);

  const content = (
    <section
      className={`flex flex-col ${presentation === "dialog" ? "size-full animate-[slideInFromRight_0.2s_ease-out] bg-solid-bg-base shadow-[-0.2rem_0_1.6rem_var(--color-shadow)] tablet:w-[min(62rem,100vw)]" : ""} ${presentation === "panel" ? "h-full min-h-0 min-w-0 bg-solid-bg-base" : ""} ${presentation === "inline" ? "max-h-240 min-h-128 overflow-hidden rounded-[0.8rem] border border-grey-stroke-weak" : ""}`}
      role={presentation === "dialog" ? "dialog" : undefined}
      aria-modal={presentation === "dialog" || undefined}
      aria-label={title}
      onClick={(event) => event.stopPropagation()}
    >
      <div
        className={`flex items-center justify-between border-b border-grey-off-state bg-solid-bg-sunken px-[1.7rem] py-[2.1rem] [&_>_div]:min-w-0 ${presentation === "panel" ? "gap-[1.6rem]" : ""}`}
      >
        <div>
          <h2 className="m-0 text-desktop-heading-3 wrap-anywhere text-grey-text-strong">
            {title}
          </h2>
          {subtitle && (
            <p className="m-[0.4rem_0_0] text-(length:--text-mobile-paragraph-2) text-grey-text-weak">
              {subtitle}
            </p>
          )}
        </div>
        {headerAccessory}
        <button
          type="button"
          className="flex size-16 shrink-0 cursor-pointer items-center justify-center rounded-[0.6rem] border-none bg-transparent
            p-0 text-grey-text-strong [transition:all_0.2s_ease] hover:bg-grey-fill-weak focus:bg-grey-fill-weak
            focus:outline-none"
          onClick={onClose}
          aria-label="Close chat"
        >
          <XIcon size={ICON_SIZES.control} aria-hidden="true" />
        </button>
      </div>
      {error && (
        <div
          className="border-b border-b-status-red-stroke-weak bg-status-red-fill px-[2.4rem] py-[1.2rem]"
          role="alert"
        >
          <p className="m-0 text-(length:--text-mobile-paragraph-2) text-status-red-text">
            {error}
          </p>
        </div>
      )}
      <div
        className={`flex min-h-0 flex-1 flex-col gap-[0.8rem] overflow-y-auto px-[1.6rem] py-8 tablet:py-[2.6rem] ${
          presentation === "panel" ? "tablet:px-[4.2rem]" : "tablet:px-[3.2rem]"
        }`}
        ref={transcriptRef}
        role="log"
        aria-label="Ride chat messages"
        aria-live="polite"
      >
        {loading && <p className={styles.noMessages}>Loading transcript...</p>}
        {!loading && messages.length === 0 && failedMessages.length === 0 && (
          <p className={styles.noMessages}>No messages yet.</p>
        )}
        {messages.map((message, index) => {
          if (message.senderId === null)
            return (
              <ChatSystemMessage
                key={message.id}
                text={message.text}
                time={message.time}
              />
            );
          const role = getChatSenderType(message, studentId, driverId);
          const own = isOwnChatMessage(message, currentUserId, currentUserType);
          const admin = role === UserType.Admin;
          const grouped =
            !own &&
            index > 0 &&
            messages[index - 1].senderId === message.senderId &&
            messages[index - 1].senderType === message.senderType &&
            getChatSenderType(messages[index - 1], studentId, driverId) ===
              role;
          const label = message.author
            ? `${role}: ${message.author.name}`
            : role;
          return (
            <div
              key={message.id}
              className={`flex items-start gap-4 ${own ? "justify-end" : ""}`}
            >
              {!own &&
                (grouped ? (
                  <div className="w-[3.6rem] shrink-0" />
                ) : (
                  <div className="mt-[2.4rem] flex size-[3.6rem] shrink-0 items-center justify-center rounded-full bg-grey-text-strong text-solid-bg-base">
                    <UserCircleIcon
                      size={ICON_SIZES.control}
                      aria-hidden="true"
                    />
                  </div>
                ))}
              <div
                className={`flex max-w-[85%] min-w-0 flex-col gap-[0.6rem] tablet:max-w-[82%] ${own ? "items-end" : "items-start"}`}
              >
                <span className="block text-desktop-small font-normal text-grey-stroke-strong">
                  {own ? `${label} (you)` : label}
                </span>
                <div
                  className={`max-w-full rounded-[0.8rem] px-[1.9rem] py-[1.2rem] wrap-break-word ${
                    own
                      ? "rounded-br-none bg-brand-text text-solid-bg-sunken"
                      : "rounded-bl-none bg-status-grey text-grey-text-strong"
                  } ${admin ? "border border-brand-stroke-weak" : ""}`}
                >
                  <p className="m-0 text-desktop-paragraph-1 font-normal whitespace-pre-wrap">
                    {message.text}
                  </p>
                </div>
                <time
                  className="text-desktop-small text-grey-stroke-strong"
                  dateTime={message.time}
                  title={new Date(message.time).toLocaleString("en-US", {
                    timeZone: "America/New_York",
                    timeZoneName: "short",
                  })}
                >
                  {new Date(message.time).toLocaleTimeString("en-US", {
                    timeZone: "America/New_York",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </div>
            </div>
          );
        })}
        {failedMessages.map(({ id, text, retry }) => (
          <div key={id} className="max-w-[85%] self-end text-right">
            <p className="m-0 text-desktop-paragraph-1 wrap-anywhere whitespace-pre-wrap text-grey-text-strong">
              {text}
            </p>
            <span className="text-desktop-small text-status-red-text">
              Message not sent.{" "}
            </span>
            <button
              type="button"
              onClick={retry}
              disabled={!connected || readOnly}
              className="cursor-pointer text-desktop-small text-brand-text underline disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        ))}
      </div>
      {readOnly ? (
        <p className="m-0 px-8 py-[1.4rem] text-center text-(length:--text-mobile-paragraph-2) text-grey-text-weak">
          This ride has ended. The chat is read-only.
        </p>
      ) : (
        <form
          className="mx-[1.6rem] mb-[1.6rem] flex shrink-0 items-center gap-4 rounded-[2.4rem] border
                      border-grey-stroke-weak bg-solid-bg-sunken p-[0.9rem_1rem_0.9rem_1.7rem] tablet:mx-[2.4rem] tablet:mb-[2.6rem]"
          onSubmit={(event) => {
            event.preventDefault();
            if (connected && input.trim()) onSend();
          }}
        >
          <input
            type="text"
            className="min-w-0 flex-1 rounded-[2.4rem] border-0 bg-solid-bg-sunken p-0 text-desktop-paragraph-1
              text-grey-text-strong placeholder:text-grey-text-weak focus:border-brand-text focus:outline-none
              disabled:cursor-not-allowed disabled:opacity-50"
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            placeholder="Type a message..."
            aria-label="Chat message"
            disabled={!connected}
          />
          <button
            type="submit"
            className="flex size-[4.2rem] shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-brand-text
              p-0 text-solid-bg-base [transition:background-color_0.15s_ease] focus:bg-brand-pressed focus:outline-none
              enabled:hover:bg-brand-pressed disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!connected || !input.trim()}
            aria-label="Send message"
          >
            <PaperPlaneRightIcon
              size={ICON_SIZES.control}
              weight="regular"
              aria-hidden="true"
            />
          </button>
        </form>
      )}
    </section>
  );
  return presentation === "dialog" ? (
    <div
      className="fixed inset-0 z-1000 flex items-stretch justify-end bg-overlay"
      onClick={onClose}
    >
      {content}
    </div>
  ) : (
    content
  );
}

const styles = {
  noMessages:
    "flex items-center justify-center min-h-100 text-grey-text-weak text-(length:--text-mobile-paragraph-2) [&_p]:m-0",
};

export function RideChatDialog({
  route,
  chat,
  currentUserId,
  currentUserType,
  onClose,
}: Pick<RideChatProps, "currentUserId" | "onClose"> & {
  route: RouteResponse;
  chat: ReturnType<typeof useRideChat>;
  currentUserType: typeof UserType.Driver | typeof UserType.Student;
}) {
  const isDriver = currentUserType === UserType.Driver;
  const recipient = isDriver ? route.student : route.shift?.driver;
  const name =
    recipient &&
    `${recipient.preferredName || recipient.firstName} ${recipient.lastName}`.trim();

  return (
    <RideChat
      presentation="dialog"
      title={
        name
          ? `Chat with ${isDriver ? "Student" : "Driver"}: ${name}`
          : "Ride chat"
      }
      subtitle={`${route.pickup.name} → ${route.dropoff.name} · ${formatEstTime(new Date(route.scheduledPickupTime))}`}
      messages={chat.messages}
      failedMessages={chat.failedMessages}
      currentUserId={currentUserId}
      currentUserType={currentUserType}
      studentId={route.student.id}
      driverId={route.shift?.driver?.id ?? null}
      input={chat.input}
      onInputChange={chat.setInput}
      onSend={chat.sendMessage}
      onClose={onClose}
      connected={chat.connected}
      readOnly={chat.readOnly}
      loading={chat.loading}
      error={chat.error}
    />
  );
}
