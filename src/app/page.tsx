"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Activity, Server, Globe, Network, Database, AlertTriangle } from "lucide-react";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { IncidentList } from "@/components/dashboard/IncidentList";
import { RealtimeChart } from "@/components/dashboard/RealtimeChart";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";

interface ServerRow {
  id: string;
  name: string;
  ipAddress: string;
  status: string;
  cpu: number;
  memory: number;
  disk: number;
  lastReported: string;
}

export default function Dashboard() {
  const router = useRouter();
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        // ✅ Fetch monitored servers (same logic as servers/page.tsx)
        const res = await fetch("http://localhost:3001/api/resources/servers", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("authToken")}`,
          },
        });
        const data = await res.json();
        const serversData = data.servers || [];

        // Map to uniform format for the table
        const mappedServers: ServerRow[] = serversData.map((s: any) => ({
          id: s.id,
          name: s.displayName || s.name,
          ipAddress: s.ipAddress || s.hostname || "-",
          status: s.status || "offline",
          cpu: s.metrics?.cpu ?? 0,
          memory: s.metrics?.memory ?? 0,
          disk: s.metrics?.disk ?? 0,
          lastReported: s.metrics?.lastReported
            ? new Date(s.metrics.lastReported).toLocaleString()
            : "-",
        }));

        setServers(mappedServers);

        // 🧠 Build metrics object for RealtimeChart
        const latestMetrics = serversData.reduce((acc: any, s: any) => {
          acc[s.id] = {
            cpu: s.metrics?.cpu ?? 0,
            memory: s.metrics?.memory ?? 0,
            disk: s.metrics?.disk ?? 0,
            uptime: s.metrics?.uptime ?? 99.9,
          };
          return acc;
        }, {});
        setMetrics(latestMetrics);

        // ✅ Fetch active incidents (if available)
        const incidentsRes = await fetch("http://localhost:3001/api/incidents", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("authToken")}`,
          },
        });
        const incidentsData = await incidentsRes.json();
        setIncidents(incidentsData.incidents || []);
      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const stats = {
    totalServers: servers.length,
    totalWebsites: 0,
    totalNetworks: 0,
    totalDatabases: 0,
    activeIncidents: incidents.length,
    uptime: calculateUptime(metrics),
  };

  if (loading)
    return <p className="p-6 text-white">Loading dashboard...</p>;

  const getUtilizationColor = (value: number) => {
    if (value < 50) return "bg-green-500";
    if (value < 75) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <div className="flex h-screen bg-zinc-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-auto bg-zinc-950 p-6">
          {/* Stats Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
            <StatsCard
              title="Servers"
              value={stats.totalServers}
              icon={<Server className="h-4 w-4" />}
              trend="up"
              trendValue="100%"
              status="online"
              onClick={() => router.push("/servers")}
            />
            <StatsCard
              title="Websites"
              value={stats.totalWebsites}
              icon={<Globe className="h-4 w-4" />}
              trend="up"
              trendValue="100%"
              status="online"
              onClick={() => router.push("/websites")}
            />
            <StatsCard
              title="Networks"
              value={stats.totalNetworks}
              icon={<Network className="h-4 w-4" />}
              trend="stable"
              trendValue="100%"
              status="online"
              onClick={() => router.push("/networks")}
            />
            <StatsCard
              title="Databases"
              value={stats.totalDatabases}
              icon={<Database className="h-4 w-4" />}
              trend="down"
              trendValue="66%"
              status="warning"
              onClick={() => router.push("/databases")}
            />
            <StatsCard
              title="Incidents"
              value={stats.activeIncidents}
              icon={<AlertTriangle className="h-4 w-4" />}
              trend="down"
              trendValue={`+${stats.activeIncidents}`}
              status={stats.activeIncidents > 0 ? "critical" : "online"}
            />
            <StatsCard
              title="Uptime"
              value={`${stats.uptime}%`}
              icon={<Activity className="h-4 w-4" />}
              trend="up"
              trendValue="SLA"
              status="online"
            />
          </div>

          {/* Monitored Servers Table */}
          <div className="bg-zinc-900 rounded-lg border border-zinc-800 mb-6 overflow-auto">
            <div className="p-4 border-b border-zinc-800">
              <h2 className="text-lg font-semibold text-zinc-100">Monitored Servers</h2>
              <p className="text-sm text-zinc-400 mt-1">View all servers with metrics</p>
            </div>
            <table className="min-w-full text-white">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="p-2 text-left">Name</th>
                  <th className="p-2 text-left">IP Address</th>
                  <th className="p-2 text-left">Status</th>
                  <th className="p-2 text-left">CPU %</th>
                  <th className="p-2 text-left">Memory %</th>
                  <th className="p-2 text-left">Disk %</th>
                  <th className="p-2 text-left">Last Reported</th>
                  <th className="p-2 text-left">Graph</th>
                </tr>
              </thead>
              <tbody>
                {servers.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-zinc-800 hover:bg-zinc-800 cursor-pointer"
                  >
                    <td className="p-2">{s.name}</td>
                    <td className="p-2">{s.ipAddress}</td>
                    <td
                      className={`p-2 capitalize ${
                        s.status === "online"
                          ? "text-green-400"
                          : s.status === "warning"
                          ? "text-yellow-400"
                          : "text-red-400"
                      }`}
                    >
                      {s.status}
                    </td>
                    <td className="p-2">
                      <div className="bg-zinc-700 rounded-full h-3 w-full relative">
                        <div
                          className={`${getUtilizationColor(s.cpu)} h-3 rounded-full`}
                          style={{ width: `${s.cpu}%` }}
                        />
                      </div>
                      <span className="text-xs">{Number(s.cpu ?? 0).toFixed(2)}%</span>
                    </td>
                    <td className="p-2">
                      <div className="bg-zinc-700 rounded-full h-3 w-full relative">
                        <div
                          className={`${getUtilizationColor(s.memory)} h-3 rounded-full`}
                          style={{ width: `${s.memory}%` }}
                        />
                      </div>
                      <span className="text-xs">{Number(s.memory ?? 0).toFixed(2)}%</span>
                    </td>
                    <td className="p-2">
                      <div className="bg-zinc-700 rounded-full h-3 w-full relative">
                        <div
                          className={`${getUtilizationColor(s.disk)} h-3 rounded-full`}
                          style={{ width: `${s.disk}%` }}
                        />
                      </div>
                      <span className="text-xs">{Number(s.disk ?? 0).toFixed(2)}%</span>
                    </td>
                    <td className="p-2 text-zinc-400 text-sm">{s.lastReported}</td>
                    <td className="p-2">
                      <button
                        className="text-blue-400 hover:underline"
                        onClick={() => router.push(`/servers/${s.id}`)}
                      >
                        View Graph
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Existing Resources & Metrics */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-6">
              <div className="bg-zinc-900 rounded-lg border border-zinc-800 p-4">
                <h2 className="text-lg font-semibold text-zinc-100 mb-4">System Metrics</h2>
                <RealtimeChart metrics={metrics} />
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-zinc-900 rounded-lg border border-zinc-800">
                <div className="p-4 border-b border-zinc-800">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-zinc-100">
                      Active Incidents
                    </h2>
                    <span className="px-2 py-1 text-xs font-medium bg-red-500/10 text-red-400 rounded-full">
                      {incidents.length} Active
                    </span>
                  </div>
                </div>
                <IncidentList incidents={incidents} />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

// Helper for uptime calculation
function calculateUptime(metricsData: any) {
  if (!metricsData || Object.keys(metricsData).length === 0) return 0;
  const uptimes = Object.values(metricsData)
    .map((m: any) => m.uptime)
    .filter((v: any) => typeof v === "number");
  if (!uptimes.length) return 0;
  return (uptimes.reduce((a: number, b: number) => a + b, 0) / uptimes.length).toFixed(2);
}