import type { ComponentProps } from "react";
import type { TableSize } from "@/types/table";

export interface TableProps extends ComponentProps<"table"> {
  size?: TableSize | "responsive";
}

export function Table({ size = "medium", className, ...props }: TableProps) {
  return (
    <table
      {...props}
      data-size={size}
      className={`group/table w-full border-collapse text-left align-top font-paragraph ${size === "large" ? "text-(length:--text-desktop-paragraph-2) leading-[2.4rem]" : size === "responsive" ? "text-(length:--text-mobile-paragraph-2) leading-8 desktop:text-(length:--text-desktop-paragraph-2) desktop:leading-[2.4rem]" : "text-(length:--text-mobile-paragraph-2) leading-8"} ${className ?? ""}`}
    />
  );
}

export function TableHeader(props: ComponentProps<"thead">) {
  return <thead {...props} />;
}

export function TableBody(props: ComponentProps<"tbody">) {
  return <tbody {...props} />;
}

export function TableRow(props: ComponentProps<"tr">) {
  return <tr {...props} />;
}

export function TableHead({
  className,
  scope = "col",
  ...props
}: ComponentProps<"th">) {
  return (
    <th
      {...props}
      scope={scope}
      className={`h-[3.6rem] p-[0.8rem] align-top font-bold group-data-[size=large]/table:h-[4.8rem] group-data-[size=large]/table:px-[1.6rem] group-data-[size=large]/table:py-[1.2rem] group-data-[size=medium]/table:h-[4.4rem] group-data-[size=medium]/table:p-[1.2rem] tablet:group-data-[size=responsive]/table:h-[4.4rem] tablet:group-data-[size=responsive]/table:p-[1.2rem] desktop:group-data-[size=responsive]/table:h-[4.8rem] desktop:group-data-[size=responsive]/table:px-[1.6rem] desktop:group-data-[size=responsive]/table:py-[1.2rem] ${className ?? ""}`}
    />
  );
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
  return (
    <td
      {...props}
      className={`h-[3.6rem] p-[0.8rem] align-top group-data-[size=large]/table:h-[4.8rem] group-data-[size=large]/table:px-[1.6rem] group-data-[size=large]/table:py-[1.2rem] group-data-[size=medium]/table:h-[4.4rem] group-data-[size=medium]/table:p-[1.2rem] tablet:group-data-[size=responsive]/table:h-[4.4rem] tablet:group-data-[size=responsive]/table:p-[1.2rem] desktop:group-data-[size=responsive]/table:h-[4.8rem] desktop:group-data-[size=responsive]/table:px-[1.6rem] desktop:group-data-[size=responsive]/table:py-[1.2rem] ${className ?? ""}`}
    />
  );
}
