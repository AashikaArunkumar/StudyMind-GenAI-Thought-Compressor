"use client";
import React, { useState, useEffect } from 'react';
import { TrendingUp, Clock, BookOpen, Flame, AlertCircle, Target, Sparkles, RefreshCw } from 'lucide-react';
import axios from 'axios';
import { motion } from 'framer-motion';

interface ProgressData {
    mastery: number;
    streak: number;
    total_time: string;
    topics_count: number;
    weekly_data: { day: string; hours: number }[];
    strengths: { name: string; subject: string; score: number }[];
    weaknesses: { name: string; subject: string; score: number }[];
    subject_mastery: { subject: string; score: number }[];
    teacher_insight: string;
}

export default function ProgressPage() {
    const [data, setData] = useState<ProgressData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1';
            const userId = 'test_user';
            const response = await axios.get(`${apiUrl}/progress/${userId}`);
            if (response.data.status === 'success') {
                setData(response.data);
                setLastUpdated(new Date());
            }
        } catch (err: any) {
            console.error('Error fetching progress:', err);
            setError('Neural link interrupted. Could not synchronize progress data.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-[#0b0f14]">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="p-8 min-h-screen bg-[#0b0f14] flex items-center justify-center">
                <div className="bg-red-900/10 border border-red-900/20 rounded-xl p-8 flex flex-col items-center gap-4 max-w-md text-center">
                    <AlertCircle className="w-12 h-12 text-red-500/50" />
                    <div>
                        <h3 className="text-xl font-bold text-red-200">System Synchronization Failure</h3>
                        <p className="text-sm text-red-300/60 mt-2">{error || 'Source server unreachable'}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0b0f14] text-white p-8">
            <div className="max-w-6xl mx-auto">
                <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <TrendingUp className="w-8 h-8 text-amber-500" />
                            <h1 className="text-4xl font-serif font-bold tracking-tight">My Progress</h1>
                        </div>
                        <p className="text-slate-400 text-lg">
                            Track your learning journey and identify growth areas
                        </p>
                    </div>

                    <div className="flex items-center gap-4">
                        {lastUpdated && (
                            <span className="text-xs text-slate-500 font-mono">
                                Last synced: {lastUpdated.toLocaleTimeString()}
                            </span>
                        )}
                        <button
                            onClick={fetchData}
                            disabled={loading}
                            className="flex items-center gap-2 px-4 py-2 bg-[#1e293b] hover:bg-[#334155] text-white rounded-lg transition-all border border-slate-700 disabled:opacity-50"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            <span>Refresh</span>
                        </button>
                    </div>
                </header>

                {/* KPI Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    {/* Overall Mastery */}
                    <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 relative overflow-hidden group hover:border-amber-500/30 transition-all">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <p className="text-slate-400 text-sm font-medium">Overall Mastery</p>
                                <h3 className="text-3xl font-serif font-bold text-white mt-1">{data.mastery}%</h3>
                            </div>
                            <div className="p-2 bg-amber-500/10 rounded-lg text-amber-500">
                                <Target className="w-5 h-5" />
                            </div>
                        </div>
                        <p className="text-slate-500 text-xs mt-1">Across all subjects</p>
                    </div>

                    {/* Study Streak */}
                    <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 relative overflow-hidden group hover:border-emerald-500/30 transition-all">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <p className="text-slate-400 text-sm font-medium">Study Streak</p>
                                <h3 className="text-3xl font-serif font-bold text-white mt-1">{data.streak} days</h3>
                            </div>
                            <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-500">
                                <Flame className="w-5 h-5" />
                            </div>
                        </div>
                        <p className="text-slate-500 text-sm mt-2">Keep it going!</p>
                    </div>

                    {/* Total Study Time */}
                    <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 relative overflow-hidden group hover:border-blue-500/30 transition-all">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <p className="text-slate-400 text-sm font-medium">Total Study Time</p>
                                <h3 className="text-3xl font-serif font-bold text-white mt-1">{data.total_time}</h3>
                            </div>
                            <div className="p-2 bg-blue-500/10 rounded-lg text-blue-500">
                                <Clock className="w-5 h-5" />
                            </div>
                        </div>
                        <p className="text-slate-500 text-sm mt-2">This month</p>
                    </div>

                    {/* Topics Covered */}
                    <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 relative overflow-hidden group hover:border-purple-500/30 transition-all">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <p className="text-slate-400 text-sm font-medium">Topics Covered</p>
                                <h3 className="text-3xl font-serif font-bold text-white mt-1">{data.topics_count}</h3>
                            </div>
                            <div className="p-2 bg-purple-500/10 rounded-lg text-purple-500">
                                <BookOpen className="w-5 h-5" />
                            </div>
                        </div>
                        <p className="text-slate-500 text-sm mt-2">Keep exploring!</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Overall Progress Donut */}
                    <div className="bg-[#111827] border border-slate-800 rounded-xl p-8 lg:col-span-1 flex flex-col">
                        <div className="flex items-center gap-2 mb-8">
                            <Sparkles className="w-4 h-4 text-amber-500" />
                            <h3 className="font-serif font-bold text-white">Overall Progress</h3>
                        </div>

                        <div className="flex-1 flex flex-col items-center justify-center mb-4">
                            <div className="relative w-48 h-48">
                                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                    <circle className="text-slate-800" strokeWidth="8" stroke="currentColor" fill="transparent" r="40" cx="50" cy="50" />
                                    <motion.circle
                                        initial={{ strokeDashoffset: 2 * Math.PI * 40 }}
                                        animate={{ strokeDashoffset: 2 * Math.PI * 40 * (1 - data.mastery / 100) }}
                                        transition={{ duration: 1.5, ease: "easeOut" }}
                                        className="text-amber-500"
                                        strokeWidth="8"
                                        strokeDasharray={2 * Math.PI * 40}
                                        strokeLinecap="round"
                                        stroke="currentColor"
                                        fill="transparent"
                                        r="40" cx="50" cy="50"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-3xl font-bold font-serif text-white">{data.mastery}%</span>
                                    <span className="text-xs text-slate-500 uppercase font-bold mt-1">Mastery</span>
                                </div>
                            </div>
                        </div>

                        <p className="text-center text-slate-400 text-sm leading-relaxed px-4">
                            You're making great progress! Focus on your weak areas to boost this score further.
                        </p>
                    </div>

                    {/* This Week's Study Time Bar Chart */}
                    <div className="bg-[#111827] border border-slate-800 rounded-xl p-8 lg:col-span-2">
                        <div className="flex justify-between items-center mb-12">
                            <div className="flex items-center gap-2">
                                <CalendarIcon className="w-4 h-4 text-amber-500" />
                                <h3 className="font-serif font-bold text-white">This Week's Study Time</h3>
                            </div>
                        </div>

                        <div className="flex justify-between h-64 gap-4 px-2">
                            {data.weekly_data.map((day, i) => (
                                <div key={i} className="flex-1 flex flex-col items-center group h-full">
                                    <div className="relative w-full flex justify-center items-end flex-1">
                                        <motion.div
                                            initial={{ height: 0 }}
                                            animate={{ height: `${(day.hours / 6) * 100}%` }}
                                            transition={{ duration: 1, delay: i * 0.1 }}
                                            className="w-full max-w-[40px] bg-amber-500 rounded-t-sm hover:bg-amber-400 transition-colors"
                                        />
                                    </div>
                                    <div className="mt-4 text-center shrink-0">
                                        <span className="text-xs text-slate-500 block mb-1">{day.day}</span>
                                        <span className="text-sm font-bold text-slate-300 block">{day.hours}h</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="mt-8 pt-6 border-t border-slate-800 flex justify-between items-center text-sm">
                            <span className="text-slate-400">Total: <span className="text-white font-bold">{data.weekly_data.reduce((a, b) => a + b.hours, 0).toFixed(1)} hours</span></span>
                            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-xs font-bold text-slate-300">
                                <TrendingUp className="w-3 h-3" />
                                Tracking Active
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Icon helper
function CalendarIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
            <line x1="16" x2="16" y1="2" y2="6" />
            <line x1="8" x2="8" y1="2" y2="6" />
            <line x1="3" x2="21" y1="10" y2="10" />
        </svg>
    );
}
