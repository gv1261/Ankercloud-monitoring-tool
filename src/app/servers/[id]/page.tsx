// app/servers/[id]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { AiOutlineCalendar } from "react-icons/ai";
import api from "@/lib/api";

interface MetricData {
  time: string;
  cpu: number;
  memory: number;
  disk: number;
  network_in?: number;
  network_out?: number;
}

export default function ServerGraphPage() {
  const params = useParams();
  const router = useRouter();
  const serverId = params?.id;

  const [metrics, setMetrics] = useState<MetricData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [range, setRange] = useState<"1h" | "6h" | "24h" | "custom">("1h");
  const [startTime, setStartTime] = useState<string>("");
  const [endTime, setEndTime] = useState<string>("");

  // Convert input string to ISO safely
  const toISOStringSafe = (localValue: string) => {
    if (!localValue) return null;
    const val = localValue.length === 16 ? `${localValue}:00` : localValue;
    const d = new Date(val);
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  };

  const fetchMetrics = async () => {
    if (!serverId) return;
    try {
      setLoading(true);
      setError(null);

      let startIso: string | null = null;
      let endIso: string | null = null;

      const now = new Date();
      switch (range) {
        case "1h":
          endIso = now.toISOString();
          startIso = new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString();
          break;
        case "6h":
          endIso = now.toISOString();
          startIso = new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString();
          break;
        case "24h":
          endIso = now.toISOString();
          startIso = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
          break;
        case "custom":
          startIso = toISOStringSafe(startTime);
          endIso = toISOStringSafe(endTime);
          if (!startIso || !endIso) {
            setError("Please select a valid date/time range.");
            setMetrics([]);
            setLoading(false);
            return;
          }
          break;
      }

      const interval = "1m"; // 1 minute granularity for all ranges
      const result = await api.metrics.getByResourceId(serverId, startIso!, endIso!, interval);
      const rows = result?.data || [];

      if (!Array.isArray(rows)) {
        setError("Invalid data returned from API.");
        setMetrics([]);
        setLoading(false);
        return;
      }

      // Map API data
      const formatted: MetricData[] = rows.map((d: any) => {
        const date = new Date(d.bucket || d.time || d.timestamp);
        const timeString = date.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });
        return {
          time: timeString,
          cpu: Number(d.cpu_usage_percent) || Number(d.cpu) || 0,
          memory: Number(d.memory_used_mb) || Number(d.memory_mb) || 0,
          disk: Number(d.disk_used_mb) || Number(d.disk_mb) || 0,
          network_in: Number(d.network_in_bytes) || Number(d.network_in_mb) || 0,
          network_out: Number(d.network_out_bytes) || Number(d.network_out_mb) || 0,
        };
      });

      setMetrics(formatted);
    } catch (err: any) {
      console.error("Error fetching metrics:", err);
      setError(err?.message || "Failed to fetch metrics");
      setMetrics([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 10000); // refresh every 10s
    return () => clearInterval(interval);
  }, [serverId, range, startTime, endTime]);

  if (!serverId) return <p className="p-6 text-red-400">Invalid server ID in URL</p>;
  if (loading) return <p className="p-6 text-white">Loading metrics...</p>;
  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!metrics.length) return <p className="p-6 text-white">No metrics found for selected range.</p>;

  return (
    <div className="p-6 bg-zinc-950 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
        <h1 className="text-3xl font-bold text-white">Server Utilization</h1>
        <div className="flex items-center gap-3 bg-zinc-900 p-2 rounded-xl">
          <AiOutlineCalendar className="text-white text-xl" />
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as any)}
            className="bg-zinc-800 text-white p-1 rounded"
          >
            <option value="1h">Last 1 hour</option>
            <option value="6h">Last 6 hours</option>
            <option value="24h">Last 24 hours</option>
            <option value="custom">Custom</option>
          </select>
          {range === "custom" && (
            <div className="flex gap-2 items-center ml-2">
              <input
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="bg-zinc-800 text-white p-1 rounded"
              />
              <span className="text-zinc-400">to</span>
              <input
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="bg-zinc-800 text-white p-1 rounded"
              />
              <button
                onClick={fetchMetrics}
                className="ml-2 bg-blue-600 text-white px-3 py-1 rounded"
              >
                Apply
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Charts */}
      <div className="flex flex-col gap-6">
        <ChartBlock
          title="CPU Usage (%)"
          data={metrics}
          lineKey="cpu"
          color="#8884d8"
          yDomain={[0, 100]}
        />
        <ChartBlock
          title="Memory Used (MB)"
          data={metrics}
          lineKey="memory"
          color="#82ca9d"
        />
        <ChartBlock
          title="Disk Used (MB)"
          data={metrics}
          lineKey="disk"
          color="#ffc658"
        />
        <div className="bg-zinc-900 p-4 rounded-xl">
          <h2 className="text-lg text-white mb-2">Network (Bytes)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={metrics}>
              <CartesianGrid stroke="#444" strokeDasharray="3 3" />
              <XAxis
                dataKey="time"
                stroke="#fff"
                interval={Math.floor(metrics.length / 6)}
                angle={-30}
                textAnchor="end"
                height={60}
              />
              <YAxis stroke="#fff" />
              <Tooltip
                formatter={(value: number, name: string) => [
                  value,
                  name === "network_in" ? "Network In" : name === "network_out" ? "Network Out" : name,
                ]}
              />
              <Legend />
              <Line dataKey="network_in" stroke="#00bfff" dot={false} strokeWidth={2} />
              <Line dataKey="network_out" stroke="#ff4500" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function ChartBlock({
  title,
  data,
  lineKey,
  color,
  yDomain,
}: {
  title: string;
  data: MetricData[];
  lineKey: keyof MetricData;
  color: string;
  yDomain?: [number, number];
}) {
  // Compute max value if auto-scaling
  let maxVal = yDomain?.[1];
  if (!maxVal) {
    const values = data.map((d) => d[lineKey] || 0);
    maxVal = Math.max(...values) * 1.2; // 20% padding
  }

  return (
    <div className="bg-zinc-900 p-4 rounded-xl">
      <h2 className="text-lg text-white mb-2">{title}</h2>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data}>
          <CartesianGrid stroke="#444" strokeDasharray="3 3" />
          <XAxis
            dataKey="time"
            stroke="#fff"
            interval={Math.floor(data.length / 6)}
            angle={-30}
            textAnchor="end"
            height={60}
          />
          <YAxis stroke="#fff" domain={[0, maxVal]} />
          <Tooltip formatter={(value: number) => value.toFixed(2)} />
          <Legend />
          <Line dataKey={lineKey as string} stroke={color} dot={true} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
