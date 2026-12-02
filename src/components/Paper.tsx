import type { ElementType, ReactNode } from "react";

/** 종이 한 장. 모바일에선 화면 끝까지, 넓은 화면에선 떠 있는 종이. */
export default function Paper({
  as: Tag = "div",
  aged = false,
  className = "",
  children,
}: {
  as?: ElementType;
  aged?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={`paper ${aged ? "paper-aged" : ""} -mx-4 px-5 py-8 sm:mx-0 sm:rounded-[3px] sm:px-10 sm:py-12 ${className}`}
    >
      {children}
    </Tag>
  );
}
