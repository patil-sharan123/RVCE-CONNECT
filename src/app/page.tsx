import Link from 'next/link';
import { ArrowRight, Users, BriefcaseBusiness, GraduationCap } from 'lucide-react';

export default function Home() {
  return (
    <main>
      <div className="shell">
        <section className="hero">
          <div>
            <span className="eyebrow">
              <GraduationCap size={13} strokeWidth={1.75} /> THE RVCE NETWORK, RECONNECTED
            </span>
            <h1>
              Your campus network.
              <br />
              <span>For life.</span>
            </h1>
            <p>
              Meet the alumni who’ve been where you are. Find mentors, get career perspective, and discover opportunities across the RVCE community.
            </p>
            <div className="hero-actions">
              <Link className="btn" href="/directory">
                Explore alumni <ArrowRight size={15} strokeWidth={1.75} />
              </Link>
              <Link className="btn light" href="/login">
                Join the network
              </Link>
            </div>
            <div className="hero-meta">
              <span>
                <b>One community</b> · Every graduating year
              </span>
              <span>
                <b>Real connections</b> · Built on shared roots
              </span>
            </div>
          </div>
          <div className="visual">
            <div className="profile-card">
              <div className="person">
                <div className="avatar">AS</div>
                <div>
                  <b>Alumni community</b>
                  <small>Software · Product · Design</small>
                </div>
              </div>
              <span className="pill">Mentorship</span>
              <span className="pill">Career advice</span>
              <span className="pill">Opportunities</span>
            </div>
            <div className="profile-card">
              <div className="person">
                <div className="avatar">RV</div>
                <div>
                  <b>Make your next connection</b>
                  <small>Find someone who gets your journey.</small>
                </div>
              </div>
            </div>
            <div className="match">
              <b>RVCE</b> · One network. Many paths.
            </div>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <div>
              <h2>A stronger network starts here</h2>
              <p>Make your RVCE connection count at every stage.</p>
            </div>
            <Link href="/about" className="btn light small">
              How it works <ArrowRight size={14} strokeWidth={1.75} />
            </Link>
          </div>
          <div className="stats">
            <div className="stat">
              <Users size={18} strokeWidth={1.5} color="var(--ink)" />
              <b>Find your people</b>
              <span>Search alumni by company, field, or graduating year.</span>
            </div>
            <div className="stat">
              <GraduationCap size={18} strokeWidth={1.5} color="var(--ink)" />
              <b>Learn from experience</b>
              <span>Ask for mentorship and career perspective.</span>
            </div>
            <div className="stat">
              <BriefcaseBusiness size={18} strokeWidth={1.5} color="var(--ink)" />
              <b>Find your next step</b>
              <span>Explore opportunities shared by the community.</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
