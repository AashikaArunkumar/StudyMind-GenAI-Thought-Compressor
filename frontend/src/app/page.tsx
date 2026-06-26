"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { Flame, Clock, BookOpen, Brain, ArrowRight, CheckCircle, AlertCircle, Target, Plus } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Home() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1';
      const userId = 'test_user';
      const res = await axios.get(`${apiUrl}/dashboard/${userId}`);
      if (res.data.status === 'success') {
        setData(res.data);
      }
    } catch (err) {
      console.error("Dashboard error:", err);
      setError("Failed to sync neural data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0b0f14]">
        <div className="h-10 w-10 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 max-w-7xl mx-auto min-h-screen bg-[#0b0f14] flex flex-col items-center justify-center">
        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-8 max-w-lg text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Connection Error</h2>
          <p className="text-red-400 mb-6">{error}</p>
          <p className="text-xs text-gray-500 mb-4">Attempted to connect to: {process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1'}</p>
          <button
            onClick={() => { setError(null); setLoading(true); fetchDashboard(); }}
            className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const stats = [
    { label: 'Study Streak', value: `${data?.stats?.streak || 0} days`, sub: 'Consistency index', icon: Flame, color: 'text-orange-500', border: 'border-orange-500/10' },
    { label: 'Total Study Time', value: data?.stats?.total_time || '0h 0m', sub: 'Gross investment', icon: Clock, color: 'text-blue-400', border: 'border-blue-500/10' },
    { label: 'Notes Created', value: data?.stats?.topics_count?.toString() || '0', sub: 'Knowledge assets', icon: BookOpen, color: 'text-purple-400', border: 'border-purple-500/10' },
    { label: 'Overall Mastery', value: `${data?.stats?.mastery || 0}%`, sub: 'Cognitive rank', icon: Brain, color: 'text-green-400', border: 'border-green-500/10' },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto min-h-screen bg-[#0b0f14]">
      {/* Header */}
      <div className="mb-12 flex justify-between items-end">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
          <h1 className="text-5xl font-serif font-bold text-white mb-2 tracking-tight">
            Welcome back, <span className="text-amber-500">Scholar</span>
          </h1>
          <p className="text-slate-400 text-lg font-light italic">
            Synchronizing your cognitive evolution for today.
          </p>
        </motion.div>

        <Link href="/upload">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="cursor-pointer bg-amber-500 text-[#0b0f14] px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-amber-500/20"
          >
            <Plus className="w-5 h-5" /> New Ingestion
          </motion.button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          const content = (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`bg-[#111827] rounded-3xl p-7 border border-slate-800 hover:border-amber-500/30 transition-all shadow-xl group h-full cursor-pointer`}
            >
              <div className="flex justify-between items-start mb-4">
                <span className="text-slate-500 font-bold text-[10px] uppercase tracking-widest">{stat.label}</span>
                <div className={`p-2.5 rounded-xl bg-[#0b0f14] ${stat.color} border border-white/5 group-hover:scale-110 transition-transform`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="text-3xl font-bold text-white mb-1 font-serif">{stat.value}</div>
              <div className="text-[10px] text-slate-600 font-bold uppercase tracking-tighter">
                {stat.sub}
              </div>
            </motion.div>
          );

          if (i === 2) { // Notes Created index
            return <Link href="/upload" key={i}>{content}</Link>;
          }
          if (i === 0) { // Streak index
            return <Link href="/progress" key={i}>{content}</Link>;
          }
          if (i === 3) { // Mastery index
            return <Link href="/progress" key={i}>{content}</Link>;
          }
          if (i === 1) { // Total Study Time index
            return <Link href="/progress" key={i}>{content}</Link>;
          }

          return <div key={i}>{content}</div>;
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

        {/* Progress Overview */}
        <div className="bg-[#111827] rounded-3xl p-8 border border-slate-800 shadow-2xl relative overflow-hidden group lg:col-span-1">
          <div className="absolute -right-4 -top-4 opacity-[0.02] group-hover:scale-110 transition-transform duration-1000">
            <Target className="w-48 h-48 text-white" />
          </div>

          <h3 className="text-xl font-serif font-bold text-white mb-10 flex items-center gap-2">
            <Target className="w-5 h-5 text-amber-500" /> Mastery Pulse
          </h3>

          <div className="flex flex-col items-center justify-center py-6">
            <div className="relative w-48 h-48">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle className="text-slate-900 stroke-current" strokeWidth="6" cx="50" cy="50" r="42" fill="transparent"></circle>
                <motion.circle
                  initial={{ strokeDashoffset: 264 }}
                  animate={{ strokeDashoffset: 264 * (1 - (data?.stats?.mastery || 0) / 100) }}
                  transition={{ duration: 1.5, ease: "easeOut" }}
                  className="text-amber-500 stroke-current"
                  strokeWidth="6"
                  strokeLinecap="round"
                  cx="50" cy="50" r="42"
                  fill="transparent"
                  strokeDasharray="264"
                ></motion.circle>
              </svg>
              <div className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-center">
                <span className="text-4xl font-bold text-white font-serif">{data?.stats?.mastery || 0}%</span>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Cognitive Coverage</span>
              </div>
            </div>
            <p className="text-center text-slate-500 mt-8 text-sm italic font-light px-4 leading-relaxed">
              Based on your latest performance analysis across all subjects.
            </p>
            <Link href="/progress">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="cursor-pointer mt-8 px-8 py-3 bg-[#0b0f14] hover:bg-slate-900 text-amber-500 rounded-2xl text-xs font-bold transition-all border border-slate-800 hover:border-amber-500/30 uppercase tracking-widest"
              >
                Full Analytics Report ↗
              </motion.button>
            </Link>
          </div>
        </div>

        {/* Upcoming Tasks */}
        <div className="bg-[#111827] rounded-3xl p-8 border border-slate-800 shadow-2xl lg:col-span-1">
          <div className="flex justify-between items-center mb-10">
            <h3 className="text-xl font-serif font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" /> Daily Priorities
            </h3>
            <Link href="/planner" className="text-[10px] text-slate-500 font-bold uppercase tracking-widest hover:text-white transition-colors">View Planner</Link>
          </div>

          <div className="space-y-6">
            {data?.upcoming_tasks?.length > 0 ? data.upcoming_tasks.map((task: any, i: number) => (
              <Link href="/planner" key={i} className="block">
                <div className="flex gap-4 group cursor-pointer">
                  <div className="flex flex-col items-center">
                    <div className={`w-3 h-3 rounded-full mt-1.5 shadow-lg ${(task.priority?.toLowerCase() === 'high') ? 'bg-red-500 shadow-red-500/40' :
                        (task.priority?.toLowerCase() === 'medium') ? 'bg-blue-500 shadow-blue-500/40' :
                          (task.priority?.toLowerCase() === 'low') ? 'bg-green-500 shadow-green-500/40' :
                            'bg-slate-600'
                      }`} />
                    <div className="w-0.5 flex-1 bg-slate-800/50 mt-1 mb-1 rounded-full" />
                  </div>
                  <div className="flex-1 pb-4">
                    <h4 className="text-sm font-bold text-slate-200 group-hover:text-amber-500 transition-colors">{task.title}</h4>
                    <div className="flex items-center mt-3 gap-3">
                      <span className={`text-[9px] px-2 py-0.5 rounded-lg border font-bold uppercase tracking-tighter ${(task.priority?.toLowerCase() === 'high') ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                          (task.priority?.toLowerCase() === 'medium') ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                            (task.priority?.toLowerCase() === 'low') ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                              'bg-slate-800 text-slate-400 border-slate-700'
                        }`}>
                        {task.priority || 'Normal'}
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium">
                        ⏱ {task.time}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            )) : (
              <div className="text-center py-10">
                <CheckCircle className="w-12 h-12 text-slate-800 mx-auto mb-4" />
                <p className="text-slate-500 text-sm">No urgent tasks synchronized.</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Knowledge */}
        <div className="bg-[#111827] rounded-3xl p-8 border border-slate-800 shadow-2xl lg:col-span-1">
          <div className="flex justify-between items-center mb-10">
            <h3 className="text-xl font-serif font-bold text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-amber-500" /> Recent Ingestions
            </h3>
            <Link href="/upload" className="text-[10px] text-slate-500 font-bold uppercase tracking-widest hover:text-white transition-colors">View All</Link>
          </div>

          <div className="space-y-4">
            {data?.recent_notes?.length > 0 ? data.recent_notes.map((note: any, i: number) => (
              <Link href={`/upload?search=${encodeURIComponent(note.title)}`} key={i}>
                <motion.div
                  whileHover={{ y: -4, scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="bg-[#0b0f14]/50 rounded-2xl p-5 border border-slate-800 hover:border-amber-500/20 transition-all cursor-pointer group mb-4"
                >
                  <div className="flex justify-between items-start mb-3">
                    <h4 className="font-bold text-white text-md group-hover:text-amber-500 transition-colors leading-tight">{note.title}</h4>
                    <span className="text-[9px] bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded font-bold uppercase tracking-widest">{note.subject}</span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed font-light">
                    {note.summary}
                  </p>
                </motion.div>
              </Link>
            )) : (
              <div className="text-center py-10 border-2 border-dashed border-slate-800 rounded-3xl">
                <BookOpen className="w-10 h-10 text-slate-800 mx-auto mb-2" />
                <p className="text-slate-600 text-xs">No mental models processed yet.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
