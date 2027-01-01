"use client";

import { apiRequestJson } from "@/lib/apiClient";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import TextInput from "@/components/ui/TextInput";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import InvitationTypes from "@/components/InvitationTypes";
import { baseUserSchema, studentSchema } from "@/schemas/user";
import { UserType } from "@db/generated/enums";

export default function InviteUserPage() {
  const { data: session } = useSession();
  const canInviteAdmins = session?.user?.activeType === UserType.SuperAdmin;
  const router = useRouter();
  const [types, setTypes] = useState<UserType[]>([]);
  const [accessibilityNeeds, setAccessibilityNeeds] = useState<string[]>([]);
  const [accommodations, setAccommodations] = useState<string[]>([]);
  const [accommodationError, setAccommodationError] = useState("");
  const [error, setError] = useState("");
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
        if (!controller.signal.aborted) setAccommodationError(cause.message);
      });
    return () => controller.abort();
  }, [isStudent]);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError("");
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
      setError(parsed.error.issues[0].message);
      return;
    }
    setSubmitting(true);
    try {
      const result = await apiRequestJson<{ id: string }>("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      router.push(`/profile/${result.id}`);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to invite this user.",
      );
      setSubmitting(false);
    }
  }

  if (!session?.user) return null;

  return (
    <div className="max-w-400 px-(--layout-admin-pad-x) py-(--layout-content-pad-y) font-paragraph text-[1.6rem] text-grey-text-strong max-mobile:px-[1.6rem] max-mobile:py-[2.4rem]">
      <Link
        href="/admin/directory/students"
        className="mb-[1.2rem] inline-block"
      >
        Back to directory
      </Link>
      <h1 className="m-0 font-heading text-mobile-display desktop:text-desktop-display">
        Invite user
      </h1>
      <form
        onSubmit={invite}
        className="rounded-[0.8rem] border border-grey-off-state px-[3.2rem] py-[2.4rem] max-mobile:px-[1.6rem] max-mobile:py-8"
      >
        <fieldset
          disabled={submitting}
          className="m-0 flex min-w-0 flex-col gap-[2.4rem] border-0 p-0"
        >
          <div className={styles.row}>
            <TextInput
              name="firstName"
              label="First name"
              placeholder="George"
              required
            />
            <TextInput
              name="lastName"
              label="Last name"
              placeholder="Burdell"
              required
            />
          </div>
          <div className={styles.row}>
            <TextInput
              name="preferredName"
              label="Preferred name"
              placeholder="What should we call them?"
            />
            <TextInput
              name="username"
              label="GT username"
              placeholder="gburdell3"
              required
            />
          </div>
          <TextInput
            name="email"
            type="email"
            label="GT email"
            placeholder="gburdell3@gatech.edu"
            required
          />
          <InvitationTypes
            value={types}
            onChange={setTypes}
            canInviteAdmins={canInviteAdmins}
            disabled={submitting}
          />
          {isStudent && (
            <section
              className="flex flex-col gap-[1.6rem] border-t border-t-grey-off-state pt-[2.4rem] [&_h2]:m-0 [&_h2]:font-heading [&_h2]:text-[2rem]"
              aria-labelledby="student-details-title"
            >
              <h2 id="student-details-title">Student details</h2>
              <TextInput
                name="eligibilityEndDate"
                type="date"
                label="Eligibility end date (optional)"
              />
              <Dropdown
                name="accessibilityNeeds"
                type="checkbox"
                label="Accessibility needs"
                placeholder="Select accessibility needs"
                options={accommodations}
                value={accessibilityNeeds}
                onSelectionChange={(selection) =>
                  setAccessibilityNeeds(
                    Array.isArray(selection) ? selection : [selection],
                  )
                }
              />
              {accommodationError && <p role="status">{accommodationError}</p>}
              <TextInput
                name="notes"
                label="Rider notes"
                placeholder="Add any instructions for drivers."
                multiline
              />
            </section>
          )}
        </fieldset>
        {error && (
          <p className="mt-8 text-status-red-text" role="alert">
            {error}
          </p>
        )}
        <div className="mt-[2.4rem] flex items-center gap-[2.4rem]">
          <Button type="submit" disabled={submitting || types.length === 0}>
            {submitting ? "Inviting…" : "Invite user"}
          </Button>
          <Link href="/admin/directory/students">Cancel</Link>
        </div>
      </form>
    </div>
  );
}

const styles = {
  row: "grid grid-cols-2 gap-[3.2rem] *:min-w-0 max-mobile:grid-cols-[minmax(0,1fr)] max-mobile:gap-[2.4rem]",
};
