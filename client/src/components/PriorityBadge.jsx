export default function PriorityBadge({ priority, size = 'md' }) {
  const p = priority || 'Medium';
  const norm = p.toLowerCase();

  const styles = {
    critical: { bg: 'rgba(239, 68, 68, 0.15)', text: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.4)' },
    high:     { bg: 'rgba(249, 115, 22, 0.15)', text: '#f97316', border: '1px solid rgba(249, 115, 22, 0.4)' },
    medium:   { bg: 'rgba(234, 179, 8, 0.15)',  text: '#eab308', border: '1px solid rgba(234, 179, 8, 0.4)' },
    low:      { bg: 'rgba(59, 130, 246, 0.15)',  text: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.4)' },
  };

  const style = styles[norm] || styles.medium;
  const isLg = size === 'lg';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: isLg ? '0.35rem 0.85rem' : '0.2rem 0.55rem',
        fontSize: isLg ? '0.875rem' : '0.75rem',
        fontWeight: 600,
        borderRadius: '9999px',
        backgroundColor: style.bg,
        color: style.text,
        border: style.border,
        textTransform: 'capitalize',
        letterSpacing: '0.025em',
      }}
    >
      <span
        style={{
          width: isLg ? 8 : 6,
          height: isLg ? 8 : 6,
          borderRadius: '50%',
          backgroundColor: style.text,
        }}
      />
      {p}
    </span>
  );
}
