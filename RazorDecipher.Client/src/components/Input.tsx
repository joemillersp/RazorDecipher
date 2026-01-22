import type { InputHTMLAttributes } from "react";

export default function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm " +
        "focus:outline-none focus:ring-2 focus:ring-slate-400 " +
        className
      }
    />
  );
}
