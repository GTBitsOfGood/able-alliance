"use client";

import { apiRequest, apiRequestJson } from "@/lib/apiClient";
import { ICON_SIZES } from "@/styles/iconSizes";
import { SignOutIcon } from "@phosphor-icons/react";
import { hasUserType, isAdmin, userTypeLabel } from "@/utils/userTypes";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatEstDate, formatEstTime } from "@/utils/dateEst";
import Button from "@/components/ui/Button";
import TextInput from "@/components/ui/TextInput";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import { ProfileRidesTab } from "./ProfileRidesTab";
import { UserType } from "@db/generated/enums";
import Switch from "@/components/ui/Switch";
import { type DriverProfileResponse } from "@/services/users";
import { type UserResponse } from "@/types/api";

enum ProfileTab {
  Profile = "profile",
  Rides = "rides",
  Shifts = "shifts",
  Settings = "settings",
}
type ProfileUserResponse = UserResponse | DriverProfileResponse;

function avatarClass(type: UserType): string {
  switch (type) {
    case UserType.Student:
      return "bg-[#ffcb14]";
    case UserType.Driver:
      return "bg-status-green-text";
    case UserType.Admin:
    case UserType.SuperAdmin:
      return "bg-status-red-text";
    default:
      return "bg-[#ffcb14]";
  }
}

export function ProfileView({
  user,
  canEdit = false,
  viewerType = UserType.Student,
  isOwnProfile = false,
  canDelete = false,
}: {
  user: ProfileUserResponse;
  canEdit?: boolean;
  viewerType?: UserType;
  isOwnProfile?: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProfileTab>(ProfileTab.Profile);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [draftPreferredName, setDraftPreferredName] = useState(
    user.preferredName ?? "",
  );
  const [draftNotes, setDraftNotes] = useState(user.studentInfo?.notes ?? "");
  const [draftEligibilityEndDate, setDraftEligibilityEndDate] = useState("");
  const [draftAccessibility, setDraftAccessibility] = useState<string[]>(
    user.studentInfo?.accessibilityNeeds.map(({ label }) => label) ?? [],
  );

  const [displayUser, setDisplayUser] = useState(user);
  const [accommodationOptions, setAccommodationOptions] = useState<string[]>(
    [],
  );
  const settings = "settings" in user ? user.settings : null;

  const [notifications, setNotifications] = useState({
    driverAssigned: settings?.driverAssigned ?? false,
    driverEnRoute: settings?.driverEnRoute ?? false,
    rideCancelled: settings?.rideCancelled ?? false,
    rideAssigned: settings?.rideAssigned ?? false,
    rideCompleted: settings?.rideCompleted ?? false,
    rideDelayed: settings?.rideDelayed ?? false,
    newMessageFromDriver: settings?.newMessageFromDriver ?? false,
  });

  const [draftNotifications, setDraftNotifications] = useState(notifications);
  const [editingNotifications, setEditingNotifications] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [notificationSaveError, setNotificationSaveError] = useState<
    string | null
  >(null);

  const fetchAccommodations = useCallback(() => {
    if (hasUserType(user, UserType.Student)) {
      apiRequestJson<{ label: string }[]>("/api/accommodations")
        .then((data: { label: string }[]) =>
          setAccommodationOptions(data.map((d) => d.label)),
        )
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    fetchAccommodations();
  }, [fetchAccommodations]);

  const avatarLetter =
    displayUser.firstName.trim().charAt(0).toUpperCase() || "?";
  const displayName = [displayUser.firstName, displayUser.lastName]
    .filter(Boolean)
    .join(" ");
  const showAccommodations = hasUserType(displayUser, UserType.Student);
  const studentInfo = "email" in displayUser ? displayUser.studentInfo : null;
  const eligibilityEndDate = studentInfo?.eligibilityEndDate
    ? new Date(studentInfo.eligibilityEndDate).toISOString().slice(0, 10)
    : "";

  function handleEdit() {
    setDraftPreferredName(displayUser.preferredName ?? "");
    setDraftNotes(displayUser.studentInfo?.notes ?? "");
    setDraftEligibilityEndDate(eligibilityEndDate);
    setDraftAccessibility(
      displayUser.studentInfo?.accessibilityNeeds.map(({ label }) => label) ??
        [],
    );
    setSaveError(null);
    fetchAccommodations();
    setEditing(true);
  }

  function handleCancel() {
    setEditing(false);
    setSaveError(null);
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiRequest(`/api/users/${displayUser.id}`, {
        method: "DELETE",
      });
      router.push("/admin/directory/students");
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Failed to delete user");
      setDeleting(false);
      setShowDeleteModal(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    try {
      const patchBody: Record<string, unknown> = {
        preferredName: draftPreferredName.trim() || null,
      };
      if (showAccommodations) {
        if (isAdmin(viewerType)) {
          patchBody.eligibilityEndDate = draftEligibilityEndDate || null;
        }
        patchBody.notes = draftNotes.trim() || null;
        patchBody.accessibilityNeeds =
          draftAccessibility.length > 0 ? draftAccessibility : null;
      }
      const updated = await apiRequestJson<UserResponse>(
        `/api/users/${displayUser.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patchBody),
        },
      );
      setDisplayUser(updated);
      setEditing(false);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  }

  function handleNotificationToggle(
    key: keyof typeof notifications,
    value: boolean,
  ) {
    setDraftNotifications((prev) => ({ ...prev, [key]: value }));
  }

  function handleEditNotifications() {
    setDraftNotifications(notifications);
    setNotificationSaveError(null);
    setEditingNotifications(true);
  }

  function handleCancelNotifications() {
    setDraftNotifications(notifications);
    setNotificationSaveError(null);
    setEditingNotifications(false);
  }

  async function handleSaveNotifications() {
    setSavingNotifications(true);
    setNotificationSaveError(null);

    try {
      const updated = await apiRequestJson<UserResponse>(
        `/api/users/${displayUser.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            settings: draftNotifications,
          }),
        },
      );
      setDisplayUser(updated);
      setNotifications(draftNotifications);
      setEditingNotifications(false);
    } catch (e) {
      setNotificationSaveError(
        e instanceof Error
          ? e.message
          : "Failed to update notification settings",
      );
    } finally {
      setSavingNotifications(false);
    }
  }

  const showSettingsTab =
    canEdit &&
    (hasUserType(displayUser, UserType.Student) ||
      hasUserType(displayUser, UserType.Driver));
  const showShiftsTab = canEdit && hasUserType(displayUser, UserType.Driver);
  const showRidesTab =
    (hasUserType(displayUser, UserType.Student) ||
      hasUserType(displayUser, UserType.Driver)) &&
    (viewerType === UserType.Admin || viewerType === UserType.SuperAdmin);

  return (
    <div className="box-border min-h-screen bg-solid-bg-base px-(--layout-content-pad-x) py-(--layout-content-pad-y)">
      <div className="mx-auto w-full max-w-(--layout-content-max)">
        {/* Header */}
        <header className="mb-8 flex max-w-6xl items-center gap-8">
          <div
            className={`flex size-40 shrink-0 items-center justify-center rounded-[9999px] text-(length:--text-desktop-display) font-medium text-solid-bg-base ${avatarClass(isOwnProfile ? viewerType : displayUser.types[0]) ?? ""}`}
          >
            {avatarLetter}
          </div>
          <div className="flex flex-col gap-[0.3rem]">
            <h1 className="m-0 text-desktop-heading-2 text-grey-text-strong">
              {displayName}
            </h1>
            <span className="font-paragraph text-desktop-paragraph-1 font-semibold text-grey-stroke-strong">
              {displayUser.types.map(userTypeLabel).join(" · ")}
            </span>
          </div>
        </header>

        {/* Tabs */}
        <div className="mb-[2.4rem] flex max-w-6xl gap-0 border-b border-b-grey-stroke-weak">
          <button
            type="button"
            className={`relative -mb-px cursor-pointer border-b-[3px] border-b-transparent bg-transparent px-[2.4rem] py-[1.2rem] font-paragraph text-[1.6rem] font-normal text-grey-text-weak [transition:color_0.15s] hover:text-grey-text-strong ${activeTab === ProfileTab.Profile ? "border-b-2! border-b-grey-text-strong! font-semibold text-grey-text-strong!" : ""}`}
            onClick={() => setActiveTab(ProfileTab.Profile)}
          >
            Profile
          </button>
          {showRidesTab && (
            <button
              type="button"
              className={`relative -mb-px cursor-pointer border-b-[3px] border-b-transparent bg-transparent px-[2.4rem] py-[1.2rem] font-paragraph text-[1.6rem] font-normal text-grey-text-weak [transition:color_0.15s] hover:text-grey-text-strong ${activeTab === ProfileTab.Rides ? "border-b-2! border-b-grey-text-strong! font-semibold text-grey-text-strong!" : ""}`}
              onClick={() => setActiveTab(ProfileTab.Rides)}
            >
              Rides
            </button>
          )}
          {showShiftsTab && (
            <button
              type="button"
              className={`relative -mb-px cursor-pointer border-b-[3px] border-b-transparent bg-transparent px-[2.4rem] py-[1.2rem] font-paragraph text-[1.6rem] font-normal text-grey-text-weak [transition:color_0.15s] hover:text-grey-text-strong ${activeTab === ProfileTab.Shifts ? "border-b-2! border-b-grey-text-strong! font-semibold text-grey-text-strong!" : ""}`}
              onClick={() => setActiveTab(ProfileTab.Shifts)}
            >
              Shifts
            </button>
          )}
          {showSettingsTab && (
            <button
              type="button"
              className={`relative -mb-px cursor-pointer border-b-[3px] border-b-transparent bg-transparent px-[2.4rem] py-[1.2rem] font-paragraph text-[1.6rem] font-normal text-grey-text-weak [transition:color_0.15s] hover:text-grey-text-strong ${activeTab === ProfileTab.Settings ? "border-b-2! border-b-grey-text-strong! font-semibold text-grey-text-strong!" : ""}`}
              onClick={() => setActiveTab(ProfileTab.Settings)}
            >
              Settings
            </button>
          )}
        </div>

        {/* Rides tab */}
        {activeTab === ProfileTab.Rides && showRidesTab && (
          <ProfileRidesTab
            userId={displayUser.id}
            userType={
              hasUserType(displayUser, UserType.Student)
                ? UserType.Student
                : UserType.Driver
            }
          />
        )}

        {/* Card */}
        {activeTab === ProfileTab.Profile && (
          <section className="max-w-6xl rounded-[0.8rem] border border-grey-off-state bg-solid-bg-base p-[3.2rem]">
            {/* Card header */}
            <div className="mb-[2.8rem] flex items-center justify-between gap-4">
              <h2 className="m-0 font-heading text-desktop-heading-4 text-grey-text-strong">
                Personal Information
              </h2>
              {editing ? (
                <div className="flex items-center gap-4">
                  <Button
                    variant="secondary"
                    size="medium"
                    onClick={handleCancel}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="medium"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                </div>
              ) : (
                canEdit && (
                  <Button
                    variant="secondary"
                    size="medium"
                    onClick={handleEdit}
                  >
                    Edit information
                  </Button>
                )
              )}
            </div>

            {saveError && (
              <p
                className="mb-[1.6rem] text-[1.3rem] text-status-red-text"
                role="alert"
              >
                {saveError}
              </p>
            )}

            {/* Personal info fields */}
            <div className="flex flex-col gap-[2.4rem]">
              {/* Row 1: First + Last name */}
              <div className="flex gap-12">
                <div className="flex flex-1 flex-col gap-[0.4rem]">
                  <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-weak">
                    First Name
                  </span>
                  {editing ? (
                    <input
                      className="box-border w-full cursor-not-allowed rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken px-4 py-3 font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-weak outline-none"
                      value={displayUser.firstName || ""}
                      disabled
                      readOnly
                    />
                  ) : (
                    <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-strong">
                      {displayUser.firstName || "-"}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-[0.4rem]">
                  <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-weak">
                    Last Name
                  </span>
                  {editing ? (
                    <input
                      className="box-border w-full cursor-not-allowed rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken px-4 py-3 font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-weak outline-none"
                      value={displayUser.lastName || ""}
                      disabled
                      readOnly
                    />
                  ) : (
                    <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-strong">
                      {displayUser.lastName || "-"}
                    </span>
                  )}
                </div>
              </div>

              {/* Row 2: Preferred name */}
              <div className="flex gap-12">
                <div className="flex max-w-[calc(50%-1.5rem)] flex-[0_0_calc(50%-1.5rem)] flex-col gap-[0.4rem]">
                  <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-weak">
                    Preferred Name
                  </span>
                  {editing ? (
                    <input
                      className="box-border w-full rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-base px-4 py-3 font-paragraph
                        text-(length:--text-desktop-paragraph-2) text-grey-text-strong outline-none focus:border-brand-accent"
                      value={draftPreferredName}
                      onChange={(e) => setDraftPreferredName(e.target.value)}
                      placeholder="Optional"
                    />
                  ) : (
                    <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-strong">
                      {displayUser.preferredName?.trim() || "-"}
                    </span>
                  )}
                </div>
              </div>

              {"email" in displayUser && (
                <div className="flex gap-12">
                  <div className="flex max-w-[calc(50%-1.5rem)] flex-[0_0_calc(50%-1.5rem)] flex-col gap-[0.4rem]">
                    <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-weak">
                      GT Email
                    </span>
                    {editing ? (
                      <input
                        className="box-border w-full cursor-not-allowed rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken px-4 py-3 font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-weak outline-none"
                        value={displayUser.email}
                        disabled
                        readOnly
                      />
                    ) : (
                      <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-strong">
                        {displayUser.email}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
            {showAccommodations && "email" in displayUser && (
              <div className="mt-8 flex max-w-[38.4rem] flex-col gap-[0.4rem]">
                {editing && isAdmin(viewerType) ? (
                  <TextInput
                    name="eligibilityEndDate"
                    type="date"
                    label="Eligibility end date (optional)"
                    value={draftEligibilityEndDate}
                    onChange={(event) =>
                      setDraftEligibilityEndDate(event.target.value)
                    }
                  />
                ) : (
                  <>
                    <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-weak">
                      Eligibility end date
                    </span>
                    <span className="font-paragraph text-desktop-paragraph-1 text-grey-text-strong">
                      {eligibilityEndDate
                        ? new Date(eligibilityEndDate).toLocaleDateString(
                            "en-US",
                            {
                              timeZone: "UTC",
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                        : "Not set"}
                    </span>
                  </>
                )}
              </div>
            )}
            {/* Accommodations section */}
            {showAccommodations && (
              <section className="mt-[3.2rem] border-t border-t-grey-stroke-weak pt-[3.2rem]">
                <h3 className="m-[0_0_2rem_0] font-heading text-desktop-heading-4 text-grey-text-strong">
                  Accommodations
                </h3>
                <div className="flex flex-col gap-8">
                  {/* Accommodations field */}
                  <div className="flex flex-col gap-[0.6rem]">
                    <span className="font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-weak">
                      Accommodations
                    </span>
                    {editing ? (
                      <div className="flex max-w-[38.4rem] flex-col gap-[0.8rem]">
                        <div className="relative">
                          <select
                            value=""
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val && !draftAccessibility.includes(val)) {
                                setDraftAccessibility([
                                  ...draftAccessibility,
                                  val,
                                ]);
                              }
                            }}
                            className="w-full cursor-pointer appearance-none rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken px-4 py-3 pr-[2.4rem] font-paragraph text-[1.4rem] text-grey-text-weak outline-none"
                          >
                            <option value="" disabled>
                              Select from list
                            </option>
                            {accommodationOptions
                              .filter(
                                (opt) => !draftAccessibility.includes(opt),
                              )
                              .map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                          </select>
                          <span className="pointer-events-none absolute top-1/2 right-4 inline-block size-[1.2rem] transform-[translateY(-50%)] bg-grey-text-weak [clip-path:polygon(20%_35%,50%_65%,80%_35%,90%_45%,50%_80%,10%_45%)]" />
                        </div>
                        {draftAccessibility.length > 0 && (
                          <div className="flex flex-wrap gap-[0.8rem]">
                            {draftAccessibility.map((opt) => (
                              <span
                                key={opt}
                                className="inline-flex items-center gap-[0.6rem] rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken px-4 py-2 font-paragraph text-[1.4rem] text-grey-text-strong"
                              >
                                {opt}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftAccessibility(
                                      draftAccessibility.filter(
                                        (v) => v !== opt,
                                      ),
                                    )
                                  }
                                  className="cursor-pointer border-none bg-transparent p-0 text-2xl leading-none text-grey-text-strong"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-[0.2rem]">
                        {(displayUser.studentInfo?.accessibilityNeeds ?? [])
                          .length > 0 ? (
                          (
                            displayUser.studentInfo?.accessibilityNeeds ?? []
                          ).map((need) => (
                            <span
                              key={need.label}
                              className="font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-strong"
                            >
                              {need.label}
                            </span>
                          ))
                        ) : (
                          <span className="font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-strong">
                            -
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Additional Comments field */}
                  <div className="flex flex-col gap-[0.6rem]">
                    <span className="font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-weak">
                      Additional Comments
                    </span>
                    {editing ? (
                      <textarea
                        className="box-border w-full max-w-[38.4rem] resize-y rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-base
                          px-4 py-3 font-paragraph text-(length:--text-desktop-paragraph-2) leading-[160%] text-grey-text-strong
                          outline-none focus:border-brand-accent"
                        placeholder="Enter any other comments you would like the driver to know about"
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        rows={4}
                      />
                    ) : (
                      <span className="font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-strong">
                        {displayUser.studentInfo?.notes?.trim() || "-"}
                      </span>
                    )}
                  </div>
                </div>
              </section>
            )}
          </section>
        )}

        {activeTab === ProfileTab.Settings && showSettingsTab && (
          <section className="max-w-6xl rounded-[0.8rem] border border-grey-off-state bg-solid-bg-base p-[3.2rem]">
            <div className="mb-[2.8rem] flex items-center justify-between gap-4">
              <h2 className="m-0 font-heading text-desktop-heading-4 text-grey-text-strong">
                Notifications
              </h2>
              {editingNotifications ? (
                <div className="flex items-center gap-4">
                  <Button
                    variant="secondary"
                    size="medium"
                    onClick={handleCancelNotifications}
                    disabled={savingNotifications}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="medium"
                    onClick={() => void handleSaveNotifications()}
                    disabled={savingNotifications}
                  >
                    {savingNotifications ? "Saving…" : "Save changes"}
                  </Button>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  size="medium"
                  onClick={handleEditNotifications}
                >
                  Edit notifications
                </Button>
              )}
            </div>

            {notificationSaveError && (
              <p
                className="mb-[1.6rem] text-[1.3rem] text-status-red-text"
                role="alert"
              >
                {notificationSaveError}
              </p>
            )}

            <div className="grid gap-[1.2rem]">
              {hasUserType(displayUser, UserType.Student) && (
                <>
                  <Switch
                    checked={draftNotifications.driverAssigned}
                    onCheckedChange={(value) =>
                      handleNotificationToggle("driverAssigned", value)
                    }
                    disabled={!editingNotifications}
                    label="Ride Confirmed / Driver Assigned"
                  />
                  <Switch
                    checked={draftNotifications.driverEnRoute}
                    onCheckedChange={(value) =>
                      handleNotificationToggle("driverEnRoute", value)
                    }
                    disabled={!editingNotifications}
                    label="Driver is En Route"
                  />
                  <Switch
                    checked={draftNotifications.rideCancelled}
                    onCheckedChange={(value) =>
                      handleNotificationToggle("rideCancelled", value)
                    }
                    disabled={!editingNotifications}
                    label="Ride Cancelled"
                  />
                  <Switch
                    checked={draftNotifications.rideCompleted}
                    onCheckedChange={(value) =>
                      handleNotificationToggle("rideCompleted", value)
                    }
                    disabled={!editingNotifications}
                    label="Ride Completed"
                  />
                  <Switch
                    checked={draftNotifications.newMessageFromDriver}
                    onCheckedChange={(value) =>
                      handleNotificationToggle("newMessageFromDriver", value)
                    }
                    disabled={!editingNotifications}
                    label="New Message from Driver"
                  />
                </>
              )}

              {hasUserType(displayUser, UserType.Driver) && (
                <>
                  <Switch
                    checked={draftNotifications.rideAssigned}
                    onCheckedChange={(value) =>
                      handleNotificationToggle("rideAssigned", value)
                    }
                    disabled={!editingNotifications}
                    label="Ride Assigned"
                  />
                  <Switch
                    checked={draftNotifications.rideCancelled}
                    onCheckedChange={(value) =>
                      handleNotificationToggle("rideCancelled", value)
                    }
                    disabled={!editingNotifications}
                    label="Ride Cancelled"
                  />
                </>
              )}
              {(hasUserType(displayUser, UserType.Student) ||
                hasUserType(displayUser, UserType.Driver)) && (
                <Switch
                  checked={draftNotifications.rideDelayed}
                  onCheckedChange={(value) =>
                    handleNotificationToggle("rideDelayed", value)
                  }
                  disabled={!editingNotifications}
                  label="Ride Delayed"
                />
              )}
            </div>
          </section>
        )}

        {activeTab === ProfileTab.Shifts &&
          showShiftsTab &&
          "shifts" in displayUser && (
            <Shifts
              user={displayUser}
              canEdit={canEdit}
              viewerType={viewerType}
            />
          )}

        {isOwnProfile && (
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a
            href="/api/auth/cas/logout"
            className="mt-8 inline-flex cursor-pointer items-center gap-[0.6rem] rounded-[0.6rem] border border-status-red-text
              bg-transparent px-[1.6rem] py-[0.8rem] font-paragraph text-[1.4rem] font-semibold text-status-red-text
              no-underline [transition:background_0.15s] hover:bg-status-red-fill"
          >
            <SignOutIcon size={ICON_SIZES.control} aria-hidden="true" />
            Log out
          </a>
        )}

        {activeTab === ProfileTab.Profile && canDelete && (
          <div className="mt-8 flex flex-col items-start gap-[0.8rem]">
            {deleteError && (
              <p
                className="mb-[1.6rem] text-[1.3rem] text-status-red-text"
                role="alert"
              >
                {deleteError}
              </p>
            )}
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-[0.6rem] rounded-[0.6rem] border border-status-red-text
                bg-transparent px-[1.6rem] py-[0.8rem] font-paragraph text-[1.4rem] font-semibold text-status-red-text
                [transition:background_0.15s] hover:bg-status-red-fill"
              onClick={() => setShowDeleteModal(true)}
            >
              Delete user
            </button>
            <ConfirmActionModal
              open={showDeleteModal}
              onOpenChange={(open) => {
                if (!open) setShowDeleteModal(false);
              }}
              onConfirm={() => void handleDelete()}
              variant="destructive"
              title="Delete User?"
              description="Are you sure you want to delete this user? This action cannot be undone."
              confirmLabel="Delete user"
              confirmingLabel="Deleting…"
              cancelLabel="Nevermind"
              confirming={deleting}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Shifts({
  user,
  canEdit,
  viewerType,
}: {
  user: UserResponse;
  canEdit: boolean;
  viewerType: UserType;
}) {
  if (!hasUserType(user, UserType.Driver)) return null;

  const shifts = user.shifts.filter((s) => new Date(s.endsAt) > new Date());

  return (
    <section className="max-w-6xl rounded-[0.8rem] border border-grey-off-state bg-solid-bg-base p-[3.2rem]">
      <div className="mb-[2.8rem] flex items-center justify-between gap-4">
        <h2 className="m-0 font-heading text-desktop-heading-4 text-grey-text-strong">
          Driver Shifts
        </h2>
        {canEdit &&
          (viewerType === UserType.Admin ||
            viewerType === UserType.SuperAdmin) && (
            <Link href="/admin/shifts">Manage shifts</Link>
          )}
      </div>
      <div className="flex flex-col gap-8">
        {!shifts.length && <p>No upcoming shifts scheduled.</p>}
        {shifts.map((s) => (
          <div key={s.id} className="mt-6 flex flex-row items-center">
            <div className="flex-4">
              {formatEstDate(new Date(s.startsAt), {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </div>
            <div className="flex flex-6 flex-row">
              <span className="mr-4 w-fit rounded-lg bg-grey-stroke-weak px-4 py-2">
                {formatEstTime(new Date(s.startsAt))} –{" "}
                {formatEstTime(new Date(s.endsAt))} ET · {s.vehicle.name}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
