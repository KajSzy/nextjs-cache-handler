export function Stamp({
  label,
  testId,
  value,
}: {
  label: string;
  testId: string;
  value: string;
}) {
  return (
    <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
      <p className="text-sm text-gray-600 dark:text-gray-400">{label}</p>
      <span
        data-testid={testId}
        className="text-gray-900 dark:text-gray-100 font-mono text-sm"
      >
        {value}
      </span>
    </div>
  );
}
