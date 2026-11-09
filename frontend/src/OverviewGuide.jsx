import { Link } from "react-router-dom";

const steps = [
  {
    title: "Describe the problem",
    text: "Write in your own words what is wrong, for example “the fan is not working” or “Wi-Fi is very slow”.",
  },
  {
    title: "Say where it is",
    text: "Mention the building and room number, for example “Building 2, room 205”.",
  },
  {
    title: "Submit it",
    text: "Press Submit complaint. UtilMOS reads it and sends it to the right department automatically.",
  },
  {
    title: "Follow the progress",
    text: "Open My complaints at any time to see what is happening with your report.",
  },
];

function OverviewGuide({ role }) {
  const isFaculty = role === "faculty";

  return (
    <div className="guide">
      <section className="guide-hero">
        <div className="guide-orbit" />
        <span className="guide-eyebrow">HOW IT WORKS</span>
        <h2>Report a campus problem in under a minute.</h2>
        <p>
          Tell us what is broken and where it is. We find the responsible
          team and keep you updated until the problem is fixed.
        </p>
        <Link to="/submit-complaint" className="guide-cta">
          Submit a complaint <span>→</span>
        </Link>
      </section>

      <section className="guide-steps">
        {steps.map((step, index) => (
          <div className="guide-step" key={step.title}>
            <span className="guide-step-number">{index + 1}</span>
            <strong>{step.title}</strong>
            <p>{step.text}</p>
          </div>
        ))}
      </section>

      <section className="guide-examples">
        <div className="guide-example guide-example-good">
          <span className="guide-example-tag">✓ Clear complaint</span>
          <p>
            “The ceiling fan in Building 2, room 205 is not working since
            yesterday.”
          </p>
          <small>It says what is broken and exactly where.</small>
        </div>

        <div className="guide-example guide-example-weak">
          <span className="guide-example-tag">✕ Too vague</span>
          <p>“Fan problem.”</p>
          <small>No place is given, so the team cannot find it quickly.</small>
        </div>
      </section>

      <section className="guide-card">
        <h3>Good to know</h3>

        <ul className="guide-rules">
          <li>
            <strong>Two free complaints a day.</strong> You can send up to 2
            normal complaints each day. The limit resets at midnight (GMT+6).
          </li>
          <li>
            <strong>One problem per complaint.</strong> If you have two
            different problems, send them as two complaints.
          </li>
          <li>
            <strong>Be specific.</strong> Include the building, floor or
            room, and what exactly is not working.
          </li>
                    {!isFaculty && (
            <li>
              <strong>Always add a location.</strong> Without a building or
              room, an administrator reviews your complaint first, so it may
              take longer to reach the right team.
            </li>
          )}
          {isFaculty && (
            <li>
              <strong>Saved location.</strong> If you do not mention a
              location, your saved office location is used.
            </li>
          )}
          {isFaculty && (
            <li>
              <strong>Emergency option.</strong> Use it only for urgent or
              unsafe problems. It costs 10 E-tokens, and it is always your
              choice, never automatic.
            </li>
          )}
          <li>
            <strong>Private details.</strong> Never write passwords or
            personal information in a complaint.
          </li>
        </ul>

        <div className="guide-status">
          <span className="guide-status-label">Your complaint moves through</span>
          <span className="status-badge status-pending">pending</span>
          <span className="guide-arrow">→</span>
          <span className="status-badge status-in_progress">in progress</span>
          <span className="guide-arrow">→</span>
          <span className="status-badge status-resolved">resolved</span>
        </div>
      </section>
    </div>
  );
}

export default OverviewGuide;