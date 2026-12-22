export default function AlumniNetworkLoading() {
  return <main className="shell alumni-page" aria-label="Loading alumni">
    <div className="skeleton-block alumni-skeleton-hero" />
    <div className="alumni-skeleton-grid">{Array.from({ length: 6 }, (_, index) => <div className="alumni-skeleton-card" key={index} aria-hidden="true"><div className="skeleton-block"/><div className="skeleton-block"/><div className="skeleton-block"/><div className="skeleton-block"/></div>)}</div>
  </main>;
}
