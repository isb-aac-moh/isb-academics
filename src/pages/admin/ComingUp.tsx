import { useNavigate } from "react-router-dom";
import { useOpsDue } from "../../hooks/useOpsDue";
import { DueList } from "./GuideAdmin";
import { panel } from "./styles";
import { Button, Note, Title } from "./ui";

// The top of Admin → Guide's "Due now and soon", on the Overview tab.

export default function ComingUp() {
  const navigate = useNavigate();
  const { jobs, error } = useOpsDue();
  return (
    <div style={panel}>
      <Title sub="From each batch's calendar and what's already loaded. Monthly backups aren't tracked here: see Guide.">Coming up</Title>
      {jobs === null ? <Note>Checking…</Note> : <DueList jobs={jobs} limit={4} />}
      {error && <Note tone="error">{error}</Note>}
      <div style={{ marginTop: 10 }}><Button quiet onClick={() => navigate("/admin/guide")}>Open the guide</Button></div>
    </div>
  );
}
