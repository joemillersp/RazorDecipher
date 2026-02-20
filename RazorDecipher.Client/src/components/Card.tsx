export default function Card({
  title,
  right,
  children,
  tightHeader = false,
}: {
  title?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  tightHeader?: boolean;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {(title || right) && (
        <div className={`flex items-start justify-between gap-4 ${!tightHeader && "mb-4"}`}>
          {title ? <h3 className="text-lg font-semibold">{title}</h3> : <div />}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}