'use client';

import React from 'react';
import Link from 'next/link';
import type { CitationItem } from '@/lib/types';

interface ChatMarkdownProps {
  content: string;
  citations?: CitationItem[];
  compact?: boolean;
}

interface ListEntry {
  text: string;
  indent: number;
  ordered: boolean;
}

type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { type: 'hr' }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'code'; language: string; code: string }
  | { type: 'table'; headers: string[]; alignments: Array<'left' | 'center' | 'right'>; rows: string[][] }
  | { type: 'list'; items: ListEntry[] }
  | { type: 'paragraph'; text: string };

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function parseTableAlignments(line: string): Array<'left' | 'center' | 'right'> {
  return splitTableRow(line).map((cell) => {
    if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
    if (cell.endsWith(':')) return 'right';
    return 'left';
  });
}

function stripWrappingBold(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('**') && trimmed.endsWith('**') && trimmed.length > 4) {
    return trimmed.slice(2, -2).trim();
  }
  return trimmed;
}

function parseMarkdownBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Headings (#, ##, ###, ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      blocks.push({
        type: 'heading',
        level,
        text: stripWrappingBold(headingMatch[2]),
      });
      i++;
      continue;
    }

    // Markdown table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(lines[i]);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Bullet or numbered list
    const listMatch = line.match(/^(\s*)([-*•]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      const items: ListEntry[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const m = cur.match(/^(\s*)([-*•]|\d+[.)])\s+(.+)$/);
        if (m) {
          items.push({
            indent: m[1].length,
            ordered: /^\d+[.)]$/.test(m[2]),
            text: m[3].trim(),
          });
          i++;
        } else if (cur.trim() === '') {
          // Stop list at blank line unless next line continues indented list item
          if (
            i + 1 < lines.length &&
            /^\s*([-*•]|\d+[.)])\s+/.test(lines[i + 1])
          ) {
            i++;
          } else {
            break;
          }
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    // Paragraph (collect consecutive plain text lines)
    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = lines[i];
      const nextTrimmed = next.trim();
      if (
        nextTrimmed === '' ||
        nextTrimmed.startsWith('```') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nextTrimmed) ||
        /^#{1,4}\s+/.test(nextTrimmed) ||
        nextTrimmed.startsWith('>') ||
        /^(\s*)([-*•]|\d+[.)])\s+/.test(next) ||
        (nextTrimmed.includes('|') &&
          i + 1 < lines.length &&
          isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(nextTrimmed);
      i++;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

function renderCitationToken(
  token: string,
  citationMap: Map<string, CitationItem>,
  keyPrefix: string
): React.ReactNode {
  const inner = token.slice(1, -1); // e.g. "SRC-1, SRC-16" or "SRC-1"
  const ids = inner
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <span key={keyPrefix} className="inline-flex flex-wrap items-center gap-1 align-baseline mx-0.5">
      {ids.map((id, idx) => {
        const cit = citationMap.get(id);
        if (cit) {
          return (
            <Link
              key={`${keyPrefix}-${id}-${idx}`}
              href={`/reports/${cit.annual_report_id}?page=${cit.page_number}`}
              title={`${cit.report_title} — Page ${cit.page_number}`}
              className="inline-flex items-center gap-0.5 rounded border border-[#B2DFDB] bg-[#E7EFEC] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[#0F766E] transition-colors hover:border-[#0D9488] hover:bg-[#0D9488] hover:text-white"
            >
              <span>{id}</span>
              <span className="opacity-75">· p.{cit.page_number}</span>
            </Link>
          );
        }
        return (
          <span
            key={`${keyPrefix}-${id}-${idx}`}
            className="inline-flex items-center rounded border border-[#DFE7E3] bg-[#F7FAF9] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[#64748B]"
          >
            {id}
          </span>
        );
      })}
    </span>
  );
}

function renderInline(
  text: string,
  citationMap: Map<string, CitationItem>,
  keyPrefix: string
): React.ReactNode[] {
  // Matches **bold**, `code`, *italic* (single asterisk avoiding bullets), or [SRC-1] / [SRC-1, SRC-2]
  const tokenRegex =
    /(\*\*[^*]+?\*\*|`[^`]+?`|\[SRC-\d+(?:\s*,\s*SRC-\d+)*\]|\*(?!\s)[^*]+?(?<!\s)\*)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const matched = match[0];
    const tokenKey = `${keyPrefix}-${partIdx++}`;

    if (matched.startsWith('**') && matched.endsWith('**')) {
      nodes.push(
        <strong key={tokenKey} className="font-semibold text-[#172B2A]">
          {renderInline(matched.slice(2, -2), citationMap, `${tokenKey}-b`)}
        </strong>
      );
    } else if (matched.startsWith('`') && matched.endsWith('`')) {
      nodes.push(
        <code
          key={tokenKey}
          className="rounded border border-[#DFE7E3] bg-[#F7FAF9] px-1.5 py-0.5 font-mono text-[12px] text-[#0F766E]"
        >
          {matched.slice(1, -1)}
        </code>
      );
    } else if (matched.startsWith('[SRC-')) {
      nodes.push(renderCitationToken(matched, citationMap, tokenKey));
    } else if (matched.startsWith('*') && matched.endsWith('*')) {
      nodes.push(
        <em key={tokenKey} className="italic">
          {renderInline(matched.slice(1, -1), citationMap, `${tokenKey}-i`)}
        </em>
      );
    } else {
      nodes.push(matched);
    }

    lastIndex = match.index + matched.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function ChatMarkdown({
  content,
  citations = [],
  compact = false,
}: ChatMarkdownProps) {
  const citationMap = new Map<string, CitationItem>();
  for (const cit of citations) {
    if (cit.source_id && !citationMap.has(cit.source_id)) {
      citationMap.set(cit.source_id, cit);
    }
  }

  const blocks = parseMarkdownBlocks(content);
  const textSize = compact ? 'text-xs leading-relaxed' : 'text-sm leading-relaxed';

  return (
    <div className={`space-y-2.5 text-[#172B2A] ${textSize}`}>
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading': {
            if (block.level <= 2) {
              return (
                <h2
                  key={idx}
                  className="pt-2 first:pt-0 text-[16px] font-semibold tracking-tight text-[#172B2A]"
                >
                  {renderInline(block.text, citationMap, `h-${idx}`)}
                </h2>
              );
            }
            if (block.level === 3) {
              return (
                <h3
                  key={idx}
                  className="pt-2 first:pt-0 text-[14px] font-semibold text-[#172B2A]"
                >
                  {renderInline(block.text, citationMap, `h-${idx}`)}
                </h3>
              );
            }
            return (
              <h4
                key={idx}
                className="pt-1.5 first:pt-0 text-[13px] font-semibold uppercase tracking-wide text-[#0F766E]"
              >
                {renderInline(block.text, citationMap, `h-${idx}`)}
              </h4>
            );
          }

          case 'hr':
            return <hr key={idx} className="my-3 border-[#DFE7E3]" />;

          case 'blockquote':
            return (
              <blockquote
                key={idx}
                className="rounded-r-md border-l-2 border-[#0D9488] bg-[#F7FAF9] px-3.5 py-2 text-xs text-[#64748B]"
              >
                {block.lines.map((line, lIdx) => (
                  <p key={lIdx}>{renderInline(line, citationMap, `bq-${idx}-${lIdx}`)}</p>
                ))}
              </blockquote>
            );

          case 'code':
            return (
              <pre
                key={idx}
                className="overflow-x-auto rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] p-3 font-mono text-xs text-[#172B2A]"
              >
                <code>{block.code}</code>
              </pre>
            );

          case 'table':
            return (
              <div
                key={idx}
                className="overflow-x-auto rounded-lg border border-[#DFE7E3]"
              >
                <table className="min-w-full divide-y divide-[#DFE7E3] text-xs">
                  <thead className="bg-[#F7FAF9] text-[#64748B]">
                    <tr>
                      {block.headers.map((h, hIdx) => {
                        const align = block.alignments[hIdx] ?? 'left';
                        return (
                          <th
                            key={hIdx}
                            className={`px-3 py-2 font-medium ${
                              align === 'right'
                                ? 'text-right'
                                : align === 'center'
                                  ? 'text-center'
                                  : 'text-left'
                            }`}
                          >
                            {renderInline(h, citationMap, `th-${idx}-${hIdx}`)}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE7E3] bg-white">
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#F7FAF9]">
                        {row.map((cell, cIdx) => {
                          const align = block.alignments[cIdx] ?? 'left';
                          return (
                            <td
                              key={cIdx}
                              className={`px-3 py-2 text-[#172B2A] tabular-nums ${
                                align === 'right'
                                  ? 'text-right'
                                  : align === 'center'
                                    ? 'text-center'
                                    : 'text-left'
                              }`}
                            >
                              {renderInline(cell, citationMap, `td-${idx}-${rIdx}-${cIdx}`)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'list': {
            const isOrdered = block.items[0]?.ordered ?? false;
            const ListTag = isOrdered ? 'ol' : 'ul';
            return (
              <ListTag
                key={idx}
                className={`space-y-1.5 pl-5 ${
                  isOrdered ? 'list-decimal' : 'list-disc'
                } marker:text-[#0D9488]`}
              >
                {block.items.map((item, itemIdx) => {
                  const nested = item.indent >= 2;
                  return (
                    <li
                      key={itemIdx}
                      className={nested ? 'ml-4 list-[circle] text-[#172B2A]' : 'text-[#172B2A]'}
                    >
                      {renderInline(item.text, citationMap, `li-${idx}-${itemIdx}`)}
                    </li>
                  );
                })}
              </ListTag>
            );
          }

          case 'paragraph':
          default:
            return (
              <p key={idx} className="leading-relaxed text-[#172B2A] tabular-nums">
                {renderInline(block.text, citationMap, `p-${idx}`)}
              </p>
            );
        }
      })}
    </div>
  );
}
