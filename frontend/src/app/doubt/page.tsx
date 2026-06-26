"use client";
import React, { useState, useEffect, useRef } from 'react';
import { Send, HelpCircle, User, Bot, Loader2, Plus, MessageSquare, Menu, Layout, X, Clock, Trash2 } from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';
import ReactMarkdown from 'react-markdown';

interface Message {
    role: 'user' | 'assistant';
    content: string;
    timestamp?: string;
}

interface ChatSession {
    session_id: string;
    title: string;
    last_active: string;
}

export default function DoubtPage() {
    const [question, setQuestion] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [sessionId, setSessionId] = useState<string>('');
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);

    const messagesEndRef = useRef<HTMLDivElement>(null);

    const userId = typeof window !== 'undefined' ? (localStorage.getItem('user_id') || 'test_user') : 'test_user';
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Initialize Session
    useEffect(() => {
        if (typeof window !== 'undefined') {
            let storedSessionId = localStorage.getItem('doubt_session_id');
            if (!storedSessionId) {
                storedSessionId = uuidv4();
                localStorage.setItem('doubt_session_id', storedSessionId);
            }
            if (storedSessionId) {
                setSessionId(storedSessionId);
            }
        }
    }, []);

    // Fetch Sessions List
    const fetchSessions = async () => {
        try {
            const res = await axios.get(`${API_URL}/doubt/sessions/${userId}`);
            if (res.data.status === 'success') {
                setSessions(res.data.sessions);
            }
        } catch (err) {
            console.error("Failed to load sessions:", err);
        }
    };

    useEffect(() => {
        if (userId) {
            fetchSessions();
        }
    }, [userId, API_URL]);

    // Fetch History for Current Session
    useEffect(() => {
        const fetchHistory = async () => {
            if (!userId || !sessionId) return;

            try {
                const res = await axios.get(`${API_URL}/doubt/history/${userId}?session_id=${sessionId}`);
                if (res.data.status === 'success') {
                    const history = res.data.history.map((msg: any) => ({
                        role: msg.role,
                        content: msg.content,
                        timestamp: msg.timestamp
                    }));
                    setMessages(history);
                }
            } catch (err) {
                console.error("Failed to load history:", err);
            }
        };

        fetchHistory();
    }, [userId, sessionId, API_URL]);

    const handleNewChat = () => {
        const newSessionId = uuidv4();
        setSessionId(newSessionId);
        localStorage.setItem('doubt_session_id', newSessionId);
        setMessages([]);
        setQuestion('');
        // We don't need to refetch sessions yet as the new one isn't saved until a message is sent
    };

    const handleSelectSession = (id: string) => {
        setSessionId(id);
        localStorage.setItem('doubt_session_id', id);
        // History fetch is triggered by sessionId change
        if (window.innerWidth < 768) {
            setSidebarOpen(false); // Auto close on mobile
        }
    };

    const handleDeleteSession = async () => {
        if (!sessionToDelete) return;
        try {
            const res = await axios.delete(`${API_URL}/doubt/sessions/${sessionToDelete}`);
            if (res.data.status === 'success') {
                if (sessionId === sessionToDelete) {
                    handleNewChat();
                } else {
                    fetchSessions();
                }
            }
        } catch (err) {
            console.error("Failed to delete session:", err);
            alert("Failed to delete chat.");
        } finally {
            setSessionToDelete(null);
        }
    };


    const handleAsk = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!question.trim()) return;

        const currentQuestion = question;
        setQuestion('');
        setError('');

        const userMsg: Message = { role: 'user', content: currentQuestion, timestamp: new Date().toISOString() };
        setMessages(prev => [...prev, userMsg]);
        setLoading(true);

        try {
            const response = await axios.post(`${API_URL}/doubt`, {
                user_id: userId,
                question: currentQuestion,
                k: 3,
                session_id: sessionId
            });

            if (response.data.status === 'success') {
                const botMsg: Message = {
                    role: 'assistant',
                    content: response.data.answer,
                    timestamp: new Date().toISOString()
                };
                setMessages(prev => [...prev, botMsg]);

                // Refresh sessions list to show updated last active / new session
                fetchSessions();
            } else {
                setError(response.data.message || 'Failed to get an answer.');
            }
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.detail || 'Network error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex h-screen bg-[#0b0f14] text-white overflow-hidden font-sans w-full">

            {/* Sidebar */}
            <motion.aside
                initial={false}
                animate={{ width: sidebarOpen ? 280 : 0, opacity: sidebarOpen ? 1 : 0 }}
                className="flex-none bg-[#111827] border-r border-[#1f2937] overflow-hidden flex flex-col h-full absolute md:relative z-20"
            >
                <div className="p-4 flex-none border-b border-[#1f2937] flex justify-between items-center h-[60px]">
                    <h2 className="font-bold text-slate-200 flex items-center gap-2 text-lg">
                        <MessageSquare className="w-5 h-5 text-amber-500" /> Chats
                    </h2>
                    <button onClick={() => setSidebarOpen(false)} className="md:hidden text-slate-400">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-4 flex-none">
                    <button
                        onClick={handleNewChat}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-amber-500 hover:bg-amber-400 text-[#0b0f14] rounded-lg transition-all font-bold shadow-lg shadow-amber-500/20 text-sm cursor-pointer hover:scale-[1.02]"
                    >
                        <Plus className="w-4 h-4" /> New Chat
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1 scrollbar-thin scrollbar-thumb-slate-700">
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-4 mb-2 mt-2">Recent</div>
                    {sessions.map((session) => (
                        <button
                            key={session.session_id}
                            onClick={() => handleSelectSession(session.session_id)}
                            className={`w-full text-left p-3 rounded-lg transition-all group flex flex-col gap-1 cursor-pointer ${sessionId === session.session_id
                                ? 'bg-[#1e293b] border border-slate-700 shadow-md'
                                : 'hover:bg-[#1f2937] border border-transparent'
                                }`}
                        >
                            <span className={`text-sm font-medium line-clamp-1 flex-1 ${sessionId === session.session_id ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`}>
                                {session.title || "Untitled Session"}
                            </span>
                            <span className="text-xs text-slate-600 flex items-center justify-between gap-1 w-full">
                                <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {new Date(session.last_active).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                                </span>
                                <button
                                    onClick={(e) => { e.stopPropagation(); setSessionToDelete(session.session_id); }}
                                    className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-slate-700/50 transition-colors pointer-events-auto"
                                    title="Delete chat"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </span>
                        </button>
                    ))}
                    {sessions.length === 0 && (
                        <div className="text-center py-8 text-slate-600 text-sm italic">
                            No stored history yet.
                        </div>
                    )}
                </div>
            </motion.aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col h-full bg-[#0b0f14] relative overflow-hidden">
                {/* Header - Fixed Height */}
                < header className="flex-none p-4 border-b border-slate-800 bg-[#0b0f14]/95 backdrop-blur z-10 flex justify-between items-center h-[70px]" >
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className={`p-2 rounded-lg hover:bg-[#1e293b] text-slate-400 transition-colors ${sidebarOpen ? 'bg-[#1e293b] text-white' : ''}`}
                            title={sidebarOpen ? "Close Sidebar" : "Show Chat History"}
                        >
                            <Menu className="w-6 h-6" />
                        </button>
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-amber-500/10 rounded-lg border border-amber-500/20">
                                <HelpCircle className="w-5 h-5 text-amber-500" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold font-serif tracking-tight text-white leading-none mb-0.5">Daily Doubt</h1>
                                <p className="text-slate-500 text-sm">AI Tutor</p>
                            </div>
                        </div>
                    </div>
                </header >

                {/* Chat Area */}
                < main className="flex-1 overflow-y-auto p-4 scroll-smooth relative" >

                    {
                        messages.length === 0 && !loading && (
                            <div className="flex flex-col items-center justify-center h-full opacity-40 space-y-4">
                                <div className="w-16 h-16 bg-slate-800/40 rounded-2xl flex items-center justify-center rotate-3 border border-slate-700">
                                    <Bot className="w-8 h-8 text-slate-500 -rotate-3" />
                                </div>
                                <div className="text-center max-w-md">
                                    <h3 className="text-slate-300 text-lg font-medium mb-1">How can I help you learn?</h3>
                                    <p className="text-slate-600 text-xs leading-relaxed">
                                        I can explain concepts from your notes, generate quizzes, or help you plan your study schedule.
                                    </p>
                                </div>
                            </div>
                        )
                    }

                    < div className="max-w-6xl mx-auto space-y-6 pb-2" >
                        <AnimatePresence initial={false}>
                            {messages.map((msg, index) => (
                                <motion.div
                                    key={index}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    <div className={`max-w-[85%] md:max-w-[80%] rounded-2xl p-4 ${msg.role === 'user'
                                        ? 'bg-amber-500 text-[#0b0f14] rounded-br-none shadow-amber-500/10'
                                        : 'bg-[#1e293b] border border-slate-700 text-slate-200 rounded-bl-none'
                                        } shadow-md`}>
                                        <div className="flex items-start gap-3">
                                            <div className={`mt-0.5 min-w-[20px] h-5 rounded-full flex items-center justify-center ${msg.role === 'user' ? 'bg-black/10' : 'bg-slate-800'}`}>
                                                {msg.role === 'user' ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3 text-amber-500" />}
                                            </div>
                                            <div className="prose prose-sm prose-invert max-w-none leading-relaxed font-light text-sm prose-p:leading-relaxed prose-pre:bg-slate-900 prose-pre:border prose-pre:border-slate-700">
                                                <ReactMarkdown>{msg.content}</ReactMarkdown>
                                            </div>
                                        </div>
                                        {msg.timestamp && (
                                            <div className={`text-[9px] mt-2 text-right opacity-40 font-mono tracking-widest ${msg.role === 'user' ? 'text-black' : 'text-slate-400'}`}>
                                                {new Date(msg.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })}
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            ))}
                        </AnimatePresence>

                        {/* Loading Indicator */}
                        {
                            loading && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="flex justify-start"
                                >
                                    <div className="bg-[#1e293b] border border-slate-700 rounded-2xl rounded-bl-none p-3 flex items-center gap-2 shadow-lg">
                                        <Loader2 className="w-3 h-3 text-amber-500 animate-spin" />
                                        <span className="text-slate-400 text-[10px] font-mono tracking-widest">THINKING...</span>
                                    </div>
                                </motion.div>
                            )
                        }

                        {
                            error && (
                                <div className="flex justify-center">
                                    <div className="bg-red-500/10 border border-red-500/50 text-red-400 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
                                        {error}
                                    </div>
                                </div>
                            )
                        }

                        <div ref={messagesEndRef} />
                    </div >
                </main >

                {/* Input Area */}
                < footer className="flex-none p-4 bg-[#0b0f14] border-t border-slate-800 z-10 w-full" >
                    <div className="max-w-6xl mx-auto">
                        <form onSubmit={handleAsk} className="relative group">
                            <div className="absolute inset-0 bg-gradient-to-r from-amber-500/20 to-purple-500/20 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
                            <input
                                type="text"
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                                placeholder="Ask a follow-up question..."
                                className="w-full bg-[#111827] border border-slate-700 group-hover:border-slate-600 focus:border-slate-500 rounded-xl py-3 pl-5 pr-12 text-white placeholder-slate-500 transition-all outline-none shadow-xl relative z-10 text-sm"
                                disabled={loading}
                            />
                            <button
                                type="submit"
                                disabled={loading || !question.trim()}
                                className="absolute right-2 top-2 p-1.5 bg-amber-500 hover:bg-amber-400 text-[#0b0f14] rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer z-20 shadow-lg shadow-amber-500/20 hover:scale-105 active:scale-95"
                            >
                                <Send className="w-4 h-4" />
                            </button>
                        </form>
                    </div>
                </footer >
            </div >

            {/* Delete Confirmation Modal */}
            {
                sessionToDelete && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
                        <div className="bg-[#111827] border border-gray-700 rounded-xl w-full max-w-sm shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
                            <h3 className="text-xl font-bold text-white mb-2">Delete chat?</h3>
                            <p className="text-gray-400 text-sm mb-6 leading-relaxed">
                                This action cannot be undone. This will permanently remove the chat history and its associated data.
                            </p>

                            <div className="flex gap-3 justify-end">
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => setSessionToDelete(null)}
                                    className="cursor-pointer px-4 py-2 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                                >
                                    Cancel
                                </motion.button>
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={handleDeleteSession}
                                    className="cursor-pointer px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition-colors flex items-center gap-2"
                                >
                                    <Trash2 className="w-4 h-4" /> Delete
                                </motion.button>
                            </div>
                        </div>
                    </div>
                )
            }

        </div >
    );
}
