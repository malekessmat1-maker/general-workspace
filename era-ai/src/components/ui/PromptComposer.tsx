"use client";

import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ArrowUp, Loader2, Plus, SlidersHorizontal, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import { usePersistentToggle } from "@/lib/ui/use-persistent-toggle";
import { detectLanguage, mentionsVoiceover, warmVoiceWorker } from "@/lib/voice/language";

/**
 * The one prompt box used across Era (chat, create, creators): a rounded card with an auto-growing
 * text area, attachments above it, a "+" to attach on the left, optional settings tucked behind one
 * "Options" chip, and a round send button on the right that turns into stop while a request runs.
 * Enter sends, Shift+Enter is a new line, Escape stops. Files can be dropped on the card or pasted.
 */
export type PromptComposerProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** Whether Send is allowed (the box can be filled while sending is not). */
  canSend: boolean;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  maxLength?: number;
  /** A request that can be stopped is running: Send becomes Stop. */
  running?: boolean;
  onStop?: () => void;
  /** Working but not stoppable: Send shows a spinner. */
  busy?: boolean;
  sendLabel?: string;
  sendTitle?: string;
  /** Files dropped, pasted or picked with "+". Without it there is no "+". */
  onFiles?: (files: File[]) => void;
  accept?: string;
  attachLabel?: string;
  attachDisabled?: boolean;
  /** Replace the default "+" with your own (e.g. a menu); call `open` to show the file picker. */
  renderAttach?: (open: () => void) => ReactNode;
  dropHint?: string;
  /** Chips for what's attached, above the text. */
  attachments?: ReactNode;
  /** Settings shown under the text when "Options" is open. */
  options?: ReactNode;
  /** How many options differ from their defaults (shown on the chip). */
  optionsActive?: number;
  /** Remember the Options open/closed state under this key. */
  optionsKey?: string;
  /** Controls next to "+", in the bottom row. */
  leading?: ReactNode;
  /** Controls just before Send. */
  trailing?: ReactNode;
  /** Small text under the card. */
  footer?: ReactNode;
  /** A dark card for the stage (video) surfaces. */
  tone?: "default" | "stage";
  minRows?: number;
  maxHeight?: number;
  autoFocus?: boolean;
  describedBy?: string;
  onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  className?: string;
};

export const PromptComposer = forwardRef<HTMLTextAreaElement | null, PromptComposerProps>(function PromptComposer(
  {
    id,
    value,
    onChange,
    onSubmit,
    canSend,
    placeholder,
    label = "Message",
    disabled,
    maxLength,
    running,
    onStop,
    busy,
    sendLabel = "Send",
    sendTitle = "Send (Enter)",
    onFiles,
    accept,
    attachLabel = "Attach files",
    attachDisabled,
    renderAttach,
    dropHint = "Drop files to attach",
    attachments,
    options,
    optionsActive = 0,
    optionsKey,
    leading,
    trailing,
    footer,
    tone = "default",
    minRows = 1,
    maxHeight = 240,
    autoFocus,
    describedBy,
    onKeyDown,
    className,
  },
  ref,
) {
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  useImperativeHandle(ref, () => textRef.current as HTMLTextAreaElement);
  const [dragging, setDragging] = useState(false);
  const [optionsOpen, setOptionsOpenPref] = usePersistentToggle(`era-composer-options:${optionsKey ?? id}`, false);
  const toggleOptions = useCallback(() => setOptionsOpenPref(), [setOptionsOpenPref]);
  const stage = tone === "stage";

  // Grow with the text, up to maxHeight, then scroll.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    // Hidden (e.g. a closed bottom sheet): nothing to measure; leave it at its natural height.
    if (el.scrollHeight === 0) return;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [value, maxHeight]);

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend && !running) onSubmit();
    } else if (e.key === "Escape" && running && onStop) {
      e.preventDefault();
      onStop();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    if (!onFiles) return;
    const files = Array.from(e.clipboardData?.files ?? []);
    if (files.length) {
      e.preventDefault();
      onFiles(files);
    }
  }

  const hasFiles = (e: DragEvent) => Boolean(onFiles) && Array.from(e.dataTransfer.types).includes("Files");

  return (
    <div className={className}>
      <div
        onDragEnter={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          e.stopPropagation();
          setDragging(true);
        }}
        onDragOver={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          e.stopPropagation();
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
        }}
        onDrop={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          e.stopPropagation();
          setDragging(false);
          if (e.dataTransfer.files?.length) onFiles?.(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "relative rounded-[24px] border transition-[border-color,box-shadow] duration-[var(--dur-base)]",
          stage ? "border-stage-line-strong bg-stage-overlay/90 text-white backdrop-blur-md" : "border-line-strong bg-raised text-ink",
          "shadow-[0_18px_50px_-30px_rgba(0,0,0,0.6)]",
          !disabled && "focus-within:border-[var(--focus)] focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--focus)_22%,transparent),0_18px_50px_-30px_rgba(0,0,0,0.6)]",
          dragging && "border-accent ring-2 ring-accent/40",
        )}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-[24px] bg-accent/15 text-sm font-medium backdrop-blur-xs">
            {dropHint}
          </div>
        )}

        {attachments && <div className="px-2.5 pt-2.5">{attachments}</div>}

        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <textarea
          id={id}
          ref={textRef}
          rows={minRows}
          value={value}
          maxLength={maxLength}
          disabled={disabled}
          autoFocus={autoFocus}
          onChange={(e) => {
            onChange(e.target.value);
            // A voiceover is coming: start the speech worker for its language while the prompt is still being typed.
            if (mentionsVoiceover(e.target.value)) warmVoiceWorker(detectLanguage(e.target.value));
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={placeholder}
          aria-describedby={describedBy}
          dir="auto"
          className={cn(
            "block w-full resize-none bg-transparent px-4 pb-1 pt-3.5 text-[1rem] leading-relaxed outline-none focus-visible:outline-none disabled:cursor-not-allowed",
            stage ? "placeholder:text-stage-muted" : "placeholder:text-muted",
          )}
        />

        {options && optionsOpen && (
          <div id={`${id}-options`} className="flex flex-wrap items-center gap-1.5 px-3 pb-1 pt-1.5">
            {options}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-2.5 pt-1.5">
          {onFiles && (
            <>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={accept}
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length) onFiles(files);
                }}
              />
              {renderAttach ? (
                renderAttach(() => fileRef.current?.click())
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={disabled || attachDisabled}
                  aria-label={attachLabel}
                  title={attachLabel}
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors pointer-coarse:size-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:opacity-40",
                    stage ? "border-stage-line-strong hover:bg-white/10" : "border-line hover:border-line-strong hover:bg-surface",
                  )}
                >
                  <Plus className="size-[18px]" aria-hidden />
                </button>
              )}
            </>
          )}
          {options && (
            <button
              type="button"
              onClick={toggleOptions}
              aria-expanded={optionsOpen}
              aria-controls={`${id}-options`}
              title={optionsOpen ? "Hide options" : "Show options"}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs pointer-coarse:h-11 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
                stage ? "border-stage-line-strong hover:bg-white/10" : "border-line text-ink-2 hover:border-line-strong hover:text-ink",
                optionsOpen && (stage ? "bg-white/10" : "bg-surface text-ink"),
              )}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">Options</span>
              {optionsActive > 0 && (
                <span className="flex min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] leading-4 text-on-accent">{optionsActive}</span>
              )}
            </button>
          )}
          <div className="flex min-w-0 flex-1 items-center gap-1.5">{leading}</div>
          {/* Trailing controls and Send stay together; on a narrow card they wrap to their own line, at the end. */}
          <div className="ms-auto flex shrink-0 items-center gap-1.5">
          {trailing}
          {running && onStop ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop"
              title="Stop (Esc)"
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full transition-transform pointer-coarse:size-11 duration-[var(--dur-fast)] active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
                stage ? "bg-white text-black" : "bg-ink text-bg",
              )}
            >
              <Square className="size-3.5" fill="currentColor" aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSubmit}
              disabled={!canSend || disabled || busy}
              aria-label={busy ? "Working…" : sendLabel}
              title={sendTitle}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent pointer-coarse:size-11 text-on-accent shadow-[0_8px_24px_-10px_var(--accent)] transition-[transform,opacity] duration-[var(--dur-fast)] active:scale-90 disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
            >
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ArrowUp className="size-[18px]" aria-hidden />}
            </button>
          )}
          </div>
        </div>
      </div>
      {footer}
    </div>
  );
});
