import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui";

export function NotFoundPage() {
  return (
    <div className="page result-page">
      <Card className="result-card">
        <div className="result-orbit">404</div>
        <p className="eyebrow">Route not found</p>
        <h1>This screen is not part of the system.</h1>
        <p>Return to the command center and continue the next useful English loop.</p>
        <Link className="button button-primary" to="/">
          <ArrowLeft size={16} /> Back to command center
        </Link>
      </Card>
    </div>
  );
}
