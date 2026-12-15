import { ShieldCheck } from "lucide-react";
import V22Shell from "../common/V22Shell";

/**
 * Admin workspace wrapper around the shared Dashboard V22 shell.
 */
export default function AdminShell({
  title,
  subtitle,
  badgeLabel = "Admin Console",
  items,
  activeId,
  onSelect,
  onResetComplete,
  noticeCount = 0,
  children,
}) {
  return (
    <V22Shell
      brandLabel="APAAR Connect – Admin"
      brandIcon={ShieldCheck}
      title={title}
      subtitle={subtitle}
      badgeLabel={badgeLabel}
      items={items}
      activeId={activeId}
      onSelect={onSelect}
      onResetComplete={onResetComplete}
      profileTabId="settings"
      noticeTabId="notifications"
      noticeCount={noticeCount}
    >
      {children}
    </V22Shell>
  );
}
