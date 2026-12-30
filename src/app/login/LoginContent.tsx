"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";

const ERROR_MESSAGES: Record<string, string> = {
  no_ticket: "No authentication ticket was provided.",
  invalid_ticket: "Your login ticket was invalid or expired.",
  user_not_found:
    "No account found. If you are a student, contact Office of Disability Services to register an account.",
  account_archived:
    "This account has been archived. Contact an administrator if you believe this is a mistake.",
  cas_unavailable: "The authentication server is unavailable.",
  cas_misconfigured:
    "Single sign-on is not configured correctly. Please contact an administrator.",
  server_error: "An unexpected error occurred.",
};

function LoginForm() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");

  return (
    <div
      className="relative box-border flex min-h-screen w-screen flex-col items-center justify-center overflow-hidden
        bg-[#e8e8e8] p-8 before:absolute before:inset-y-0 before:left-0 before:z-0 before:w-[105.26%] before:bg-[url('/images/gt-campus-street.jpeg')]
        before:bg-cover before:bg-position-[left_center] before:opacity-50 before:[content:'']"
    >
      {error && (
        <div
          className="relative z-2 mb-6 box-border flex w-full max-w-[80.4rem] flex-row items-center justify-center gap-3
            rounded-[0.8rem] border-[0.15rem] border-[#bb2020] bg-[#ffdddd] px-8 py-[1.2rem] text-[1.4rem] leading-normal
            font-semibold text-[#bb2020]"
          role="alert"
        >
          <svg
            className="size-8 shrink-0 text-[#bb2020]"
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>
            <strong>Error:</strong>{" "}
            {ERROR_MESSAGES[error] ?? "An error occurred during login."}
          </span>
        </div>
      )}
      <div
        className="relative z-1 box-border flex w-full max-w-[80.4rem] items-center justify-center rounded-[2.4rem]
          bg-[rgba(255,255,255,0.95)] px-16 py-20 shadow-[0.4rem_0.4rem_5rem_rgba(0,0,0,0.25)]
          compact-login:rounded-[1.6rem] compact-login:px-10 compact-login:py-14"
      >
        <div className="flex w-full max-w-206 flex-col items-center gap-[4.2rem] compact-login:gap-12">
          <div className="flex w-full flex-row flex-wrap items-center justify-center gap-[1.2rem] compact-login:flex-col compact-login:items-center compact-login:gap-4">
            <div className="h-[7.8rem] w-[20.4rem] shrink-0 bg-[url(/images/logo.png)] bg-contain bg-center bg-no-repeat compact-login:h-24 compact-login:w-3xs"></div>
            <div
              className="h-[5.6rem] w-0 shrink-0 border-l border-l-grey-stroke-strong compact-login:h-0
                compact-login:w-40 compact-login:border-t
                compact-login:border-t-grey-stroke-strong compact-login:[border-left:none]"
            ></div>
            <div className="max-w-sm font-heading text-[2rem] leading-[2.8rem] text-black not-italic compact-login:max-w-full compact-login:text-center compact-login:text-[1.8rem]">
              Parking and Transportation Services
            </div>
          </div>

          <h1 className="m-0 w-full text-center font-['Visby_Light'] text-[4rem] leading-[4.8rem] text-black not-italic compact-login:text-5xl compact-login:leading-[3.8rem]">
            Student Paratransit Service
          </h1>

          <Link
            href="/api/auth/cas/login"
            className="flex h-[5.2rem] w-[21.4rem] max-w-full cursor-pointer flex-row items-center justify-center gap-4
              rounded-[0.8rem] border-none bg-brand-text px-[2.4rem] py-[1.4rem] no-underline
              [transition:background-color_0.2s]
              hover:[background:color-mix(in_srgb,var(--color-brand-text)_80%,white)]
              active:[background:color-mix(in_srgb,var(--color-brand-text)_80%,black)] compact-login:w-full"
          >
            <span className="flex items-center text-center font-paragraph text-[1.8rem] leading-[2.4rem] font-bold whitespace-nowrap text-solid-bg-base not-italic">
              Log in with GT SSO
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginContent() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#003057]">
          <div className="w-full max-w-md rounded-lg bg-white p-8 text-center shadow-xl">
            Loading...
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
