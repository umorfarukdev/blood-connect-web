type AlertMessageProps = {
  type: "success" | "error" | "info" | "warning";
  message: string;
  className?: string;
};

const styles: Record<AlertMessageProps["type"], string> = {
  success: "border-green-200 bg-green-50 text-green-800",
  error: "border-red-200 bg-red-50 text-red-700",
  info: "border-blue-200 bg-blue-50 text-blue-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
};

const labels: Record<AlertMessageProps["type"], string> = {
  success: "Success",
  error: "Error",
  info: "Info",
  warning: "Notice",
};

export default function AlertMessage({ type, message, className = "" }: AlertMessageProps) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm ${styles[type]} ${className}`.trim()}
    >
      <p className="font-semibold">{labels[type]}</p>
      <p className="mt-0.5 leading-5">{message}</p>
    </div>
  );
}
