export function Principles() {
  return (
    <section className="mk-sec" id="principles">
      <div className="mk-wrap">
        <p className="mk-mono mk-reveal" style={{ marginBottom: "20px", textAlign: "center" }}>
          Principles
        </p>
        <ol className="mk-princ mk-reveal">
          <li>
            <span className="mk-mono">01</span>Append-only. Nothing is overwritten.
          </li>
          <li>
            <span className="mk-mono">02</span>Every fact has a time. No time, no fact.
          </li>
          <li>
            <span className="mk-mono">03</span>Rules have versions. Old ones stay.
          </li>
          <li>
            <span className="mk-mono">04</span>Traces are public. Check our work.
          </li>
        </ol>
      </div>
    </section>
  );
}
