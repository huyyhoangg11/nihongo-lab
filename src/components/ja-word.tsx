// Từ tiếng Nhật; có cách đọc thì hiện furigana dạng <ruby> (CSS ẩn khi người dùng tắt furigana).
export function JaWord({ term, reading, className = "" }: { term: string; reading?: string | null; className?: string }) {
  return <span lang="ja" className={`font-ja ${className}`}>
    {reading ? <ruby>{term}<rp>(</rp><rt>{reading}</rt><rp>)</rp></ruby> : term}
  </span>;
}
