import { Building2 } from "lucide-react";
import V22Shell from "../common/V22Shell";

/**
 * College workspace wrapper around the shared Dashboard V22 shell.
 */
export default function CollegeShell({
  title,
  subtitle,
  items,
  activeId,
  onSelect,
  onResetComplete,
  institute,
  noticeCount = 0,
  children,
}) {
  return (
    <V22Shell
      brandLabel="APAAR Connect – College"
      brandIcon={Building2}
      title={title}
      subtitle={subtitle}
      badgeLabel={institute?.isDemo ? "Demo Sandbox" : "College Portal"}
      items={items}
      activeId={activeId}
      onSelect={onSelect}
      onResetComplete={onResetComplete}
      avatarLabel={institute?.code}
      profileTabId="profile"
      noticeTabId="notifications"
      noticeCount={noticeCount}
    >
      {children}
    </V22Shell>
  );
}
