import type { ChangeEvent, HTMLInputTypeAttribute, InputHTMLAttributes, ReactNode } from 'react';

export interface FormFieldProps {
  id: string;
  label: string;
  type?: HTMLInputTypeAttribute;
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  placeholder?: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  required?: boolean;
  prefix?: string;
  hint?: string;
  rightSlot?: ReactNode;
  mono?: boolean;
}

// Reusable labeled input field shared across auth and shortener consoles.
function FormField({
  id,
  label,
  type = 'text',
  inputMode,
  autoComplete,
  placeholder,
  value,
  onChange,
  disabled = false,
  required = false,
  prefix,
  hint,
  rightSlot,
  mono = false,
}: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400"
          htmlFor={id}
        >
          {label}
        </label>
        {hint && <span className="font-mono text-[11px] text-zinc-500">{hint}</span>}
      </div>

      <div className="group flex min-w-0 items-center overflow-hidden rounded-xl border border-white/12 bg-black transition focus-within:border-[#c8ff2e] focus-within:ring-2 focus-within:ring-[#c8ff2e]/20">
        {prefix && (
          <span className="hidden shrink-0 border-r border-white/10 bg-white/[0.03] px-3 py-3 font-mono text-xs text-zinc-500 sm:inline">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          disabled={disabled}
          required={required}
          className={`min-w-0 flex-1 bg-transparent px-3.5 py-3 text-sm text-zinc-50 outline-none placeholder:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-50 ${
            mono ? 'font-mono' : ''
          }`}
        />
        {rightSlot && <div className="shrink-0 pr-2">{rightSlot}</div>}
      </div>
    </div>
  );
}

export default FormField;
