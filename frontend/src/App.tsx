/**
 * MONK EYE — Narrative Field Workspace
 * Root application component: entry page → workspace with Command Spine.
 */
import { useCallback, useEffect, useState } from "react";
import { CommandSpine } from "./components/CommandSpine";
import { ContextHeader } from "./components/ContextHeader";
import { AssistantWidget } from "./components/AssistantWidget";
import { EntryPage } from "./pages/EntryPage";
import { SourceFingerprint } from "./pages/SourceFingerprint";
import { SignalRiver } from "./pages/SignalRiver";
import { NarrativeField } from "./pages/NarrativeField";
import { MediaLab } from "./pages/MediaLab";
import { BriefingTable } from "./pages/BriefingTable";
import { fetchHealth, fetchCommandDashboard, fetchOllamaStatus } from "./services/api";
import type { CommandDashboard, HealthStatus, ModuleId, OllamaStatus } from "./types";

export type AppView = "entry" | "workspace";

function App() {
  const [view, setView] = useState<AppView>("entry");
  const [activeModule, setActiveModule] = useState<ModuleId>("m1");
  const [spineCollapsed, setSpineCollapsed] = useState(false);

  // System state
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [ollama, setOllama] = useState<OllamaStatus | null>(null);
  const [dashboard, setDashboard] = useState<CommandDashboard | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const syncSystem = useCallback(async () => {
    setLoading(true);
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
      setApiError(err instanceof Error ? err.message : "Unable to connect to backend");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void syncSystem();
  }, [syncSystem]);

  const enterWorkspace = (module?: ModuleId) => {
    if (module) setActiveModule(module);
    setView("workspace");
  };

  if (view === "entry") {
    return (
      <EntryPage
        onEnter={enterWorkspace}
        health={health}
        loading={loading}
        apiError={apiError}
      />
    );
  }

  return (
    <div
      className="flex flex-col min-h-screen"
      style={{ background: "var(--me-abyss)", color: "var(--me-text)" }}
    >
      {/* Prototype disclaimer */}
      <div className="prototype-bar" role="banner">
        LOCAL PROTOTYPE · DEMO ENVIRONMENT · NOT FOR OPERATIONAL USE · OPEN-SOURCE RESEARCH TOOL
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Command Spine */}
        <CommandSpine
          activeModule={activeModule}
          onNavigate={setActiveModule}
          collapsed={spineCollapsed}
          onToggleCollapse={() => setSpineCollapsed((c) => !c)}
          criticalAlerts={dashboard?.critical_social_alerts ?? 0}
          onBackToEntry={() => setView("entry")}
        />

        {/* Main area */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <ContextHeader
            activeModule={activeModule}
            health={health}
            ollama={ollama}
            apiError={apiError}
            onRefresh={() => void syncSystem()}
          />

          <main className="flex-1 overflow-auto p-4 md:p-6">
            {activeModule === "m1" && <SourceFingerprint />}
            {activeModule === "m2" && <SignalRiver />}
            {activeModule === "m3" && <NarrativeField />}
            {activeModule === "m4" && <MediaLab />}
            {activeModule === "m5" && (
              <BriefingTable
                ollama={ollama}
                dashboard={dashboard}
              />
            )}
          </main>
        </div>
      </div>

      {/* n8n Assistant floating widget */}
      <AssistantWidget activeModule={activeModule} />
    </div>
  );
}

export default App;
