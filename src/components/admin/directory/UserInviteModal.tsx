"use client";

import { toast } from "react-toast";
import { apiRequestJson } from "@/lib/apiClient";
import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import TextInput from "@/components/ui/TextInput";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Dropdown from "@/components/ui/Dropdown";
import { baseUserSchema, studentSchema } from "@/schemas/user";
import { UserType } from "@db/generated/enums";
import { USER_TYPES, isAdmin, userTypeLabel } from "@/utils/userTypes";

export default function UserInviteModal({
  onClose,
  onInvited,
}: {
  onClose: () => void;
  onInvited: () => void;
}) {
  const { data: session } = useSession();
  const canInviteAdmins = session?.user?.activeType === UserType.SuperAdmin;
  const availableTypes = USER_TYPES.filter(
    (type) => canInviteAdmins || !isAdmin(type),
  );
  const [types, setTypes] = useState<UserType[]>([]);
  const [accessibilityNeeds, setAccessibilityNeeds] = useState<string[]>([]);
  const [accommodations, setAccommodations] = useState<string[]>([]);
  const [accommodationError, setAccommodationError] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const isStudent = types.includes(UserType.Student);

  useEffect(() => {
    if (!isStudent) return;
    const controller = new AbortController();
    apiRequestJson<{ label: string }[]>("/api/accommodations", {
      signal: controller.signal,
    })
      .then((options) => {
        if (controller.signal.aborted) return;
        setAccommodations(options.map(({ label }) => label));
        setAccommodationError("");
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        toast.error(cause.message);
        setAccommodationError(cause.message);
      });
    return () => controller.abort();
  }, [isStudent]);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const payload = {
      firstName: value("firstName"),
      lastName: value("lastName"),
      preferredName: value("preferredName"),
      username: value("username"),
      email: value("email"),
      types,
      ...(isStudent
        ? {
            studentInfo: {
              notes: value("notes"),
              eligibilityEndDate: value("eligibilityEndDate") || null,
              accessibilityNeeds,
            },
          }
        : {}),
    };
    const parsed = (isStudent ? studentSchema : baseUserSchema).safeParse(
      payload,
    );
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSubmitting(true);
    try {
      await apiRequestJson<{ id: string }>("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      toast.success("User invited.");
      onInvited();
      onClose();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Unable to invite this user.",
      );
      setSubmitting(false);
    }
  }

  if (!session?.user) return null;

  return (
    <Modal
      size="large"
      openState={{
        open: true,
        setOpen: (next) => {
          const open = typeof next === "function" ? next(true) : next;
          if (!open && !submitting) onClose();
        },
      }}
      trigger={
        <button type="button" aria-hidden tabIndex={-1} className="hidden" />
      }
      title={<h2>Invite User</h2>}
      contentProps={{
        className: "w-[80rem]! max-h-[90dvh] overflow-y-auto py-8!",
        "aria-describedby": undefined,
      }}
    >
      <form onSubmit={invite} className="flex flex-col gap-8">
        <fieldset
          disabled={submitting}
          className="m-0 flex min-w-0 flex-col gap-8 border-0 p-0"
        >
          <div className="grid gap-6 sm:grid-cols-3">
            <TextInput
              name="firstName"
              label="First Name"
              placeholder="George"
              required
            />
            <TextInput
              name="lastName"
              label="Last Name"
              placeholder="Burdell"
              required
            />
            <TextInput
              name="preferredName"
              label="Preferred Name"
              placeholder="Optional"
            />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextInput
              name="username"
              label="GT Username"
              placeholder="gburdell3"
              required
            />
            <TextInput
              name="email"
              type="email"
              label="GT Email"
              placeholder="gburdell3@gatech.edu"
              required
            />
          </div>
          <div className="flex flex-col gap-3">
            <Dropdown
              name="types"
              label="Account Types"
              type="checkbox"
              placeholder="Select account types"
              options={availableTypes.map(userTypeLabel)}
              value={types.map(userTypeLabel)}
              onSelectionChange={(selection) => {
                const labels = Array.isArray(selection)
                  ? selection
                  : [selection];
                setTypes(
                  availableTypes.filter((type) =>
                    labels.includes(userTypeLabel(type)),
                  ),
                );
              }}
              required
              disabled={submitting}
            />
            <p className="m-0 font-paragraph text-mobile-paragraph-2 text-grey-text-weak">
              Choose all that apply. Types cannot be changed after invitation.
            </p>
          </div>
          {isStudent && (
            <>
              <div className="grid gap-6 sm:grid-cols-2">
                <TextInput
                  name="eligibilityEndDate"
                  type="date"
                  label="Eligibility End Date"
                />
                <Dropdown
                  name="accessibilityNeeds"
                  type="checkbox"
                  label="Accommodations"
                  placeholder="None"
                  options={accommodations}
                  value={accessibilityNeeds}
                  disabled={submitting || !!accommodationError}
                  onSelectionChange={(selection) =>
                    setAccessibilityNeeds(
                      Array.isArray(selection) ? selection : [selection],
                    )
                  }
                />
              </div>
              {accommodationError && <p role="status">{accommodationError}</p>}
              <TextInput
                name="notes"
                label="Additional Comments"
                placeholder="Add any instructions for drivers."
                multiline
              />
            </>
          )}
        </fieldset>
        <div className="flex justify-end gap-4">
          <Button
            type="button"
            variant="secondary"
            size="medium"
            disabled={submitting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="medium"
            disabled={submitting || types.length === 0}
          >
            {submitting ? "Inviting…" : "Invite user"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
