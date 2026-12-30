import type { ReactNode } from "react";

/** Table borders and link borders provide sizing without box-sizing or height. */
export default function EmailButton({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <table role="presentation" cellPadding={0} cellSpacing={0} width="100%">
      <tbody>
        <tr>
          <td
            align="center"
            className={
              secondary
                ? "border border-solid border-[#416EBC] bg-white"
                : "border border-solid border-[#183777] bg-[#183777]"
            }
          >
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`block border-12 border-solid text-center text-[12px] leading-5 font-bold no-underline ${secondary ? "border-white bg-white text-[#183777]" : "border-[#183777] bg-[#183777] text-white"}`}
            >
              {children}
            </a>
          </td>
        </tr>
      </tbody>
    </table>
  );
}
