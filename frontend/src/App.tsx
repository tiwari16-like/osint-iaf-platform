import { useCallback, useEffect, useState } from "react";
import { Navbar } from "./components/Navbar";
import { Sidebar } from "./components/Sidebar";
import { Credibility } from "./pages/Credibility";
import { Dashboard } from "./pages/Dashboard";
import { Feed } from "./pages/Feed";
import { GisMap } from "./pages/GisMap";
import { MediaLab } from "./pages/MediaLab";
import { Reports } from "./pages/Reports";
import {
  fetchCommandDashboard,
  fetchHealth,
  fetchOllamaStatus,
} from "./services/api";
import type {
  CommandDashboard,
  HealthStatus,
  OllamaStatus,
  PageId,
} from "./types";

function App() {
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [ollama, setOllama] = useState<OllamaStatus | null>(null);
  const [dashboard, setDashboard] = useState<CommandDashboard | null>(null);
  const [loadingDash, setLoadingDash] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const syncSystem = useCallback(async () => {
    setLoadingDash(true);
    try {
      const [h, o, d] = await Promise.all([
        fetchHealth(),
        fetchOllamaStatus(),
        fetchCommandDashboard(),
      ]);
      setHealth(h);
      setOllama(o);
      setDashboard(d);
      setApiError(null);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Unable to connect to FastAPI backend"
      );
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    void syncSystem();
  }, [syncSystem]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        criticalAlerts={dashboard?.critical_social_alerts ?? 0}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar
          activePage={activePage}
          health={health}
          ollama={ollama}
          apiError={apiError}
          onRefresh={() => void syncSystem()}
        />

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {activePage === "dashboard" && (
            <Dashboard
              dashboard={dashboard}
              loading={loadingDash}
              onNavigate={setActivePage}
            />
          )}
          {activePage === "credibility" && <Credibility />}
          {activePage === "feed" && <Feed />}
          {activePage === "media" && <MediaLab />}
          {activePage === "gis" && <GisMap />}
          {activePage === "reports" && <Reports />}
        </main>
      </div>
    </div>
  );
}

export default App;
