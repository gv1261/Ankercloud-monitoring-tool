"use client";

import { useEffect, useState, useRef } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface Server {
  id: string;
  name?: string;
  displayName?: string;
}

interface SeriesData {
  cpu: number[];
  memory: number[];
  disk: number[];
  timestamps: string[];
  name: string;
}

const MAX_POINTS = 20;

export function RealtimeChart() {
  const [servers, setServers] = useState<Server[]>([]);
  const [series, setSeries] = useState<Record<string, SeriesData>>({});
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;

    const fetchServers = async () => {
      try {
        const token = localStorage.getItem("authToken");
        if (!token) return;

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/resources/servers`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        const serverList: Server[] = Array.isArray(data.resources) ? data.resources : [];
        if (!mounted) return;

        setServers(serverList);

        const ids = serverList.map((s) => s.id).filter(Boolean);
        if (!ids.length) return;

        await fetchLatestMetrics(ids, serverList);

        // Start interval
        timerRef.current = window.setInterval(() => fetchLatestMetrics(ids, serverList), 5000);
      } catch (err) {
        console.error("fetchServers error:", err);
      }
    };

    const fetchLatestMetrics = async (ids: string[], serverList: Server[]) => {
      try {
        const token = localStorage.getItem("authToken");
        if (!token) return;

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/metrics/latest`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ resourceIds: ids }),
        });
        const json = await res.json();
        const metricsMap = json.metrics || {};

        setSeries((prev) => {
          const next = { ...prev };
          serverList.forEach((s) => {
            const entry = metricsMap[s.id]?.data || {};
            const cpu = entry.cpu_usage_percent ?? 0;
            const memory =
              entry.memory_total_mb && entry.memory_used_mb
                ? (entry.memory_used_mb / entry.memory_total_mb) * 100
                : entry.memory_usage_percent ?? 0;
            const disk =
              entry.disk_total_mb && entry.disk_used_mb
                ? (entry.disk_used_mb / entry.disk_total_mb) * 100
                : entry.disk_usage_percent ?? 0;
            const ts = entry.time ?? new Date().toLocaleTimeString();

            if (!next[s.id])
              next[s.id] = { cpu: [], memory: [], disk: [], timestamps: [], name: s.name || s.displayName || s.id };

            next[s.id].cpu = [...next[s.id].cpu, cpu].slice(-MAX_POINTS);
            next[s.id].memory = [...next[s.id].memory, memory].slice(-MAX_POINTS);
            next[s.id].disk = [...next[s.id].disk, disk].slice(-MAX_POINTS);
            next[s.id].timestamps = [...next[s.id].timestamps, ts].slice(-MAX_POINTS);
          });
          return next;
        });
      } catch (err) {
        console.error("fetchLatestMetrics error:", err);
      }
    };

    fetchServers();

    return () => {
      mounted = false;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return (
    <div className="space-y-6 p-6 bg-zinc-950 min-h-screen">
      <h2 className="text-2xl font-semibold text-white">Realtime Server Metrics</h2>

      {servers.length === 0 && <p className="text-gray-400">No servers found.</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-4">
        {Object.keys(series).map((id) => {
          const s = series[id];
          if (!s) return null;

          const chartData = s.timestamps.map((t, i) => ({
            time: t,
            CPU: s.cpu[i] ?? 0,
            Memory: s.memory[i] ?? 0,
            Disk: s.disk[i] ?? 0,
          }));

          return (
            <div
              key={id}
              className="bg-zinc-900 p-4 rounded-xl shadow-md hover:shadow-xl transition-shadow"
            >
              <h3 className="text-lg text-white font-medium mb-2">{s.name}</h3>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData}>
                  <CartesianGrid stroke="#444" strokeDasharray="3 3" />
                  <XAxis dataKey="time" stroke="#fff" interval={Math.floor(chartData.length / 5)} />
                  <YAxis stroke="#fff" domain={[0, 100]} />
                  <Tooltip formatter={(value: number) => value.toFixed(2) + "%"} />
                  <Legend verticalAlign="top" height={36} />
                  <Line type="monotone" dataKey="CPU" stroke="#3b82f6" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="Memory" stroke="#a855f7" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="Disk" stroke="#22c55e" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
              <div className="mt-2 flex justify-between text-xs text-gray-400">
                <span>CPU: {s.cpu[s.cpu.length - 1]?.toFixed(2)}%</span>
                <span>Mem: {s.memory[s.memory.length - 1]?.toFixed(2)}%</span>
                <span>Disk: {s.disk[s.disk.length - 1]?.toFixed(2)}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default RealtimeChart;
