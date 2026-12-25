import type { ChangeEvent, HTMLInputTypeAttribute, InputHTMLAttributes } from 'react';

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
}

// Reusable labeled input field shared across LoginForm, RegisterForm, and UrlForm.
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
}: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-gray-700" htmlFor={id}>
        {label}
      </label>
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
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 disabled:bg-gray-100"
      />
    </div>
  );
}

export default FormField;
