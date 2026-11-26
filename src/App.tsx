import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Masthead, TopStrip, Rail, Footer } from "./components/Chrome";
import { Hero } from "./components/Hero";
import { PreparedBook } from "./components/PreparedBook";
import { Workspace } from "./components/Workspace";
import { Band, Benchmark, GoLive } from "./components/Content";
import { WalletPanel } from "./components/WalletPanel";
import { LiveCatalog } from "./components/live/LiveCatalog";
import { LiveWorkspace } from "./components/live/LiveWorkspace";
import { LiveTransaction } from "./components/live/LiveTransaction";
import { NewBook } from "./components/live/NewBook";
import { WalletProvider } from "./lib/wallet.js";
import { useRevealAll } from "./lib/protocol.js";

/** The overview composition. Exported so the render suite can exercise it. */
export function Marketing() {
  return (
    <>
      <div className="shell">
        <Hero />
      </div>
      <Band />
      <div className="shell split">
        <Rail />
        <main>
          <PreparedBook />
          <Workspace />
          <Benchmark />
          <GoLive />
        </main>
      </div>
    </>
  );
}

function LiveShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell split">
      <Rail />
      <main>
        <WalletPanel />
        {children}
      </main>
    </div>
  );
}

/** Re-runs the reveal pass on every route change so remounted sections show. */
function RevealScope() {
  const location = useLocation();
  useRevealAll(location.pathname + location.search);
  return null;
}

export default function App() {
  return (
    <WalletProvider>
      <HashRouter>
        <RevealScope />
        <TopStrip />
        <Masthead />
        <Routes>
          <Route path="/" element={<Marketing />} />
          <Route path="/live" element={<LiveShell><LiveCatalog /></LiveShell>} />
          <Route path="/live/new" element={<LiveShell><NewBook /></LiveShell>} />
          <Route path="/live/transactions/:hash" element={<LiveShell><LiveTransaction /></LiveShell>} />
          <Route path="/live/:owner/:tag" element={<LiveShell><LiveWorkspace /></LiveShell>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Footer />
      </HashRouter>
    </WalletProvider>
  );
}
