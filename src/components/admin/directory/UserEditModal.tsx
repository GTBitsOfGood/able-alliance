"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toast";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import Modal from "@/components/ui/Modal";
import TextInput from "@/components/ui/TextInput";
import { apiRequestJson } from "@/lib/apiClient";
import { userTypeLabel } from "@/utils/userTypes";
import type { UserResponse } from "@/types/api";
import { UserType } from "@db/generated/enums";

export default function UserEditModal({
  userId,
  userType,
  onClose,
  onSaved,
}: {
  userId: string;
  userType: UserType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [user, setUser] = useState<UserResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [eligibilityEndDate, setEligibilityEndDate] = useState("");
  const [notes, setNotes] = useState("");
  const [accessibilityNeeds, setAccessibilityNeeds] = useState<string[]>([]);
  const [accommodations, setAccommodations] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await apiRequestJson<UserResponse>(`/api/users/${userId}`);
        const options =
          userType === UserType.Student
            ? await apiRequestJson<{ label: string }[]>("/api/accommodations")
            : [];
        if (cancelled) return;

        setUser(data);
        setFirstName(data.firstName);
        setLastName(data.lastName);
        setPreferredName(data.preferredName ?? "");
        setEligibilityEndDate(
          data.studentInfo?.eligibilityEndDate
            ? new Date(data.studentInfo.eligibilityEndDate)
                .toISOString()
                .slice(0, 10)
            : "",
        );
        setNotes(data.studentInfo?.notes ?? "");
        const currentNeeds =
          data.studentInfo?.accessibilityNeeds.map(({ label }) => label) ?? [];
        setAccessibilityNeeds(currentNeeds);
        setAccommodations([
          ...new Set([...options.map(({ label }) => label), ...currentNeeds]),
        ]);
      } catch (error) {
        if (!cancelled)
          setError(
            error instanceof Error ? error.message : "Unable to load user.",
          );
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [userId, userType]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || saving) return;
    setSaving(true);
    setError(null);

    try {
      await apiRequestJson<UserResponse>(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          preferredName: preferredName.trim() || null,
          ...(userType === UserType.Student
            ? {
                eligibilityEndDate: eligibilityEndDate || null,
                notes: notes.trim() || null,
                accessibilityNeeds,
              }
            : {}),
        }),
      });
      toast.success("User saved.");
      onSaved();
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save user.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      size="large"
      openState={{
        open: true,
        setOpen: (next) => {
          const open = typeof next === "function" ? next(true) : next;
          if (!open && !saving) onClose();
        },
      }}
      trigger={
        <button type="button" aria-hidden tabIndex={-1} className="hidden" />
      }
      title={<h2>Edit {userTypeLabel(userType).toLowerCase()}</h2>}
      contentProps={{
        className: "w-[80rem]! max-h-[90dvh] overflow-y-auto py-8!",
        "aria-describedby": undefined,
      }}
    >
      {error && (
        <p role="alert" className="mb-4 text-status-red-text">
          {error}
        </p>
      )}
      {user ? (
        <form onSubmit={handleSave} className="flex flex-col gap-8">
          <fieldset
            disabled={saving}
            className="m-0 flex min-w-0 flex-col gap-8 border-0 p-0"
          >
            <div className="grid gap-6 sm:grid-cols-3">
              <TextInput
                name="firstName"
                label="First Name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                required
              />
              <TextInput
                name="lastName"
                label="Last Name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                required
              />
              <TextInput
                name="preferredName"
                label="Preferred Name"
                placeholder="Optional"
                value={preferredName}
                onChange={(event) => setPreferredName(event.target.value)}
              />
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <TextInput
                name="username"
                label="GT Username"
                value={user.username}
                disabled
              />
              <TextInput
                name="email"
                label="GT Email"
                value={user.email}
                disabled
              />
            </div>
            {userType === UserType.Student && (
              <>
                <div className="grid gap-6 sm:grid-cols-2">
                  <TextInput
                    name="eligibilityEndDate"
                    type="date"
                    label="Eligibility End Date"
                    value={eligibilityEndDate}
                    onChange={(event) =>
                      setEligibilityEndDate(event.target.value)
                    }
                    disabled={saving}
                  />
                  <Dropdown
                    name="accessibilityNeeds"
                    label="Accommodations"
                    placeholder="None"
                    type="checkbox"
                    options={accommodations}
                    value={accessibilityNeeds}
                    onSelectionChange={(value) =>
                      setAccessibilityNeeds(
                        typeof value === "string" ? [value] : value,
                      )
                    }
                    disabled={saving}
                  />
                </div>
                <TextInput
                  name="notes"
                  label="Additional Comments"
                  multiline
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </>
            )}
          </fieldset>
          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="secondary"
              size="medium"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="medium"
              disabled={saving}
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      ) : !error ? (
        <p role="status">Loading user…</p>
      ) : null}
    </Modal>
  );
}
