import { ArrowRight, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import "./RoleSelection.css";

const roles = [
  {
    description: "Create decision boards, compare options, and share your views.",
    icon: UserRound,
    label: "User",
    path: "/user/login",
    tone: "user",
  },
  {
    description: "Manage platform accounts and assign secure access roles.",
    icon: ShieldCheck,
    label: "Admin",
    path: "/admin/login",
    tone: "admin",
  },
  {
    description: "Continue to the community and discussion workspace.",
    icon: UsersRound,
    label: "Community Moderator",
    path: "/moderator/login",
    tone: "moderator",
  },
];

function RoleSelection() {
  return (
    <main className="role-selection-page">
      <div aria-hidden="true" className="role-selection-orb role-selection-orb-one" />
      <div aria-hidden="true" className="role-selection-orb role-selection-orb-two" />
      <section aria-labelledby="role-selection-title" className="role-selection">
        <Link aria-label="DecisionHub home" className="role-selection-brand" to="/">
          <span className="role-selection-logo">D</span>
          <span>DecisionHub</span>
        </Link>

        <div className="role-selection-intro">
          <p className="role-selection-eyebrow">Think. Compare. Decide.</p>
          <h1 id="role-selection-title">Welcome to DecisionHub</h1>
          <p>Choose how you want to continue.</p>
        </div>

        <div className="role-selection-cards">
          {roles.map(({ description, icon: Icon, label, path, tone }) => (
            <Link
              className={`role-selection-card role-selection-card-${tone}`}
              key={tone}
              to={path}
            >
              <span className="role-selection-icon">
                <Icon aria-hidden="true" size={27} strokeWidth={1.8} />
              </span>
              <span className="role-selection-card-copy">
                <strong>{label}</strong>
                <span>{description}</span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="role-selection-arrow"
                size={20}
              />
            </Link>
          ))}
        </div>

        <p className="role-selection-register">
          New to DecisionHub? <Link to="/user/register">Create a user account</Link>
        </p>
        <p className="role-selection-security">
          Admin and moderator access is provisioned by an administrator.
        </p>
      </section>
    </main>
  );
}

export default RoleSelection;
