export default function OpportunitiesLoading() {
  return <main className="shell opportunities-page" aria-label="Loading opportunities">
    <section className="page-head"><div className="skeleton-block" style={{width:190,height:17}}/><div className="skeleton-block" style={{width:310,height:36,marginTop:18}}/><div className="skeleton-block" style={{width:420,height:15,marginTop:12}}/></section>
    <div className="opportunities-skeleton-grid">{Array.from({ length: 6 }, (_, index) => <div className="opportunity-skeleton-card" key={index} aria-hidden="true"><div className="skeleton-block"/><div className="skeleton-block"/><div className="skeleton-block"/><div className="skeleton-block"/></div>)}</div>
  </main>;
}
