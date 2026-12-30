import { useMemo, useRef, type KeyboardEvent, type ReactNode, type UIEvent } from 'react';
import { cn } from '../utils/cn';
import { Badge } from './Badge';
import { Button } from './Button';
import { PlayIcon, StopIcon } from './icons';

export interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  /** 'python' (default), 'javascript', 'typescript', 'json' or any label — unknown languages use the JS tokenizer. */
  language?: string;
  onRun?: () => void;
  onStop?: () => void;
  running?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  height?: number | string;
  placeholder?: string;
  /** Show the line-number gutter. Default true. */
  lineNumbers?: boolean;
  title?: ReactNode;
  className?: string;
  'aria-label'?: string;
}

type TokenKind = 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'function' | 'builtin' | 'decorator';

interface Token {
  text: string;
  kind: TokenKind;
}

const PY_KEYWORDS = new Set([
  'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or', 'import', 'from',
  'as', 'with', 'try', 'except', 'finally', 'raise', 'pass', 'break', 'continue', 'lambda', 'True', 'False',
  'None', 'is', 'global', 'nonlocal', 'yield', 'async', 'await', 'assert', 'del', 'match', 'case',
]);

const PY_BUILTINS = new Set([
  'print', 'len', 'range', 'int', 'str', 'float', 'list', 'dict', 'set', 'tuple', 'bool', 'open', 'enumerate',
  'zip', 'map', 'filter', 'type', 'super', 'isinstance', 'input', 'sum', 'min', 'max', 'abs', 'round',
  'sorted', 'any', 'all', 'Exception', 'ValueError', 'RuntimeError', 'KeyError', 'time', 'json', 'math',
]);

const JS_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'import', 'export', 'from',
  'default', 'class', 'extends', 'new', 'this', 'true', 'false', 'null', 'undefined', 'async', 'await', 'type',
  'interface', 'typeof', 'instanceof', 'in', 'of', 'try', 'catch', 'finally', 'throw', 'switch', 'case', 'break',
  'continue', 'yield', 'void', 'as', 'enum', 'readonly',
]);

const JS_BUILTINS = new Set([
  'console', 'Math', 'JSON', 'Array', 'Object', 'String', 'Number', 'Boolean', 'Promise', 'Map', 'Set',
  'window', 'document', 'fetch', 'setTimeout', 'clearTimeout',
]);

function tokenize(code: string, language: string): Token[] {
  const lang = language.toLowerCase();
  const isPy = lang === 'python' || lang === 'py';
  const keywords = isPy ? PY_KEYWORDS : JS_KEYWORDS;
  const builtins = isPy ? PY_BUILTINS : JS_BUILTINS;
  const lineComment = isPy ? '#' : '//';

  const tokens: Token[] = [];
  let i = 0;
  let prevWord = '';
  const push = (text: string, kind: TokenKind) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind && kind === 'plain') last.text += text;
    else tokens.push({ text, kind });
  };

  while (i < code.length) {
    const ch = code[i];

    if (/\s/.test(ch)) {
      push(ch, 'plain');
      i += 1;
      continue;
    }

    if (code.startsWith(lineComment, i)) {
      let j = code.indexOf('\n', i);
      if (j === -1) j = code.length;
      push(code.slice(i, j), 'comment');
      i = j;
      continue;
    }

    if (!isPy && code.startsWith('/*', i)) {
      let j = code.indexOf('*/', i + 2);
      j = j === -1 ? code.length : j + 2;
      push(code.slice(i, j), 'comment');
      i = j;
      continue;
    }

    if (isPy && (code.startsWith('"""', i) || code.startsWith("'''", i))) {
      const quote = code.slice(i, i + 3);
      let j = code.indexOf(quote, i + 3);
      j = j === -1 ? code.length : j + 3;
      push(code.slice(i, j), 'string');
      i = j;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < code.length) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === ch) {
          j += 1;
          break;
        }
        if (code[j] === '\n' && ch !== '`') break;
        j += 1;
      }
      push(code.slice(i, j), 'string');
      i = j;
      continue;
    }

    if (isPy && ch === '@' && /[A-Za-z_]/.test(code[i + 1] ?? '')) {
      let j = i + 1;
      while (j < code.length && /[\w.]/.test(code[j])) j += 1;
      push(code.slice(i, j), 'decorator');
      i = j;
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(code[i + 1] ?? ''))) {
      let j = i + 1;
      while (j < code.length && /[0-9a-fA-FxXoObB._]/.test(code[j])) j += 1;
      push(code.slice(i, j), 'number');
      i = j;
      continue;
    }

    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < code.length && /[\w$]/.test(code[j])) j += 1;
      const word = code.slice(i, j);
      let kind: TokenKind = 'plain';
      if (keywords.has(word)) {
        kind = 'keyword';
      } else if (builtins.has(word)) {
        kind = 'builtin';
      } else {
        let k = j;
        while (k < code.length && (code[k] === ' ' || code[k] === '\t')) k += 1;
        if (code[k] === '(') kind = 'function';
        else if (prevWord === 'def' || prevWord === 'function' || prevWord === 'class') kind = 'function';
      }
      push(word, kind);
      prevWord = word;
      i = j;
      continue;
    }

    push(ch, 'plain');
    i += 1;
  }

  return tokens;
}

/**
 * Lightweight script editor with line numbers, Python/JS syntax highlighting and Run / Stop controls.
 * Zero dependencies — the highlight layer is plain CSS tokens over a transparent textarea, and the
 * editor pairs with LogConsole for script output.
 */
export function CodeEditor({
  value,
  onChange,
  language = 'python',
  onRun,
  onStop,
  running = false,
  readOnly = false,
  disabled = false,
  height = 220,
  placeholder,
  lineNumbers = true,
  title,
  className,
  'aria-label': ariaLabel,
}: CodeEditorProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const tokens = useMemo(() => tokenize(value, language), [value, language]);
  const lineCount = Math.max(1, value.split('\n').length);

  const handleScroll = (event: UIEvent<HTMLTextAreaElement>) => {
    const target = event.currentTarget;
    if (preRef.current) {
      preRef.current.scrollTop = target.scrollTop;
      preRef.current.scrollLeft = target.scrollLeft;
    }
    if (gutterRef.current) gutterRef.current.scrollTop = target.scrollTop;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Tab' || readOnly || disabled || !onChange) return;
    event.preventDefault();
    const target = event.currentTarget;
    const start = target.selectionStart ?? value.length;
    const end = target.selectionEnd ?? value.length;
    onChange(`${value.slice(0, start)}  ${value.slice(end)}`);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = start + 2;
        textareaRef.current.selectionEnd = start + 2;
      }
    });
  };

  return (
    <div
      className={cn('nori-code-editor', disabled && 'nori-code-editor--disabled', className)}
      data-language={language}
    >
      <div className="nori-code-editor__head">
        <span className="nori-code-editor__title">
          {title ?? 'Script'}
          <Badge tone="neutral">{language}</Badge>
        </span>
        {onRun || onStop ? (
          <div className="nori-code-editor__actions">
            {running && onStop ? (
              <Button size="sm" variant="danger" leftIcon={<StopIcon size={11} />} onClick={onStop}>
                Stop
              </Button>
            ) : onRun ? (
              <Button
                size="sm"
                variant="primary"
                leftIcon={<PlayIcon size={11} />}
                disabled={disabled || running}
                onClick={onRun}
              >
                Run
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="nori-code-editor__body" style={{ height }}>
        {lineNumbers ? (
          <div ref={gutterRef} className="nori-code-editor__gutter" aria-hidden="true">
            {Array.from({ length: lineCount }, (_, index) => (
              <span key={index}>{index + 1}</span>
            ))}
          </div>
        ) : null}
        <div className="nori-code-editor__code">
          <pre ref={preRef} className="nori-code-editor__pre" aria-hidden="true">
            <code>
              {tokens.map((token, index) =>
                token.kind === 'plain' ? (
                  <span key={index}>{token.text}</span>
                ) : (
                  <span key={index} className={`nori-code__tok nori-code__tok--${token.kind}`}>
                    {token.text}
                  </span>
                ),
              )}
              {'\n'}
            </code>
          </pre>
          <textarea
            ref={textareaRef}
            className="nori-code-editor__input"
            value={value}
            onChange={(event) => onChange?.(event.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            readOnly={readOnly}
            disabled={disabled}
            placeholder={placeholder}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            aria-label={ariaLabel ?? (typeof title === 'string' ? title : 'Code editor')}
          />
        </div>
      </div>
    </div>
  );
}
