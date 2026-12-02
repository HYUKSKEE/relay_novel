import type { ReactNode } from "react";

/** 로그인/가입/닉네임: 서재 한가운데 놓인 종이 한 장 */
export default function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-sm pt-10">
      <div className="paper rounded-[3px] px-6 py-9 sm:px-8">
        <header className="mb-7 space-y-2 text-center">
          <h1 className="font-serif text-2xl font-bold text-ink">{title}</h1>
          <div className="ornament mx-auto max-w-[10rem]" aria-hidden>
            ❦
          </div>
          {subtitle && <p className="text-sm text-ink-soft">{subtitle}</p>}
        </header>
        {children}
      </div>
      {footer && <p className="mt-5 text-center text-sm text-paper-400">{footer}</p>}
    </section>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-danger">
      {children}
    </p>
  );
}

export function Divider() {
  return (
    <div className="my-5 flex items-center gap-3 text-xs text-ink-faint">
      <span className="h-px flex-1 bg-leather-500/20" />
      또는
      <span className="h-px flex-1 bg-leather-500/20" />
    </div>
  );
}
