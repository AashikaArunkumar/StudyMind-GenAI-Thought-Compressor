"use client";
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
    Calendar,
    Plus,
    LayoutGrid,
    List,
    CheckCircle2,
    Clock,
    MoreVertical,
    X,
    Loader2,
    Sparkles,
    Trash2,
    AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function PlannerPage() {
    const [plan, setPlan] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [aiTab, setAiTab] = useState('All');
    const [manualTab, setManualTab] = useState('All');
    const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
    const [activeSection, setActiveSection] = useState<'ai' | 'manual'>('ai');

    // Add Task Modal State
    const [isAddTaskOpen, setIsAddTaskOpen] = useState(false);
    const [newTask, setNewTask] = useState("");
    const [newPriority, setNewPriority] = useState("Medium");
    const [newDuration, setNewDuration] = useState(30);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [taskToDelete, setTaskToDelete] = useState<string | null>(null);

    const fetchPlan = async (forceInit = false) => {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
        try {
            const res = await axios.post(`${apiUrl}/planner`, {
                user_id: 'test_user',
                action: forceInit ? "generate_daily_plan" : "get_tasks"
            });
            console.log("Tasks from planner:", res.data.plan?.tasks);
            setPlan(res.data.plan || { tasks: res.data.tasks });
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTask.trim()) return;

        setIsSubmitting(true);
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

        try {
            await axios.post(`${apiUrl}/planner`, {
                user_id: 'test_user',
                action: "add_task",
                task: newTask,
                priority: newPriority,
                estimated_minutes: newDuration
            });

            setNewTask("");
            setIsAddTaskOpen(false);
            fetchPlan(); // Refresh list
        } catch (err) {
            console.error("Failed to add task", err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCompleteTask = async (taskId: string, currentStatus: string) => {
        const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';

        // Optimistic update
        const updatedTasks = (plan?.tasks || []).map((t: any) =>
            t._id === taskId ? { ...t, status: newStatus } : t
        );
        setPlan({ ...plan, tasks: updatedTasks });

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
        console.log(`[Planner] Updating task ${taskId} status to ${newStatus}`);
        try {
            await axios.post(`${apiUrl}/planner`, {
                user_id: 'test_user',
                action: "update_task_status",
                task_id: taskId,
                status: newStatus
            });
        } catch (e) {
            console.error("Failed to update status", e);
            fetchPlan();
        }
    };

    const confirmDelete = async () => {
        if (!taskToDelete) return;

        const currentId = taskToDelete;
        setTaskToDelete(null); // Close modal

        // Optimistic update
        const updatedTasks = (plan?.tasks || []).filter((t: any) => t._id !== currentId);
        setPlan({ ...plan, tasks: updatedTasks });

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
        try {
            await axios.post(`${apiUrl}/planner`, {
                user_id: 'test_user',
                action: "delete_task",
                task_id: currentId
            });
        } catch (err) {
            console.error("Failed to delete task", err);
            fetchPlan(); // Revert on error
        }
    };

    useEffect(() => {
        fetchPlan();
    }, []);

    const tasks = plan?.tasks || [];
    const activeTasks = tasks.filter((t: any) => t.status !== 'completed');
    const completedTasks = tasks.filter((t: any) => t.status === 'completed');
    const activeCount = activeTasks.length;
    const completedCount = completedTasks.length;

    const aiTasks = activeTasks.filter((t: any) => t.type !== 'manual');
    const manualTasks = activeTasks.filter((t: any) => t.type === 'manual');
    const sectionCompletedTasks = completedTasks.filter((t: any) => activeSection === 'ai' ? t.type !== 'manual' : t.type === 'manual');

    return (
        <div className="p-8 max-w-7xl mx-auto min-h-screen bg-[#0b0f14] text-slate-200 font-sans relative">
            {/* Header Section */}
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-white mb-1">Study Planner</h1>
                    <p className="text-slate-400 text-sm">
                        {activeCount} active tasks • {completedCount} completed
                    </p>
                </div>

                <div className="flex items-center gap-4">
                    <div className="flex items-center bg-[#1e293b] rounded-lg p-1 border border-slate-700/50">
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-md transition-all cursor-pointer ${viewMode === 'list' ? 'bg-[#f59e0b] text-black shadow-sm' : 'text-slate-400 hover:text-white hover:bg-slate-700/50'}`}
                        >
                            <List className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-md transition-all cursor-pointer ${viewMode === 'grid' ? 'bg-[#f59e0b] text-black shadow-sm' : 'text-slate-400 hover:text-white hover:bg-slate-700/50'}`}
                        >
                            <LayoutGrid className="w-4 h-4" />
                        </button>
                    </div>

                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => { setLoading(true); fetchPlan(true); }}
                        className="cursor-pointer bg-purple-600 hover:bg-purple-700 text-white font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 transition-colors text-sm shadow-lg shadow-purple-600/20"
                    >
                        <Sparkles className="w-4 h-4" /> AI Plan
                    </motion.button>

                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setIsAddTaskOpen(true)}
                        className="cursor-pointer bg-[#f59e0b] hover:bg-[#d97706] text-black font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 transition-colors text-sm shadow-lg shadow-[#f59e0b]/20"
                    >
                        <Plus className="w-4 h-4" /> Add Task
                    </motion.button>
                </div>
            </header>



            {/* Content Area */}
            <div className="min-h-[400px]">
                {loading ? (
                    <div className="grid gap-4">
                        {[1, 2].map(i => (
                            <div key={i} className="h-24 bg-[#111827] rounded-xl animate-pulse border border-slate-800" />
                        ))}
                    </div>
                ) : (
                    <>
                        {/* Section Tabs */}
                        <div className="flex gap-6 mb-8 border-b border-slate-800/50">
                            <button
                                onClick={() => setActiveSection('ai')}
                                className={`cursor-pointer pb-4 px-2 text-sm font-medium transition-all relative ${activeSection === 'ai'
                                    ? 'text-purple-400 border-b-2 border-purple-500'
                                    : 'text-slate-500 hover:text-slate-300'
                                    }`}
                            >
                                <div className="flex items-center gap-2">
                                    <Sparkles className="w-4 h-4" />
                                    AI Study Plan
                                    {aiTasks.length > 0 && <span className="bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded-full text-xs ml-1">{aiTasks.length}</span>}
                                </div>
                            </button>
                            <button
                                onClick={() => setActiveSection('manual')}
                                className={`cursor-pointer pb-4 px-2 text-sm font-medium transition-all relative ${activeSection === 'manual'
                                    ? 'text-[#f59e0b] border-b-2 border-[#f59e0b]'
                                    : 'text-slate-500 hover:text-slate-300'
                                    }`}
                            >
                                <div className="flex items-center gap-2">
                                    <List className="w-4 h-4" />
                                    My Tasks
                                    {manualTasks.length > 0 && <span className="bg-[#f59e0b]/10 text-[#f59e0b] px-2 py-0.5 rounded-full text-xs ml-1">{manualTasks.length}</span>}
                                </div>
                            </button>
                        </div>
                        <div className="space-y-12">
                            {/* AI Plan Section */}
                            {activeSection === 'ai' && (
                                aiTasks.length > 0 ? (
                                    <div>
                                        <div className="flex items-center justify-between mb-6">
                                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                                <Sparkles className="w-5 h-5 text-purple-500" /> AI Study Plan
                                            </h2>
                                            <div className="flex gap-1 bg-[#1e293b] p-1 rounded-lg">
                                                {['All', 'High', 'Medium', 'Low'].map(tab => (
                                                    <button
                                                        key={tab}
                                                        onClick={() => setAiTab(tab)}
                                                        className={`cursor-pointer px-3 py-1 rounded-md text-xs font-medium transition-all ${aiTab === tab ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                                                            }`}
                                                    >
                                                        {tab}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className={viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" : "space-y-4"}>
                                            {aiTasks
                                                .filter((t: any) => aiTab === 'All' || (t.priority && t.priority.toLowerCase() === aiTab.toLowerCase()))
                                                .map((task: any, idx: number) => (
                                                    <motion.div
                                                        key={task._id || idx}
                                                        initial={{ opacity: 0, y: 10 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        className={`bg-[#111827] border border-slate-800 rounded-xl p-5 hover:border-purple-500/30 transition-all group relative ${viewMode === 'list' ? 'flex items-center justify-between gap-4' : ''}`}
                                                    >
                                                        <div className={`flex-1 min-w-0 ${viewMode === 'grid' ? 'pr-16' : ''}`}>
                                                            <div className="flex items-center gap-3 mb-2">
                                                                <div className={`w-2 h-2 shrink-0 rounded-full ${(task.priority?.toLowerCase() === 'high') ? 'bg-red-500' :
                                                                    (task.priority?.toLowerCase() === 'medium') ? 'bg-[#f59e0b]' : 'bg-blue-500'
                                                                    }`} />
                                                                <h3 className="font-semibold text-slate-200 break-words line-clamp-2">{task.task}</h3>
                                                            </div>
                                                            <div className="flex items-center gap-4 text-xs text-slate-500 mt-2">
                                                                <span className="flex items-center gap-1">
                                                                    <Clock className="w-3.5 h-3.5" />
                                                                    {task.estimated_minutes || 30}m
                                                                </span>
                                                                <span className="bg-[#1f2937] px-2 py-0.5 rounded text-slate-400 border border-slate-800">
                                                                    {task.priority || 'Normal'}
                                                                </span>
                                                                {task.created_at && (
                                                                    <span className="flex items-center gap-1 text-slate-600">
                                                                        <Calendar className="w-3 h-3" />
                                                                        {new Date(task.created_at.endsWith('Z') ? task.created_at : task.created_at + 'Z').toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })} IST
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className={viewMode === 'list' ? "flex items-center gap-3" : "absolute top-4 right-4 flex gap-2"}>
                                                            <motion.button
                                                                whileHover={{ scale: 1.2, color: "#ef4444" }}
                                                                whileTap={{ scale: 0.9 }}
                                                                onClick={() => setTaskToDelete(task._id)}
                                                                className="cursor-pointer text-slate-500 hover:text-red-500 transition-colors"
                                                                title="Delete Task"
                                                            >
                                                                <Trash2 className="w-5 h-5" />
                                                            </motion.button>
                                                            <motion.button
                                                                whileHover={{ scale: 1.2, color: "#a855f7" }}
                                                                whileTap={{ scale: 0.9 }}
                                                                onClick={() => handleCompleteTask(task._id, task.status)}
                                                                className="cursor-pointer text-slate-500 hover:text-purple-500 transition-colors"
                                                                title="Mark as Completed"
                                                            >
                                                                <CheckCircle2 className="w-5 h-5" />
                                                            </motion.button>
                                                        </div>
                                                    </motion.div>
                                                ))}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-20 border border-dashed border-slate-800 rounded-2xl bg-[#111827]/50">
                                        <Sparkles className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                                        <h3 className="text-slate-300 font-medium mb-2">No active AI plan</h3>
                                        <p className="text-slate-500 text-sm mb-6">Generate a tailored study plan to get started.</p>
                                        <button onClick={() => { setLoading(true); fetchPlan(true); }} className="text-purple-400 hover:text-purple-300 text-sm font-medium">Generate Plan &rarr;</button>
                                    </div>
                                )
                            )}

                            {/* Manual Tasks Section */}
                            {activeSection === 'manual' && (
                                manualTasks.length > 0 ? (
                                    <div>
                                        <div className="flex items-center justify-between mb-6">
                                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                                <List className="w-5 h-5 text-[#f59e0b]" /> My Tasks
                                            </h2>
                                            <div className="flex gap-1 bg-[#1e293b] p-1 rounded-lg">
                                                {['All', 'High', 'Medium', 'Low'].map(tab => (
                                                    <button
                                                        key={tab}
                                                        onClick={() => setManualTab(tab)}
                                                        className={`cursor-pointer px-3 py-1 rounded-md text-xs font-medium transition-all ${manualTab === tab ? 'bg-[#f59e0b] text-black' : 'text-slate-400 hover:text-white'
                                                            }`}
                                                    >
                                                        {tab}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className={viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" : "space-y-4"}>
                                            {manualTasks
                                                .filter((t: any) => manualTab === 'All' || (t.priority && t.priority.toLowerCase() === manualTab.toLowerCase()))
                                                .map((task: any, idx: number) => (
                                                    <motion.div
                                                        key={task._id || idx}
                                                        initial={{ opacity: 0, y: 10 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        className={`bg-[#111827] border border-slate-800 rounded-xl p-5 hover:border-[#f59e0b]/30 transition-all group relative ${viewMode === 'list' ? 'flex items-center justify-between gap-4' : ''}`}
                                                    >
                                                        <div className={`flex-1 min-w-0 ${viewMode === 'grid' ? 'pr-16' : ''}`}>
                                                            <div className="flex items-center gap-3 mb-2">
                                                                <div className={`w-2 h-2 shrink-0 rounded-full ${(task.priority?.toLowerCase() === 'high') ? 'bg-red-500' :
                                                                    (task.priority?.toLowerCase() === 'medium') ? 'bg-[#f59e0b]' : 'bg-blue-500'
                                                                    }`} />
                                                                <h3 className="font-semibold text-slate-200 break-words line-clamp-2">{task.task}</h3>
                                                            </div>
                                                            <div className="flex items-center gap-4 text-xs text-slate-500 mt-2">
                                                                <span className="flex items-center gap-1">
                                                                    <Clock className="w-3.5 h-3.5" />
                                                                    {task.estimated_minutes || 30}m
                                                                </span>
                                                                <span className="bg-[#1f2937] px-2 py-0.5 rounded text-slate-400 border border-slate-800">
                                                                    {task.priority || 'Normal'}
                                                                </span>
                                                                {task.created_at && (
                                                                    <span className="flex items-center gap-1 text-slate-600">
                                                                        <Calendar className="w-3 h-3" />
                                                                        {new Date(task.created_at.endsWith('Z') ? task.created_at : task.created_at + 'Z').toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })} IST
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className={viewMode === 'list' ? "flex items-center gap-3" : "absolute top-4 right-4 flex gap-2"}>
                                                            <motion.button
                                                                whileHover={{ scale: 1.2, color: "#ef4444" }}
                                                                whileTap={{ scale: 0.9 }}
                                                                onClick={() => setTaskToDelete(task._id)}
                                                                className="cursor-pointer text-slate-500 hover:text-red-500 transition-colors"
                                                                title="Delete Task"
                                                            >
                                                                <Trash2 className="w-5 h-5" />
                                                            </motion.button>
                                                            <motion.button
                                                                whileHover={{ scale: 1.2, color: "#f59e0b" }}
                                                                whileTap={{ scale: 0.9 }}
                                                                onClick={() => handleCompleteTask(task._id, task.status)}
                                                                className="cursor-pointer text-slate-500 hover:text-[#f59e0b] transition-colors"
                                                                title="Mark as Completed"
                                                            >
                                                                <CheckCircle2 className="w-5 h-5" />
                                                            </motion.button>
                                                        </div>
                                                    </motion.div>
                                                ))}
                                        </div>
                                    </div>

                                ) : (
                                    <div className="text-center py-20 border border-dashed border-slate-800 rounded-2xl bg-[#111827]/50">
                                        <List className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                                        <h3 className="text-slate-300 font-medium mb-2">No manual tasks</h3>
                                        <p className="text-slate-500 text-sm mb-6">Add your own tasks to stay organized.</p>
                                        <button onClick={() => setIsAddTaskOpen(true)} className="cursor-pointer text-[#f59e0b] hover:text-[#f59e0b]/80 text-sm font-medium">Add Task &rarr;</button>
                                    </div>
                                )
                            )}


                            {/* Completed Tasks Section */}
                            {sectionCompletedTasks.length > 0 && (
                                <div className="pt-8 border-t border-slate-800">
                                    <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                                        <CheckCircle2 className="w-5 h-5 text-green-500" />
                                        Completed ({sectionCompletedTasks.length})
                                    </h3>
                                    <div className="space-y-3 opacity-60 hover:opacity-100 transition-opacity">
                                        {sectionCompletedTasks.map((task: any, idx: number) => (
                                            <motion.div
                                                key={task._id || idx}
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                className="bg-[#111827]/50 border border-slate-800/50 rounded-xl p-4 flex items-center justify-between"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="w-2 h-2 rounded-full bg-green-500/50" />
                                                    <span className="text-slate-500 line-through decoration-slate-600 decoration-2">{task.task}</span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        onClick={() => setTaskToDelete(task._id)}
                                                        className="text-slate-500 hover:text-red-500 transition-colors p-2 cursor-pointer"
                                                        title="Delete Task"
                                                    >
                                                        <Trash2 className="w-5 h-5" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleCompleteTask(task._id, task.status)}
                                                        className="text-green-500 hover:text-white transition-colors p-2 cursor-pointer"
                                                        title="Mark as Incomplete"
                                                    >
                                                        <CheckCircle2 className="w-5 h-5 fill-current" />
                                                    </button>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* Add Task Modal */}
            <AnimatePresence>
                {isAddTaskOpen && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl"
                        >
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-xl font-bold text-white">Add New Task</h2>
                                <motion.button
                                    whileHover={{ scale: 1.1, rotate: 90 }}
                                    whileTap={{ scale: 0.9 }}
                                    onClick={() => setIsAddTaskOpen(false)}
                                    className="cursor-pointer text-slate-400 hover:text-white"
                                >
                                    <X className="w-5 h-5" />
                                </motion.button>
                            </div>

                            <form onSubmit={handleAddTask} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">Task Description</label>
                                    <input
                                        type="text"
                                        value={newTask}
                                        onChange={(e) => setNewTask(e.target.value)}
                                        placeholder="e.g. Review Thermodynamics Chapter 4"
                                        className="w-full bg-[#0b0f14] border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:border-[#f59e0b]"
                                        autoFocus
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-1">Priority</label>
                                        <select
                                            value={newPriority}
                                            onChange={(e) => setNewPriority(e.target.value)}
                                            className="w-full bg-[#0b0f14] border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:border-[#f59e0b] cursor-pointer"
                                        >
                                            <option value="High">High</option>
                                            <option value="Medium">Medium</option>
                                            <option value="Low">Low</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-1">Duration (mins)</label>
                                        <input
                                            type="number"
                                            value={newDuration}
                                            onChange={(e) => setNewDuration(parseInt(e.target.value))}
                                            className="w-full bg-[#0b0f14] border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:border-[#f59e0b]"
                                            min="5"
                                        />
                                    </div>
                                </div>

                                <motion.button
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="cursor-pointer w-full bg-[#f59e0b] hover:bg-[#d97706] text-black font-bold py-3 rounded-xl mt-4 flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-lg shadow-[#f59e0b]/20"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        "Create Task"
                                    )}
                                </motion.button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Delete Confirmation Modal */}
            <AnimatePresence>
                {taskToDelete && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl relative"
                        >
                            <h2 className="text-xl font-bold text-white mb-2">Delete task?</h2>
                            <p className="text-slate-400 text-sm mb-6">
                                This action cannot be undone. This will permanently remove the task and its associated data.
                            </p>

                            <div className="flex gap-3 justify-end">
                                <button
                                    onClick={() => setTaskToDelete(null)}
                                    className="cursor-pointer px-4 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-sm font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmDelete}
                                    className="cursor-pointer px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors text-sm font-medium flex items-center gap-2"
                                >
                                    <Trash2 className="w-4 h-4" /> Delete
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div >
    );
}
