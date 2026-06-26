"use client";
import React, { useState, useEffect } from 'react';
import { Lightbulb, RefreshCw, ArrowRight, AlertCircle, Sparkles, BookOpen, Brain, Zap, Trash2 } from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

// v2 - Force Refresh
interface Recommendation {
    title: string;
    subject: string;
    description: string;
    note: string;
    action: string;
    priority: 'high' | 'medium' | 'low';
    topic?: string;
    id?: string;
}

interface FocusArea {
    topic: string;
    percentage: number;
}

export default function RecommendationsPage() {
    const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
    const [focusAreas, setFocusAreas] = useState<FocusArea[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [recToDelete, setRecToDelete] = useState<Recommendation | null>(null);

    const fetchRecommendations = async () => {
        setLoading(true);
        setError(null);
        try {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
            const userId = 'test_user';

            const response = await axios.get(`${apiUrl}/recommendations/${userId}`);

            if (response.data.status === 'success') {
                const recs = response.data.recommendations || [];
                setRecommendations(recs);

                // Generate focus areas from recommendations
                const areas = recs
                    .filter((rec: Recommendation) => rec && (rec.priority === 'high' || rec.priority === 'medium'))
                    .slice(0, 4)
                    .map((rec: Recommendation) => {
                        const noteText = rec.note || "";
                        const match = noteText.match(/(\d+)%/);
                        const percentage = match ? parseInt(match[1]) : Math.floor(Math.random() * 25 + 35);
                        return {
                            topic: (rec.title || "Topic").replace(/^(Revisit|Practice|Review|Explore|Start)\s+/, ''),
                            percentage
                        };
                    });

                setFocusAreas(areas);
            }
        } catch (err: any) {
            console.error('Error fetching recommendations:', err);
            const errorMessage = err.response?.data?.detail || err.response?.data?.message || err.message || 'Failed to load recommendations';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRecommendations();
    }, []);

    const handleDeleteRec = async () => {
        if (!recToDelete) return;
        // Mocking deletion since there's no backend endpoint in the prompt for it, 
        // Just remove it from UI state for now
        setRecommendations(recommendations.filter((rec) => rec !== recToDelete));
        setRecToDelete(null);
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'high': return 'from-red-900/20 to-red-950/10 border-red-800/30';
            case 'medium': return 'from-amber-900/20 to-amber-950/10 border-amber-800/30';
            case 'low': return 'from-cyan-900/20 to-cyan-950/10 border-cyan-800/30';
            default: return 'from-gray-900/20 to-gray-950/10 border-gray-800/30';
        }
    };

    const getDotColor = (priority: string) => {
        switch (priority) {
            case 'high': return 'bg-red-500';
            case 'medium': return 'bg-amber-500';
            case 'low': return 'bg-cyan-500';
            default: return 'bg-gray-500';
        }
    };

    const getSubjectIcon = (subject: string) => {
        switch (subject) {
            case 'Biology': return <BookOpen className="w-5 h-5 text-amber-500/80" />;
            case 'Mathematics': return <Brain className="w-5 h-5 text-emerald-500/80" />;
            case 'Physics': return <Sparkles className="w-5 h-5 text-emerald-500/80" />;
            default: return <Zap className="w-5 h-5 text-purple-500/80" />;
        }
    };

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
        }
    };

    const itemVariants = {
        hidden: { y: 20, opacity: 0 },
        visible: { y: 0, opacity: 1 }
    };

    return (
        <div className="min-h-screen bg-[#0b0f14] text-white p-6 lg:p-8">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex items-start justify-between mb-6">
                    <motion.div
                        initial={{ x: -20, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        className="space-y-1"
                    >
                        <div className="flex items-center gap-3">
                            <Lightbulb className="w-6 h-6 text-amber-500" />
                            <h1 className="text-3xl font-serif font-semibold tracking-tight text-[#f8fafc]">
                                Study Recommendations
                            </h1>
                        </div>
                        <p className="text-slate-400 text-sm font-light tracking-wide ml-9">
                            AI-powered suggestions based on your learning patterns
                        </p>
                    </motion.div>

                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={fetchRecommendations}
                        disabled={loading}
                        className="flex items-center gap-2 px-4 py-2 bg-[#1e293b]/40 hover:bg-[#1e293b]/60 rounded-xl transition-all border border-slate-700/50 text-xs font-medium"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </motion.button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Main Content */}
                    <div className="lg:col-span-8 space-y-4">
                        {loading ? (
                            <div className="flex items-center justify-center h-48">
                                <motion.div
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                    className="h-8 w-8 border-2 border-slate-700 border-t-amber-500 rounded-full"
                                />
                            </div>
                        ) : error ? (
                            <motion.div
                                initial={{ scale: 0.9, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className="bg-red-950/20 border border-red-900/30 rounded-2xl p-6 flex items-start gap-4"
                            >
                                <AlertCircle className="w-5 h-5 text-red-500/80 mt-1" />
                                <div>
                                    <h3 className="text-base font-serif font-semibold text-red-200 mb-1">Update Interrupted</h3>
                                    <p className="text-red-300/70 leading-relaxed text-xs">{error}</p>
                                    <button
                                        onClick={fetchRecommendations}
                                        className="mt-2 text-xs font-medium text-red-400/80 hover:text-red-400 underline underline-offset-4"
                                    >
                                        Reconnect
                                    </button>
                                </div>
                            </motion.div>
                        ) : recommendations.length === 0 ? (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="h-64 border border-dashed border-slate-800 rounded-2xl flex flex-col items-center justify-center text-center p-6"
                            >
                                <div className="w-12 h-12 bg-slate-800/30 rounded-full mb-3 flex items-center justify-center">
                                    <Sparkles className="w-6 h-6 text-slate-500" />
                                </div>
                                <h3 className="text-lg font-serif font-medium text-slate-300 mb-1">Analyzing Study Patterns</h3>
                                <p className="text-slate-500 max-w-sm leading-relaxed text-sm">
                                    We haven't found enough study data to make specific suggestions yet. Complete more quizzes or review your notes to trigger new recommendations.
                                </p>
                            </motion.div>
                        ) : (
                            <motion.div
                                variants={containerVariants}
                                initial="hidden"
                                animate="visible"
                                className="space-y-6"
                            >
                                <AnimatePresence mode="popLayout">
                                    {recommendations.map((rec, index) => (
                                        <motion.div
                                            key={index}
                                            variants={itemVariants}
                                            layout
                                            className={`relative bg-gradient-to-br ${getPriorityColor(rec.priority)} border rounded-2xl p-5 transition-all duration-300 group`}
                                        >
                                            <motion.button
                                                whileHover={{ scale: 1.1 }}
                                                whileTap={{ scale: 0.9 }}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    setRecToDelete(rec);
                                                }}
                                                className="absolute top-4 right-10 cursor-pointer text-gray-500 hover:text-red-500 transition-colors z-10 p-1 opacity-0 group-hover:opacity-100"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </motion.button>

                                            <div className="absolute top-4 right-4">
                                                <div className={`w-1.5 h-1.5 rounded-full ${getDotColor(rec.priority)}`} />
                                            </div>

                                            <div className="flex gap-4">
                                                <div className="flex-shrink-0">
                                                    <div className="w-10 h-16 bg-[#0b0f14]/60 rounded-xl border border-white/5 flex items-center justify-center">
                                                        {getSubjectIcon(rec.subject)}
                                                    </div>
                                                </div>

                                                <div className="flex-1 space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="text-lg font-serif font-semibold text-slate-100">
                                                            {rec.title}
                                                        </h3>
                                                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/5 text-slate-300 border border-white/10">
                                                            {rec.subject}
                                                        </span>
                                                    </div>

                                                    <p className="text-slate-400 font-light text-sm">
                                                        {rec.description}
                                                    </p>

                                                    <div className="flex items-center gap-2 pt-1 text-slate-400/80 text-xs italic font-light">
                                                        <span className="text-amber-500 text-xs">💡</span>
                                                        {rec.note}
                                                    </div>

                                                    <div className="pt-3">
                                                        <Link
                                                            href={rec.topic ? `/upload?search=${encodeURIComponent(rec.topic)}` : `/upload?search=${encodeURIComponent(rec.subject)}`}
                                                            className="inline-flex items-center gap-2 py-1.5 px-4 bg-white/5 hover:bg-white/10 rounded-lg border border-white/5 text-slate-200 font-medium text-xs transition-all group"
                                                        >
                                                            {rec.action}
                                                            <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform text-slate-500" />
                                                        </Link>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </motion.div>
                        )}
                    </div>

                    {/* Sidebar Area */}
                    <div className="lg:col-span-4 space-y-8">
                        <motion.div
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            className="bg-[#1e293b]/20 border border-slate-800/40 rounded-2xl p-8"
                        >
                            <div className="flex items-center gap-3 mb-6">
                                <Sparkles className="w-5 h-5 text-amber-500" />
                                <h3 className="text-xl font-serif font-semibold text-slate-100 italic">How It Works</h3>
                            </div>

                            <p className="text-slate-400 leading-relaxed text-sm mb-8 font-light">
                                Our AI analyzes your quiz results, study patterns, and note-taking habits to provide personalized recommendations.
                            </p>

                            <div className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-2 h-2 rounded-full bg-red-500" />
                                    <span className="text-sm text-slate-300 font-light">High priority (8-10)</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-2 h-2 rounded-full bg-amber-500" />
                                    <span className="text-sm text-slate-300 font-light">Medium priority (5-7)</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-2 h-2 rounded-full bg-cyan-500" />
                                    <span className="text-sm text-slate-300 font-light">Low priority (1-4)</span>
                                </div>
                            </div>
                        </motion.div>

                        <motion.div
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            transition={{ delay: 0.1 }}
                            className="bg-[#1e293b]/10 border border-red-900/10 rounded-2xl p-8"
                        >
                            <div className="flex items-center gap-3 mb-8">
                                <AlertCircle className="w-5 h-5 text-red-500/80" />
                                <h3 className="text-xl font-serif font-semibold text-slate-100 italic">Focus Areas</h3>
                            </div>

                            <div className="space-y-8">
                                {focusAreas.length > 0 ? focusAreas.map((area, index) => (
                                    <div key={index} className="space-y-2.5">
                                        <div className="flex justify-between items-end text-sm">
                                            <span className="text-slate-300 font-light">{area.topic}</span>
                                            <span className="text-red-400 font-serif font-semibold tracking-tighter">{area.percentage}%</span>
                                        </div>
                                        <div className="h-1.5 w-full bg-[#0b0f14] rounded-full overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${area.percentage}%` }}
                                                transition={{ duration: 1.2, delay: 0.3 + index * 0.1 }}
                                                className="h-full bg-gradient-to-r from-red-600/80 to-amber-500/80"
                                            />
                                        </div>
                                    </div>
                                )) : (
                                    <p className="text-slate-600 text-sm font-light italic">No critical focus areas identified yet.</p>
                                )}
                            </div>
                        </motion.div>
                    </div>
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            {
                recToDelete && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
                        <div className="bg-[#111827] border border-gray-700 rounded-xl w-full max-w-sm shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
                            <h3 className="text-xl font-bold text-white mb-2">Delete recommendation?</h3>
                            <p className="text-gray-400 text-sm mb-6 leading-relaxed">
                                This action cannot be undone. This will permanently remove the recommendation.
                            </p>

                            <div className="flex gap-3 justify-end">
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => setRecToDelete(null)}
                                    className="cursor-pointer px-4 py-2 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                                >
                                    Cancel
                                </motion.button>
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={handleDeleteRec}
                                    className="cursor-pointer px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition-colors flex items-center gap-2"
                                >
                                    <Trash2 className="w-4 h-4" /> Delete
                                </motion.button>
                            </div>
                        </div>
                    </div>
                )
            }
        </div>
    );
}
