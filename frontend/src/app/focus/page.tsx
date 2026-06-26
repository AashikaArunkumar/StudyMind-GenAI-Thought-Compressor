"use client";
import React from 'react';
import { Play, Pause, RefreshCw, Flame, Target, CheckCircle, X } from 'lucide-react';
import { useFocus } from '@/context/FocusContext';
import { motion } from 'framer-motion';

export default function FocusPage() {
    const { timeLeft, isActive, mode, stats, setTimer, toggleTimer, resetTimer, notification, clearNotification } = useFocus();

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    return (
        <div className="p-8 max-w-7xl mx-auto relative">
            {/* Notification Modal */}
            {notification && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in">
                    <div className="bg-[#1f2937] border border-primary/20 rounded-xl p-8 max-w-sm w-full shadow-2xl transform scale-100 animate-in zoom-in-95">
                        <div className="flex flex-col items-center text-center">
                            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                                <CheckCircle className="w-8 h-8 text-primary" />
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2">Well Done!</h3>
                            <p className="text-gray-300 mb-6">{notification}</p>
                            <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={clearNotification}
                                className="cursor-pointer w-full py-3 bg-primary text-black font-bold rounded-lg hover:bg-primary-hover transition-colors shadow-lg shadow-primary/20"
                            >
                                Continue
                            </motion.button>
                        </div>
                    </div>
                </div>
            )}

            <div className="mb-10">
                <h1 className="text-3xl font-serif font-bold text-white mb-2 flex items-center">
                    <span className="text-primary mr-2">⏱</span> Focus Timer
                </h1>
                <p className="text-gray-400">Use the Pomodoro technique to maximize your study efficiency.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-[#111827] border border-[#1f2937] rounded-xl p-8 flex flex-col items-center justify-center relative overflow-hidden">
                    <div className="absolute top-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50"></div>

                    <h2 className="text-xl font-serif font-bold text-white mb-1">Focus Time</h2>
                    <p className="text-gray-500 text-sm mb-6">Session {stats.session_count + 1} • {stats.session_count} completed today</p>

                    <div className="flex bg-[#1f2937] rounded-lg p-1 mb-8">
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setTimer('focus')} className={`cursor-pointer px-4 py-1.5 rounded-md text-xs font-medium transition-all ${mode === 'focus' ? 'bg-primary text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}>Focus Time</motion.button>
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setTimer('short')} className={`cursor-pointer px-4 py-1.5 rounded-md text-xs font-medium transition-all ${mode === 'short' ? 'bg-blue-500 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}>Short Break</motion.button>
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setTimer('long')} className={`cursor-pointer px-4 py-1.5 rounded-md text-xs font-medium transition-all ${mode === 'long' ? 'bg-purple-500 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}>Long Break</motion.button>
                    </div>

                    <div className="relative w-60 h-60 flex items-center justify-center rounded-full border-8 border-[#1f2937] bg-[#0b0f14] shadow-2xl mb-8">
                        <div className="text-center">
                            <div className="text-5xl font-serif font-bold text-white mb-2">{formatTime(timeLeft)}</div>
                            <div className="text-primary uppercase tracking-widest text-xs">{isActive ? 'Running' : 'Ready'}</div>
                        </div>
                    </div>

                    <div className="flex gap-4">
                        <motion.button whileHover={{ rotate: 180 }} whileTap={{ scale: 0.9 }} onClick={resetTimer} className="cursor-pointer p-3 rounded-full bg-[#1f2937] text-gray-400 hover:text-white transition-colors"><RefreshCw className="w-5 h-5" /></motion.button>
                        <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={toggleTimer} className="cursor-pointer p-3 rounded-full bg-primary hover:bg-primary-hover text-black shadow-lg shadow-primary/20 transition-transform">
                            {isActive ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-1" />}
                        </motion.button>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-[#1f2937]/30 border border-primary/20 rounded-xl p-6">
                        <div className="flex justify-between items-start mb-2">
                            <h3 className="text-gray-400 text-sm font-medium">Total Focus Time</h3>
                            <Target className="w-5 h-5 text-primary" />
                        </div>
                        <div className="text-3xl font-bold text-white mb-1">{stats.total_minutes}m</div>
                        <p className="text-xs text-gray-500">Keep going!</p>
                    </div>

                    <div className="bg-[#1f2937]/30 border border-[#1f2937] rounded-xl p-6">
                        <div className="flex justify-between items-start mb-2">
                            <h3 className="text-gray-400 text-sm font-medium">Total Sessions</h3>
                            <Flame className="w-5 h-5 text-orange-500" />
                        </div>
                        <div className="text-3xl font-bold text-white mb-1">{stats.session_count}</div>
                        <p className="text-xs text-gray-500">Lifetime total</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
