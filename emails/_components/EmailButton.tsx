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
                : "border border-solid border-brand-text bg-brand-text"
            }
          >
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`block border-12 border-solid text-center text-desktop-small leading-5 font-bold no-underline ${secondary ? "border-white bg-white text-brand-text" : "border-brand-text bg-brand-text text-white"}`}
            >
              {children}
            </a>
          </td>
        </tr>
      </tbody>
    </table>
  );
}
