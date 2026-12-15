import { ShieldCheck } from "lucide-react";
import V22Shell from "../common/V22Shell";

/**
 * Student workspace wrapper around the shared Dashboard V22 shell.
 */
export default function StudentShell({
  title,
  subtitle,
  items,
  activeId,
  onSelect,
  onResetComplete,
  student,
  unreadCount = 0,
  children,
}) {
  return (
    <V22Shell
      brandLabel="APAAR Connect – Student"
      brandIcon={ShieldCheck}
      title={title}
      subtitle={subtitle}
      badgeLabel={student?.isDemo ? "Demo Sandbox" : "Student Portal"}
      items={items}
      activeId={activeId}
      onSelect={onSelect}
      onResetComplete={onResetComplete}
      avatarUrl={student?.photoUrl}
      avatarLabel={student?.name}
      profileTabId="profile"
      noticeTabId="notifications"
      noticeCount={unreadCount}
    >
      {children}
    </V22Shell>
  );
}
