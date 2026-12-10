'use client';
import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react';

/** Keeps the controlled chat input fitted to text, including paste and deletion. */
export function AutoTextarea({
  value,
  onInput,
  style,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const field = ref.current;
    if (!field || !field.clientWidth) return;
    const css = getComputedStyle(field);
    const border = parseFloat(css.borderTopWidth) + parseFloat(css.borderBottomWidth);
    field.style.height = '0px';
    field.style.height = Math.ceil(field.scrollHeight + border) + 'px';
  };
  useLayoutEffect(fit, [value]);
  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    let previousWidth = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width !== previousWidth) {
        previousWidth = entry.contentRect.width;
        fit();
      }
    });
    observer.observe(field);
    document.fonts.ready.then(fit);
    return () => observer.disconnect();
  }, []);
  return (
    <textarea
      {...props}
      ref={ref}
      value={value}
      data-auto-grow="true"
      style={{
        ...style,
        boxSizing: 'border-box',
        resize: 'none',
        overflowY: 'hidden',
        maxHeight: 'none',
      }}
      onInput={(e) => {
        onInput?.(e);
        fit();
      }}
    />
  );
}
