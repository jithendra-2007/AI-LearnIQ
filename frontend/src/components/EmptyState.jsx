export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-icon">
          <Icon size={26} />
        </div>
      )}
      <div>
        <h3 style={{ fontSize: 16.5, marginBottom: 6 }}>{title}</h3>
        <p className="muted text-sm" style={{ maxWidth: 420 }}>
          {description}
        </p>
      </div>
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
