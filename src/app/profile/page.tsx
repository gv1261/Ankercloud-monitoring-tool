"use client";

import { useAuth } from "@/contexts/AuthContext";

export default function ProfilePage() {
  const { user } = useAuth();

  if (!user) return <p className="p-4 text-zinc-100">You are not logged in.</p>;

  return (
    <div className="min-h-screen bg-zinc-950 p-6">
      <h1 className="text-2xl font-bold text-zinc-100 mb-4">Profile</h1>
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 max-w-md">
        <p className="text-zinc-400 mb-2"><strong>Full Name:</strong> {user.fullName}</p>
        <p className="text-zinc-400 mb-2"><strong>Email:</strong> {user.email}</p>
        <p className="text-zinc-400"><strong>Role:</strong> {user.role || "N/A"}</p>
      </div>
    </div>
  );
}
