/** Text whose last two words stay on one line, so none stands alone (text-wrap has no effect beside a float). */
export function LastWords({ children }: { children: string }) {
  const [, start, end] = /^([\s\S]*\s)?(\S+\s+\S+)$/.exec(children.trim()) ?? [];
  if (!end) return children;
  return <>{start}<span className="whitespace-nowrap">{end}</span></>;
}
