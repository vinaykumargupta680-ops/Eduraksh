import { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Download, ExternalLink, QrCode, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";

/**
 * Shared QR Verification card with copy-link, PNG download, and live verify preview.
 */
export default function QRCard({
  token,
  studentName,
  consentGiven = true,
  onGenerate,
  generating = false,
  title = "APAAR Verification QR",
}) {
  const svgWrapperRef = useRef(null);
  const verifyUrl = token ? `${window.location.origin}/verify/${token}` : "";

  const handleCopyLink = async () => {
    if (!verifyUrl) return;
    try {
      await navigator.clipboard.writeText(verifyUrl);
      toast.success("Verification link copied to clipboard");
    } catch {
      toast.error("Unable to copy link automatically");
    }
  };

  const handleDownloadQr = () => {
    const svgEl = svgWrapperRef.current?.querySelector("svg");
    if (!svgEl) {
      toast.error("QR code not ready to download");
      return;
    }

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const size = 560;
      const padding = 48;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, padding, padding, size - padding * 2, size - padding * 2);
      URL.revokeObjectURL(url);

      canvas.toBlob((blob) => {
        if (!blob) return;
        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const safeName = (studentName || "student").toLowerCase().replace(/[^a-z0-9]+/g, "-");
        link.href = downloadUrl;
        link.download = `apaar-qr-${safeName}.png`;
        link.click();
        URL.revokeObjectURL(downloadUrl);
        toast.success("QR downloaded as PNG");
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error("Failed to export QR image");
    };
    img.src = url;
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-blue-700" />
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        </div>
        {onGenerate && (
          <button
            type="button"
            onClick={onGenerate}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`} />
            {generating
              ? "Generating..."
              : token
                ? "Regenerate QR"
                : "Generate Verification QR"}
          </button>
        )}
      </div>

      {!consentGiven && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Student sharing consent is currently <strong>OFF</strong>. Anyone scanning this QR will see verification blocked until consent is enabled.
        </div>
      )}

      {token ? (
        <div className="mt-5 flex flex-col items-center">
          <div
            ref={svgWrapperRef}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <QRCodeSVG value={verifyUrl} size={200} level="M" />
          </div>

          <p className="mt-3 max-w-full truncate rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs text-slate-600">
            {verifyUrl}
          </p>

          <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy link
            </button>
            <button
              type="button"
              onClick={handleDownloadQr}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download QR
            </button>
            <Link
              to={`/verify/${token}`}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Public Verify Page
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
          <QrCode className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            No active verification QR yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click &ldquo;Generate Verification QR&rdquo; to issue a signed verification link.
          </p>
        </div>
      )}
    </div>
  );
}
