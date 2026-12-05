export default function MailSelect<Value extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: Value;
  options: (readonly [Value, string])[];
  onChange: (value: Value) => void;
}) {
  return (
    <select
      name={name}
      aria-label={name}
      value={value}
      onChange={(event) => onChange(event.target.value as Value)}
      className="h-9 rounded-md border bg-background px-2 text-sm"
    >
      {options.map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}
