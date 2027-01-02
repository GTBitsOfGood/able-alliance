"use client";

import { toast } from "react-toast";
import { apiRequestJson } from "@/lib/apiClient";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import AdminChatView from "@/components/admin/AdminChatView";
import Button from "@/components/ui/Button";
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { isRideChatOpen } from "@/utils/routeStatus";
import { type AdminChatSummaryResponse } from "@/types/api";
import { UserType } from "@db/generated/enums";
import { ICON_SIZES } from "@/styles/iconSizes";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import TextInput from "@/components/ui/TextInput";

export default function AdminChatsPage() {
  const { data: session, status: sessionStatus } = useSession();
  const [chats, setChats] = useState<AdminChatSummaryResponse[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeSearch, setActiveSearch] = useState("");
  const [closedSearch, setClosedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const requestId = useRef(0);
  const isAuthorized =
    session?.user?.activeType === UserType.Admin ||
    session?.user?.activeType === UserType.SuperAdmin;

  const loadChats = useCallback(
    async (signal?: AbortSignal) => {
      if (sessionStatus !== "authenticated" || !isAuthorized) return;
      const current = ++requestId.current;
      try {
        const data = await apiRequestJson<AdminChatSummaryResponse[]>(
          "/api/chats",
          { signal },
        );
        if (current !== requestId.current || signal?.aborted) return;
        setChats(data);
        setError(null);
      } catch (caught) {
        if (current !== requestId.current || signal?.aborted) return;
        const failureMessage =
          caught instanceof Error ? caught.message : "Unable to load chats.";
        toast.error(failureMessage);
        setError(failureMessage);
      } finally {
        if (current === requestId.current && !signal?.aborted)
          setLoading(false);
      }
    },
    [sessionStatus, isAuthorized],
  );

  useEffect(() => {
    const controller = new AbortController();
    // This starts an asynchronous API request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadChats(controller.signal);
    // Refresh previews for conversations other than the one currently open.
    const refresh = () => {
      if (document.visibilityState === "visible")
        void loadChats(controller.signal);
    };
    const interval = window.setInterval(refresh, 15_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadChats]);
  useRouteUpdates(() => {
    void loadChats();
  });

  const selected = chats.find((chat) => chat.id === selectedId);
  const active = chats.filter((chat) => isRideChatOpen(chat.status));
  const closed = chats.filter((chat) => !isRideChatOpen(chat.status));

  if (sessionStatus !== "loading" && !isAuthorized)
    return (
      <main className="px-(--layout-admin-pad-x) py-(--layout-content-pad-y)">
        <h1 className="m-0 font-heading text-mobile-display desktop:text-desktop-display">
          Chats
        </h1>
        <p role="alert">You do not have access to chats.</p>
      </main>
    );

  return (
    <main
      className="grid h-dvh min-w-0 grid-cols-1 overflow-hidden bg-solid-bg-base text-grey-text-strong desktop:grid-cols-[minmax(32rem,571fr)_minmax(0,620fr)]"
      aria-label="Ride chats"
    >
      <div
        className={`flex min-w-0 flex-col gap-[5.4rem] overflow-y-auto px-8 py-[2.4rem] desktop:px-[clamp(2rem,4.1vw,5.9rem)] desktop:py-18 ${selected ? "max-desktop:hidden" : ""}`}
      >
        {error && (
          <div
            className="text-(length:--text-mobile-paragraph-2) text-status-red-text [&_p]:m-[0_0_1.2rem]"
            role="alert"
          >
            <p>{error}</p>
            <Button
              variant="secondary"
              size="small"
              onClick={() => {
                void loadChats();
              }}
            >
              Retry
            </Button>
          </div>
        )}
        <ChatListSection
          title="Active Chats"
          chats={active}
          search={activeSearch}
          onSearch={setActiveSearch}
          selectedId={selectedId}
          onSelect={setSelectedId}
          loading={loading}
        />
        <ChatListSection
          title="Closed Chats"
          chats={closed}
          search={closedSearch}
          onSearch={setClosedSearch}
          selectedId={selectedId}
          onSelect={setSelectedId}
          loading={loading}
        />
      </div>
      <div
        id="chat-conversation"
        className={`min-h-0 min-w-0 desktop:border-l desktop:border-grey-stroke-weak ${!selected ? "max-desktop:hidden" : ""}`}
      >
        {selected ? (
          <AdminChatView
            key={selected.id}
            presentation="panel"
            routeId={selected.id}
            rideLabel={chatParticipants(selected)}
            routeStatus={selected.status}
            studentId={selected.student.id}
            driverId={selected.driver?.id ?? null}
            onClose={() => setSelectedId(null)}
            onActivity={() => {
              void loadChats();
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center p-[2.4rem] text-center text-(length:--text-desktop-paragraph-1) text-grey-stroke-strong">
            <p>Select a chat to view.</p>
          </div>
        )}
      </div>
    </main>
  );
}

type ChatUser = AdminChatSummaryResponse["student"];
const chatName = (user: ChatUser) =>
  `${user.preferredName || user.firstName} ${user.lastName}`.trim();

function chatParticipants(chat: AdminChatSummaryResponse) {
  return `Student: ${chatName(chat.student)}, Driver: ${chat.driver ? chatName(chat.driver) : "Unassigned"}`;
}

function chatTime(value: string | null) {
  return value
    ? new Date(value).toLocaleTimeString("en-US", {
        timeZone: "America/New_York",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
}

function ChatListSection({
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
        <TextInput
          type="search"
          name={headingId + "-search"}
          placeholder="Search for a chat..."
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          inputClassName="h-[3.6rem] rounded-[0.6rem] bg-solid-bg-base px-[0.8rem]
            py-[0.6rem] text-(length:--text-mobile-paragraph-2)
            focus-visible:[outline:0.2rem_solid_var(--color-brand-text)] focus-visible:outline-offset-2"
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
