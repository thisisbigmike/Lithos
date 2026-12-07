import { Icon, type IconName } from "./icon";

// Used for every error and empty case.
export function EmptyState({
  icon,
  title,
  text,
  action,
  as: Tag = "div",
}: {
  icon: IconName;
  title: string;
  text: React.ReactNode;
  action?: React.ReactNode;
  as?: "div" | "section";
}) {
  return (
    <Tag className="ck-empty">
      <Icon name={icon} size={24} />
      <p className="ck-empty-title">{title}</p>
      <div className="ck-empty-text">{text}</div>
      {action}
    </Tag>
  );
}
