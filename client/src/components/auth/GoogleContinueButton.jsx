/**
 * Official Google Identity branding button for Login and Create Account views.
 */
export default function GoogleContinueButton({
  onClick,
  label = "Continue with Google",
  disabled = false,
  loading = false,
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[#dadce0] bg-white px-4 py-2 text-[12.5px] font-semibold text-[#1f1f1f] shadow-[0_2px_8px_rgba(11,29,58,0.06)] transition-all hover:bg-[#f8fafe] hover:shadow-[0_4px_12px_rgba(11,29,58,0.1)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.225 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.2 7.24 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.02 14.01c-.25-.73-.39-1.52-.39-2.33s.14-1.6.39-2.33V6.21H1.01C.37 7.49 0 8.95 0 10.68s.37 3.19 1.01 4.47l4.01-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.29 0 12 0 7.24 0 3.05 2.8 1.01 6.21l4.01 3.14c.98-2.95 3.73-5.14 6.98-5.14Z"
        />
      </svg>
      <span>{loading ? "Connecting to Google..." : label}</span>
    </button>
  );
}
