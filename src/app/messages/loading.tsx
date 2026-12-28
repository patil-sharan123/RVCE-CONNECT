export default function MessagesLoading() {
  return <main className="shell messages-page" aria-label="Loading messages">
    <section className="page-head"><div className="skeleton-block" style={{width:150,height:17}}/><div className="skeleton-block" style={{width:220,height:36,marginTop:18}}/></section>
    <div className="messages-skeleton" aria-hidden="true"><div><div className="skeleton-block"/><div className="skeleton-block"/><div className="skeleton-block"/></div><div><div className="skeleton-block" style={{width:190}}/><div className="skeleton-block" style={{width:'70%',height:220,margin:'50px auto'}}/><div className="skeleton-block" style={{height:48,marginTop:120}}/></div></div>
  </main>;
}
