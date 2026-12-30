"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";

import BogTextInput from "@/components/BogTextInput/BogTextInput";
import type { AdminChatSummaryResponse } from "@/types/api";

type ChatUser = AdminChatSummaryResponse["student"];
export const chatName = (user: ChatUser) =>
  `${user.preferredName || user.firstName} ${user.lastName}`.trim();

export function chatParticipants(chat: AdminChatSummaryResponse) {
  return `Student: ${chatName(chat.student)}, Driver: ${chat.driver ? chatName(chat.driver) : "Unassigned"}`;
}

export function chatTime(value: string | null) {
  return value
    ? new Date(value).toLocaleTimeString("en-US", {
        timeZone: "America/New_York",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
}

export default function ChatListSection({
  title,
  chats,
  search,
  onSearch,
  selectedId,
  onSelect,
  loading,
}: {
  title: "Active Chats" | "Closed Chats";
  chats: AdminChatSummaryResponse[];
  search: string;
  onSearch: (value: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading: boolean;
}) {
  const query = search.trim().toLowerCase();
  const filtered = chats.filter((chat) =>
    [
      chatParticipants(chat),
      chat.pickup.name,
      chat.dropoff.name,
      chat.preview,
      new Date(chat.scheduledPickupTime).toLocaleDateString("en-US", {
        timeZone: "America/New_York",
      }),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );
  const headingId = title === "Active Chats" ? "active-chats" : "closed-chats";
  return (
    <section
      className="flex min-w-0 flex-col gap-[1.6rem]"
      aria-labelledby={headingId}
    >
      <h1
        id={headingId}
        className="m-0 font-heading text-mobile-display desktop:text-desktop-display"
      >
        {title}
      </h1>
      <label className="block">
        <span className="absolute size-px overflow-hidden border-0 p-0 whitespace-nowrap [clip-path:inset(50%)]">
          Search {title.toLowerCase()}
        </span>
        <BogTextInput
          type="search"
          name={headingId + "-search"}
          placeholder="Search for a chat..."
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          className="[&_input]:h-[3.6rem] [&_input]:rounded-[0.6rem] [&_input]:bg-solid-bg-base [&_input]:px-[0.8rem]
            [&_input]:py-[0.6rem] [&_input]:text-(length:--text-mobile-paragraph-2)
            [&_input:focus-visible]:[outline:0.2rem_solid_var(--color-brand-text)] [&_input:focus-visible]:outline-offset-2"
          iconProps={{
            position: "right",
            icon: (
              <MagnifyingGlassIcon
                size={ICON_SIZES.inline}
                aria-hidden="true"
              />
            ),
          }}
        />
      </label>
      <div className="mt-2 flex min-w-0 flex-col">
        {loading ? (
          <p
            className="m-0 px-0 py-[1.6rem] text-desktop-paragraph-2 leading-(--text-desktop-paragraph-1--line-height) text-grey-stroke-strong"
            role="status"
          >
            Loading chats...
          </p>
        ) : filtered.length === 0 ? (
          <p className="m-0 px-0 py-[1.6rem] text-desktop-paragraph-2 leading-(--text-desktop-paragraph-1--line-height) text-grey-stroke-strong">
            {query
              ? "No chats match your search."
              : `There are no ${title === "Active Chats" ? "active" : "closed"} chats at this time.`}
          </p>
        ) : (
          filtered.map((chat) => (
            <button
              type="button"
              key={chat.id}
              className={`flex w-full cursor-pointer flex-col gap-[1.4rem] rounded-[0.8rem] border-b border-b-grey-fill-weak
                  bg-transparent p-[1.6rem] text-left font-paragraph hover:bg-grey-fill-weaker
                  focus-visible:[outline:0.2rem_solid_var(--color-brand-text)] focus-visible:-outline-offset-2 ${selectedId === chat.id ? "bg-admin-bg hover:bg-admin-bg" : ""}`}
              onClick={() => onSelect(chat.id)}
              aria-pressed={selectedId === chat.id}
              aria-controls="chat-conversation"
              title={chatParticipants(chat)}
            >
              <span className="flex w-full min-w-0 items-baseline justify-between gap-[1.2rem]">
                <span className="truncate text-desktop-paragraph-1 font-semibold">
                  {chatParticipants(chat)}
                </span>
                <time
                  className="shrink-0 text-(length:--text-mobile-paragraph-2) leading-(--text-desktop-paragraph-2--line-height) text-grey-stroke-strong"
                  dateTime={chat.lastActivity}
                  title={new Date(chat.lastActivity).toLocaleString("en-US", {
                    timeZone: "America/New_York",
                  })}
                >
                  {chatTime(chat.lastActivity)}
                </time>
              </span>
              <span className="grid w-full grid-cols-2 gap-[1.6rem] text-desktop-paragraph-2">
                <span className="flex min-w-0 flex-col gap-[0.8rem]">
                  <strong className="font-semibold">
                    {chatTime(chat.scheduledPickupTime)}
                  </strong>
                  <span className="truncate">{chat.pickup.name}</span>
                </span>
                <span className="flex min-w-0 flex-col gap-[0.8rem] text-right">
                  <strong className="font-semibold">
                    {chatTime(chat.estimatedDropoffTime)}
                  </strong>
                  <span className="truncate">{chat.dropoff.name}</span>
                </span>
              </span>
              <span className="block w-full truncate text-desktop-paragraph-2 text-grey-stroke-strong">
                {chat.preview}
              </span>
            </button>
          ))
        )}
      </div>
    </section>
  );
}
